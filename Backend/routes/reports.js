const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const User = require('../models/User');
const StudentProfile = require('../models/StudentProfile');
const Attendance = require('../models/Attendance');
const LeaveRequest = require('../models/LeaveRequest');
const XLSX = require('xlsx');
const PDFDocument = require('pdfkit');

// Helper to convert Roman numerals to number
const parseYearFromClassName = (className) => {
  const firstWord = className.split(' ')[0].toUpperCase();
  switch (firstWord) {
    case 'I': return 1;
    case 'II': return 2;
    case 'III': return 3;
    case 'IV': return 4;
    default: return parseInt(firstWord) || 1;
  }
};

const parseSectionFromClassName = (className) => {
  const parts = className.split(' ');
  return parts.length > 1 ? parts[1].toUpperCase() : 'A';
};

// @route   GET /api/reports/download
// @desc    Download class attendance report in Excel, PDF, or CSV format
// @access  Private/Admin or Institution
router.get('/download', protect, authorize('admin', 'institution'), async (req, res) => {
  try {
    const { className, department, format } = req.query;

    if (!className || !department || !format) {
      return res.status(400).json({ message: 'ClassName, Department, and Format (excel/pdf/csv) are required' });
    }

    const year = parseYearFromClassName(className);
    const section = parseSectionFromClassName(className);

    // Fetch students
    const studentProfiles = await StudentProfile.find({ year, section }).populate({
      path: 'user',
      match: { department, role: 'student' }
    });

    const students = studentProfiles
      .filter(sp => sp.user !== null)
      .map(sp => ({
        _id: sp.user._id,
        name: sp.user.name,
        registerNumber: sp.user.registerNumberOrStaffId,
        overallAttendance: sp.overallAttendance
      }))
      .sort((a, b) => a.registerNumber.localeCompare(b.registerNumber));

    const studentIds = students.map(s => s._id);

    // Fetch attendance records to find absent dates
    const attendanceRecords = await Attendance.find({
      className,
      department,
      student: { $in: studentIds }
    });

    // Fetch leave requests to map leave status
    const leaveRequests = await LeaveRequest.find({
      student: { $in: studentIds },
      status: 'Approved'
    });

    // Process report data
    const reportData = students.map(student => {
      // Find absent records
      const studentRecords = attendanceRecords.filter(r => r.student.toString() === student._id.toString());
      const absentRecords = studentRecords.filter(r => ['Absent', 'LeaveNotInformed', 'LeaveInformed'].includes(r.status));
      
      // Get unique absent dates
      const absentDatesSet = new Set(absentRecords.map(r => r.date));
      const absentDates = Array.from(absentDatesSet).sort();

      // Check if leaves were approved on those absent dates
      const leaveStatusList = absentDates.map(date => {
        const approvedLeave = leaveRequests.some(l => l.student.toString() === student._id.toString() && l.date === date);
        return approvedLeave ? `${date}(Approved)` : `${date}(Not Approved)`;
      });

      return {
        name: student.name,
        registerNumber: student.registerNumber,
        attendancePercentage: `${student.overallAttendance}%`,
        absentDates: absentDates.join(', ') || 'None',
        leaveStatus: leaveStatusList.join(', ') || 'No Absences'
      };
    });

    // Handle CSV Format
    if (format.toLowerCase() === 'csv') {
      let csvContent = 'Student Name,Register Number,Attendance %,Absent Dates,Leave Status\n';
      reportData.forEach(row => {
        // Escape commas and quotes for CSV safety
        const name = `"${row.name.replace(/"/g, '""')}"`;
        const reg = `"${row.registerNumber}"`;
        const att = `"${row.attendancePercentage}"`;
        const absDates = `"${row.absentDates.replace(/"/g, '""')}"`;
        const lStatus = `"${row.leaveStatus.replace(/"/g, '""')}"`;

        csvContent += `${name},${reg},${att},${absDates},${lStatus}\n`;
      });

      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', `attachment; filename="attendance_report_${className.replace(/\s+/g, '_')}.csv"`);
      return res.status(200).send(csvContent);
    }

    // Handle Excel Format
    if (format.toLowerCase() === 'excel') {
      const worksheetData = reportData.map(row => ({
        'Student Name': row.name,
        'Register Number': row.registerNumber,
        'Attendance %': row.attendancePercentage,
        'Absent Dates': row.absentDates,
        'Leave Status': row.leaveStatus
      }));

      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.json_to_sheet(worksheetData);
      
      // Set Column Widths
      const wscols = [
        { wch: 25 }, // Name
        { wch: 15 }, // Reg No
        { wch: 15 }, // Attendance
        { wch: 30 }, // Absent Dates
        { wch: 30 }  // Leave Status
      ];
      ws['!cols'] = wscols;

      XLSX.utils.book_append_sheet(wb, ws, 'Attendance Report');
      
      // Generate buffer
      const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
      
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', `attachment; filename="attendance_report_${className.replace(/\s+/g, '_')}.xlsx"`);
      return res.status(200).send(buffer);
    }

    // Handle PDF Format
    if (format.toLowerCase() === 'pdf') {
      const doc = new PDFDocument({ margin: 30 });
      let buffers = [];
      doc.on('data', buffers.push.bind(buffers));
      doc.on('end', () => {
        let pdfData = Buffer.concat(buffers);
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename="attendance_report_${className.replace(/\s+/g, '_')}.pdf"`);
        res.status(200).send(pdfData);
      });

      // Write title and headers
      doc.fontSize(18).text('AVC College of Engineering', { align: 'center' });
      doc.fontSize(14).text('Attendance Management System Report', { align: 'center' });
      doc.moveDown();
      
      doc.fontSize(10).text(`Class: ${className}`, { lineGap: 5 });
      doc.text(`Department: ${department}`, { lineGap: 5 });
      doc.text(`Report Date: ${new Date().toLocaleDateString()}`, { lineGap: 15 });
      
      // Draw Table Header
      const tableTop = 150;
      doc.fontSize(10).font('Helvetica-Bold');
      doc.text('Name', 30, tableTop);
      doc.text('Reg No', 160, tableTop);
      doc.text('Att %', 250, tableTop);
      doc.text('Absent Dates', 310, tableTop);
      
      doc.moveTo(30, tableTop + 15).lineTo(580, tableTop + 15).stroke();
      
      // Draw Table Rows
      let rowY = tableTop + 25;
      doc.font('Helvetica');

      reportData.forEach(row => {
        if (rowY > doc.page.height - 50) {
          doc.addPage();
          rowY = 30; // reset Y for new page
        }
        
        doc.text(row.name.substring(0, 22), 30, rowY);
        doc.text(row.registerNumber, 160, rowY);
        doc.text(row.attendancePercentage, 250, rowY);
        doc.text(row.absentDates.substring(0, 45), 310, rowY);
        
        rowY += 20;
      });

      doc.end();
      return;
    }

    res.status(400).json({ message: 'Invalid format requested. Allowed: excel, pdf, csv' });
  } catch (error) {
    console.error('Report Generation Error:', error);
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;

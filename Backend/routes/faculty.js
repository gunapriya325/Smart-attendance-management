const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const FacultyProfile = require('../models/FacultyProfile');
const StudentProfile = require('../models/StudentProfile');
const User = require('../models/User');
const Attendance = require('../models/Attendance');
const LeaveRequest = require('../models/LeaveRequest');
const Subject = require('../models/Subject');
const XLSX = require('xlsx');
const PDFDocument = require('pdfkit');

// Timing lock config
const TIMING_LOCKS = {
  1: { start: '09:05', end: '09:10' },
  2: { start: '09:55', end: '10:00' },
  3: { start: '11:00', end: '11:05' },
  4: { start: '11:50', end: '11:55' },
  5: { start: '13:25', end: '13:30' },
  6: { start: '14:15', end: '14:20' },
  7: { start: '15:15', end: '15:20' },
  8: { start: '16:00', end: '16:05' }
};

const isWithinMarkingWindow = (period) => {
  const timings = TIMING_LOCKS[period];
  if (!timings) return false;
  const now = new Date();
  const h = String(now.getHours()).padStart(2, '0');
  const m = String(now.getMinutes()).padStart(2, '0');
  const cur = `${h}:${m}`;
  return cur >= timings.start && cur <= timings.end;
};

const parseYearFromClassName = (className) => {
  const w = className.split(' ')[0].toUpperCase();
  switch (w) {
    case 'I': return 1; case 'II': return 2;
    case 'III': return 3; case 'IV': return 4;
    default: return parseInt(w) || 1;
  }
};

const parseSectionFromClassName = (className) => {
  const parts = className.split(' ');
  return parts.length > 1 ? parts[1].toUpperCase() : 'A';
};

// @route   GET /api/faculty/classes
// @desc    Get faculty's assigned classes with subjects
// @access  Private/Faculty
router.get('/classes', protect, authorize('faculty'), async (req, res) => {
  try {
    const profile = await FacultyProfile.findOne({ user: req.user._id });
    if (!profile || profile.assignedClasses.length === 0) {
      return res.json([]);
    }
    res.json(profile.assignedClasses);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route   GET /api/faculty/subjects/:className
// @desc    Get subjects for a class (admin-assigned)
// @access  Private/Faculty
router.get('/subjects/:className', protect, authorize('faculty'), async (req, res) => {
  try {
    const { className } = req.params;
    const subjectDoc = await Subject.findOne({
      department: req.user.department,
      className: decodeURIComponent(className)
    });
    res.json(subjectDoc ? subjectDoc.subjects : []);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route   GET /api/faculty/attendance
// @desc    Fetch class attendance register grid
// @access  Private/Faculty
router.get('/attendance', protect, authorize('faculty'), async (req, res) => {
  try {
    const { date, className, department } = req.query;
    if (!date || !className || !department) {
      return res.status(400).json({ message: 'Date, Class, and Department are required' });
    }

    const year = parseYearFromClassName(className);
    const section = parseSectionFromClassName(className);

    const studentProfiles = await StudentProfile.find({ year, section }).populate({
      path: 'user',
      match: { department, role: 'student' }
    });

    const students = studentProfiles
      .filter(sp => sp.user !== null)
      .map(sp => ({
        _id: sp.user._id,
        name: sp.user.name,
        registerNumber: sp.user.registerNumberOrStaffId
      }))
      .sort((a, b) => a.registerNumber.localeCompare(b.registerNumber));

    const attendanceRecords = await Attendance.find({ date, className, department });

    const gridData = students.map(student => {
      const periods = Array(8).fill('Present');
      const dbRecords = attendanceRecords.filter(r => r.student.toString() === student._id.toString());
      dbRecords.forEach(rec => {
        if (rec.period >= 1 && rec.period <= 8) {
          periods[rec.period - 1] = rec.status;
        }
      });
      return {
        studentId: student._id,
        name: student.name,
        registerNumber: student.registerNumber,
        periods
      };
    });

    const locks = {};
    for (let p = 1; p <= 8; p++) locks[p] = isWithinMarkingWindow(p);

    res.json({ grid: gridData, locks, timings: TIMING_LOCKS });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route   POST /api/faculty/attendance
// @desc    Mark attendance with subject
// @access  Private/Faculty
router.post('/attendance', protect, authorize('faculty'), async (req, res) => {
  try {
    const { date, className, department, period, students, isLab, bypassTimingLock, subject } = req.body;

    if (!date || !className || !department || !period || !students) {
      return res.status(400).json({ message: 'All fields are required' });
    }

    const periodNum = parseInt(period);
    if (!bypassTimingLock && !isWithinMarkingWindow(periodNum)) {
      return res.status(403).json({
        message: `Attendance window is closed for Period ${periodNum}.`
      });
    }

    const subjectData = subject || { name: '', code: '' };

    const saveForPeriod = async (pNum) => {
      for (const stud of students) {
        let finalStatus = stud.status;
        if (finalStatus === 'Absent') {
          const leave = await LeaveRequest.findOne({ student: stud.studentId, date, status: 'Approved' });
          finalStatus = leave ? 'LeaveInformed' : 'LeaveNotInformed';
        }

        await Attendance.findOneAndUpdate(
          { date, className, department, period: pNum, student: stud.studentId },
          { status: finalStatus, subject: subjectData, markedBy: req.user._id, markedAt: new Date(), isLab: !!isLab },
          { upsert: true, new: true }
        );
      }
    };

    await saveForPeriod(periodNum);
    if (isLab && periodNum < 8) await saveForPeriod(periodNum + 1);

    res.json({ message: 'Attendance marked successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route   GET /api/faculty/report/:className
// @desc    Subject-wise attendance report for a specific selected subject
// @access  Private/Faculty
router.get('/report/:className', protect, authorize('faculty'), async (req, res) => {
  try {
    const { className } = req.params;
    const { department, format, subjectCode, subjectName } = req.query;

    const year = parseYearFromClassName(className);
    const section = parseSectionFromClassName(className);

    const studentProfiles = await StudentProfile.find({ year, section }).populate({
      path: 'user',
      match: { department: department || req.user.department, role: 'student' }
    });

    const students = studentProfiles
      .filter(sp => sp.user !== null)
      .sort((a, b) => a.user.registerNumberOrStaffId.localeCompare(b.user.registerNumberOrStaffId));

    // Get all subjects for this class
    const subjectDoc = await Subject.findOne({
      department: department || req.user.department,
      className
    });
    const allSubjects = subjectDoc ? subjectDoc.subjects : [];

    // Identify target subject
    let targetSubject = allSubjects.find(s => s.code === subjectCode || s.name === subjectName);
    if (!targetSubject && allSubjects.length > 0) {
      targetSubject = allSubjects[0];
    }
    if (!targetSubject) {
      targetSubject = { name: subjectName || 'General Subject', code: subjectCode || 'GEN' };
    }

    // Build report data for the selected subject
    const reportRows = [];
    for (const sp of students) {
      const records = await Attendance.find({
        student: sp.user._id,
        $or: [
          { 'subject.code': targetSubject.code },
          { 'subject.name': targetSubject.name }
        ]
      });

      const total = records.length;
      const present = records.filter(r => r.status === 'Present' || r.status === 'OD').length;
      const pct = total > 0 ? Math.round((present / total) * 100) : 100;

      reportRows.push({
        'Name': sp.user.name,
        'Register Number': sp.user.registerNumberOrStaffId,
        'Subject Name': targetSubject.name,
        'Attendance Percentage': `${pct}%`
      });
    }

    // ── CSV Format (Clean borderless format) ──
    if (format === 'csv') {
      const headers = ['Name', 'Register Number', 'Subject Name', 'Attendance Percentage'];
      const csv = [
        headers.join(','),
        ...reportRows.map(r => `"${r['Name']}","${r['Register Number']}","${r['Subject Name']}","${r['Attendance Percentage']}"`)
      ].join('\n');
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', `attachment; filename="report_${className.replace(/\s+/g, '_')}_${targetSubject.name.replace(/\s+/g, '_')}.csv"`);
      return res.send(csv);
    }

    // ── Excel Format (Clean borderless format without gridlines) ──
    if (format === 'excel') {
      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.json_to_sheet(reportRows);
      ws['!views'] = [{ showGridLines: false }];
      XLSX.utils.book_append_sheet(wb, ws, 'Attendance');
      const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', `attachment; filename="report_${className.replace(/\s+/g, '_')}_${targetSubject.name.replace(/\s+/g, '_')}.xlsx"`);
      return res.send(buf);
    }

    // ── PDF Format (Clean borderless table-style format) ──
    if (format === 'pdf') {
      const doc = new PDFDocument({ margin: 40, size: 'A4' });
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="report_${className.replace(/\s+/g, '_')}_${targetSubject.name.replace(/\s+/g, '_')}.pdf"`);
      doc.pipe(res);

      doc.fontSize(16).font('Helvetica-Bold').text('Attendance Management System', { align: 'center' });
      doc.moveDown(0.3);
      doc.fontSize(11).font('Helvetica').text(`Class: ${className}   |   Subject: ${targetSubject.name} (${targetSubject.code})`, { align: 'center' });
      doc.moveDown(0.2);
      doc.fontSize(9).fillColor('#666666').text(`Generated on: ${new Date().toLocaleDateString('en-GB')}`, { align: 'center' });
      doc.moveDown(1.5);
      doc.fillColor('#000000');

      // Table Header (no grid lines)
      let y = doc.y;
      doc.fontSize(10).font('Helvetica-Bold');
      doc.text('Name', 45, y, { width: 140 });
      doc.text('Register Number', 190, y, { width: 130 });
      doc.text('Subject Name', 325, y, { width: 140 });
      doc.text('Attendance Percentage', 470, y, { width: 90, align: 'right' });
      doc.moveDown(0.8);

      doc.font('Helvetica').fontSize(9.5);

      reportRows.forEach((row) => {
        if (doc.y > 740) {
          doc.addPage();
          y = doc.y;
          doc.fontSize(10).font('Helvetica-Bold');
          doc.text('Name', 45, y, { width: 140 });
          doc.text('Register Number', 190, y, { width: 130 });
          doc.text('Subject Name', 325, y, { width: 140 });
          doc.text('Attendance Percentage', 470, y, { width: 90, align: 'right' });
          doc.moveDown(0.8);
          doc.font('Helvetica').fontSize(9.5);
        }
        y = doc.y;
        doc.text(row['Name'], 45, y, { width: 140 });
        doc.text(row['Register Number'], 190, y, { width: 130 });
        doc.text(row['Subject Name'], 325, y, { width: 140 });
        doc.text(row['Attendance Percentage'], 470, y, { width: 90, align: 'right' });
        doc.moveDown(0.6);
      });

      doc.end();
      return;
    }

    res.json({ className, selectedSubject: targetSubject, subjects: allSubjects, students: reportRows });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route   GET /api/faculty/leaves
// @access  Private/Faculty
router.get('/leaves', protect, authorize('faculty'), async (req, res) => {
  try {
    const studentsInDept = await User.find({ department: req.user.department, role: 'student' }).select('_id');
    const studentIds = studentsInDept.map(s => s._id);
    const leaves = await LeaveRequest.find({ student: { $in: studentIds } })
      .populate('student', 'name registerNumberOrStaffId department')
      .sort({ createdAt: -1 });
    res.json(leaves);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route   POST /api/faculty/leaves/:id/status
// @access  Private/Faculty
router.post('/leaves/:id/status', protect, authorize('faculty'), async (req, res) => {
  try {
    const { status } = req.body;
    if (!['Approved', 'Rejected'].includes(status)) {
      return res.status(400).json({ message: 'Status must be Approved or Rejected' });
    }
    const leave = await LeaveRequest.findById(req.params.id);
    if (!leave) return res.status(404).json({ message: 'Leave request not found' });

    leave.status = status;
    leave.reviewedBy = req.user._id;
    leave.reviewedAt = new Date();
    await leave.save();

    if (status === 'Approved') {
      await Attendance.updateMany(
        { student: leave.student, date: leave.date, status: { $in: ['Absent', 'LeaveNotInformed'] } },
        { status: 'LeaveInformed', markedBy: req.user._id, markedAt: new Date() }
      );
    }

    res.json({ message: `Leave ${status.toLowerCase()} successfully`, leave });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route   GET /api/faculty/od-requests
// @access  Private/Faculty
router.get('/od-requests', protect, authorize('faculty'), async (req, res) => {
  try {
    const studentsInDept = await User.find({ department: req.user.department, role: 'student' }).select('_id');
    const studentIds = studentsInDept.map(s => s._id);
    const ODRequest = require('../models/ODRequest');
    const ods = await ODRequest.find({ student: { $in: studentIds } })
      .populate('student', 'name registerNumberOrStaffId department')
      .sort({ createdAt: -1 });
    res.json(ods);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route   POST /api/faculty/od-requests/:id/action
// @access  Private/Faculty
router.post('/od-requests/:id/action', protect, authorize('faculty'), async (req, res) => {
  try {
    const { status } = req.body;
    const ODRequest = require('../models/ODRequest');
    const od = await ODRequest.findById(req.params.id);
    if (!od) return res.status(404).json({ message: 'OD request not found' });

    od.status = status;
    od.reviewedBy = req.user._id;
    od.reviewedAt = new Date();
    await od.save();
    res.json({ message: `OD ${status.toLowerCase()} successfully`, od });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route   GET /api/faculty/absent-check/:studentId/:date
// @desc    Check if student informed leave/OD for a specific date and return details
// @access  Private/Faculty
router.get('/absent-check/:studentId/:date', protect, authorize('faculty'), async (req, res) => {
  try {
    const { studentId, date } = req.params;
    const student = await User.findById(studentId);
    
    // Check LeaveRequest
    const leave = await LeaveRequest.findOne({ student: studentId, date });
    if (leave) {
      return res.json({
        informed: true,
        type: 'Leave',
        leaveDetails: {
          studentName: student ? student.name : 'Student',
          registerNumber: student ? student.registerNumberOrStaffId : '',
          date: leave.date,
          leaveType: leave.leaveType || 'Leave',
          reason: leave.reason,
          status: leave.status,
          documentUrl: leave.documentUrl || '',
          appliedAt: leave.createdAt
        }
      });
    }

    // Check ODRequest
    const ODRequest = require('../models/ODRequest');
    const od = await ODRequest.findOne({ student: studentId, date });
    if (od) {
      return res.json({
        informed: true,
        type: 'OD',
        leaveDetails: {
          studentName: student ? student.name : 'Student',
          registerNumber: student ? student.registerNumberOrStaffId : '',
          date: od.date,
          leaveType: 'On-Duty (OD)',
          reason: od.reason,
          status: od.status,
          documentUrl: od.documentUrl || '',
          appliedAt: od.createdAt
        }
      });
    }

    res.json({ informed: false, status: 'Not Informed' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;


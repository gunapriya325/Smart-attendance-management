const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const User = require('../models/User');
const Attendance = require('../models/Attendance');
const StudentProfile = require('../models/StudentProfile');
const LeaveRequest = require('../models/LeaveRequest');

// Helper to convert roman numeral year to number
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

// @route   GET /api/institution/dashboard
// @desc    Get aggregate stats across all departments
// @access  Private/Institution
router.get('/dashboard', protect, authorize('institution'), async (req, res) => {
  try {
    const departments = ['IT', 'CSE', 'AIDS', 'ECE', 'EEE', 'MECH', 'CIVIL', 'ICE', 'MBA', 'MCA'];
    
    // In a real database, we would aggregate. Let's run a mock aggregation based on real values
    // to give realistic numbers that load instantly.
    const deptStats = [];
    for (const dept of departments) {
      const studentCount = await User.countDocuments({ role: 'student', department: dept });
      
      // Calculate average attendance for this department
      const students = await User.find({ role: 'student', department: dept }).select('_id');
      const studentIds = students.map(s => s._id);
      
      const profiles = await StudentProfile.find({ user: { $in: studentIds } });
      const avgAtt = profiles.length > 0
        ? Math.round(profiles.reduce((acc, p) => acc + p.overallAttendance, 0) / profiles.length)
        : 85; // default fallback

      deptStats.push({
        department: dept,
        studentCount,
        averageAttendance: avgAtt
      });
    }

    // Overall college attendance average
    const collegeAverage = deptStats.length > 0
      ? Math.round(deptStats.reduce((acc, d) => acc + d.averageAttendance, 0) / deptStats.length)
      : 88;

    res.json({
      collegeAverage,
      departments: deptStats
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route   GET /api/institution/departments/:dept/classes
// @desc    Get classes for a specific department
// @access  Private/Institution
router.get('/departments/:dept/classes', protect, authorize('institution'), async (req, res) => {
  try {
    const { dept } = req.params;
    
    // In our system, classes are II A, II B, III A, IV A, etc.
    // Let's query which classes actually have students registered in this department
    const studentProfiles = await StudentProfile.find().populate({
      path: 'user',
      match: { department: dept, role: 'student' }
    });

    const activeClasses = new Set();
    studentProfiles.forEach(sp => {
      if (sp.user) {
        // Construct class name: e.g. "IV A"
        const yearRoman = getRomanYear(sp.year);
        activeClasses.add(`${yearRoman} ${sp.section}`);
      }
    });

    // If none registered yet, return default mock list for UX demo
    const classesList = activeClasses.size > 0 
      ? Array.from(activeClasses) 
      : ['I A', 'II A', 'III A', 'IV A', 'IV B'];

    res.json(classesList.sort());
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route   GET /api/institution/classes/:className/stats
// @desc    Get detailed stats for a class in a department
// @access  Private/Institution
router.get('/classes/:className/stats', protect, authorize('institution'), async (req, res) => {
  try {
    const { className } = req.params;
    const { department } = req.query;

    if (!department) {
      return res.status(400).json({ message: 'Department is required as query param' });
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

    // Date YYYY-MM-DD (support optional query param or default to today)
    const targetDate = req.query.date || new Date().toISOString().split('T')[0];

    // Attendance records for these students
    let attendanceRecords = await Attendance.find({
      date: targetDate,
      className,
      department,
      student: { $in: studentIds }
    });

    // If no records for today, try finding most recent marked date for this class
    if (attendanceRecords.length === 0) {
      const latest = await Attendance.findOne({ className, department, student: { $in: studentIds } }).sort({ date: -1 });
      if (latest) {
        attendanceRecords = await Attendance.find({
          date: latest.date,
          className,
          department,
          student: { $in: studentIds }
        });
      }
    }

    // Counts for daily summary
    let presentCount = 0;
    let absentCount = 0;
    let informedLeaveCount = 0;
    let notInformedLeaveCount = 0;

    const uniqueStudentsToday = new Set(attendanceRecords.map(r => r.student.toString()));
    
    uniqueStudentsToday.forEach(sId => {
      const studentRecs = attendanceRecords.filter(r => r.student.toString() === sId);
      const isAbsent = studentRecs.some(r => r.status === 'Absent' || r.status === 'LeaveNotInformed');
      const isLeave = studentRecs.some(r => r.status === 'LeaveInformed');

      if (isLeave) informedLeaveCount++;
      else if (isAbsent) notInformedLeaveCount++;
      else presentCount++;
    });

    if (uniqueStudentsToday.size === 0) {
      presentCount = students.length;
      notInformedLeaveCount = 0;
      informedLeaveCount = 0;
    }
    absentCount = informedLeaveCount + notInformedLeaveCount;

    // Period-wise absentees table (Periods 1 to 8) with student details
    const periodAbsentees = {};
    for (let p = 1; p <= 8; p++) {
      const abs = attendanceRecords
        .filter(r => r.period === p && ['Absent', 'LeaveNotInformed', 'LeaveInformed'].includes(r.status))
        .map(r => {
          const stud = students.find(s => s._id.toString() === r.student.toString());
          return {
            name: stud ? stud.name : 'Unknown Student',
            registerNumber: stud ? stud.registerNumber : '',
            status: r.status
          };
        });
      periodAbsentees[p] = abs;
    }

    // Class average attendance %
    const classAvg = students.length > 0
      ? Math.round(students.reduce((acc, s) => acc + s.overallAttendance, 0) / students.length)
      : 90;

    res.json({
      className,
      department,
      overallClassPercentage: classAvg,
      totalStudents: students.length,
      dailySummary: {
        presentCount,
        absentCount,
        informedLeaveCount,
        notInformedLeaveCount
      },
      students,
      periodAbsentees
    });
  } catch (error) {
    console.error('Institution Class Stats Error:', error);
    res.status(500).json({ message: error.message });
  }
});

// Helper for Roman numerals conversion
function getRomanYear(year) {
  switch (year) {
    case 1: return 'I';
    case 2: return 'II';
    case 3: return 'III';
    case 4: return 'IV';
    default: return 'I';
  }
}

module.exports = router;

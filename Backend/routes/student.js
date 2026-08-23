const express = require('express');
const router = express.Router();
const upload = require('../middleware/upload');
const { protect, authorize } = require('../middleware/auth');
const Attendance = require('../models/Attendance');
const StudentProfile = require('../models/StudentProfile');
const LeaveRequest = require('../models/LeaveRequest');
const ODRequest = require('../models/ODRequest');
const Subject = require('../models/Subject');
const User = require('../models/User');

// Helper: Calculate subject-wise attendance from real DB records
const getSubjectWiseAttendance = async (studentId, subjects) => {
  const subjectWise = {};

  for (const sub of subjects) {
    const records = await Attendance.find({
      student: studentId,
      'subject.code': sub.code
    });

    const total = records.length;
    const present = records.filter(r => r.status === 'Present' || r.status === 'OD').length;
    const percentage = total > 0 ? Math.round((present / total) * 100) : 100;

    subjectWise[sub.name] = {
      code: sub.code,
      total,
      present,
      percentage
    };
  }

  return subjectWise;
};

// Helper: Roman numeral for year
const romanYearMap = { 1: 'I', 2: 'II', 3: 'III', 4: 'IV' };

// @route   GET /api/student/dashboard
// @access  Private/Student
router.get('/dashboard', protect, authorize('student'), async (req, res) => {
  try {
    const studentId = req.user._id;
    const profile = await StudentProfile.findOne({ user: studentId });

    if (!profile) {
      return res.status(404).json({ message: 'Student profile not found' });
    }

    // Determine student's class name, e.g. "IV A"
    const className = `${romanYearMap[profile.year] || 'I'} ${profile.section}`;

    // Dynamically retrieve subjects entered and assigned by Admin for this department and class
    const classSubjectDoc = await Subject.findOne({ department: req.user.department, className });
    const effectiveSubjects = (classSubjectDoc && classSubjectDoc.subjects && classSubjectDoc.subjects.length > 0)
      ? classSubjectDoc.subjects
      : (profile.subjects && profile.subjects.length > 0 ? profile.subjects : []);

    // All attendance records for this student
    const allAttendance = await Attendance.find({ student: studentId });
    const total = allAttendance.length;
    const present = allAttendance.filter(a => a.status === 'Present' || a.status === 'OD').length;
    const absent = allAttendance.filter(a => a.status === 'Absent' || a.status === 'LeaveNotInformed').length;
    const leaveInformed = allAttendance.filter(a => a.status === 'LeaveInformed').length;
    const od = allAttendance.filter(a => a.status === 'OD').length;
    const overall = total > 0 ? Math.round((present / total) * 100) : 100;

    // Update overall in DB
    profile.overallAttendance = overall;
    await profile.save();

    // Subject-wise attendance calculated from Admin's configured subjects
    const subjectWise = await getSubjectWiseAttendance(studentId, effectiveSubjects);

    // Monthly breakdown
    const monthlyMap = {};
    allAttendance.forEach(a => {
      const month = a.date.substring(0, 7); // YYYY-MM
      if (!monthlyMap[month]) monthlyMap[month] = { total: 0, present: 0 };
      monthlyMap[month].total++;
      if (a.status === 'Present' || a.status === 'OD') monthlyMap[month].present++;
    });
    const monthly = {};
    for (const [m, v] of Object.entries(monthlyMap)) {
      monthly[m] = Math.round((v.present / v.total) * 100);
    }

    // Today's attendance
    const todayStr = new Date().toISOString().split('T')[0];
    const todayRecords = await Attendance.find({ student: studentId, date: todayStr }).sort('period');
    const todayAttendance = Array(8).fill('Not Marked');
    todayRecords.forEach(rec => {
      if (rec.period >= 1 && rec.period <= 8) {
        todayAttendance[rec.period - 1] = rec.status;
      }
    });

    // Smart notifications based on attendance %
    const notifications = [];
    if (overall === 100) {
      notifications.push({
        id: 1,
        title: '🏆 Perfect Attendance!',
        message: 'Excellent work! You have 100% attendance. Keep it up and maintain this outstanding record.',
        type: 'success',
        date: new Date()
      });
    } else if (overall >= 90) {
      notifications.push({
        id: 1,
        title: '⭐ Great Attendance',
        message: `Your attendance is ${overall}%. Very good! Keep attending regularly to maintain this excellent record.`,
        type: 'success',
        date: new Date()
      });
    } else if (overall >= 80) {
      notifications.push({
        id: 1,
        title: '👍 Good Attendance',
        message: `Your attendance is ${overall}%. Okay! If you attend without taking unnecessary leave, you can maintain good attendance and stay safe.`,
        type: 'info',
        date: new Date()
      });
    } else if (overall >= 75) {
      notifications.push({
        id: 1,
        title: '⚠️ Attendance Warning',
        message: `Your attendance is ${overall}%. Caution! If your attendance drops below 75%, you will NOT be allowed to write the semester examination. Please attend all periods and be regular every day.`,
        type: 'warning',
        date: new Date()
      });
    } else {
      notifications.push({
        id: 1,
        title: '🚨 Critical: Below 75%!',
        message: `Your attendance is only ${overall}%. CRITICAL ALERT! You are below the minimum 75% requirement. You may be detained from writing the exam. Attend all remaining classes without fail. Contact your class advisor immediately.`,
        type: 'danger',
        date: new Date()
      });
    }

    res.json({
      name: req.user.name,
      department: req.user.department,
      year: profile.year,
      section: profile.section,
      semester: profile.semester,
      registerNumber: req.user.registerNumberOrStaffId,
      idCardUrl: req.user.idCardUrl,
      stats: {
        overall,
        present,
        absent,
        od,
        leaveInformed,
        total,
        subjectWise,
        monthly
      },
      subjects: effectiveSubjects,
      todayAttendance,
      notifications
    });
  } catch (error) {
    console.error('Student Dashboard Error:', error);
    res.status(500).json({ message: error.message });
  }
});

// @route   POST /api/student/leave
// @access  Private/Student
router.post('/leave', protect, authorize('student'), upload.single('document'), async (req, res) => {
  try {
    const { date, reason, leaveType } = req.body;
    let documentUrl = '';
    if (req.file) documentUrl = `/uploads/${req.file.filename}`;

    const leave = await LeaveRequest.create({
      student: req.user._id,
      date, reason, leaveType, documentUrl
    });

    res.status(201).json({ message: 'Leave submitted successfully', leave });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route   GET /api/student/leaves
// @access  Private/Student
router.get('/leaves', protect, authorize('student'), async (req, res) => {
  try {
    const leaves = await LeaveRequest.find({ student: req.user._id }).sort({ createdAt: -1 });
    res.json(leaves);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route   POST /api/student/od
// @access  Private/Student
router.post('/od', protect, authorize('student'), upload.single('document'), async (req, res) => {
  try {
    const { date, reason } = req.body;
    if (!req.file) {
      return res.status(400).json({ message: 'Supporting document is required for OD request' });
    }
    const documentUrl = `/uploads/${req.file.filename}`;
    const od = await ODRequest.create({ student: req.user._id, date, reason, documentUrl });
    res.status(201).json({ message: 'OD Request submitted successfully', od });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route   GET /api/student/ods
// @access  Private/Student
router.get('/ods', protect, authorize('student'), async (req, res) => {
  try {
    const ods = await ODRequest.find({ student: req.user._id }).sort({ createdAt: -1 });
    res.json(ods);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;

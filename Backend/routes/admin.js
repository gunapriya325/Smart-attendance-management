const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const ODRequest = require('../models/ODRequest');
const Attendance = require('../models/Attendance');
const AuditLog = require('../models/AuditLog');
const User = require('../models/User');
const StudentProfile = require('../models/StudentProfile');
const FacultyProfile = require('../models/FacultyProfile');
const Subject = require('../models/Subject');
const ClassFacultyAssignment = require('../models/ClassFacultyAssignment');

// @route   GET /api/admin/dashboard
// @access  Private/Admin
router.get('/dashboard', protect, authorize('admin'), async (req, res) => {
  try {
    const dept = req.user.department;
    const totalStudents = await User.countDocuments({ role: 'student', department: dept });
    const totalFaculty = await User.countDocuments({ role: 'faculty', department: dept });
    const pendingODs = await ODRequest.countDocuments({ status: 'Pending' });

    const recentLogs = await AuditLog.find()
      .populate('student', 'name registerNumberOrStaffId')
      .populate('modifiedBy', 'name role')
      .sort({ timestamp: -1 })
      .limit(10);

    res.json({ totalStudents, totalFaculty, pendingODs, recentLogs });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route   GET /api/admin/od-requests
// @access  Private/Admin
router.get('/od-requests', protect, authorize('admin'), async (req, res) => {
  try {
    const ods = await ODRequest.find()
      .populate('student', 'name registerNumberOrStaffId department')
      .sort({ createdAt: -1 });
    res.json(ods);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route   POST /api/admin/od-requests/:id/action
// @access  Private/Admin
router.post('/od-requests/:id/action', protect, authorize('admin'), async (req, res) => {
  try {
    const { status } = req.body;
    if (!['Approved', 'Rejected'].includes(status)) {
      return res.status(400).json({ message: 'Status must be Approved or Rejected' });
    }

    const od = await ODRequest.findById(req.params.id);
    if (!od) return res.status(404).json({ message: 'OD Request not found' });

    od.status = status;
    od.reviewedBy = req.user._id;
    od.reviewedAt = new Date();
    await od.save();

    if (status === 'Approved') {
      const studentInfo = await User.findById(od.student);
      const profile = await StudentProfile.findOne({ user: od.student });
      if (profile && studentInfo) {
        const romanMap = { 1: 'I', 2: 'II', 3: 'III', 4: 'IV' };
        const className = `${romanMap[profile.year] || 'I'} ${profile.section}`;

        for (let periodNum = 1; periodNum <= 8; periodNum++) {
          const existing = await Attendance.findOne({ student: od.student, date: od.date, period: periodNum });
          const oldStatus = existing ? existing.status : 'None';

          await Attendance.findOneAndUpdate(
            { student: od.student, date: od.date, period: periodNum },
            { status: 'OD', className, department: studentInfo.department, markedBy: req.user._id, markedAt: new Date() },
            { upsert: true, new: true }
          );

          await AuditLog.create({
            date: od.date, className, period: periodNum, student: od.student,
            oldStatus, newStatus: 'OD', modifiedBy: req.user._id,
            reason: `OD Approved by Admin: ${od.reason}`
          });
        }
      }
    }

    res.json({ message: `OD request ${status.toLowerCase()} successfully`, od });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route   PUT /api/admin/attendance/edit
// @desc    Edit attendance by Student Register Number (not DB ID)
// @access  Private/Admin
router.put('/attendance/edit', protect, authorize('admin'), async (req, res) => {
  try {
    const { date, className, department, period, registerNumber, newStatus, reason } = req.body;

    if (!date || !className || !department || !period || !registerNumber || !newStatus || !reason) {
      return res.status(400).json({ message: 'All fields including Register Number and reason are required' });
    }

    // Resolve register number → student ObjectId
    const student = await User.findOne({ registerNumberOrStaffId: registerNumber.trim(), role: 'student' });
    if (!student) {
      return res.status(404).json({ message: `No student found with Register Number: ${registerNumber}` });
    }

    const periodNum = parseInt(period);
    const existing = await Attendance.findOne({ date, className, department, period: periodNum, student: student._id });
    const oldStatus = existing ? existing.status : 'None';

    const updated = await Attendance.findOneAndUpdate(
      { date, className, department, period: periodNum, student: student._id },
      { status: newStatus, markedBy: req.user._id, markedAt: new Date() },
      { upsert: true, new: true }
    );

    const log = await AuditLog.create({
      date, className, period: periodNum, student: student._id,
      oldStatus, newStatus, modifiedBy: req.user._id, reason
    });

    res.json({ message: 'Attendance updated and logged', record: updated, log, studentName: student.name });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route   GET /api/admin/audit-logs
// @access  Private/Admin
router.get('/audit-logs', protect, authorize('admin'), async (req, res) => {
  try {
    const logs = await AuditLog.find()
      .populate('student', 'name registerNumberOrStaffId department')
      .populate('modifiedBy', 'name role')
      .sort({ timestamp: -1 });
    res.json(logs);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// =============================================
// SUBJECTS MANAGEMENT
// =============================================

// @route   GET /api/admin/subjects
// @desc    Get all subject configurations for admin's department
// @access  Private/Admin
router.get('/subjects', protect, authorize('admin'), async (req, res) => {
  try {
    const subjects = await Subject.find({ department: req.user.department });
    res.json(subjects);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route   POST /api/admin/subjects
// @desc    Create or update subjects for a class
// @access  Private/Admin
router.post('/subjects', protect, authorize('admin'), async (req, res) => {
  try {
    const { className, semester, subjects } = req.body;
    if (!className || !semester || !subjects || subjects.length === 0) {
      return res.status(400).json({ message: 'Class name, semester and subjects are required' });
    }

    const updated = await Subject.findOneAndUpdate(
      { department: req.user.department, className },
      { department: req.user.department, className, semester: parseInt(semester), subjects, createdBy: req.user._id, updatedAt: new Date() },
      { upsert: true, new: true }
    );

    // Sync all existing students in this department and class
    const year = (() => {
      const w = className.split(' ')[0].toUpperCase();
      switch (w) { case 'I': return 1; case 'II': return 2; case 'III': return 3; case 'IV': return 4; default: return 1; }
    })();
    const section = className.split(' ')[1] || 'A';
    const deptStudents = await User.find({ role: 'student', department: req.user.department }).select('_id');
    const studentUserIds = deptStudents.map(s => s._id);
    await StudentProfile.updateMany(
      { user: { $in: studentUserIds }, year, section },
      { subjects, semester: parseInt(semester) }
    );

    res.json({ message: 'Subjects saved successfully', data: updated });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// =============================================
// FACULTY ASSIGNMENT
// =============================================

// @route   GET /api/admin/faculty-list
// @desc    Get all faculty in admin's department
// @access  Private/Admin
router.get('/faculty-list', protect, authorize('admin'), async (req, res) => {
  try {
    const facultyUsers = await User.find({ role: 'faculty', department: req.user.department })
      .select('name registerNumberOrStaffId department');

    const result = await Promise.all(facultyUsers.map(async (f) => {
      const profile = await FacultyProfile.findOne({ user: f._id });
      return {
        _id: f._id,
        name: f.name,
        staffId: f.registerNumberOrStaffId,
        assignedClasses: profile ? profile.assignedClasses : []
      };
    }));

    res.json(result);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route   POST /api/admin/faculty-assign
// @desc    Assign class + subjects to a faculty member
// @access  Private/Admin
router.post('/faculty-assign', protect, authorize('admin'), async (req, res) => {
  try {
    const { facultyId, className, subjects } = req.body;
    if (!facultyId || !className) {
      return res.status(400).json({ message: 'Faculty ID and class name are required' });
    }

    const faculty = await User.findById(facultyId);
    if (!faculty || faculty.role !== 'faculty') {
      return res.status(404).json({ message: 'Faculty not found' });
    }

    // Update FacultyProfile
    let profile = await FacultyProfile.findOne({ user: facultyId });
    if (!profile) {
      profile = new FacultyProfile({ user: facultyId, assignedClasses: [] });
    }

    const existingIdx = profile.assignedClasses.findIndex(c => c.className === className);
    if (existingIdx >= 0) {
      profile.assignedClasses[existingIdx].subjects = subjects || [];
    } else {
      profile.assignedClasses.push({ className, department: req.user.department, subjects: subjects || [] });
    }

    await profile.save();

    // Also update/create ClassFacultyAssignment
    await ClassFacultyAssignment.findOneAndUpdate(
      { faculty: facultyId, department: req.user.department, className },
      { faculty: facultyId, department: req.user.department, className, subjects: subjects || [], assignedBy: req.user._id, assignedAt: new Date() },
      { upsert: true, new: true }
    );

    res.json({ message: `${faculty.name} assigned to ${className} successfully`, profile });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @route   DELETE /api/admin/faculty-assign
// @desc    Remove a class assignment from a faculty member
// @access  Private/Admin
router.delete('/faculty-assign', protect, authorize('admin'), async (req, res) => {
  try {
    const { facultyId, className } = req.body;
    const profile = await FacultyProfile.findOne({ user: facultyId });
    if (!profile) return res.status(404).json({ message: 'Faculty profile not found' });

    profile.assignedClasses = profile.assignedClasses.filter(c => c.className !== className);
    await profile.save();

    await ClassFacultyAssignment.deleteOne({ faculty: facultyId, department: req.user.department, className });

    res.json({ message: 'Assignment removed successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// =============================================
// REPORTS
// =============================================

// @route   GET /api/admin/reports
// @desc    Get student attendance list (all or below 75%)
// @access  Private/Admin
router.get('/reports', protect, authorize('admin'), async (req, res) => {
  try {
    const { className, department, filter } = req.query; // filter: 'all' | 'below75'

    const year = (() => {
      const w = className.split(' ')[0].toUpperCase();
      switch (w) { case 'I': return 1; case 'II': return 2; case 'III': return 3; case 'IV': return 4; default: return 1; }
    })();
    const section = className.split(' ')[1] || 'A';

    const profiles = await StudentProfile.find({ year, section }).populate({
      path: 'user',
      match: { department, role: 'student' }
    });

    const students = profiles.filter(p => p.user !== null);
    const results = [];

    for (const sp of students) {
      const records = await Attendance.find({ student: sp.user._id });
      const total = records.length;
      const present = records.filter(r => r.status === 'Present' || r.status === 'OD').length;
      const pct = total > 0 ? Math.round((present / total) * 100) : 100;

      results.push({
        name: sp.user.name,
        registerNumber: sp.user.registerNumberOrStaffId,
        department,
        className,
        present,
        absent: total - present,
        total,
        percentage: pct,
        status: pct < 75 ? 'Below 75%' : 'Above 75%'
      });
    }

    const filtered = filter === 'below75' ? results.filter(r => r.percentage < 75) : results;
    res.json(filtered);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Helper for Roman numeral
function getRomanYear(year) {
  switch (year) { case 1: return 'I'; case 2: return 'II'; case 3: return 'III'; case 4: return 'IV'; default: return 'I'; }
}

module.exports = router;

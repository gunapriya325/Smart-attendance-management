const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const StudentProfile = require('../models/StudentProfile');
const FacultyProfile = require('../models/FacultyProfile');
const upload = require('../middleware/upload');
const { protect } = require('../middleware/auth');

// ─────────────────────────────────────────────────────────────
// FIXED DEPARTMENT PASSWORD FORMULA
// Student  → "{DEPT} S@2026"  e.g. "CSE S@2026"
// Faculty  → "{DEPT} F@2026"  e.g. "CSE F@2026"
// Admin    → "{DEPT} A@2026"  e.g. "CSE A@2026"
// Institution → "AVC i@2026"
// ─────────────────────────────────────────────────────────────
function getExpectedPassword(role, department) {
  if (role === 'institution') return 'AVC i@2026';
  const dept = (department || '').toUpperCase().trim();
  switch (role) {
    case 'student': return `${dept} S@2026`;
    case 'faculty': return `${dept} F@2026`;
    case 'admin':   return `${dept} A@2026`;
    default:        return '';
  }
}

// Generate JWT Token
const generateToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET || 'avc_secret_key_123', {
    expiresIn: '30d'
  });
};

// ─────────────────────────────────────────────────────────────
// @route   POST /api/auth/signup
// @desc    Register user — password is computed from role+dept
//          After signup, return JWT so user goes straight to dashboard
// @access  Public
// ─────────────────────────────────────────────────────────────
router.post('/signup', upload.single('idCard'), async (req, res) => {
  try {
    const { name, role, department, registerNumberOrStaffId, year, section } = req.body;

    // ── Validate required fields ──────────────────────────────
    if (!name || !role || !registerNumberOrStaffId) {
      return res.status(400).json({ message: 'Name, Role, and ID are required' });
    }

    // Department required for non-institution
    if (role !== 'institution' && !department) {
      return res.status(400).json({ message: 'Department is required for this role' });
    }

    // ── Unique ID check ───────────────────────────────────────
    const existingId = await User.findOne({
      registerNumberOrStaffId: registerNumberOrStaffId.trim()
    });
    if (existingId) {
      return res.status(409).json({
        message: `ID "${registerNumberOrStaffId}" is already registered. Please verify your ID.`,
        field: 'registerNumberOrStaffId'
      });
    }

    // ── ID Card upload (required for student/faculty) ─────────
    let idCardUrl = '';
    if (req.file) {
      idCardUrl = `/uploads/${req.file.filename}`;
    } else if (role === 'student' || role === 'faculty') {
      return res.status(400).json({
        message: 'College ID Card is required for students and faculty'
      });
    }

    // ── Compute the fixed password for this role+dept ─────────
    const dept = role === 'institution' ? 'N/A' : department.trim();
    const computedPassword = getExpectedPassword(role, dept);

    // ── Create user (password will be hashed by pre-save hook) ─
    const user = await User.create({
      name: name.trim(),
      role,
      department: dept,
      registerNumberOrStaffId: registerNumberOrStaffId.trim(),
      password: computedPassword,   // stored as bcrypt hash
      idCardUrl
    });

    if (!user) {
      return res.status(400).json({ message: 'User creation failed' });
    }

    // ── Create role-specific profile ──────────────────────────
    if (role === 'student') {
      await StudentProfile.create({
        user: user._id,
        year: parseInt(year) || 1,
        section: section || 'A',
        detailsCompleted: false
      });
    } else if (role === 'faculty') {
      await FacultyProfile.create({
        user: user._id,
        assignedClasses: []
      });
    }

    // ── Return JWT so frontend opens dashboard immediately ─────
    return res.status(201).json({
      _id: user._id,
      name: user.name,
      role: user.role,
      department: user.department,
      registerNumberOrStaffId: user.registerNumberOrStaffId,
      idCardUrl: user.idCardUrl,
      needsDetails: role === 'student',
      token: generateToken(user._id)
    });

  } catch (error) {
    console.error('Signup Error:', error);
    if (error.code === 11000) {
      // Detect which field caused the duplicate key violation
      const keyPattern = error.keyPattern || {};
      if (keyPattern.registerNumberOrStaffId) {
        return res.status(409).json({
          message: `This ID "${req.body.registerNumberOrStaffId}" is already registered. Please verify your ID.`,
          field: 'registerNumberOrStaffId'
        });
      }
      if (keyPattern.email) {
        // Stale email index — the migration hasn't run yet
        return res.status(500).json({
          message: 'Database index conflict on email field. Please restart the server or run: node seed.js'
        });
      }
      return res.status(409).json({ message: 'Duplicate entry — please check your details.' });
    }
    res.status(500).json({ message: error.message });
  }
});

// ─────────────────────────────────────────────────────────────
// @route   POST /api/auth/login
// @desc    Login with ID + fixed dept password
//          Password format → computed from user's role + dept
// @access  Public
// ─────────────────────────────────────────────────────────────
router.post('/login', async (req, res) => {
  try {
    const { registerId, password } = req.body;

    if (!registerId || !password) {
      return res.status(400).json({ message: 'ID and password are required' });
    }

    // ── Find user by ID ───────────────────────────────────────
    const user = await User.findOne({
      registerNumberOrStaffId: registerId.trim()
    });

    if (!user) {
      return res.status(401).json({
        message: 'No account found with this ID. Please check your ID or sign up first.'
      });
    }

    // ── Compute expected password for this user ───────────────
    const expectedPassword = getExpectedPassword(user.role, user.department);

    // ── Compare entered password directly (plain text check) ──
    // We compare entered password to the formula — no bcrypt needed for login
    // because the formula password is deterministic and known
    const enteredTrimmed = password.trim();
    const passwordMatch = enteredTrimmed === expectedPassword;

    if (!passwordMatch) {
      // Provide a helpful hint about the format
      let hint = '';
      if (user.role === 'institution') {
        hint = 'Expected: AVC i@2026';
      } else {
        hint = `Expected format: ${user.department} ${user.role === 'student' ? 'S' : user.role === 'faculty' ? 'F' : 'A'}@2026`;
      }
      return res.status(401).json({
        message: `Incorrect password. ${hint}`
      });
    }

    // ── Check if student needs to complete profile details ─────
    let needsDetails = false;
    if (user.role === 'student') {
      const profile = await StudentProfile.findOne({ user: user._id });
      needsDetails = profile ? !profile.detailsCompleted : true;
    }

    // ── Return JWT ────────────────────────────────────────────
    return res.json({
      _id: user._id,
      name: user.name,
      role: user.role,
      department: user.department,
      registerNumberOrStaffId: user.registerNumberOrStaffId,
      idCardUrl: user.idCardUrl,
      needsDetails,
      token: generateToken(user._id)
    });

  } catch (error) {
    console.error('Login Error:', error);
    res.status(500).json({ message: error.message });
  }
});

// ─────────────────────────────────────────────────────────────
// @route   GET /api/auth/me
// @access  Private
// ─────────────────────────────────────────────────────────────
router.get('/me', protect, async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('-password');
    if (user) {
      let profileData = null;
      if (user.role === 'student') {
        profileData = await StudentProfile.findOne({ user: user._id });
      } else if (user.role === 'faculty') {
        profileData = await FacultyProfile.findOne({ user: user._id });
      }
      res.json({ user, profile: profileData });
    } else {
      res.status(404).json({ message: 'User not found' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// ─────────────────────────────────────────────────────────────
// @route   POST /api/auth/student-details
// @desc    Save student academic details after signup
// @access  Private/Student
// ─────────────────────────────────────────────────────────────
router.post('/student-details', protect, async (req, res) => {
  try {
    const { year, section, semester, subjects } = req.body;

    if (!year || !section || !semester || !subjects || subjects.length === 0) {
      return res.status(400).json({
        message: 'Year, section, semester and at least one subject are required'
      });
    }

    const profile = await StudentProfile.findOne({ user: req.user._id });
    if (!profile) {
      return res.status(404).json({ message: 'Student profile not found' });
    }

    profile.year = parseInt(year);
    profile.section = section;
    profile.semester = parseInt(semester);
    profile.subjects = subjects;
    profile.detailsCompleted = true;
    await profile.save();

    res.json({ message: 'Student details saved successfully', profile });
  } catch (error) {
    console.error('Student Details Error:', error);
    res.status(500).json({ message: error.message });
  }
});

// ─────────────────────────────────────────────────────────────
// @route   GET /api/auth/check-id/:id
// @desc    Check if a register number / staff ID is taken
// @access  Public
// ─────────────────────────────────────────────────────────────
router.get('/check-id/:id', async (req, res) => {
  try {
    const existing = await User.findOne({
      registerNumberOrStaffId: req.params.id.trim()
    });
    res.json({ taken: !!existing });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;

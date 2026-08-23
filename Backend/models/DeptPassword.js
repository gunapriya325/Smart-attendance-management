const mongoose = require('mongoose');

// Each department (and institution) has one shared password
// Admin/Superadmin sets this password; all users in that dept use it to login
const deptPasswordSchema = new mongoose.Schema({
  department: {
    type: String,
    required: true,
    unique: true // 'CSE', 'IT', ..., 'INSTITUTION'
  },
  password: {
    type: String,
    required: true
    // Stored as plain text since it's a dept-level password admin provides
    // In production you'd hash this too
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model('DeptPassword', deptPasswordSchema);

const mongoose = require('mongoose');

const attendanceSchema = new mongoose.Schema({
  date: {
    type: String, // format YYYY-MM-DD
    required: true,
    index: true
  },
  className: {
    type: String, // e.g. "IV A"
    required: true
  },
  department: {
    type: String,
    required: true,
    index: true
  },
  period: {
    type: Number, // 1 to 8
    required: true
  },
  // Subject for this period (selected by faculty from dropdown)
  subject: {
    name: { type: String, default: '' },
    code: { type: String, default: '' }
  },
  student: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  status: {
    type: String,
    enum: ['Present', 'Absent', 'OD', 'LeaveInformed', 'LeaveNotInformed'],
    required: true,
    default: 'Present'
  },
  markedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  markedAt: {
    type: Date,
    default: Date.now
  },
  isLab: {
    type: Boolean,
    default: false
  }
});

// Compound index for query efficiency
attendanceSchema.index({ date: 1, className: 1, department: 1, period: 1, student: 1 }, { unique: true });

module.exports = mongoose.model('Attendance', attendanceSchema);

const mongoose = require('mongoose');

const auditLogSchema = new mongoose.Schema({
  timestamp: {
    type: Date,
    default: Date.now
  },
  date: {
    type: String, // YYYY-MM-DD
    required: true
  },
  className: {
    type: String,
    required: true
  },
  period: {
    type: Number,
    required: true
  },
  student: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  oldStatus: {
    type: String,
    enum: ['Present', 'Absent', 'OD', 'LeaveInformed', 'LeaveNotInformed', 'None'],
    default: 'None'
  },
  newStatus: {
    type: String,
    enum: ['Present', 'Absent', 'OD', 'LeaveInformed', 'LeaveNotInformed'],
    required: true
  },
  modifiedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  reason: {
    type: String,
    required: true
  }
});

module.exports = mongoose.model('AuditLog', auditLogSchema);

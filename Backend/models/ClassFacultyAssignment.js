const mongoose = require('mongoose');

// Admin assigns: which faculty → which class → which subjects they teach
const classFacultyAssignmentSchema = new mongoose.Schema({
  faculty: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  department: {
    type: String,
    required: true
  },
  className: {
    type: String,
    required: true  // e.g. "IV A"
  },
  subjects: [
    {
      name: { type: String, required: true },  // e.g. "Computer Networks"
      code: { type: String, required: true }   // e.g. "CS6551"
    }
  ],
  assignedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  assignedAt: {
    type: Date,
    default: Date.now
  }
});

// One faculty can only be assigned to a class once per dept
classFacultyAssignmentSchema.index({ faculty: 1, department: 1, className: 1 }, { unique: true });

module.exports = mongoose.model('ClassFacultyAssignment', classFacultyAssignmentSchema);

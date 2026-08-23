const mongoose = require('mongoose');

const subjectSchema = new mongoose.Schema({
  department: {
    type: String,
    required: true,
    index: true
  },
  className: {
    type: String,
    required: true,  // e.g. "IV A"
    index: true
  },
  semester: {
    type: Number,
    required: true   // e.g. 7 or 8
  },
  subjects: [
    {
      name: { type: String, required: true },  // e.g. "Computer Networks"
      code: { type: String, required: true }   // e.g. "CS6551"
    }
  ],
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
});

// Unique per department+class combination
subjectSchema.index({ department: 1, className: 1 }, { unique: true });

module.exports = mongoose.model('Subject', subjectSchema);

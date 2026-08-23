const mongoose = require('mongoose');

const studentProfileSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    unique: true
  },
  year: {
    type: Number,
    required: true,
    enum: [1, 2, 3, 4]
  },
  section: {
    type: String,
    required: true,
    enum: ['A', 'B', 'C', 'D']
  },
  semester: {
    type: Number,
    min: 1,
    max: 8,
    default: 1
  },
  // Subjects enrolled for current semester (from student-details form)
  subjects: [
    {
      name: { type: String, required: true },
      code: { type: String, required: true }
    }
  ],
  overallAttendance: {
    type: Number,
    default: 100,
    min: 0,
    max: 100
  },
  detailsCompleted: {
    type: Boolean,
    default: false  // True after student fills the student-details form
  }
});

module.exports = mongoose.model('StudentProfile', studentProfileSchema);

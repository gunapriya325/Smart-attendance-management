const mongoose = require('mongoose');

const facultyProfileSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    unique: true
  },
  // Classes assigned to this faculty (set by admin via Faculty Assign page)
  assignedClasses: [
    {
      className: { type: String, required: true }, // e.g. "IV A"
      department: { type: String, required: true }, // e.g. "CSE"
      // Subjects this faculty teaches in this class
      subjects: [
        {
          name: { type: String, required: true },  // e.g. "Computer Networks"
          code: { type: String, required: true }   // e.g. "CS6551"
        }
      ]
    }
  ]
});

module.exports = mongoose.model('FacultyProfile', facultyProfileSchema);

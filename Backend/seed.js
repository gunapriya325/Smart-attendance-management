const mongoose = require('mongoose');
const User = require('./models/User');
const StudentProfile = require('./models/StudentProfile');
const FacultyProfile = require('./models/FacultyProfile');
const Attendance = require('./models/Attendance');
const LeaveRequest = require('./models/LeaveRequest');
const ODRequest = require('./models/ODRequest');
const AuditLog = require('./models/AuditLog');
const Subject = require('./models/Subject');
const ClassFacultyAssignment = require('./models/ClassFacultyAssignment');

// ─────────────────────────────────────────────────────────────
// FIXED PASSWORD FORMULA  (same logic as auth.js)
// Student  → "{DEPT} S@2026"
// Faculty  → "{DEPT} F@2026"
// Admin    → "{DEPT} A@2026"
// Institution → "AVC i@2026"
// ─────────────────────────────────────────────────────────────
function computePassword(role, department) {
  if (role === 'institution') return 'AVC i@2026';
  const dept = (department || '').toUpperCase().trim();
  switch (role) {
    case 'student': return `${dept} S@2026`;
    case 'faculty': return `${dept} F@2026`;
    case 'admin':   return `${dept} A@2026`;
    default:        return 'avc2026';
  }
}

// ─── Demo Users ───────────────────────────────────────────────
const usersData = [
  { name: 'Gowtham S',         role: 'student',     department: 'CSE', registerNumberOrStaffId: '810020104001', idCardUrl: '' },
  { name: 'Karthik R',         role: 'student',     department: 'CSE', registerNumberOrStaffId: '810020104002', idCardUrl: '' },
  { name: 'Archana V',         role: 'student',     department: 'IT',  registerNumberOrStaffId: '810020110001', idCardUrl: '' },
  { name: 'Dr. Anbarasan K',   role: 'faculty',     department: 'CSE', registerNumberOrStaffId: 'FAC-CSE-001',  idCardUrl: '' },
  { name: 'Admin Office',      role: 'admin',       department: 'CSE', registerNumberOrStaffId: 'ADM-001',      idCardUrl: '' },
  { name: 'AVC Principal Desk',role: 'institution', department: 'N/A', registerNumberOrStaffId: 'INST-001',     idCardUrl: '' }
];

// ─── Subjects for CSE IV A ────────────────────────────────────
const cseIVASubjects = [
  { name: 'Computer Networks',    code: 'CS6551' },
  { name: 'Software Engineering', code: 'CS6403' },
  { name: 'Data Structures',      code: 'CS6301' },
  { name: 'Operating Systems',    code: 'CS6401' }
];

const seedDB = async () => {
  try {
    await mongoose.connect('mongodb://127.0.0.1:27017/avc-attendance');
    console.log('Seed: Connected to MongoDB.');

    // ── Drop ALL stale indexes on users collection ────────────
    // This removes the old "email_1" unique index that causes
    // false "Already Registered" errors when email is not used.
    try {
      await mongoose.connection.collection('users').dropIndexes();
      console.log('Seed: Dropped all old indexes on users collection.');
    } catch (e) {
      console.log('Seed: No existing indexes to drop (fresh DB).');
    }

    // Clear all collections
    const deleteResults = await Promise.allSettled([
      User.deleteMany({}),
      StudentProfile.deleteMany({}),
      FacultyProfile.deleteMany({}),
      Attendance.deleteMany({}),
      LeaveRequest.deleteMany({}),
      ODRequest.deleteMany({}),
      AuditLog.deleteMany({}),
      Subject.deleteMany({}),
      ClassFacultyAssignment.deleteMany({})
    ]);
    console.log('Seed: All collections cleared.');

    // Seed subjects for CSE IV A
    await Subject.create({
      department: 'CSE',
      className: 'IV A',
      semester: 7,
      subjects: cseIVASubjects
    });
    console.log('Seed: Subjects for CSE IV A seeded.');

    // Create Users with computed passwords (bcrypt pre-save hook runs)
    const users = [];
    for (const u of usersData) {
      const password = computePassword(u.role, u.department);
      const user = new User({ ...u, password });
      await user.save();
      users.push(user);
      console.log(`Seed: Created ${u.role.padEnd(11)} | ID: ${u.registerNumberOrStaffId.padEnd(15)} | Password: ${password}`);
    }

    const Gowtham = users.find(u => u.registerNumberOrStaffId === '810020104001');
    const Karthik = users.find(u => u.registerNumberOrStaffId === '810020104002');
    const Archana = users.find(u => u.registerNumberOrStaffId === '810020110001');
    const Faculty = users.find(u => u.registerNumberOrStaffId === 'FAC-CSE-001');

    // Student Profiles
    await StudentProfile.create({
      user: Gowtham._id, year: 4, section: 'A', semester: 7,
      subjects: cseIVASubjects, overallAttendance: 92, detailsCompleted: true
    });
    await StudentProfile.create({
      user: Karthik._id, year: 4, section: 'A', semester: 7,
      subjects: cseIVASubjects, overallAttendance: 85, detailsCompleted: true
    });
    await StudentProfile.create({
      user: Archana._id, year: 3, section: 'A', semester: 5,
      subjects: [
        { name: 'Database Management', code: 'IT6501' },
        { name: 'Computer Networks',   code: 'IT6502' }
      ],
      overallAttendance: 96, detailsCompleted: true
    });
    console.log('Seed: Student Profiles created.');

    // Faculty Profile
    await FacultyProfile.create({
      user: Faculty._id,
      assignedClasses: [
        { className: 'IV A', department: 'CSE', subjects: cseIVASubjects },
        { className: 'IV B', department: 'CSE', subjects: cseIVASubjects.slice(0, 2) }
      ]
    });
    console.log('Seed: Faculty Profile created.');

    // Historical Attendance
    const dates = ['2026-08-19', '2026-08-20'];
    for (const date of dates) {
      for (let period = 1; period <= 8; period++) {
        const subject = cseIVASubjects[(period - 1) % cseIVASubjects.length];
        await Attendance.create({
          date, className: 'IV A', department: 'CSE', period,
          subject, student: Gowtham._id, status: 'Present', markedBy: Faculty._id
        });
        await Attendance.create({
          date, className: 'IV A', department: 'CSE', period,
          subject, student: Karthik._id,
          status: period <= 2 ? 'Absent' : 'Present', markedBy: Faculty._id
        });
      }
    }
    console.log('Seed: Historical attendance seeded.');

    console.log('\n================================================================');
    console.log('  Seed completed! Use these to test the system:');
    console.log('================================================================');
    console.log('  Role         | Enter Your ID   | Password');
    console.log('  -------------|-----------------|------------------');
    console.log('  Student      | 810020104001    | CSE S@2026');
    console.log('  Student (IT) | 810020110001    | IT S@2026');
    console.log('  Faculty      | FAC-CSE-001     | CSE F@2026');
    console.log('  Admin        | ADM-001         | CSE A@2026');
    console.log('  Institution  | INST-001        | AVC i@2026');
    console.log('================================================================');
    console.log('  PASSWORD FORMAT:');
    console.log('  Student     → {DEPT} S@2026  (e.g. CSE S@2026)');
    console.log('  Faculty     → {DEPT} F@2026  (e.g. CSE F@2026)');
    console.log('  Admin       → {DEPT} A@2026  (e.g. CSE A@2026)');
    console.log('  Institution → AVC i@2026');
    console.log('================================================================\n');
    process.exit(0);
  } catch (error) {
    console.error('Seed error:', error);
    process.exit(1);
  }
};

seedDB();

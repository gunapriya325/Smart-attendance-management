// User Interface
export interface User {
  _id: string;
  name: string;
  email: string;
  role: 'student' | 'faculty' | 'admin' | 'institution';
  department: string;
  registerNumberOrStaffId: string;
  idCardUrl?: string;
  token?: string;
  createdAt?: string;
}

// Student Profile Interface
export interface StudentProfile {
  _id: string;
  user: string | User;
  year: 1 | 2 | 3 | 4;
  section: 'A' | 'B';
  overallAttendance: number;
}

// Faculty Profile Interface
export interface FacultyProfile {
  _id: string;
  user: string | User;
  assignedClasses: AssignedClass[];
}

// Assigned Class Interface
export interface AssignedClass {
  className: string;   // e.g. "IV A"
  department: string;  // e.g. "CSE"
}

// Attendance Record Interface
export interface AttendanceRecord {
  _id?: string;
  date: string;                   // YYYY-MM-DD
  className: string;
  department: string;
  period: number;                 // 1 to 8
  student: string | User;
  status: AttendanceStatus;
  markedBy: string | User;
  markedAt?: string;
  isLab?: boolean;
}

export type AttendanceStatus =
  | 'Present'
  | 'Absent'
  | 'OD'
  | 'LeaveInformed'
  | 'LeaveNotInformed';

// Attendance Grid Row (for Faculty Dashboard)
export interface AttendanceGridRow {
  studentId: string;
  name: string;
  registerNumber: string;
  periods: string[];              // 8-element array of status strings
}

// Leave Request Interface
export interface LeaveRequest {
  _id: string;
  student: string | User;
  date: string;
  reason: string;
  leaveType: 'Medical' | 'Personal' | 'OD';
  documentUrl?: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  reviewedBy?: string | User;
  reviewedAt?: string;
  createdAt?: string;
}

// OD Request Interface
export interface ODRequest {
  _id: string;
  student: string | User;
  date: string;
  reason: string;
  documentUrl: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  reviewedBy?: string | User;
  reviewedAt?: string;
  createdAt?: string;
}

// Audit Log Interface
export interface AuditLog {
  _id: string;
  timestamp: string;
  date: string;
  className: string;
  period: number;
  student: Partial<User>;
  oldStatus: string;
  newStatus: string;
  modifiedBy: Partial<User>;
  reason: string;
}

// Department Statistics (for Institution Dashboard)
export interface DepartmentStat {
  department: string;
  studentCount: number;
  averageAttendance: number;
}

// Class Statistics (for Institution Dashboard)
export interface ClassStats {
  className: string;
  department: string;
  overallClassPercentage: number;
  totalStudents: number;
  dailySummary: {
    presentCount: number;
    absentCount: number;
    informedLeaveCount: number;
    notInformedLeaveCount: number;
  };
  students: Array<{
    _id: string;
    name: string;
    registerNumber: string;
    overallAttendance: number;
  }>;
  periodAbsentees: {
    [period: number]: Array<{
      name: string;
      registerNumber: string;
      status: string;
    }>;
  };
}

// Toast Notification Interface
export interface Toast {
  id: number;
  message: string;
  type: 'success' | 'error' | 'warning' | 'info';
  duration?: number;
}

// Period Timing Lock Interface
export interface PeriodTiming {
  start: string;  // HH:MM format
  end: string;    // HH:MM format
}

// Departments Enum
export const DEPARTMENTS = ['IT', 'CSE', 'AIDS', 'ECE', 'EEE', 'MECH', 'CIVIL', 'ICE', 'MBA', 'MCA'] as const;
export type Department = typeof DEPARTMENTS[number];

// Roles Enum
export const ROLES = ['student', 'faculty', 'admin', 'institution'] as const;
export type Role = typeof ROLES[number];

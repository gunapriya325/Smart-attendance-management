import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface AssignedClass {
  className: string;
  department: string;
}

export interface AttendanceStudentRow {
  studentId: string;
  name: string;
  registerNumber: string;
  periods: string[];
}

export interface AttendanceGridResponse {
  grid: AttendanceStudentRow[];
  locks: { [periodNum: number]: boolean };
  timings: { [periodNum: number]: { start: string; end: string } };
}

@Injectable({
  providedIn: 'root'
})
export class AttendanceService {
  private readonly API_URL = 'https://smart-attendance-management-zmbn.onrender.com/api/faculty';

  constructor(private http: HttpClient) {}

  // Fetch classes assigned to faculty
  getAssignedClasses(): Observable<AssignedClass[]> {
    return this.http.get<AssignedClass[]>(`${this.API_URL}/classes`);
  }

  // Fetch class attendance register grid
  getAttendanceGrid(date: string, className: string, department: string): Observable<AttendanceGridResponse> {
    return this.http.get<AttendanceGridResponse>(`${this.API_URL}/attendance`, {
      params: { date, className, department }
    });
  }

  // Save attendance marking for a period
  markAttendance(payload: {
    date: string;
    className: string;
    department: string;
    period: number;
    students: { studentId: string; status: string }[];
    isLab: boolean;
    bypassTimingLock: boolean;
  }): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${this.API_URL}/attendance`, payload);
  }

  // Fetch leaves in faculty's department
  getDepartmentLeaves(): Observable<any[]> {
    return this.http.get<any[]>(`${this.API_URL}/leaves`);
  }

  // Action leave request (Approve/Reject)
  actionLeaveRequest(id: string, status: 'Approved' | 'Rejected'): Observable<any> {
    return this.http.post<any>(`${this.API_URL}/leaves/${id}/status`, { status });
  }

  // Check absent student leave submission status
  checkAbsentStudentLeave(studentId: string, date: string): Observable<any> {
    return this.http.get<any>(`${this.API_URL}/absent-check/${studentId}/${date}`);
  }
}

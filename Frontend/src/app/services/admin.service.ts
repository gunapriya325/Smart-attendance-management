import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface AuditLog {
  _id: string;
  timestamp: string;
  date: string;
  className: string;
  period: number;
  student: { _id: string; name: string; registerNumberOrStaffId: string; department: string; };
  oldStatus: string;
  newStatus: string;
  modifiedBy: { _id: string; name: string; role: string; };
  reason: string;
}

export interface SubjectEntry { name: string; code: string; }

export interface FacultyAssignment {
  _id: string;
  name: string;
  staffId: string;
  assignedClasses: { className: string; department: string; subjects: SubjectEntry[] }[];
}

@Injectable({ providedIn: 'root' })
export class AdminService {
  private readonly API_URL = 'https://smart-attendance-management-zmbn.onrender.com/api/admin';
  private readonly REPORTS_URL = 'https://smart-attendance-management-zmbn.onrender.com/api/reports';

  constructor(private http: HttpClient) {}

  getDashboardStats(): Observable<any> {
    return this.http.get<any>(`${this.API_URL}/dashboard`);
  }

  // ── OD Requests ──────────────────────────────────────────────
  getODRequests(): Observable<any[]> {
    return this.http.get<any[]>(`${this.API_URL}/od-requests`);
  }

  actionODRequest(id: string, status: 'Approved' | 'Rejected'): Observable<any> {
    return this.http.post<any>(`${this.API_URL}/od-requests/${id}/action`, { status });
  }

  // ── Attendance Override (by Register Number) ──────────────────
  editAttendance(payload: {
    date: string; className: string; department: string;
    period: number; registerNumber: string; newStatus: string; reason: string;
  }): Observable<any> {
    return this.http.put<any>(`${this.API_URL}/attendance/edit`, payload);
  }

  // ── Audit Logs ────────────────────────────────────────────────
  getAuditLogs(): Observable<AuditLog[]> {
    return this.http.get<AuditLog[]>(`${this.API_URL}/audit-logs`);
  }

  // ── Subjects Management ───────────────────────────────────────
  getSubjects(): Observable<any[]> {
    return this.http.get<any[]>(`${this.API_URL}/subjects`);
  }

  saveSubjects(payload: { className: string; semester: number; subjects: SubjectEntry[] }): Observable<any> {
    return this.http.post<any>(`${this.API_URL}/subjects`, payload);
  }

  // ── Faculty Assignment ────────────────────────────────────────
  getFacultyList(): Observable<FacultyAssignment[]> {
    return this.http.get<FacultyAssignment[]>(`${this.API_URL}/faculty-list`);
  }

  assignFaculty(payload: { facultyId: string; className: string; subjects: SubjectEntry[] }): Observable<any> {
    return this.http.post<any>(`${this.API_URL}/faculty-assign`, payload);
  }

  removeFacultyAssignment(payload: { facultyId: string; className: string }): Observable<any> {
    return this.http.delete<any>(`${this.API_URL}/faculty-assign`, { body: payload });
  }

  // ── Reports ───────────────────────────────────────────────────
  /** Get report data (all students or below 75%) */
  getReportData(className: string, department: string, filter: 'all' | 'below75'): Observable<any[]> {
    return this.http.get<any[]>(`${this.API_URL}/reports`, {
      params: { className, department, filter }
    });
  }

  /** Download report blob from general reports endpoint */
  downloadReport(className: string, department: string, format: 'excel' | 'pdf' | 'csv'): Observable<Blob> {
    return this.http.get(`${this.REPORTS_URL}/download`, {
      params: { className, department, format },
      responseType: 'blob'
    });
  }
}

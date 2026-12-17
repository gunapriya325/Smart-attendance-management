import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface SubjectWiseStat {
  code: string;
  total: number;
  present: number;
  percentage: number;
}

export interface StudentDashboardResponse {
  name: string;
  department: string;
  year: number;
  section: string;
  semester: number;
  registerNumber: string;
  idCardUrl: string;
  stats: {
    overall: number;
    present: number;
    absent: number;
    od: number;
    leaveInformed: number;
    total: number;
    subjectWise: Record<string, SubjectWiseStat>;
    monthly: Record<string, number>;
  };
  subjects: { name: string; code: string }[];
  todayAttendance: string[];
  notifications: {
    id: number;
    title: string;
    message: string;
    type: 'success' | 'info' | 'warning' | 'danger';
    date: Date;
  }[];
}

@Injectable({ providedIn: 'root' })
export class StudentService {
  private readonly API = 'https://smart-attendance-management-zmbn.onrender.com/api/student';

  constructor(private http: HttpClient) {}

  getDashboard(): Observable<StudentDashboardResponse> {
    return this.http.get<StudentDashboardResponse>(`${this.API}/dashboard`);
  }

  submitLeave(formData: FormData): Observable<any> {
    return this.http.post<any>(`${this.API}/leave`, formData);
  }

  getLeaves(): Observable<any[]> {
    return this.http.get<any[]>(`${this.API}/leaves`);
  }

  submitOD(formData: FormData): Observable<any> {
    return this.http.post<any>(`${this.API}/od`, formData);
  }

  getODs(): Observable<any[]> {
    return this.http.get<any[]>(`${this.API}/ods`);
  }
}

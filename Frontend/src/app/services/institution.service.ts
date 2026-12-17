import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class InstitutionService {
  private readonly API_URL = 'https://smart-attendance-management-zmbn.onrender.com/api/institution';
  private readonly REPORTS_URL = 'https://smart-attendance-management-zmbn.onrender.com/api/reports';

  constructor(private http: HttpClient) {}

  // Get college-wide overview stats
  getDashboardStats(): Observable<any> {
    return this.http.get<any>(`${this.API_URL}/dashboard`);
  }

  // Get list of classes inside a department
  getDepartmentClasses(department: string): Observable<string[]> {
    return this.http.get<string[]>(`${this.API_URL}/departments/${department}/classes`);
  }

  // Get specific class analytics details
  getClassStats(className: string, department: string): Observable<any> {
    return this.http.get<any>(`${this.API_URL}/classes/${className}/stats`, {
      params: { department }
    });
  }

  // Download Report from backend as a Blob
  downloadReport(className: string, department: string, format: 'excel' | 'pdf' | 'csv'): Observable<Blob> {
    return this.http.get(`${this.REPORTS_URL}/download`, {
      params: { className, department, format },
      responseType: 'blob'
    });
  }
}

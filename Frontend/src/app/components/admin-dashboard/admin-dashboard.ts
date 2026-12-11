import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../services/auth.service';
import { AdminService } from '../../services/admin.service';
import { NotificationService } from '../../services/notification.service';
import { NavbarComponent } from '../navbar/navbar';

type AdminTab = 'dashboard' | 'od' | 'override' | 'audit' | 'subjects' | 'faculty-assign' | 'downloads';

interface SubjectEntry { name: string; code: string; }

@Component({
  selector: 'app-admin-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule, NavbarComponent],
  templateUrl: './admin-dashboard.html',
  styleUrl: './admin-dashboard.css'
})
export class AdminDashboardComponent implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly adminSvc = inject(AdminService);
  private readonly notification = inject(NotificationService);

  activeTab = signal<AdminTab>('dashboard');
  sidebarOpen = signal(false);

  adminName = '';
  department = '';
  dashboardStats = signal<any>(null);

  // OD
  odRequests = signal<any[]>([]);

  // Override by register number
  override = {
    date: new Date().toISOString().split('T')[0],
    className: 'IV A',
    department: '',
    period: 1,
    registerNumber: '',
    newStatus: 'Present',
    reason: ''
  };
  overrideResult = signal<any>(null);
  isOverriding = signal(false);

  // Audit
  auditLogs = signal<any[]>([]);

  // Subjects
  subjectClassName = 'IV A';
  subjectSemester = 7;
  subjects: SubjectEntry[] = [{ name: '', code: '' }];
  savedSubjectDocs = signal<any[]>([]);
  isSavingSubjects = signal(false);

  // Faculty Assign
  facultyList = signal<any[]>([]);
  selectedFacultyId = '';
  assignClassName = 'IV A';
  assignSubjects: SubjectEntry[] = [{ name: '', code: '' }];
  isAssigning = signal(false);

  // Downloads
  downloadClass = 'IV A';
  downloadFilter: 'all' | 'below75' = 'all';
  downloadFormat: 'excel' | 'pdf' | 'csv' = 'excel';
  downloadReport = signal<any[]>([]);
  isDownloading = signal(false);
  reportLoaded = signal(false);

  classesList = ['I A', 'I B', 'II A', 'II B', 'III A', 'III B', 'IV A', 'IV B'];
  statusOptions = ['Present', 'Absent', 'OD', 'LeaveInformed', 'LeaveNotInformed'];

  ngOnInit(): void {
    const user = this.auth.currentUser();
    if (user) {
      this.adminName = user.name;
      this.department = user.department;
      this.override.department = user.department;
    }
    this.loadDashboard();
  }

  toggleSidebar(): void { this.sidebarOpen.update(v => !v); }

  switchTab(tab: AdminTab): void {
    this.activeTab.set(tab);
    if (tab === 'od') this.loadOD();
    if (tab === 'audit') this.loadAudit();
    if (tab === 'subjects') this.loadSubjects();
    if (tab === 'faculty-assign') this.loadFacultyList();
  }

  // ── Dashboard ───────────────────────────────────────────────
  loadDashboard(): void {
    this.adminSvc.getDashboardStats().subscribe({
      next: (data) => this.dashboardStats.set(data),
      error: () => {}
    });
  }

  // ── OD Requests (Admin can also approve) ───────────────────
  loadOD(): void {
    this.adminSvc.getODRequests().subscribe({
      next: (data) => this.odRequests.set(data),
      error: () => this.notification.error('Failed to load OD requests')
    });
  }

  actionOD(id: string, status: 'Approved' | 'Rejected'): void {
    this.adminSvc.actionODRequest(id, status).subscribe({
      next: () => {
        this.notification.success(`OD request ${status.toLowerCase()}`);
        this.loadOD();
      },
      error: (err) => this.notification.error(err.error?.message || 'Action failed')
    });
  }

  // ── Attendance Override by Register Number ──────────────────
  submitOverride(): void {
    if (!this.override.registerNumber.trim() || !this.override.reason) {
      this.notification.warning('Register Number and reason are required');
      return;
    }
    this.isOverriding.set(true);
    this.overrideResult.set(null);
    this.adminSvc.editAttendance({
      date: this.override.date,
      className: this.override.className,
      department: this.department,
      period: this.override.period,
      registerNumber: this.override.registerNumber.trim(),
      newStatus: this.override.newStatus,
      reason: this.override.reason
    }).subscribe({
      next: (res) => {
        this.isOverriding.set(false);
        this.overrideResult.set(res);
        this.notification.success(`Attendance updated for ${res.studentName}`);
      },
      error: (err) => {
        this.isOverriding.set(false);
        this.notification.error(err.error?.message || 'Override failed');
      }
    });
  }

  // ── Audit Logs ──────────────────────────────────────────────
  loadAudit(): void {
    this.adminSvc.getAuditLogs().subscribe({
      next: (data) => this.auditLogs.set(data),
      error: () => {}
    });
  }

  // ── Subjects Management ─────────────────────────────────────
  loadSubjects(): void {
    this.adminSvc.getSubjects().subscribe({
      next: (data) => {
        this.savedSubjectDocs.set(data);
        const existing = data.find((d: any) => d.className === this.subjectClassName);
        if (existing) {
          this.subjects = [...existing.subjects];
          this.subjectSemester = existing.semester;
        }
      },
      error: () => {}
    });
  }

  onSubjectClassChange(): void {
    const existing = this.savedSubjectDocs().find(d => d.className === this.subjectClassName);
    if (existing) {
      this.subjects = [...existing.subjects];
      this.subjectSemester = existing.semester;
    } else {
      this.subjects = [{ name: '', code: '' }];
    }
  }

  addSubject(): void { this.subjects.push({ name: '', code: '' }); }
  removeSubject(i: number): void { if (this.subjects.length > 1) this.subjects.splice(i, 1); }

  saveSubjects(): void {
    const valid = this.subjects.filter(s => s.name.trim() && s.code.trim());
    if (valid.length === 0) { this.notification.warning('Add at least one subject'); return; }
    this.isSavingSubjects.set(true);
    this.adminSvc.saveSubjects({
      className: this.subjectClassName,
      semester: this.subjectSemester,
      subjects: valid
    }).subscribe({
      next: () => {
        this.isSavingSubjects.set(false);
        this.notification.success('Subjects saved successfully!');
        this.loadSubjects();
      },
      error: () => {
        this.isSavingSubjects.set(false);
        this.notification.error('Failed to save subjects');
      }
    });
  }

  // ── Faculty Assign ──────────────────────────────────────────
  loadFacultyList(): void {
    this.adminSvc.getFacultyList().subscribe({
      next: (data) => {
        this.facultyList.set(data);
        if (data.length > 0 && !this.selectedFacultyId) this.selectedFacultyId = data[0]._id;
      },
      error: () => {}
    });
  }

  addAssignSubject(): void { this.assignSubjects.push({ name: '', code: '' }); }
  removeAssignSubject(i: number): void { if (this.assignSubjects.length > 1) this.assignSubjects.splice(i, 1); }

  assignFaculty(): void {
    if (!this.selectedFacultyId || !this.assignClassName) {
      this.notification.warning('Select faculty and class');
      return;
    }
    const validSubs = this.assignSubjects.filter(s => s.name.trim() && s.code.trim());
    this.isAssigning.set(true);
    this.adminSvc.assignFaculty({
      facultyId: this.selectedFacultyId,
      className: this.assignClassName,
      subjects: validSubs
    }).subscribe({
      next: () => {
        this.isAssigning.set(false);
        this.notification.success('Faculty assigned successfully!');
        this.loadFacultyList();
      },
      error: (err) => {
        this.isAssigning.set(false);
        this.notification.error(err.error?.message || 'Assignment failed');
      }
    });
  }

  removeFacultyAssign(facultyId: string, className: string): void {
    this.adminSvc.removeFacultyAssignment({ facultyId, className }).subscribe({
      next: () => {
        this.notification.success('Assignment removed');
        this.loadFacultyList();
      },
      error: () => this.notification.error('Failed to remove assignment')
    });
  }

  // ── Downloads ───────────────────────────────────────────────
  previewReport(): void {
    this.isDownloading.set(true);
    this.reportLoaded.set(false);
    this.adminSvc.getReportData(this.downloadClass, this.department, this.downloadFilter).subscribe({
      next: (data) => {
        this.isDownloading.set(false);
        this.downloadReport.set(data);
        this.reportLoaded.set(true);
      },
      error: () => {
        this.isDownloading.set(false);
        this.notification.error('Failed to load report');
      }
    });
  }

  downloadReportFile(): void {
    this.adminSvc.downloadReport(this.downloadClass, this.department, this.downloadFormat).subscribe({
      next: (blob) => {
        const ext = this.downloadFormat === 'excel' ? 'xlsx' : this.downloadFormat;
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `report_${this.downloadClass.replace(' ', '_')}_${this.downloadFilter}.${ext}`;
        a.click();
        URL.revokeObjectURL(a.href);
        this.notification.success('Report downloaded!');
      },
      error: () => this.notification.error('Download failed')
    });
  }

  /** Safe helper: used in template to avoid arrow functions */
  getSubjectNames(subjects: SubjectEntry[] | undefined): string {
    if (!subjects || subjects.length === 0) return 'No subjects';
    return subjects.map(s => s.name).join(', ');
  }

  logout(): void { this.auth.logout(); }
}

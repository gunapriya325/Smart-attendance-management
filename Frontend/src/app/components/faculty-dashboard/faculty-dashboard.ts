import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../services/auth.service';
import { NotificationService } from '../../services/notification.service';
import { NavbarComponent } from '../navbar/navbar';
import { HttpClient } from '@angular/common/http';

interface SubjectEntry { name: string; code: string; }
interface AssignedClass { className: string; department: string; subjects: SubjectEntry[]; }

@Component({
  selector: 'app-faculty-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule, NavbarComponent],
  templateUrl: './faculty-dashboard.html',
  styleUrl: './faculty-dashboard.css'
})
export class FacultyDashboardComponent implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly notification = inject(NotificationService);
  private readonly http = inject(HttpClient);

  readonly API = 'https://smart-attendance-management-zmbn.onrender.com/api/faculty';

  activeTab = signal<'dashboard' | 'register' | 'leaves' | 'report' | 'profile'>('dashboard');
  sidebarOpen = signal(false);

  // User info
  facultyName = '';
  staffId = '';
  department = '';
  idCardUrl = '';

  // Dashboard - assigned classes
  assignedClasses = signal<AssignedClass[]>([]);

  // ── Attendance Register ────────────────────────────────────
  selectedClass = '';
  selectedDate = new Date().toISOString().split('T')[0];
  attendanceGrid = signal<any[]>([]);
  periodSubjects: Record<number, SubjectEntry> = {};
  availableSubjects = signal<SubjectEntry[]>([]);
  isMarkingLoading = signal(false);

  /** 'regular' = P1–P8 | 'lab' = double consecutive periods */
  periodMode: 'regular' | 'lab' = 'regular';
  periods = [1, 2, 3, 4, 5, 6, 7, 8];

  // Leave management & Informed popup
  leaveRequests = signal<any[]>([]);
  showLeaveModal = signal(false);
  selectedLeaveInfo = signal<any>(null);

  // ── Download Report ─────────────────────────────────────────
  reportClass = '';
  reportSubject = '';
  reportSubjectsList = signal<SubjectEntry[]>([]);
  reportFormat: 'excel' | 'pdf' | 'csv' = 'excel';
  reportData = signal<any[]>([]);
  isReportLoading = signal(false);
  reportLoaded = signal(false);

  classesList = ['I A', 'I B', 'II A', 'II B', 'III A', 'III B', 'IV A', 'IV B'];

  ngOnInit(): void {
    const user = this.authService.currentUser();
    if (user) {
      this.facultyName = user.name;
      this.staffId = user.registerNumberOrStaffId;
      this.department = user.department;
      this.idCardUrl = user.idCardUrl || '';
    }
    this.loadAssignedClasses();
  }

  toggleSidebar(): void { this.sidebarOpen.update(v => !v); }

  switchTab(tab: 'dashboard' | 'register' | 'leaves' | 'report' | 'profile'): void {
    this.activeTab.set(tab);
    if (tab === 'leaves') this.loadLeaves();
    if (tab === 'report') {
      if (!this.reportClass && this.assignedClasses().length > 0) {
        this.reportClass = this.assignedClasses()[0].className;
      }
      if (this.reportClass) this.onReportClassChange();
    }
  }

  // ── Dashboard ─────────────────────────────────────────────

  loadAssignedClasses(): void {
    this.http.get<AssignedClass[]>(`${this.API}/classes`).subscribe({
      next: (data) => {
        this.assignedClasses.set(data);
        if (data.length > 0) {
          this.selectedClass = data[0].className;
          this.reportClass = data[0].className;
          this.loadSubjectsForClass(this.selectedClass);
          this.onReportClassChange();
        }
      },
      error: () => {}
    });
  }

  // ── Register ──────────────────────────────────────────────

  loadSubjectsForClass(className: string): void {
    this.http.get<SubjectEntry[]>(`${this.API}/subjects/${encodeURIComponent(className)}`).subscribe({
      next: (subs) => {
        this.availableSubjects.set(subs);
        // Default every period to first subject (only if not yet set)
        if (subs.length > 0) {
          for (let p = 1; p <= 8; p++) {
            if (!this.periodSubjects[p]) this.periodSubjects[p] = subs[0];
          }
        }
      },
      error: () => this.availableSubjects.set([])
    });
  }

  onClassChange(): void {
    this.loadSubjectsForClass(this.selectedClass);
    this.attendanceGrid.set([]);
    this.periodSubjects = {};
  }

  loadAttendanceGrid(): void {
    if (!this.selectedClass || !this.selectedDate) {
      this.notification.warning('Select a class and date first');
      return;
    }
    this.http.get<any>(`${this.API}/attendance`, {
      params: { date: this.selectedDate, className: this.selectedClass, department: this.department }
    }).subscribe({
      next: (res) => {
        // Default ALL statuses to Present
        const grid = (res.grid || []).map((s: any) => ({
          ...s,
          periods: Array(8).fill('Present').map((def, i) =>
            s.periods?.[i] || def
          )
        }));
        this.attendanceGrid.set(grid);
      },
      error: () => this.notification.error('Failed to load attendance grid')
    });
  }

  /** Click a cell to toggle Present ↔ Absent */
  togglePeriodStatus(studentIdx: number, period: number): void {
    const grid = this.attendanceGrid().map(s => ({ ...s, periods: [...s.periods] }));
    if (!grid[studentIdx]) return;
    const cur = grid[studentIdx].periods[period - 1];
    grid[studentIdx].periods[period - 1] = cur === 'Present' ? 'Absent' : 'Present';
    this.attendanceGrid.set(grid);
  }

  /** Check if student informed leave on this date */
  checkInformedLeave(student: any, period: number): void {
    if (!student || !student.studentId) {
      this.notification.info('Leave Not Informed');
      return;
    }
    this.http.get<any>(`${this.API}/absent-check/${student.studentId}/${this.selectedDate}`).subscribe({
      next: (res) => {
        if (res && res.informed && res.leaveDetails) {
          this.selectedLeaveInfo.set(res.leaveDetails);
          this.showLeaveModal.set(true);
        } else {
          this.notification.info('Leave Not Informed');
        }
      },
      error: () => {
        this.notification.info('Leave Not Informed');
      }
    });
  }

  closeLeaveModal(): void {
    this.showLeaveModal.set(false);
    this.selectedLeaveInfo.set(null);
  }

  /** Save attendance for ALL 8 periods at once */
  saveAllAttendance(): void {
    const grid = this.attendanceGrid();
    if (grid.length === 0) { this.notification.warning('Load the attendance grid first'); return; }

    this.isMarkingLoading.set(true);
    const payloads = this.periods.map(p => {
      const subject = this.periodSubjects[p] || (this.availableSubjects()[0] ?? { name: '', code: '' });
      return {
        date: this.selectedDate, className: this.selectedClass,
        department: this.department, period: p, subject,
        isLab: this.periodMode === 'lab', bypassTimingLock: true,
        students: grid.map(s => ({ studentId: s.studentId, status: s.periods[p - 1] }))
      };
    });

    const saveNext = (idx: number) => {
      if (idx >= payloads.length) {
        this.isMarkingLoading.set(false);
        this.notification.success('✅ Attendance saved for all periods!');
        return;
      }
      this.http.post(`${this.API}/attendance`, payloads[idx]).subscribe({
        next: () => saveNext(idx + 1),
        error: (err) => {
          this.isMarkingLoading.set(false);
          this.notification.error(err.error?.message || `Failed at Period ${idx + 1}`);
        }
      });
    };
    saveNext(0);
  }

  compareSubs(a: SubjectEntry, b: SubjectEntry): boolean {
    if (!a || !b) return false;
    return a.code === b.code;
  }

  // ── Leaves ────────────────────────────────────────────────

  loadLeaves(): void {
    this.http.get<any[]>(`${this.API}/leaves`).subscribe({
      next: (data) => this.leaveRequests.set(data),
      error: () => {}
    });
  }

  actionLeave(id: string, status: 'Approved' | 'Rejected'): void {
    this.http.post(`${this.API}/leaves/${id}/status`, { status }).subscribe({
      next: () => { this.notification.success(`Leave ${status.toLowerCase()}`); this.loadLeaves(); },
      error: () => this.notification.error('Action failed')
    });
  }

  // ── Report ────────────────────────────────────────────────

  onReportClassChange(): void {
    if (!this.reportClass) return;
    this.http.get<SubjectEntry[]>(`${this.API}/subjects/${encodeURIComponent(this.reportClass)}`).subscribe({
      next: (subs) => {
        this.reportSubjectsList.set(subs);
        if (subs.length > 0) {
          this.reportSubject = subs[0].code;
        } else {
          this.reportSubject = '';
        }
        this.reportLoaded.set(false);
        this.reportData.set([]);
      },
      error: () => {
        this.reportSubjectsList.set([]);
        this.reportSubject = '';
      }
    });
  }

  loadReport(): void {
    if (!this.reportClass) { this.notification.warning('Select a class'); return; }
    if (!this.reportSubject && this.reportSubjectsList().length > 0) {
      this.reportSubject = this.reportSubjectsList()[0].code;
    }
    this.isReportLoading.set(true);
    this.reportLoaded.set(false);
    this.http.get<any>(`${this.API}/report/${encodeURIComponent(this.reportClass)}`, {
      params: {
        department: this.department,
        subjectCode: this.reportSubject
      }
    }).subscribe({
      next: (res) => {
        this.isReportLoading.set(false);
        this.reportData.set(res.students || []);
        this.reportLoaded.set(true);
      },
      error: () => { this.isReportLoading.set(false); this.notification.error('Failed to load report'); }
    });
  }

  downloadReport(): void {
    if (!this.reportClass) { this.notification.warning('Select a class'); return; }
    const url = `${this.API}/report/${encodeURIComponent(this.reportClass)}?department=${this.department}&format=${this.reportFormat}&subjectCode=${encodeURIComponent(this.reportSubject)}`;
    this.http.get(url, { responseType: 'blob' }).subscribe({
      next: (blob) => {
        const ext = this.reportFormat === 'excel' ? 'xlsx' : this.reportFormat;
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        const selSubName = this.reportSubjectsList().find(s => s.code === this.reportSubject)?.name || 'Subject';
        a.download = `attendance_${this.reportClass.replace(/\s+/g, '_')}_${selSubName.replace(/\s+/g, '_')}.${ext}`;
        a.click();
        URL.revokeObjectURL(a.href);
        this.notification.success('Report downloaded!');
      },
      error: () => this.notification.error('Download failed')
    });
  }

  openIdCard(): void {
    if (this.idCardUrl) window.open(`https://smart-attendance-management-zmbn.onrender.com${this.idCardUrl}`, '_blank');
    else this.notification.warning('No ID card found');
  }

  logout(): void { this.authService.logout(); }
}


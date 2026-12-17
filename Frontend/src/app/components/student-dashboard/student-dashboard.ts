import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../services/auth.service';
import { StudentService, StudentDashboardResponse } from '../../services/student.service';
import { NotificationService } from '../../services/notification.service';
import { NavbarComponent } from '../navbar/navbar';

@Component({
  selector: 'app-student-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule, NavbarComponent],
  templateUrl: './student-dashboard.html',
  styleUrl: './student-dashboard.css'
})
export class StudentDashboardComponent implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly studentService = inject(StudentService);
  private readonly notification = inject(NotificationService);

  activeTab = signal<'dashboard' | 'attendance' | 'leave' | 'history' | 'profile'>('dashboard');
  sidebarOpen = signal(false);
  dashboardData = signal<StudentDashboardResponse | null>(null);
  leaveHistory = signal<any[]>([]);

  // Profile
  studentName = '';
  studentEmail = '';
  registerNumber = '';
  idCardUrl = '';

  // Leave form
  leaveDate = new Date().toISOString().split('T')[0];
  leaveType = 'Personal';
  leaveReason = '';
  selectedDoc: File | null = null;
  isSubmitting = signal(false);

  ngOnInit(): void {
    const user = this.authService.currentUser();
    if (user) {
      this.studentName = user.name;
      this.registerNumber = user.registerNumberOrStaffId;
      this.idCardUrl = user.idCardUrl || '';
    }
    this.loadDashboard();
    this.loadLeaveHistory();
  }

  loadDashboard(): void {
    this.studentService.getDashboard().subscribe({
      next: (data) => {
        this.dashboardData.set(data);
        this.idCardUrl = data.idCardUrl || this.idCardUrl;
      },
      error: () => this.notification.error('Failed to load dashboard data')
    });
  }

  loadLeaveHistory(): void {
    this.studentService.getLeaves().subscribe({
      next: (data) => this.leaveHistory.set(data),
      error: () => {}
    });
  }

  switchTab(tab: 'dashboard' | 'attendance' | 'leave' | 'history' | 'profile'): void {
    this.activeTab.set(tab);
    if (tab === 'history') this.loadLeaveHistory();
  }

  toggleSidebar(): void {
    this.sidebarOpen.update(v => !v);
  }

  onFileSelected(event: Event): void {
    const target = event.target as HTMLInputElement;
    this.selectedDoc = target.files?.[0] ?? null;
  }

  openIdCard(): void {
    if (this.idCardUrl) {
      window.open(`https://smart-attendance-management-zmbn.onrender.com${this.idCardUrl}`, '_blank');
    } else {
      this.notification.warning('No ID card found for your profile');
    }
  }

  submitLeave(): void {
    if (!this.leaveDate || !this.leaveReason) {
      this.notification.warning('Date and reason are required');
      return;
    }
    this.isSubmitting.set(true);
    const fd = new FormData();
    fd.append('date', this.leaveDate);
    fd.append('leaveType', this.leaveType);
    fd.append('reason', this.leaveReason);
    if (this.selectedDoc) fd.append('document', this.selectedDoc);

    this.studentService.submitLeave(fd).subscribe({
      next: () => {
        this.isSubmitting.set(false);
        this.notification.success('Leave application submitted!');
        this.leaveReason = '';
        this.selectedDoc = null;
        this.switchTab('history');
      },
      error: (err) => {
        this.isSubmitting.set(false);
        this.notification.error(err.error?.message || 'Failed to submit leave');
      }
    });
  }

  getNotifClass(type: string): string {
    switch (type) {
      case 'success': return 'notif-success';
      case 'warning': return 'notif-warning';
      case 'danger':  return 'notif-danger';
      default:        return 'notif-info';
    }
  }

  subjectKeys(): string[] {
    return Object.keys(this.dashboardData()?.stats?.subjectWise ?? {});
  }

  monthlyKeys(): string[] {
    return Object.keys(this.dashboardData()?.stats?.monthly ?? {});
  }

  getSubjectData(key: string): any {
    return (this.dashboardData()?.stats?.subjectWise as any)?.[key];
  }

  logout(): void {
    this.authService.logout();
  }
}

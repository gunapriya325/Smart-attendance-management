import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../services/auth.service';
import { InstitutionService } from '../../services/institution.service';
import { NotificationService } from '../../services/notification.service';
import { NavbarComponent } from '../navbar/navbar';

@Component({
  selector: 'app-institution-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule, NavbarComponent],
  templateUrl: './institution-dashboard.html',
  styleUrl: './institution-dashboard.css'
})
export class InstitutionDashboardComponent implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly institutionService = inject(InstitutionService);
  private readonly notification = inject(NotificationService);

  // Active state: overview vs specific department
  activeView = signal<'overview' | 'department'>('overview');
  selectedDept = signal<string>('CSE');

  // College-wide Stats
  collegeAverage = signal<number>(85);
  departmentsStats = signal<any[]>([]);

  // Selected Department Details
  classesList = signal<string[]>([]);
  selectedClass = signal<string>('');
  classStats = signal<any | null>(null);

  // Download state
  isDownloading = signal<boolean>(false);

  // Sidebar & Navbar
  sidebarOpen = signal(false);
  institutionName = '';

  // Absentees modal
  showAbsenteesModal = signal(false);
  absenteesModalData = signal<any[]>([]);
  absenteesModalTitle = '';

  departments = ['IT', 'CSE', 'AIDS', 'ECE', 'EEE', 'MECH', 'CIVIL', 'ICE', 'MBA', 'MCA'];

  ngOnInit(): void {
    this.fetchOverview();
  }

  fetchOverview(): void {
    this.activeView.set('overview');
    this.institutionService.getDashboardStats().subscribe({
      next: (data) => {
        this.collegeAverage.set(data.collegeAverage);
        this.departmentsStats.set(data.departments);
      },
      error: () => this.notification.error('Failed to load college stats')
    });
  }

  selectDepartment(dept: string): void {
    this.selectedDept.set(dept);
    this.activeView.set('department');
    this.classStats.set(null); // reset class details

    this.institutionService.getDepartmentClasses(dept).subscribe({
      next: (classes) => {
        this.classesList.set(classes);
        if (classes.length > 0) {
          this.loadClassStats(classes[0]);
        } else {
          this.selectedClass.set('');
        }
      },
      error: () => this.notification.error(`Failed to load classes for ${dept}`)
    });
  }

  loadClassStats(className: string): void {
    this.selectedClass.set(className);
    this.institutionService.getClassStats(className, this.selectedDept()).subscribe({
      next: (stats) => {
        this.classStats.set(stats);
      },
      error: () => this.notification.error(`Failed to load stats for class ${className}`)
    });
  }

  // Download Report
  triggerDownload(format: 'excel' | 'pdf' | 'csv'): void {
    if (!this.selectedClass()) return;
    this.isDownloading.set(true);

    this.institutionService.downloadReport(
      this.selectedClass(),
      this.selectedDept(),
      format
    ).subscribe({
      next: (blob) => {
        this.isDownloading.set(false);
        const fileExt = format === 'excel' ? 'xlsx' : format;
        const blobUrl = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = blobUrl;
        a.download = `attendance_report_${this.selectedClass().replace(/\s+/g, '_')}.${fileExt}`;
        document.body.appendChild(a);
        a.click();
        
        window.URL.revokeObjectURL(blobUrl);
        document.body.removeChild(a);
        this.notification.success(`Report downloaded in ${format.toUpperCase()} successfully!`);
      },
      error: () => {
        this.isDownloading.set(false);
        this.notification.error('Failed to generate report download');
      }
    });
  }

  toggleSidebar(): void { this.sidebarOpen.update(v => !v); }

  openAbsenteesModal(absentees: any[], title: string): void {
    this.absenteesModalData.set(absentees);
    this.absenteesModalTitle = title;
    this.showAbsenteesModal.set(true);
  }

  closeAbsenteesModal(): void {
    this.showAbsenteesModal.set(false);
  }

  logout(): void {
    this.authService.logout();
    this.notification.success('Logged out successfully');
  }
}

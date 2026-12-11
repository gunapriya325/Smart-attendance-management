import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { AuthService } from '../../services/auth.service';
import { NotificationService } from '../../services/notification.service';

@Component({
  selector: 'app-signup',
  standalone: true,
  imports: [FormsModule, CommonModule, RouterLink],
  templateUrl: './signup.html',
  styleUrl: './signup.css'
})
export class SignupComponent {
  private readonly authService = inject(AuthService);
  private readonly notification = inject(NotificationService);
  private readonly router = inject(Router);

  // Form Fields
  name = '';
  role = 'student';
  department = 'CSE';
  registerNumberOrStaffId = '';
  year = '1';
  section = 'A';
  selectedFile: File | null = null;
  isLoading = signal(false);

  // Field-level errors
  errors: Record<string, string> = {};

  // ID availability check
  idCheckLoading = false;
  idAvailable: boolean | null = null;

  roles = [
    { value: 'student',     label: 'Student' },
    { value: 'faculty',     label: 'Faculty' },
    { value: 'admin',       label: 'Admin' },
    { value: 'institution', label: 'Institution Desk' }
  ];

  departments = ['IT', 'CSE', 'AIDS', 'ECE', 'EEE', 'MECH', 'CIVIL', 'ICE', 'MBA', 'MCA'];
  sections   = ['A', 'B', 'C', 'D'];

  get showDepartment(): boolean {
    return this.role !== 'institution';
  }

  get showStudentFields(): boolean {
    return this.role === 'student';
  }

  get showIdCard(): boolean {
    return this.role === 'student' || this.role === 'faculty';
  }

  // ── Validators ────────────────────────────────────────────────

  validateName(): void {
    const v = this.name.trim();
    if (!v) { this.errors['name'] = 'Full name is required'; return; }
    if (/\d/.test(v)) { this.errors['name'] = 'Name should not contain numbers'; return; }
    if (v.length < 2) { this.errors['name'] = 'Name must be at least 2 characters'; return; }
    delete this.errors['name'];
  }

  validateRole(): void {
    if (!this.role) { this.errors['role'] = 'Please select a role'; return; }
    delete this.errors['role'];
  }

  validateDepartment(): void {
    if (this.role !== 'institution' && !this.department) {
      this.errors['department'] = 'Department is required';
      return;
    }
    delete this.errors['department'];
  }

  validateId(): void {
    const v = this.registerNumberOrStaffId.trim();
    if (!v) { this.errors['id'] = 'ID is required'; return; }

    if (this.role === 'student') {
      // Student register numbers are purely numeric — department pattern varies
      if (!/^\d+$/.test(v)) {
        this.errors['id'] = 'Student Register Number must contain digits only (no letters or spaces)';
        return;
      }
      // No length restriction — register number length varies by batch/dept
    } else if (this.role === 'faculty') {
      if (/^\d+$/.test(v)) {
        this.errors['id'] = 'Staff ID should not be numbers only (e.g. FAC-CSE-001)';
        return;
      }
    } else if (this.role === 'admin') {
      if (/^\d+$/.test(v)) {
        this.errors['id'] = 'Admin ID should not be numbers only (e.g. ADM-001)';
        return;
      }
    }

    // Clear format errors and check uniqueness against exact complete ID
    delete this.errors['id'];
    this.checkIdUniqueness(v);
  }

  private _idCheckTimer: any = null;

  checkIdUniqueness(id: string): void {
    // Debounce: wait 600ms after user stops typing before calling API
    clearTimeout(this._idCheckTimer);
    this.idAvailable = null;
    this.idCheckLoading = false;

    this._idCheckTimer = setTimeout(() => {
      this.idCheckLoading = true;
      this.authService.checkIdAvailability(id).subscribe({
        next: (res) => {
          this.idCheckLoading = false;
          this.idAvailable = !res.taken;
          if (res.taken) {
            // Show error only if the EXACT complete ID is already registered
            this.errors['id'] = `Register Number "${id}" is already registered. Please verify your number.`;
          } else {
            delete this.errors['id'];
          }
        },
        error: () => {
          // Network error — don't block signup, just clear loading
          this.idCheckLoading = false;
          this.idAvailable = null;
        }
      });
    }, 600);
  }

  validateYear(): void {
    if (this.role !== 'student') { delete this.errors['year']; return; }
    const y = parseInt(this.year);
    if (!y || y < 1 || y > 4) { this.errors['year'] = 'Year must be between 1 and 4'; return; }
    delete this.errors['year'];
  }

  validateSection(): void {
    if (this.role !== 'student') { delete this.errors['section']; return; }
    if (!this.section) { this.errors['section'] = 'Section is required'; return; }
    if (/\d/.test(this.section)) { this.errors['section'] = 'Section should be a letter (A, B, C, D)'; return; }
    delete this.errors['section'];
  }

  onFileSelected(event: Event): void {
    const target = event.target as HTMLInputElement;
    const file = target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        this.errors['file'] = 'File size must be less than 5MB';
        this.selectedFile = null;
        return;
      }
      this.selectedFile = file;
      delete this.errors['file'];
    }
  }

  hasErrors(): boolean {
    return Object.keys(this.errors).length > 0;
  }

  onSubmit(): void {
    // Run all validators
    this.validateName();
    this.validateRole();
    this.validateDepartment();
    this.validateId();
    if (this.role === 'student') { this.validateYear(); this.validateSection(); }

    if (this.showIdCard && !this.selectedFile) {
      this.errors['file'] = 'College ID Card upload is required';
    }

    if (this.hasErrors()) {
      this.notification.warning('Please fix the errors before submitting');
      return;
    }

    this.isLoading.set(true);
    const formData = new FormData();
    formData.append('name', this.name.trim());
    formData.append('role', this.role);
    if (this.role !== 'institution') formData.append('department', this.department);
    formData.append('registerNumberOrStaffId', this.registerNumberOrStaffId.trim());
    if (this.role === 'student') {
      formData.append('year', this.year);
      formData.append('section', this.section);
    }
    if (this.selectedFile) formData.append('idCard', this.selectedFile);

    this.authService.signup(formData).subscribe({
      next: (user) => {
        this.isLoading.set(false);
        this.notification.success('Account created successfully!');

        if (user.role === 'student' && user.needsDetails) {
          this.router.navigate(['/student-details']);
        } else {
          switch (user.role) {
            case 'faculty':     this.router.navigate(['/faculty']); break;
            case 'admin':       this.router.navigate(['/admin']); break;
            case 'institution': this.router.navigate(['/institution']); break;
            default:            this.router.navigate(['/login']);
          }
        }
      },
      error: (err) => {
        this.isLoading.set(false);
        const msg = err.error?.message || 'Registration failed. Please try again.';
        if (err.error?.field === 'registerNumberOrStaffId') {
          this.errors['id'] = msg;
        } else {
          this.notification.error(msg);
        }
      }
    });
  }
}

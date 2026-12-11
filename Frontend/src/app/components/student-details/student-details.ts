import { Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { AuthService } from '../../services/auth.service';
import { NotificationService } from '../../services/notification.service';

interface SubjectEntry { name: string; code: string; }

@Component({
  selector: 'app-student-details',
  standalone: true,
  imports: [FormsModule, CommonModule],
  templateUrl: './student-details.html',
  styleUrl: './student-details.css'
})
export class StudentDetailsComponent {
  private readonly auth = inject(AuthService);
  private readonly notification = inject(NotificationService);
  private readonly router = inject(Router);

  year = '1';
  section = 'A';
  semester = '1';
  subjects: SubjectEntry[] = [{ name: '', code: '' }];
  isLoading = signal(false);
  errors: Record<string, string> = {};

  sections = ['A', 'B', 'C', 'D'];

  get semesterOptions(): number[] {
    const y = parseInt(this.year);
    if (y === 1) return [1, 2];
    if (y === 2) return [3, 4];
    if (y === 3) return [5, 6];
    return [7, 8];
  }

  onYearChange(): void {
    this.semester = String(this.semesterOptions[0]);
  }

  addSubject(): void {
    this.subjects.push({ name: '', code: '' });
  }

  removeSubject(i: number): void {
    if (this.subjects.length > 1) this.subjects.splice(i, 1);
  }

  validateSubject(i: number): void {
    const sub = this.subjects[i];
    if (!sub.name.trim()) {
      this.errors[`sub_name_${i}`] = 'Subject name is required';
    } else if (/^\d+$/.test(sub.name.trim())) {
      this.errors[`sub_name_${i}`] = 'Subject name should not be numbers only';
    } else {
      delete this.errors[`sub_name_${i}`];
    }

    if (!sub.code.trim()) {
      this.errors[`sub_code_${i}`] = 'Subject code is required';
    } else if (/^[a-zA-Z]+$/.test(sub.code.trim())) {
      this.errors[`sub_code_${i}`] = 'Subject code should include numbers (e.g. CS6551)';
    } else {
      delete this.errors[`sub_code_${i}`];
    }
  }

  hasErrors(): boolean {
    return Object.keys(this.errors).some(k => this.errors[k]);
  }

  onSubmit(): void {
    this.subjects.forEach((_, i) => this.validateSubject(i));

    const validSubjects = this.subjects.filter(s => s.name.trim() && s.code.trim());
    if (validSubjects.length === 0) {
      this.notification.warning('Please add at least one subject with name and code');
      return;
    }

    if (this.hasErrors()) {
      this.notification.warning('Please fix the errors before submitting');
      return;
    }

    this.isLoading.set(true);

    this.auth.saveStudentDetails({
      year: parseInt(this.year),
      section: this.section,
      semester: parseInt(this.semester),
      subjects: validSubjects
    }).subscribe({
      next: () => {
        this.isLoading.set(false);
        this.notification.success('Academic details saved! Welcome to your dashboard.');
        this.router.navigate(['/student']);
      },
      error: (err) => {
        this.isLoading.set(false);
        this.notification.error(err.error?.message || 'Failed to save details. Please try again.');
      }
    });
  }

  logout(): void {
    this.auth.logout();
  }
}

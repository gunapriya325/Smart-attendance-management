import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { AuthService } from '../../services/auth.service';
import { NotificationService } from '../../services/notification.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [FormsModule, CommonModule, RouterLink],
  templateUrl: './login.html',
  styleUrl: './login.css'
})
export class LoginComponent {
  private readonly authService = inject(AuthService);
  private readonly notification = inject(NotificationService);
  private readonly router = inject(Router);

  registerId = '';
  password = '';
  showPassword = false;
  isLoading = signal(false);

  // Field errors
  idError = '';
  passwordError = '';

  validateId(): void {
    this.idError = this.registerId.trim() ? '' : 'Please enter your Register Number or Staff ID';
  }

  validatePassword(): void {
    this.passwordError = this.password ? '' : 'Please enter your department password';
  }

  togglePassword(): void {
    this.showPassword = !this.showPassword;
  }

  onSubmit(): void {
    this.validateId();
    this.validatePassword();
    if (this.idError || this.passwordError) return;

    this.isLoading.set(true);

    this.authService.login({ registerId: this.registerId.trim(), password: this.password }).subscribe({
      next: (user) => {
        this.isLoading.set(false);
        this.notification.success(`Welcome back, ${user.name}!`);

        // Redirect
        if (user.role === 'student' && user.needsDetails) {
          this.router.navigate(['/student-details']);
        } else {
          switch (user.role) {
            case 'student':     this.router.navigate(['/student']); break;
            case 'faculty':     this.router.navigate(['/faculty']); break;
            case 'admin':       this.router.navigate(['/admin']); break;
            case 'institution': this.router.navigate(['/institution']); break;
            default:            this.router.navigate(['/home']);
          }
        }
      },
      error: (err) => {
        this.isLoading.set(false);
        this.notification.error(err.error?.message || 'Login failed. Please check your ID and password.');
      }
    });
  }
}

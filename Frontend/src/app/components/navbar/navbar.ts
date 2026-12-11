import { Component, Input, Output, EventEmitter, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { ThemeService } from '../../services/theme.service';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './navbar.html',
  styleUrl: './navbar.css'
})
export class NavbarComponent {
  @Input() title = 'Dashboard';
  @Input() showHamburger = true;
  @Output() toggleSidebar = new EventEmitter<void>();

  readonly auth = inject(AuthService);
  readonly theme = inject(ThemeService);
  readonly router = inject(Router);

  onHamburger(): void {
    this.toggleSidebar.emit();
  }

  onToggleTheme(): void {
    this.theme.toggleTheme();
  }

  logout(): void {
    this.auth.logout();
  }

  get userName(): string {
    return this.auth.currentUser()?.name ?? '';
  }

  get userRole(): string {
    return this.auth.currentUser()?.role ?? '';
  }

  get isLoggedIn(): boolean {
    return this.auth.isLoggedIn();
  }
}

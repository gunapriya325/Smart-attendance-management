import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';

export const roleGuard = (allowedRoles: string[]): CanActivateFn => {
  return () => {
    const authService = inject(AuthService);
    const router = inject(Router);

    if (authService.isLoggedIn()) {
      const role = authService.getRole();
      if (role && allowedRoles.includes(role)) {
        return true;
      }

      // Authenticated but wrong role → redirect to correct dashboard
      if (role) {
        router.navigate([`/${role === 'institution' ? 'institution' : role}`]);
        return false;
      }
    }

    // Not logged in → go to login
    router.navigate(['/login']);
    return false;
  };
};

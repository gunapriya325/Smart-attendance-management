import { Routes } from '@angular/router';
import { roleGuard } from './guards/role.guard';

export const routes: Routes = [
  {
    path: '',
    redirectTo: 'home',
    pathMatch: 'full'
  },
  {
    path: 'home',
    loadComponent: () => import('./components/home/home').then(m => m.HomeComponent)
  },
  {
    path: 'login',
    loadComponent: () => import('./components/login/login').then(m => m.LoginComponent)
  },
  {
    path: 'signup',
    loadComponent: () => import('./components/signup/signup').then(m => m.SignupComponent)
  },
  {
    path: 'student-details',
    loadComponent: () => import('./components/student-details/student-details').then(m => m.StudentDetailsComponent),
    canActivate: [roleGuard(['student'])]
  },
  {
    path: 'student',
    loadComponent: () => import('./components/student-dashboard/student-dashboard').then(m => m.StudentDashboardComponent),
    canActivate: [roleGuard(['student'])]
  },
  {
    path: 'faculty',
    loadComponent: () => import('./components/faculty-dashboard/faculty-dashboard').then(m => m.FacultyDashboardComponent),
    canActivate: [roleGuard(['faculty'])]
  },
  {
    path: 'admin',
    loadComponent: () => import('./components/admin-dashboard/admin-dashboard').then(m => m.AdminDashboardComponent),
    canActivate: [roleGuard(['admin'])]
  },
  {
    path: 'institution',
    loadComponent: () => import('./components/institution-dashboard/institution-dashboard').then(m => m.InstitutionDashboardComponent),
    canActivate: [roleGuard(['institution'])]
  },
  {
    path: '**',
    loadComponent: () => import('./components/not-found/not-found').then(m => m.NotFoundComponent)
  }
];

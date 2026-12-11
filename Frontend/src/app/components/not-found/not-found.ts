import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-not-found',
  standalone: true,
  imports: [RouterLink],
  template: `
    <div style="min-height:100vh; display:flex; flex-direction:column; align-items:center; justify-content:center; background:var(--bg-primary); text-align:center; padding:2rem;">
      <svg viewBox="0 0 200 200" width="180" height="180" style="margin-bottom:2rem;">
        <circle cx="100" cy="100" r="90" fill="rgba(59,130,246,0.06)" stroke="rgba(59,130,246,0.15)" stroke-width="2"/>
        <text x="100" y="115" font-size="72" font-weight="900" text-anchor="middle" fill="var(--primary-light)" font-family="sans-serif">404</text>
      </svg>
      <h1 style="font-size:2rem; font-weight:800; color:var(--primary); margin-bottom:0.75rem;">Page Not Found</h1>
      <p style="color:var(--text-muted); margin-bottom:2rem; font-size:1.1rem;">The page you are looking for does not exist or has been moved.</p>
      <a routerLink="/home" 
         style="padding:0.85rem 2rem; background:var(--primary); color:white; border-radius:10px; text-decoration:none; font-weight:700; transition:background 0.2s;">
        Return to Home
      </a>
    </div>
  `
})
export class NotFoundComponent {}

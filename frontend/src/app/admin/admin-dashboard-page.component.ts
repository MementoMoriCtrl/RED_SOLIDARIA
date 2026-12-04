import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { DecimalPipe } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AuthenticatedProfile, SessionAuthService } from '../auth/session-auth.service';
import { AppShellComponent } from '../shared/app-shell.component';
import { DashboardApiService } from './dashboard-api.service';
import { AdminDashboardAnalyticsComponent } from './admin-dashboard-analytics.component';
import { AdminDashboardOperationsComponent } from './admin-dashboard-operations.component';
import { DashboardResponse } from './dashboard.model';

@Component({
  selector: 'app-admin-dashboard-page',
  standalone: true,
  imports: [AdminDashboardAnalyticsComponent, AdminDashboardOperationsComponent, DecimalPipe, RouterLink, AppShellComponent],
  templateUrl: './admin-dashboard-page.component.html',
  styleUrl: './admin-dashboard-page.component.css',
})
export class AdminDashboardPageComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(SessionAuthService);
  private readonly router = inject(Router);
  private readonly dashboardApi = inject(DashboardApiService);

  readonly profile = this.auth.profile;
  get canRegisterDonation(): boolean { return this.auth.hasPermission('DONACION_REGISTRAR'); }

  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly dashboard = signal<DashboardResponse | null>(null);
  private dashboardRequestActive = false;

  ngOnInit(): void {
    this.http.get<AuthenticatedProfile>('/api/auth/me').subscribe({
      next: (profile) => {
        this.auth.markAuthenticated(profile);
        if (!this.auth.hasPermission('ADMIN_MAESTRO') && !this.auth.hasPermission('DASHBOARD_CONSULTAR')) {
          this.error.set('Tu cuenta no tiene permiso para acceder al dashboard.');
          this.loading.set(false);
          void this.router.navigateByUrl('/acceso-organizaciones');
          return;
        }
        this.loadDashboard();
      },
      error: (response: HttpErrorResponse) => {
        if (response.status === 401) {
          this.auth.rejectCredentials();
          void this.router.navigateByUrl('/acceso-organizaciones');
        } else if (response.status === 403) {
          this.auth.markForbidden();
          this.error.set('Tu cuenta no tiene permiso para acceder al panel administrativo.');
        } else {
          this.error.set(response.status === 0
            ? 'No se pudo conectar con el servidor. Verifica tu conexión e inténtalo de nuevo.'
            : 'No se pudo verificar tu acceso al panel. Inténtalo de nuevo.');
        }
        this.loading.set(false);
      },
    });
  }

  loadDashboard(): void {
    if (this.dashboardRequestActive) return;
    this.dashboardRequestActive = true;
    this.loading.set(true);
    this.error.set(null);
    this.dashboardApi.getDashboard().subscribe({
      next: (dashboard) => {
        this.dashboard.set(dashboard);
        this.dashboardRequestActive = false;
        this.loading.set(false);
      },
      error: (response: HttpErrorResponse) => {
        this.dashboardRequestActive = false;
        this.loading.set(false);
        if (response.status === 401) {
          this.auth.rejectCredentials();
          void this.router.navigateByUrl('/acceso-organizaciones');
        } else if (response.status === 403) {
          this.auth.markForbidden();
          this.error.set('Tu cuenta no tiene permiso para consultar el dashboard administrativo.');
        } else {
          this.error.set(response.status === 0
            ? 'No se pudo conectar con el servidor. Verifica tu conexión e inténtalo de nuevo.'
            : 'No se pudo cargar la información del dashboard. Inténtalo de nuevo.');
        }
      },
    });
  }

}

import { Component, Input, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { SessionAuthService } from '../auth/session-auth.service';

@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './app-shell.component.html',
  styleUrl: './app-shell.component.css',
})
export class AppShellComponent {
  private readonly auth = inject(SessionAuthService);
  private readonly router = inject(Router);

  get isAuthenticated(): boolean { return this.auth.state() === 'authenticated'; }

  cerrarSesion(): void {
    this.auth.logout().subscribe({
      next: () => void this.router.navigateByUrl('/acceso-organizaciones', { replaceUrl: true }),
      error: () => { this.logoutError = 'No se pudo completar el cierre de sesión o renovar la protección de seguridad.'; },
    });
  }
  logoutError: string | null = null;

  @Input() breadcrumb = '';
  @Input() footerText = 'Red Solidaria';

  get showAdminLink(): boolean {
    return this.auth.hasPermission('ADMIN_MAESTRO');
  }

  get showDashboardLink(): boolean { return this.auth.hasPermission('ADMIN_MAESTRO')
    || this.auth.profile()?.rolCodigo !== 'ENCARGADO_EMERGENCIA' && this.auth.hasPermission('DASHBOARD_CONSULTAR'); }
  private get hasEmergencyScope(): boolean { return this.auth.hasPermission('ADMIN_MAESTRO') || this.auth.hasOperationalEmergencyAccess(); }
  get showEmergencyLink(): boolean { return this.auth.hasPermission('ADMIN_MAESTRO')
    || this.hasEmergencyScope && this.auth.hasPermission('EMERGENCIA_GESTIONAR'); }
  get showDonationOperationsLink(): boolean { return this.hasEmergencyScope
    && (this.auth.hasPermission('ADMIN_MAESTRO') || this.auth.hasPermission('DONACION_CONSULTAR')); }
  get showLogisticsLink(): boolean { return this.showEmergencyLink; }
  get showReportsLink(): boolean { return this.auth.hasPermission('ADMIN_MAESTRO')
    || this.hasEmergencyScope && this.auth.hasPermission('REPORTE_ENTREGAS_CONSULTAR'); }

  get showResourceLink(): boolean {
    return this.auth.hasPermission('ADMIN_MAESTRO') || this.auth.hasPermission('RECURSO_CONSULTAR');
  }
  get showDonationRegistrationLink(): boolean { return this.hasEmergencyScope && this.auth.hasPermission('DONACION_REGISTRAR'); }
}

import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { map } from 'rxjs';
import { SessionAuthService } from './session-auth.service';

function guard(permission?: string, alternatives: string[] = []): ReturnType<CanActivateFn> {
  const auth = inject(SessionAuthService);
  const router = inject(Router);
  return auth.restore().pipe(map(() => {
    const master = auth.hasPermission('ADMIN_MAESTRO');
    const emergencyScopedPermission = permission === 'EMERGENCIA_GESTIONAR'
      || permission === 'REPORTE_ENTREGAS_CONSULTAR' || permission === 'DONACION_REGISTRAR';
    const managerDashboardDenied = permission === 'DASHBOARD_CONSULTAR'
      && auth.profile()?.rolCodigo === 'ENCARGADO_EMERGENCIA' && !master;
    const hasEmergencyScope = master || auth.hasOperationalEmergencyAccess();
    return auth.state() === 'authenticated' && (!permission || auth.hasPermission(permission)
      || alternatives.some(item => auth.hasPermission(item))) && (!emergencyScopedPermission || hasEmergencyScope)
      && !managerDashboardDenied
      ? true : router.createUrlTree(['/acceso-organizaciones']);
  }));
}
export const authenticatedGuard: CanActivateFn = () => guard();
export const administratorGuard: CanActivateFn = () => guard('ADMIN_MAESTRO');
export const donationRegistrationGuard: CanActivateFn = () => guard('DONACION_REGISTRAR');
export const emergencyOperationsGuard: CanActivateFn = () => guard('EMERGENCIA_GESTIONAR', ['ADMIN_MAESTRO']);
export const dashboardGuard: CanActivateFn = () => guard('DASHBOARD_CONSULTAR', ['ADMIN_MAESTRO']);
export const reportGuard: CanActivateFn = () => guard('REPORTE_ENTREGAS_CONSULTAR', ['ADMIN_MAESTRO']);

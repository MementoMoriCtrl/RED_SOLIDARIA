import { Routes } from '@angular/router';
import { administratorGuard, authenticatedGuard, dashboardGuard, donationRegistrationGuard, emergencyOperationsGuard, reportGuard } from './auth/auth.guards';

export const routes: Routes = [
  { path: 'admin/reportes', canActivate: [reportGuard],
    loadComponent: () => import('./reports/reports-page.component').then(module => module.ReportsPageComponent) },
  { path: 'admin/roles', canActivate: [administratorGuard],
    loadComponent: () => import('./admin/role-management-page.component').then(module => module.RoleManagementPageComponent) },
  { path: 'admin/usuarios', canActivate: [administratorGuard],
    loadComponent: () => import('./admin/user-management-page.component').then(module => module.UserManagementPageComponent) },
  { path: 'admin/logistica', canActivate: [emergencyOperationsGuard],
    loadComponent: () => import('./logistics/logistics-page.component').then(module => module.LogisticsPageComponent) },
  {
    path: 'donaciones/registro', canActivate: [donationRegistrationGuard],
    data: { donationPage: 'registration' },
    loadComponent: () => import('./donations/donation-registration-page.component').then(module => module.DonationRegistrationPageComponent),
  },
  {
    path: 'admin/catalogos-donaciones', canActivate: [administratorGuard],
    data: { donationPage: 'catalogs' },
    loadComponent: () => import('./donations/donation-registration-page.component').then(module => module.DonationRegistrationPageComponent),
  },
  {
    path: 'acceso-organizaciones',
    loadComponent: () => import('./auth/organization-login-page.component')
      .then((module) => module.OrganizationLoginPageComponent),
  },
  {
    path: 'admin',
    canActivate: [dashboardGuard],
    loadComponent: () => import('./admin/admin-dashboard-page.component')
      .then((module) => module.AdminDashboardPageComponent),
  },
  {
    path: 'admin/donaciones',
    canActivate: [emergencyOperationsGuard],
    loadComponent: () => import('./donations/donation-administration-page.component')
      .then((module) => module.DonationAdministrationPageComponent),
  },
  {
    path: 'admin/donaciones/:id',
    canActivate: [emergencyOperationsGuard],
    loadComponent: () => import('./donations/donation-administration-detail-page.component')
      .then((module) => module.DonationAdministrationDetailPageComponent),
  },
  {
    path: 'admin/auditoria',
    canActivate: [administratorGuard],
    loadComponent: () => import('./audit/audit-page.component')
      .then((module) => module.AuditPageComponent),
  },
  {
    path: 'admin/emergencias',
    canActivate: [emergencyOperationsGuard],
    loadComponent: () => import('./emergencies/emergency-management-page.component')
      .then((module) => module.EmergencyManagementPageComponent),
  },
  {
    path: 'admin/emergencias/:id/zonas/:zoneId/necesidades',
    canActivate: [emergencyOperationsGuard],
    loadComponent: () => import('./needs/need-management-page.component')
      .then((module) => module.NeedManagementPageComponent),
  },
  {
    path: 'recursos',
    canActivate: [authenticatedGuard],
    loadComponent: () => import('./resources/resource-management-page.component')
      .then((module) => module.ResourceManagementPageComponent),
  },
  {
    path: 'trazabilidad',
    loadComponent: () => import('./donations/donation-trace-page.component')
      .then((module) => module.DonationTracePageComponent),
  },
  { path: '', pathMatch: 'full', redirectTo: 'trazabilidad' },
  { path: '**', redirectTo: 'trazabilidad' },
];

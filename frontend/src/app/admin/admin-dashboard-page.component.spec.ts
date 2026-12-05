import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { routes } from '../app.routes';
import { sessionInterceptor } from '../auth/session.interceptor';
import { SessionAuthService } from '../auth/session-auth.service';
import { AdminDashboardPageComponent } from './admin-dashboard-page.component';

const profile = { nombre: 'Ana', apellido: 'Admin', correo: 'admin@example.test', rolCodigo: 'ADMINISTRADOR',
  rolNombre: 'Administrador', permisos: ['ADMIN_MAESTRO', 'ACCESO_ADMINISTRAR', 'DONACION_REGISTRAR', 'DASHBOARD_CONSULTAR'] };
const dashboard = {
  general: { emergencies: 8, needs: 4, donations: 3, transfers: 1, deliveries: 1 },
  emergencies: { total: 8, byState: [
    { state: 'ACTIVA', count: 5 }, { state: 'CERRADA', count: 2 }, { state: 'ESTADO_NUEVO', count: 1 },
  ] }, zones: { total: 0, byEmergency: [] },
  needs: { total: 4, pending: 2, completed: 1, cancelled: 1, byPriority: [],
    required: [
      { resource: 'Agua', unit: 'L', quantity: 100 }, { resource: 'Alimentos', unit: 'kg', quantity: 40 },
      { resource: 'Mantas', unit: 'unidad', quantity: 12 },
    ],
    delivered: [
      { resource: 'Agua', unit: 'L', quantity: 25 }, { resource: 'Alimentos', unit: 'kg', quantity: 20 },
      { resource: 'Recurso sin correspondencia', unit: 'caja', quantity: 6 },
    ] },
  donations: { total: 3, registered: 2, collectionReceived: 1, inTransit: 1, populationDelivered: 1 },
  inventory: {
    collection: [
      { centerId: 1, center: 'Acopio Norte', resource: 'Agua', unit: 'L', grossReceived: 100, movedOut: 20, historicalReserved: 10, available: 70 },
      { centerId: 2, center: 'Acopio Sur', resource: 'Agua', unit: 'L', grossReceived: 50, movedOut: 5, historicalReserved: 0, available: 45 },
    ],
    distribution: [{ centerId: 7, center: 'Distribución Centro', resource: 'Agua', unit: 'L', grossReceived: 15, inTransit: 10 }],
    allocations: [
      { resource: 'Agua', unit: 'L', historical: true, assigned: 8, delivered: 5, reserved: 3 },
      { resource: 'Agua', unit: 'L', historical: false, assigned: 12, delivered: 7, reserved: 5 },
    ],
  },
  transfers: { total: 1, inTransit: 1, received: 0, quantities: [{ resource: 'Agua', unit: 'L', quantity: 10 }] },
  deliveries: { operations: 2, operationsWithAssignment: 2, operationsWithDelivery: 1, assigned: 20, delivered: 12,
    donationsWithPopulationEvent: 1, quantities: [{ resource: 'Agua', unit: 'L', quantity: 12 }] },
};

describe('AdminDashboardPageComponent', () => {
  let fixture: ComponentFixture<AdminDashboardPageComponent>;
  let http: HttpTestingController;
  let auth: SessionAuthService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminDashboardPageComponent],
      providers: [provideRouter(routes), provideHttpClient(withInterceptors([sessionInterceptor])), provideHttpClientTesting()],
    }).compileComponents();
    fixture = TestBed.createComponent(AdminDashboardPageComponent);
    http = TestBed.inject(HttpTestingController);
    auth = TestBed.inject(SessionAuthService);
    auth.markAuthenticated(profile);
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  async function authorize(): Promise<void> {
    http.expectOne('/api/auth/me').flush(profile);
    await fixture.whenStable();
    fixture.detectChanges();
  }
  async function respondDashboard(payload: object = dashboard): Promise<void> {
    http.expectOne('/api/admin/dashboard').flush(payload);
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.componentInstance.loading()).toBe(false);
    expect(fixture.componentInstance.dashboard()).not.toBeNull();
  }

  it('shows the loading state then displays real KPI and secondary values', async () => {
    expect(fixture.nativeElement.textContent).toContain('Cargando el dashboard');
    await authorize();
    expect(fixture.nativeElement.textContent).toContain('Cargando el dashboard');
    await respondDashboard();
    expect(fixture.nativeElement.querySelector('#page-title').textContent.trim()).toBe('Bienvenido, Administrador');
    expect(fixture.nativeElement.querySelector('#page-title').textContent).not.toContain('Ana');
    expect(fixture.nativeElement.textContent).toContain('Emergencias');
    expect(fixture.nativeElement.textContent).toContain('Recepción confirmada en acopio');
    expect(fixture.nativeElement.textContent).toContain('Con entrega registrada a la población');
    expect(fixture.nativeElement.querySelector('.kpi-red strong').textContent).toBe('1');
    expect(fixture.nativeElement.querySelector('.detail-card dd').textContent).toBe('2');
    expect(fixture.componentInstance.loading()).toBe(false);
  });

  it('labels the current REGISTRADA count as pending physical verification without changing totals', async () => {
    await authorize();
    await respondDashboard();

    const cards = Array.from(fixture.nativeElement.querySelectorAll('.detail-card') as NodeListOf<HTMLElement>);
    const donationsCard = cards.find(card => card.querySelector('h3')?.textContent?.trim() === 'Donaciones');
    const rows = Array.from(donationsCard?.querySelectorAll('dl > div') as NodeListOf<HTMLElement> ?? []);
    const metrics = new Map(rows.map(row => [row.querySelector('dt')?.textContent?.trim(), row.querySelector('dd')?.textContent?.trim()]));

    expect(metrics.get('Pendientes de verificación física')).toBe('2');
    expect(metrics.get('Recepción confirmada en acopio')).toBe('1');
    expect(metrics.get('Con traslado en curso')).toBe('1');
    expect(metrics.get('Con entrega registrada a la población')).toBe('1');
    expect(metrics.has('Registradas')).toBe(false);
    expect(fixture.nativeElement.querySelector('.kpi-green strong').textContent.trim()).toBe('3');
  });

  it('retries a failed dashboard request and does not turn its error into zero values', async () => {
    await authorize();
    http.expectOne('/api/admin/dashboard').flush({}, { status: 500, statusText: 'Server Error' });
    await fixture.whenStable();
    fixture.detectChanges();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('No se pudo cargar la información');
    expect(fixture.nativeElement.querySelector('.kpi-grid')).toBeNull();
    fixture.nativeElement.querySelector('.dashboard-error button').click();
    http.expectOne('/api/admin/dashboard').flush(dashboard);
    await fixture.whenStable();
    fixture.detectChanges();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.kpi-purple strong').textContent).toBe('4');
  });

  it('renders every emergency state, including an unrecognized state, in the donut and legend', async () => {
    await authorize();
    await respondDashboard();
    expect(fixture.nativeElement.querySelectorAll('.donut-segment').length).toBe(3);
    const legend = Array.from(fixture.nativeElement.querySelectorAll('.donut-legend li')) as HTMLLIElement[];
    const legendText = legend.map(item => item.textContent ?? '').join(' ');
    expect(legendText).toContain('ACTIVA');
    expect(legendText).toContain('CERRADA');
    expect(legendText).toContain('ESTADO_NUEVO');
    expect(fixture.nativeElement.querySelector('.donut-total strong').textContent).toBe('8');
    expect(fixture.nativeElement.querySelector('.donut-chart').getAttribute('aria-label')).toContain('8 emergencias');
  });

  it('shows a clear empty emergency breakdown without hiding the reported total', async () => {
    await authorize();
    const empty = { ...dashboard, emergencies: { total: 0, byState: [] } };
    http.expectOne('/api/admin/dashboard').flush(empty);
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('.donut-segment').length).toBe(0);
    expect(fixture.nativeElement.querySelector('.donut-total strong').textContent).toBe('0');
    expect(fixture.nativeElement.textContent).toContain('No hay desglose de emergencias por estado');
  });

  it('groups need bars by resource and unit, shows inferred zero delivery and preserves unmatched data', async () => {
    await authorize();
    await respondDashboard();
    expect(fixture.nativeElement.querySelectorAll('.unit-chart-group').length).toBe(4);
    expect(fixture.nativeElement.textContent).toContain('0 unidad');
    expect(fixture.nativeElement.textContent).toContain('Sin cantidad requerida válida');
    expect(fixture.nativeElement.textContent).toContain('MantasRequerido12 unidadEntregado0 unidad');
    const groupLabels = Array.from(fixture.nativeElement.querySelectorAll('.unit-chart-group h4') as NodeListOf<Element>).map(node => node.textContent);
    expect(groupLabels).toContain('Unidad: L');
    expect(groupLabels).toContain('Unidad: kg');
    expect(groupLabels).toContain('Unidad: unidad');
  });

  it('normalizes each need against its own required quantity, independently of other resources', async () => {
    await authorize();
    const scaledDashboard = {
      ...dashboard,
      needs: {
        ...dashboard.needs,
        required: [
          { resource: 'Agua potable embotellada', unit: 'UND', quantity: 680 },
          { resource: 'Suero de rehidratación oral', unit: 'UND', quantity: 200 },
          { resource: 'Kit de alimentos no perecibles', unit: 'KIT', quantity: 300 },
          { resource: 'Kit de higiene personal', unit: 'KIT', quantity: 150 },
        ],
        delivered: [
          { resource: 'Agua potable embotellada', unit: 'UND', quantity: 680 },
          { resource: 'Suero de rehidratación oral', unit: 'UND', quantity: 200 },
          { resource: 'Kit de alimentos no perecibles', unit: 'KIT', quantity: 50 },
          { resource: 'Kit de higiene personal', unit: 'KIT', quantity: 50 },
        ],
      },
    };
    await respondDashboard(scaledDashboard);

    const rowFor = (resource: string): HTMLElement => Array.from(fixture.nativeElement.querySelectorAll('.need-bar-row') as NodeListOf<HTMLElement>)
      .find(row => row.querySelector('.need-resource')?.textContent?.trim() === resource) as HTMLElement;
    const width = (row: HTMLElement, selector: string): number => Number.parseFloat((row.querySelector(selector) as HTMLElement).style.width);
    expect(width(rowFor('Agua potable embotellada'), '.required-fill')).toBe(100);
    expect(width(rowFor('Agua potable embotellada'), '.delivered-fill')).toBe(100);
    expect(width(rowFor('Suero de rehidratación oral'), '.required-fill')).toBe(100);
    expect(width(rowFor('Suero de rehidratación oral'), '.delivered-fill')).toBe(100);
    expect(width(rowFor('Kit de alimentos no perecibles'), '.required-fill')).toBe(100);
    expect(width(rowFor('Kit de alimentos no perecibles'), '.delivered-fill')).toBeCloseTo(16.67, 1);
    expect(width(rowFor('Kit de higiene personal'), '.required-fill')).toBe(100);
    expect(width(rowFor('Kit de higiene personal'), '.delivered-fill')).toBeCloseTo(33.33, 1);
  });

  it('handles zero, missing and negative quantities and caps over-delivery without hiding real values', async () => {
    await authorize();
    const edgeCaseDashboard = {
      ...dashboard,
      needs: {
        ...dashboard.needs,
        required: [
          { resource: 'Sin cantidad', unit: 'UND', quantity: 0 },
          { resource: 'Sobreentrega', unit: 'UND', quantity: 10 },
          { resource: 'Cantidad nula', unit: 'UND', quantity: null },
          { resource: 'Cantidad omitida', unit: 'UND' },
          { resource: 'Cantidad negativa', unit: 'UND', quantity: -10 },
        ],
        delivered: [
          { resource: 'Sin cantidad', unit: 'UND', quantity: 2 },
          { resource: 'Sobreentrega', unit: 'UND', quantity: 15 },
          { resource: 'Cantidad nula', unit: 'UND', quantity: 4 },
          { resource: 'Cantidad omitida', unit: 'UND', quantity: null },
          { resource: 'Cantidad negativa', unit: 'UND', quantity: -5 },
        ],
      },
    };
    await respondDashboard(edgeCaseDashboard);

    const rowFor = (resource: string): HTMLElement => Array.from(fixture.nativeElement.querySelectorAll('.need-bar-row') as NodeListOf<HTMLElement>)
      .find(row => row.querySelector('.need-resource')?.textContent?.trim() === resource) as HTMLElement;
    const width = (row: HTMLElement, selector: string): number => Number.parseFloat((row.querySelector(selector) as HTMLElement).style.width);
    expect(width(rowFor('Sin cantidad'), '.required-fill')).toBe(0);
    expect(width(rowFor('Sin cantidad'), '.delivered-fill')).toBe(0);
    expect(width(rowFor('Sobreentrega'), '.required-fill')).toBe(100);
    expect(width(rowFor('Sobreentrega'), '.delivered-fill')).toBe(100);
    expect(rowFor('Sobreentrega').textContent).toContain('15 UND');
    expect(rowFor('Sobreentrega').textContent).toContain('Supera lo requerido');
    expect(width(rowFor('Cantidad nula'), '.delivered-fill')).toBe(0);
    expect(rowFor('Cantidad nula').textContent).toContain('Sin cantidad requerida válida');
    expect(rowFor('Cantidad omitida').textContent).toContain('Sin cantidad requerida válida');
    expect(rowFor('Cantidad omitida').textContent).toContain('Sin cantidad entregada registrada');
    expect(width(rowFor('Cantidad negativa'), '.required-fill')).toBe(0);
    expect(width(rowFor('Cantidad negativa'), '.delivered-fill')).toBe(0);
    expect(Array.from(fixture.nativeElement.querySelectorAll('.bar-fill') as NodeListOf<HTMLElement>).every(fill =>
      Number.parseFloat(fill.style.width) >= 0 && Number.parseFloat(fill.style.width) <= 100)).toBe(true);
  });

  it('keeps center inventory separate and does not invent distribution available stock', async () => {
    await authorize();
    await respondDashboard();
    const collection = fixture.nativeElement.querySelector('#collection-title').parentElement;
    expect(collection.textContent).toContain('Acopio Norte');
    expect(collection.textContent).toContain('Acopio Sur');
    const distribution = fixture.nativeElement.querySelector('#distribution-title').parentElement;
    expect(distribution.textContent).toContain('Recepción confirmada');
    expect(distribution.textContent).toContain('Cantidad en tránsito');
    expect(distribution.textContent).not.toContain('Disponible');
    const allocation = fixture.nativeElement.querySelector('#allocations-title').parentElement;
    expect(allocation.textContent).toContain('Origen histórico');
    expect(allocation.textContent).toContain('Origen nuevo');
    expect(allocation.textContent).toContain('no las vincula a un centro');
  });

  it('distinguishes transfer receipts, delivery operations, and population events', async () => {
    await authorize();
    await respondDashboard();
    const movementPanels = fixture.nativeElement.querySelectorAll('.movement-panel');
    expect(movementPanels.length).toBe(2);
    expect(movementPanels[0].textContent).toContain('En tránsito');
    expect(movementPanels[0].textContent).toContain('Recibidos en destino');
    expect(movementPanels[1].textContent).toContain('Operaciones con asignación');
    expect(movementPanels[1].textContent).toContain('Operaciones con entrega confirmada');
    expect(movementPanels[1].textContent).toContain('Donaciones con evento de entrega a población');
    expect(movementPanels[1].textContent).toContain('Cantidades entregadas por recurso y unidad');
  });

  it('includes responsive grid breakpoints and renders full record labels', async () => {
    await authorize();
    await respondDashboard();
    expect(fixture.nativeElement.querySelector('.analytics-grid')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('.inventory-grid')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('.movement-grid')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('.inventory-list').textContent).toContain('Recepción bruta');
    expect(fixture.nativeElement.querySelector('.donut-legend').textContent).toContain('ESTADO_NUEVO');
    const componentStyles = Array.from(document.querySelectorAll('style')).map(style => style.textContent ?? '').join('\n');
    expect(componentStyles).toContain('@media (max-width: 760px)');
    expect(componentStyles).toContain('@media (max-width: 480px)');
    expect(componentStyles).toContain('min(100%, 260px)');
    expect(componentStyles).toContain('min(68vw, 260px)');
    expect(componentStyles).toContain('justify-items: center');
  });

  it('shows an empty state for a successful all-zero response', async () => {
    await authorize();
    const empty = { ...dashboard, general: { emergencies: 0, needs: 0, donations: 0, transfers: 0, deliveries: 0 } };
    http.expectOne('/api/admin/dashboard').flush(empty);
    await fixture.whenStable();
    fixture.detectChanges();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Sin actividad registrada');
  });

  it('preserves the existing module destinations after loading the dashboard', async () => {
    await authorize();
    await respondDashboard();
    const cards = Array.from(fixture.nativeElement.querySelectorAll('.admin-grid a')) as HTMLAnchorElement[];
    expect(cards.map(card => card.getAttribute('href'))).toEqual([
      '/admin/reportes', '/admin/usuarios', '/admin/roles', '/donaciones/registro', '/admin/catalogos-donaciones', '/admin/donaciones',
      '/admin/emergencias', '/recursos', '/admin/auditoria', '/trazabilidad',
    ]);
  });

  it('handles a forbidden dashboard response', async () => {
    await authorize();
    http.expectOne('/api/admin/dashboard').flush({}, { status: 403, statusText: 'Forbidden' });
    await fixture.whenStable();
    fixture.detectChanges();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('no tiene permiso para consultar');
    expect(fixture.nativeElement.querySelector('.dashboard-error button')).not.toBeNull();
  });

  it('logout clears in-memory credentials and navigates to access', async () => {
    authorize();
    respondDashboard();
    await fixture.whenStable();
    fixture.nativeElement.querySelector('.header-session-button').click();
    http.expectOne('/api/auth/csrf').flush({ headerName: 'X-CSRF-TOKEN', token: 'before' });
    http.expectOne('/api/auth/logout').flush(null, { status: 204, statusText: 'No Content' });
    http.expectOne('/api/auth/csrf').flush({ headerName: 'X-CSRF-TOKEN', token: 'after' });
    await fixture.whenStable();
    expect(auth.state()).toBe('signed-out');
    expect(auth.profile()).toBeNull();
    expect(TestBed.inject(Router).url).toBe('/acceso-organizaciones');
  });
});

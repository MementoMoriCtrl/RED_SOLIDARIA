import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { routes } from '../app.routes';
import { DonationTracePageComponent } from './donation-trace-page.component';
import { DonationTrace } from './donation-trace.model';

const emptyTrace = (): DonationTrace => ({ codigoTrazabilidad:'RS-TRACE-2', fechaRegistro:'2026-04-02T10:00:00',
  fechaIngreso:null, estado:'REGISTRADA', centroAcopio:null, detalles:[], movimientos:[],
  trazabilidad:{ presentacion:'Punto de presentación registrado. Dirección exacta protegida por privacidad',
    emergencia:null, recursos:[], ultimaActualizacion:null, recepcionAcopioConfirmada:false } });

describe('DonationTracePageComponent', () => {
  let fixture: ComponentFixture<DonationTracePageComponent>;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [DonationTracePageComponent],
      providers: [provideRouter(routes), provideHttpClient(), provideHttpClientTesting()] }).compileComponents();
    fixture = TestBed.createComponent(DonationTracePageComponent);
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });
  afterEach(() => http.verify());

  it('completes loading for an anonymous lookup', async () => {
    expect(fixture.nativeElement.querySelector('#tracking-code')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('#login-username')).toBeNull();
    fixture.componentInstance.codigo = 'RS-TRACE-2'; fixture.componentInstance.consultar();
    const request = http.expectOne('/api/donaciones/RS-TRACE-2');
    expect(request.request.method).toBe('GET');
    expect(request.request.headers.has('Authorization')).toBe(false);
    request.flush(emptyTrace()); await fixture.whenStable(); fixture.detectChanges();
    expect(fixture.componentInstance.cargando).toBe(false);
    expect(fixture.nativeElement.textContent).toContain('RS-TRACE-2');
  });

  it('shows independent resource milestones with their recorded quantities and dates', () => {
    fixture.componentInstance.codigo = 'RS-MULTI'; fixture.componentInstance.consultar();
    const response: DonationTrace = { ...emptyTrace(), codigoTrazabilidad:'RS-MULTI', estado:'EN_TRANSITO',
      trazabilidad:{ ...emptyTrace().trazabilidad, emergencia:'Emergencia norte' },
      detalles:[
        { recursoNombre:'Agua potable', cantidadDonada:100, cantidadRecibidaAcopio:80, unidadCodigo:'UND', unidadNombre:'Unidad', unidadSimbolo:null },
        { recursoNombre:'Arroz', cantidadDonada:25, cantidadRecibidaAcopio:0, unidadCodigo:'KG', unidadNombre:'Kilogramo', unidadSimbolo:'kg' },
      ],
      movimientos:[{ estadoAnterior:'RECIBIDA', estadoNuevo:'EN_TRANSITO', fechaHora:'2026-04-02T12:00:00', ubicacion:null,
        descripcion:'Traslado al centro de distribución', recurso:'Agua potable', unidad:'UND', cantidadEnviada:60, cantidadRecibida:null },
      { estadoAnterior:null, estadoNuevo:'RECIBIDA', fechaHora:'2026-04-02T12:30:00', ubicacion:null,
        descripcion:'Confirmación sin recurso asociado', recurso:null, unidad:null, cantidadEnviada:null, cantidadRecibida:null }] };
    http.expectOne('/api/donaciones/RS-MULTI').flush(response); fixture.detectChanges();
    const text = fixture.nativeElement.textContent;
    expect(text).toContain('Agua potable'); expect(text).toContain('100'); expect(text).toContain('80');
    expect(text).toContain('Traslado al centro de distribución'); expect(text).toContain('60');
    expect(text).toContain('02/04/2026, 12:00');
    expect(text).toContain('Arroz'); expect(fixture.componentInstance.movementsFor('Arroz')).toHaveLength(0);
    expect(text).toContain('Confirmaciones generales'); expect(text).toContain('no vincula estos hitos');
    expect(text).not.toContain('responsableNombre'); expect(text).not.toContain('direccionInstitucional');
  });

  it('uses custody event codes for distribution receipt and resource assignment titles', () => {
    fixture.componentInstance.codigo = 'RS-LOGISTICS'; fixture.componentInstance.consultar();
    const receiptDate = '2026-04-02T12:10:00';
    const assignmentDate = '2026-04-02T12:20:00';
    const movements = [
      { estadoAnterior:'EN_TRANSITO', estadoNuevo:'RECIBIDO', fechaHora:receiptDate, ubicacion:'Centro de distribución',
        descripcion:'Recepción en distribución', recurso:'Arroz', unidad:'KG', cantidadEnviada:10, cantidadRecibida:10 },
      { estadoAnterior:null, estadoNuevo:'ASIGNADA', fechaHora:assignmentDate, ubicacion:'Zona norte',
        descripcion:'Asignación de recursos', recurso:'Arroz', unidad:'KG', cantidadEnviada:null, cantidadRecibida:6 },
    ];
    const response: DonationTrace = { ...emptyTrace(), codigoTrazabilidad:'RS-LOGISTICS',
      detalles:[{ recursoNombre:'Arroz', cantidadDonada:10, cantidadRecibidaAcopio:10,
        unidadCodigo:'KG', unidadNombre:'Kilogramo', unidadSimbolo:null }],
      movimientos: movements,
      trazabilidad:{ ...emptyTrace().trazabilidad, recursos:[{
        recurso:'Arroz', unidad:'KG', estadoLogistico:'ASIGNADA', ultimaCustodiaConfirmada:null,
        ultimaConfirmacion:assignmentDate, ultimaActualizacion:assignmentDate, posiciones:[], aclaracion:'',
        movimientos:[
          { evento:'RECEPCION_DISTRIBUCION', fechaHora:receiptDate, estado:'RECIBIDO', origen:null, destino:null,
            zona:null, cantidadEnviada:10, cantidadRecibida:10 },
          { evento:'ASIGNACION_RECURSOS', fechaHora:assignmentDate, estado:'ASIGNADA', origen:null, destino:null,
            zona:'Zona norte', cantidadEnviada:null, cantidadRecibida:6 },
        ],
      }] },
    };
    http.expectOne('/api/donaciones/RS-LOGISTICS').flush(response); fixture.detectChanges();

    const titles = [...fixture.nativeElement.querySelectorAll('.movement-card > strong') as NodeListOf<HTMLElement>]
      .map(element => element.textContent?.trim());
    const text = fixture.nativeElement.textContent as string;
    expect(titles).toContain('Recepción confirmada en distribución');
    expect(titles).toContain('Recursos asignados a una necesidad');
    expect(titles.filter(title => title === 'Recepción confirmada en distribución' || title === 'Recursos asignados a una necesidad')).toHaveLength(2);
    expect(text).toContain('Recepción en distribución'); expect(text).toContain('Asignación de recursos');
    expect(text).toContain('02/04/2026, 12:10'); expect(text).toContain('02/04/2026, 12:20');
    expect(text).toContain('Enviada: 10'); expect(text).toContain('Recibida: 10'); expect(text).toContain('Recibida: 6');
    expect(fixture.componentInstance.resultado?.movimientos).toEqual(movements);
  });

  it('shows only safe public fields and no private address or internal notes', () => {
    fixture.componentInstance.codigo = 'RS-PRIVATE'; fixture.componentInstance.consultar();
    const response = { ...emptyTrace(), centroAcopio:{ nombre:'Centro de Acopio', ubicacion:'Dirección institucional' },
      trazabilidad:{ ...emptyTrace().trazabilidad, recursos:[{ recurso:'Arroz', unidad:'kg', estadoLogistico:'EN_TRANSITO',
        ultimaCustodiaConfirmada:null, ultimaConfirmacion:null, ultimaActualizacion:null, posiciones:[], movimientos:[], aclaracion:'Datos públicos',
        cantidades:{ declarada:2, recibidaConfirmada:1, enTransito:0, enDistribucion:0, disponibleDistribucion:0, asignada:0, entregada:0 }, asignaciones:[] }] } };
    http.expectOne('/api/donaciones/RS-PRIVATE').flush(response); fixture.detectChanges();
    const text = fixture.nativeElement.textContent;
    expect(text).not.toContain('Dirección institucional'); expect(text).not.toContain('responsable');
    expect(text).not.toContain('observaciones'); expect(text).not.toContain('Donante');
  });

  it('shows not found and links to organization access', async () => {
    fixture.componentInstance.codigo = 'RS-MISSING'; fixture.componentInstance.consultar();
    http.expectOne('/api/donaciones/RS-MISSING').flush({}, { status:404, statusText:'Not Found' }); await fixture.whenStable();
    expect(fixture.componentInstance.cargando).toBe(false);
    expect(fixture.nativeElement.textContent).toContain('No encontramos una donación');
    const link = fixture.nativeElement.querySelector('a.org-login-link') as HTMLAnchorElement;
    expect(link.getAttribute('href')).toBe('/acceso-organizaciones');
  });
});

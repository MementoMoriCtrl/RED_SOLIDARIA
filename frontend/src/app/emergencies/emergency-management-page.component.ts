import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectorRef, Component, inject, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { EMERGENCY_TYPES, INITIAL_EMERGENCY_STATES } from '../shared/form-options';
import { AppShellComponent } from '../shared/app-shell.component';
import { EmergencyApiService } from './emergency-api.service';
import { EmergencyBalanceComponent } from './emergency-balance.component';
import { AffectedZone, CreateEmergencyRequest, EmergencyDetail, EmergencyListItem, ManagerAssignmentHistoryItem, SaveAffectedZoneRequest, SaveEmergencyRequest } from './emergency.model';
import { SessionAuthService } from '../auth/session-auth.service';
import { AccessApiService } from '../admin/access-api.service';
import { AdministrativeUser } from '../admin/access.model';
import { PdfExportService } from '../shared/pdf-export.service';

@Component({
  selector: 'app-emergency-management-page', standalone: true,
  imports: [AppShellComponent, FormsModule, DatePipe, RouterLink, EmergencyBalanceComponent],
  templateUrl: './emergency-management-page.component.html',
  styleUrl: './emergency-management-page.component.css',
})
export class EmergencyManagementPageComponent implements OnInit {
  private readonly api = inject(EmergencyApiService);
  private readonly changeDetector = inject(ChangeDetectorRef);
  private readonly auth = inject(SessionAuthService);
  private readonly accessApi = inject(AccessApiService);
  private readonly pdf = inject(PdfExportService);
  readonly emergencyTypes = EMERGENCY_TYPES;
  readonly initialStates = INITIAL_EMERGENCY_STATES;
  readonly stateOptions: readonly string[] = [...INITIAL_EMERGENCY_STATES, 'Completada'];
  customType = '';
  emergencies: EmergencyListItem[] = [];
  selected: EmergencyDetail | null = null;
  page = 0; totalPages = 0; totalElements = 0; last = true;
  loading = true; loadingDetail = false; saving = false;
  exporting = false; exportMessage: string | null = null;
  error: string | null = null; success: string | null = null;
  text = ''; stateFilter = '';
  filterFrom = ''; filterTo = '';
  formOpen = false; editingId: number | null = null;
  name = ''; type = ''; description = ''; startDate = ''; endDate = ''; createState = '';
  nextState = ''; zoneId: number | null = null; zoneName = ''; zoneLocation = ''; zoneDescription = '';
  managerUsers: AdministrativeUser[] = []; managerUserId: number | null = null;
  assignmentOpen = false;
  assignmentHistory: ManagerAssignmentHistoryItem[] = [];
  assignmentHistoryOpen = false;
  loadingAssignmentHistory = false;
  get isMaster(): boolean { return this.auth.hasPermission('ADMIN_MAESTRO'); }

  ngOnInit(): void {
    this.load();
  }

  load(page = 0): void {
    if (this.filterFrom && this.filterTo && this.filterFrom > this.filterTo) {
      this.error = 'La fecha inicial no puede ser posterior a la final.'; this.loading = false; return;
    }
    this.loading = true; this.error = null;
    this.api.list(this.text, this.stateFilter, page, 20, this.filterFrom, this.filterTo).pipe(finalize(() => {
      this.loading = false; this.changeDetector.markForCheck();
    })).subscribe({
      next: (result) => { this.emergencies = result.content; this.page = result.page;
        this.totalPages = result.totalPages; this.totalElements = result.totalElements; this.last = result.last; },
      error: (response: HttpErrorResponse) => { this.error = this.errorMessage(response); },
    });
  }

  async exportPdf(): Promise<void> {
    if (this.loading || this.exporting || (this.filterFrom && this.filterTo && this.filterFrom > this.filterTo)) return;
    const target = this.pdf.openPrintWindow();
    if (!target) { this.exportMessage = 'Permite la ventana emergente para preparar el PDF.'; return; }
    this.exporting = true; this.exportMessage = null;
    const filters = { text:this.text, state:this.stateFilter, from:this.filterFrom, to:this.filterTo };
    try {
      const rows = await this.api.all(filters.text, filters.state, filters.from, filters.to);
      if (!rows.length) { this.pdf.closePrintWindow(target); this.exportMessage = 'No hay resultados para exportar.'; return; }
      this.pdf.printReport(target, 'Reporte de emergencias', `reporte-emergencias-${PdfExportService.dateStamp()}.pdf`, [
        { label:'Nombre o tipo', value:filters.text || 'Todos' }, { label:'Estado', value:filters.state || 'Todos' },
        { label:'Inicio desde', value:filters.from || 'Sin límite' }, { label:'Inicio hasta', value:filters.to || 'Sin límite' },
      ], [
        { header:'ID', value:row => row.id }, { header:'Emergencia', value:row => row.nombre },
        { header:'Tipo', value:row => row.tipo }, { header:'Fecha de inicio', value:row => row.fechaInicio },
        { header:'Fecha de fin', value:row => row.fechaFin }, { header:'Estado', value:row => row.estado },
      ], rows);
      this.exportMessage = 'Se abrió la vista de impresión. Selecciona “Guardar como PDF” para descargar el reporte completo.';
    } catch {
      this.pdf.closePrintWindow(target); this.exportMessage = 'No se pudo preparar el reporte PDF. Inténtalo nuevamente.';
    } finally { this.exporting = false; this.changeDetector.markForCheck(); }
  }

  newEmergency(): void {
    if (!this.isMaster || this.saving || this.loadingDetail) return;
    this.selected = null; this.nextState = ''; this.resetZoneForm();
    this.editingId = null; this.name = this.type = this.description = this.startDate = this.endDate = this.createState = '';
    this.customType = ''; this.formOpen = true; this.success = null; this.error = null;
  }

  editEmergency(item: EmergencyListItem): void {
    if (this.saving || this.loadingDetail) return;
    this.formOpen = false; this.selected = null; this.editingId = null; this.resetZoneForm();
    this.error = null; this.success = null; this.loadingDetail = true;
    this.api.findById(item.id).pipe(finalize(() => {
      this.loadingDetail = false; this.changeDetector.markForCheck();
    })).subscribe({
      next: (detail) => { this.selected = detail; this.editingId = detail.id; this.name = detail.nombre;
        this.setType(detail.tipo); this.description = detail.descripcion ?? ''; this.startDate = detail.fechaInicio;
        this.endDate = detail.fechaFin ?? ''; this.nextState = detail.estado; this.managerUserId = detail.encargado?.usuarioId ?? null;
        this.assignmentOpen = false; this.assignmentHistory = []; this.assignmentHistoryOpen = false;
        this.formOpen = true; this.resetZoneForm(); },
      error: (response: HttpErrorResponse) => { this.error = this.errorMessage(response); },
    });
  }

  private loadManagerUsers(): void {
    this.accessApi.users().subscribe({
      next: users => { this.managerUsers = users.filter(user => user.estado === 'ACTIVO' && user.rolCodigo === 'ENCARGADO_EMERGENCIA'); this.changeDetector.markForCheck(); },
      error: () => { this.managerUsers = []; },
    });
  }

  openAssignment(): void {
    if (!this.isMaster || !this.selected) return;
    this.managerUserId = this.selected.encargado?.usuarioId ?? null;
    this.assignmentOpen = true;
    if (this.managerUsers.length === 0) this.loadManagerUsers();
  }

  toggleAssignmentHistory(): void {
    if (!this.isMaster || !this.selected || this.loadingAssignmentHistory) return;
    if (this.assignmentHistoryOpen) { this.assignmentHistoryOpen = false; return; }
    this.loadingAssignmentHistory = true;
    this.api.managerHistory(this.selected.id).pipe(finalize(() => {
      this.loadingAssignmentHistory = false; this.changeDetector.markForCheck();
    })).subscribe({
      next: history => { this.assignmentHistory = history; this.assignmentHistoryOpen = true; },
      error: (response: HttpErrorResponse) => { this.error = this.errorMessage(response); },
    });
  }

  saveEmergency(): void {
    if (!this.isMaster || this.saving || this.loadingDetail) return;
    const validation = this.validateEmergencyForm();
    if (validation) { this.error = validation; return; }
    const payload: SaveEmergencyRequest = { nombre: this.name.trim(), tipo: this.effectiveType.trim(),
      descripcion: this.description.trim() || null, fechaInicio: this.startDate, fechaFin: this.endDate || null };
    this.saving = true; this.error = null;
    const request = this.editingId === null
      ? this.api.create({ ...payload, estado: this.createState.trim() })
      : this.api.update(this.editingId, payload);
    request.pipe(finalize(() => { this.saving = false; this.changeDetector.markForCheck(); }))
      .subscribe({ next: (detail) => { this.selected = detail; this.editingId = detail.id;
        this.name = detail.nombre; this.setType(detail.tipo); this.description = detail.descripcion ?? '';
        this.startDate = detail.fechaInicio; this.endDate = detail.fechaFin ?? ''; this.nextState = detail.estado;
        this.success = 'Los datos de la emergencia se guardaron correctamente.'; this.load(this.page); },
        error: (response: HttpErrorResponse) => { this.error = this.errorMessage(response); } });
  }

  saveState(): void {
    if (!this.isMaster || this.saving || this.loadingDetail) return;
    if (!this.selected || !this.nextState.trim() || this.nextState.trim().length > 30) {
      this.error = 'El estado es obligatorio y admite hasta 30 caracteres.'; return;
    }
    this.saving = true; this.error = null;
    this.api.changeState(this.selected.id, this.nextState.trim())
      .pipe(finalize(() => { this.saving = false; this.changeDetector.markForCheck(); }))
      .subscribe({ next: (detail) => { this.selected = detail; this.success = 'El estado se actualizó correctamente.'; this.load(this.page); },
        error: (response: HttpErrorResponse) => { this.error = this.errorMessage(response); } });
  }

  editZone(zone: AffectedZone): void {
    if (this.saving || this.loadingDetail) return;
    this.zoneId = zone.id; this.zoneName = zone.nombre; this.zoneLocation = zone.ubicacion ?? ''; this.zoneDescription = zone.descripcion ?? '';
  }

  saveZone(): void {
    if (this.saving || this.loadingDetail) return;
    if (!this.selected || !this.zoneName.trim() || this.zoneName.trim().length > 150
        || this.zoneLocation.trim().length > 200 || new TextEncoder().encode(this.zoneDescription).length > 65535) {
      this.error = 'Revisa el nombre, la ubicación y la descripción de la zona afectada.'; return;
    }
    const payload: SaveAffectedZoneRequest = { nombre: this.zoneName.trim(),
      ubicacion: this.zoneLocation.trim() || null, descripcion: this.zoneDescription.trim() || null };
    this.saving = true; this.error = null;
    const request = this.zoneId === null ? this.api.createZone(this.selected.id, payload)
      : this.api.updateZone(this.selected.id, this.zoneId, payload);
    request.pipe(finalize(() => { this.saving = false; this.changeDetector.markForCheck(); }))
      .subscribe({ next: () => { this.success = 'La zona afectada se guardó correctamente.'; this.resetZoneForm(); this.refreshSelected(); },
        error: (response: HttpErrorResponse) => { this.error = this.errorMessage(response); } });
  }

  saveManager(): void {
    if (!this.isMaster || !this.selected || !this.managerUserId || this.saving) return;
    this.saving = true; this.error = null;
    this.api.assignManager(this.selected.id, this.managerUserId)
      .pipe(finalize(() => { this.saving = false; this.changeDetector.markForCheck(); }))
      .subscribe({ next: () => { this.success = 'Encargado asignado correctamente.'; this.refreshSelected(); this.load(this.page); },
        error: (response: HttpErrorResponse) => { this.error = this.errorMessage(response); } });
  }

  revokeManager(): void {
    if (!this.isMaster || !this.selected || this.saving) return;
    this.saving = true; this.error = null;
    this.api.revokeManager(this.selected.id)
      .pipe(finalize(() => { this.saving = false; this.changeDetector.markForCheck(); }))
      .subscribe({ next: () => { this.managerUserId = null; this.success = 'Encargado retirado correctamente.'; this.refreshSelected(); this.load(this.page); },
        error: (response: HttpErrorResponse) => { this.error = this.errorMessage(response); } });
  }

  closeForm(): void {
    if (this.saving || this.loadingDetail) return;
    this.formOpen = false; this.editingId = null; this.selected = null; this.resetZoneForm();
  }
  get firstResult(): number { return this.totalElements === 0 ? 0 : this.page * 20 + 1; }
  get lastResult(): number { return Math.min((this.page + 1) * 20, this.totalElements); }

  private refreshSelected(): void {
    if (!this.selected) return;
    this.loadingDetail = true;
    this.api.findById(this.selected.id).pipe(finalize(() => { this.loadingDetail = false; this.changeDetector.markForCheck(); }))
      .subscribe({ next: (detail) => { this.selected = detail; }, error: (response: HttpErrorResponse) => { this.error = this.errorMessage(response); } });
    if (this.isMaster && this.assignmentHistoryOpen) {
      this.api.managerHistory(this.selected.id).subscribe({
        next: history => { this.assignmentHistory = history; this.changeDetector.markForCheck(); },
        error: (response: HttpErrorResponse) => { this.error = this.errorMessage(response); },
      });
    }
  }
  private resetZoneForm(): void { this.zoneId = null; this.zoneName = this.zoneLocation = this.zoneDescription = ''; }
  private get effectiveType(): string { return this.type === '__other__' ? this.customType : this.type; }
  private setType(value: string): void {
    if ((this.emergencyTypes as readonly string[]).includes(value)) { this.type = value; this.customType = ''; }
    else { this.type = '__other__'; this.customType = value; }
  }
  private validateEmergencyForm(): string | null {
    if (!this.name.trim() || this.name.trim().length > 150 || !this.effectiveType.trim() || this.effectiveType.trim().length > 100 || !this.startDate)
      return 'Nombre, tipo y fecha de inicio son obligatorios.';
    if (this.endDate && this.endDate < this.startDate) return 'La fecha de fin debe ser igual o posterior a la fecha de inicio.';
    if (new TextEncoder().encode(this.description).length > 65535) return 'La descripción supera el límite permitido.';
    if (this.editingId === null && (!this.createState.trim() || this.createState.trim().length > 30))
      return 'Indica el estado usado por el sistema (máximo 30 caracteres).';
    return null;
  }
  private errorMessage(response: HttpErrorResponse): string {
    if (response.status === 0) return 'No se pudo conectar con el servidor. Inténtalo de nuevo.';
    if (response.status === 400) return 'Revisa los datos y fechas ingresados.';
    if (response.status === 401) return 'Tu sesión no está validada. Inicia sesión para continuar.';
    if (response.status === 403) return 'Tu cuenta no tiene permiso para administrar emergencias.';
    if (response.status === 404) return 'La emergencia o zona solicitada ya no está disponible.';
    if (response.status === 409) return 'La asignación cambió o ya existe otra asignación activa. Actualiza los datos e inténtalo otra vez.';
    return 'No se pudo completar la operación de emergencias.';
  }
}

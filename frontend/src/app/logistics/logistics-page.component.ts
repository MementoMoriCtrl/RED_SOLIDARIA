import { DatePipe, DecimalPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectorRef, Component, inject, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { finalize, forkJoin } from 'rxjs';
import { SessionAuthService } from '../auth/session-auth.service';
import { AppShellComponent } from '../shared/app-shell.component';
import { Observable } from 'rxjs';
import { DispatchRequest, DistributionCenter, LogisticsApiService, LogisticsStock, ReceiveRequest, Transfer, ResolutionRequest, TransferResolution } from './logistics-api.service';
import { PdfExportService } from '../shared/pdf-export.service';
type Pending = { kind: 'dispatch'; request: DispatchRequest } | { kind: 'receive'; id: string; request: ReceiveRequest } | { kind: 'resolve'; id: string; request: ResolutionRequest };
@Component({
  selector: 'app-logistics-page', standalone: true,
  imports: [AppShellComponent, FormsModule, RouterLink, DatePipe, DecimalPipe],
  templateUrl: './logistics-page.component.html', styleUrl: '../needs/need-management-page.component.css',
})
export class LogisticsPageComponent implements OnInit {
  private readonly api = inject(LogisticsApiService);
  private readonly auth = inject(SessionAuthService);
  private readonly cd = inject(ChangeDetectorRef);
  private readonly pdf = inject(PdfExportService);
  centers: DistributionCenter[] = []; stock: LogisticsStock[] = []; transfers: Transfer[] = [];
  loading = false; saving = false; error: string | null = null; success: string | null = null;
  exporting = false; exportMessage: string | null = null;
  stockPage = 0; historyPage = 0;
  source: LogisticsStock | null = null; destination: number | null = null; quantity: number | null = null; notes = '';
  selectedTransfer: Transfer | null = null; received: number | null = null; receiptNotes = '';
  resolutions: TransferResolution[] = []; resolutionTransfer: Transfer | null = null;
  resolutionType = ''; resolutionReason = ''; resolutionEvidence = '';
  pending: Pending | null = null;
  private get storageKey() { return `red-solidaria.logistics.${this.auth.profile()?.correo}`; }
  ngOnInit() {
    try { this.pending = JSON.parse(sessionStorage.getItem(this.storageKey) ?? 'null'); }
    catch { this.error = 'No se pudo recuperar la operación pendiente. Verifica el historial antes de registrar otra.'; }
    this.load();
  }
  load() {
    if (this.saving) return;
    this.loading = true;
    forkJoin({ centers: this.api.centers(), stock: this.api.stock(this.stockPage), history: this.api.history(this.historyPage), resolutions: this.api.resolutions(this.historyPage) })
      .pipe(finalize(() => { this.loading = false; this.cd.markForCheck(); }))
      .subscribe({ next: result => { this.centers = result.centers; this.stock = result.stock; this.transfers = result.history; this.resolutions = result.resolutions; },
        error: (error: HttpErrorResponse) => this.error = this.message(error) });
  }
  async exportPdf(): Promise<void> {
    if (this.loading || this.saving || this.exporting) return;
    const target = this.pdf.openPrintWindow();
    if (!target) { this.exportMessage = 'Permite la ventana emergente para preparar el PDF.'; return; }
    this.exporting = true; this.exportMessage = null;
    try {
      const rows = await this.api.allStock();
      if (!rows.length) { this.pdf.closePrintWindow(target); this.exportMessage = 'No hay resultados para exportar.'; return; }
      const emergencyId = this.auth.profile()?.emergenciaAsignadaId;
      this.pdf.printReport(target, 'Reporte de inventario actual', `reporte-inventario-${PdfExportService.dateStamp()}.pdf`, [
        { label:'Alcance', value:emergencyId ? `Emergencia #${emergencyId}` : 'Ámbito global autorizado' },
      ], [
        { header:'Lote / donación', value:row => row.codigoTrazabilidad }, { header:'Centro de acopio', value:row => row.centroAcopio },
        { header:'Recurso', value:row => row.recurso }, { header:'Unidad', value:row => row.unidad },
        { header:'Recibida acopio', value:row => row.recibidaAcopio }, { header:'Libre acopio', value:row => row.disponibleAcopio },
        { header:'Trasladada', value:row => row.trasladada }, { header:'En tránsito', value:row => row.enTransito },
        { header:'Recibida distribución', value:row => row.recibidaDistribucion }, { header:'Libre distribución', value:row => row.disponibleDistribucion },
        { header:'Diferencia', value:row => row.diferencia }, { header:'Reserva histórica', value:row => row.reservaHistoricaSinDistribucion },
      ], rows);
      this.exportMessage = 'Se abrió la vista de impresión. Selecciona “Guardar como PDF” para descargar el inventario completo.';
    } catch {
      this.pdf.closePrintWindow(target); this.exportMessage = 'No se pudo preparar el reporte PDF. Inténtalo nuevamente.';
    } finally { this.exporting = false; this.cd.markForCheck(); }
  }
  selectSource(source: LogisticsStock) { this.source = source; this.quantity = null; this.notes = ''; this.selectedTransfer = null; }
  selectTransfer(transfer: Transfer) { this.selectedTransfer = transfer; this.received = transfer.cantidadEnviada; this.receiptNotes = ''; this.source = null; }
  resolutionFor(transfer: Transfer) { return this.resolutions.find(item => item.trasladoId === transfer.operacionId); }
  selectResolution(transfer: Transfer) { this.resolutionTransfer = transfer; this.resolutionType = ''; this.resolutionReason = ''; this.resolutionEvidence = ''; this.source = null; this.selectedTransfer = null; }
  resolve() {
    if (this.pending || this.saving || !this.resolutionTransfer || !this.resolutionType || !this.resolutionReason.trim()) return;
    this.prepare({ kind: 'resolve', id: this.resolutionTransfer.operacionId, request: { operacionId: crypto.randomUUID(),
      tipo: this.resolutionType, motivo: this.resolutionReason.trim(), evidencia: this.resolutionEvidence.trim() } });
  }
  dispatch() {
    if (this.pending || this.saving || !this.source || !this.destination || !this.valid(this.quantity, true)) return;
    this.prepare({ kind: 'dispatch', request: { operacionId: crypto.randomUUID(), detalleDonacionId: this.source.detalleDonacionId,
      centroDistribucionId: this.destination, cantidad: this.quantity!, observaciones: this.notes.trim() } });
  }
  receive() {
    if (this.pending || this.saving || !this.selectedTransfer || !this.valid(this.received)) return;
    if (this.received! > this.selectedTransfer.cantidadEnviada ||
        (this.received !== this.selectedTransfer.cantidadEnviada && !this.receiptNotes.trim())) {
      this.error = 'La recepción no puede superar lo enviado. Documenta cualquier diferencia.'; return;
    }
    this.prepare({ kind: 'receive', id: this.selectedTransfer.operacionId,
      request: { operacionId: crypto.randomUUID(), cantidad: this.received!, observaciones: this.receiptNotes.trim() } });
  }
  private prepare(pending: Pending) {
    try { sessionStorage.setItem(this.storageKey, JSON.stringify(pending)); }
    catch { this.error = 'Habilita el almacenamiento de sesión para conservar el UUID antes de enviar.'; return; }
    this.pending = pending; this.retry();
  }
  retry() {
    if (!this.pending || this.saving) return;
    const pending = this.pending;
    this.saving = true; this.error = this.success = null;
    const call: Observable<unknown> = pending.kind === 'dispatch' ? this.api.dispatch(pending.request) : pending.kind === 'receive'
      ? this.api.receive(pending.id, pending.request) : this.api.resolve(pending.id, pending.request);
    call.pipe(finalize(() => { this.saving = false; this.cd.markForCheck(); })).subscribe({
      next: () => { sessionStorage.removeItem(this.storageKey); this.pending = null; this.source = null; this.selectedTransfer = null; this.resolutionTransfer = null;
        this.success = pending.kind === 'resolve' ? 'Resolución documental registrada. Las existencias no se modificaron.' : 'Operación confirmada. Existencias actualizadas.'; this.saving = false; this.load(); },
      error: (error: HttpErrorResponse) => {
        if (error.status === 400 || error.status === 404 || error.status === 409) { sessionStorage.removeItem(this.storageKey); this.pending = null; }
        this.error = this.message(error);
      },
    });
  }
  private valid(value: number | null, positive = false) {
    return value !== null && Number.isFinite(value) && value >= (positive ? .001 : 0)
      && value <= 99999999999.999 && /^\d+(\.\d{1,3})?$/.test(String(value));
  }
  private message(error: HttpErrorResponse) {
    if (error.status === 403) return 'Tu cuenta no tiene permiso para gestionar logística.';
    if (error.status === 401) return 'Inicia sesión para continuar.';
    if (error.status === 409) return 'El saldo, estado o UUID no admite esta operación. Revisa el historial antes de reintentar.';
    if (error.status === 400) return 'Revisa cantidades, campos obligatorios y límites de texto.';
    return 'No se confirmó la operación. Conserva el UUID pendiente y reintenta con los mismos datos.';
  }
}

import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectorRef, Component, inject, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { firstValueFrom } from 'rxjs';
import { AppShellComponent } from '../shared/app-shell.component';
import { PdfExportService } from '../shared/pdf-export.service';
import { AdministrativeDonationListItem } from './donation-admin.model';
import { DonationAdminService } from './donation-admin.service';

@Component({
  selector: 'app-donation-administration-page',
  standalone: true,
  imports: [FormsModule, DatePipe, RouterLink, AppShellComponent],
  templateUrl: './donation-administration-page.component.html',
  styleUrl: './donation-administration-page.component.css',
})
export class DonationAdministrationPageComponent implements OnInit {
  private readonly api = inject(DonationAdminService);
  private readonly changeDetector = inject(ChangeDetectorRef);
  private readonly pdf = inject(PdfExportService);

  donations: AdministrativeDonationListItem[] = [];
  codigo = '';
  estado = '';
  fechaDesde = ''; fechaHasta = '';
  loading = true;
  exporting = false;
  exportMessage: string | null = null;
  error: string | null = null;

  ngOnInit(): void { this.load(); }

  load(): void {
    if (this.fechaDesde && this.fechaHasta && this.fechaDesde > this.fechaHasta) {
      this.error = 'La fecha inicial no puede ser posterior a la final.'; this.loading = false; return;
    }
    this.loading = true;
    this.error = null;
    this.api.list({ codigo: this.codigo, estado: this.estado, fechaDesde: this.fechaDesde, fechaHasta: this.fechaHasta }).pipe(finalize(() => {
      this.loading = false;
      this.changeDetector.markForCheck();
    })).subscribe({
      next: (donations) => this.donations = donations,
      error: (response: HttpErrorResponse) => this.error = this.errorMessage(response),
    });
  }

  async exportPdf(): Promise<void> {
    if (this.loading || this.exporting) return;
    const target = this.pdf.openPrintWindow();
    if (!target) { this.exportMessage = 'Permite la ventana emergente para preparar el PDF.'; return; }
    this.exporting = true; this.exportMessage = null;
    const filters = { codigo:this.codigo, estado:this.estado, fechaDesde:this.fechaDesde, fechaHasta:this.fechaHasta };
    try {
      const rows = await firstValueFrom(this.api.list(filters));
      if (!rows.length) { this.pdf.closePrintWindow(target); this.exportMessage = 'No hay resultados para exportar.'; return; }
      this.pdf.printReport(target, 'Reporte de donaciones', `reporte-donaciones-${PdfExportService.dateStamp()}.pdf`, [
        { label:'Código', value:filters.codigo || 'Todos' }, { label:'Estado', value:filters.estado || 'Todos' },
        { label:'Desde', value:filters.fechaDesde || 'Sin límite' }, { label:'Hasta', value:filters.fechaHasta || 'Sin límite' },
      ], [
        { header:'Código', value:row => row.codigoTrazabilidad },
        { header:'Fecha de registro', value:row => new Date(row.fechaRegistro).toLocaleString('es-PE') },
        { header:'Donante', value:row => row.donante.nombre },
        { header:'Emergencia', value:row => row.emergenciaNombre },
        { header:'Centro de acopio', value:row => row.centroAcopio?.nombre },
        { header:'Estado', value:row => row.estado },
      ], rows);
      this.exportMessage = 'Se abrió la vista de impresión. Selecciona “Guardar como PDF” para descargar el reporte completo.';
    } catch {
      this.pdf.closePrintWindow(target); this.exportMessage = 'No se pudo preparar el reporte PDF. Inténtalo nuevamente.';
    } finally { this.exporting = false; this.changeDetector.markForCheck(); }
  }

  private errorMessage(response: HttpErrorResponse): string {
    if (response.status === 0) return 'No se pudo conectar con el servidor. Inténtalo de nuevo.';
    if (response.status === 400) return 'Revisa los filtros enviados e inténtalo de nuevo.';
    if (response.status === 401) return 'Tu sesión no está validada. Inicia sesión para continuar.';
    if (response.status === 403) return 'Tu cuenta no tiene permiso para consultar las donaciones administrativas.';
    return 'No se pudo cargar el listado de donaciones.';
  }
}

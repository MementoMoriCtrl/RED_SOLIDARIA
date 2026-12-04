import { Injectable } from '@angular/core';

export interface PdfTableColumn<T> { header: string; value: (row: T) => unknown; }
export interface PdfAppliedFilter { label: string; value: string; }

@Injectable({ providedIn: 'root' })
export class PdfExportService {
  openPrintWindow(): Window | null {
    const target = window.open('about:blank', '_blank');
    if (target) target.opener = null;
    return target;
  }

  closePrintWindow(target: Window): void { target.close(); }

  printReport<T>(target: Window, title: string, fileName: string, filters: PdfAppliedFilter[],
    columns: PdfTableColumn<T>[], rows: T[]): void {
    const generatedAt = new Date().toLocaleString('es-PE', { dateStyle:'long', timeStyle:'short' });
    const filterRows = filters.map(filter => `<div><dt>${this.escape(filter.label)}</dt><dd>${this.escape(filter.value || 'Todos')}</dd></div>`).join('');
    const headers = columns.map(column => `<th scope="col">${this.escape(column.header)}</th>`).join('');
    const bodyRows = rows.map(row => `<tr>${columns.map(column => `<td>${this.escape(column.value(row))}</td>`).join('')}</tr>`).join('');
    const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${this.escape(fileName)}</title>
      <style>
        @page { size: A4 landscape; margin: 16mm 12mm 18mm; @bottom-right { content: "Página " counter(page) " de " counter(pages); color:#64748b; font:9pt Arial,sans-serif; } }
        * { box-sizing:border-box; } body { margin:0; color:#172b4d; font:10pt Arial,sans-serif; }
        header { border-bottom:3px solid #147a55; padding:0 0 10px; margin-bottom:14px; }
        .brand { color:#147a55; font-size:10pt; font-weight:700; letter-spacing:.12em; text-transform:uppercase; }
        h1 { margin:6px 0 3px; font-size:20pt; } .generated { margin:0; color:#52657a; font-size:9pt; }
        h2 { margin:12px 0 6px; font-size:11pt; } .filters { display:flex; flex-wrap:wrap; gap:5px 22px; margin:0 0 12px; }
        .filters div { display:flex; gap:5px; font-size:9pt; } dt { color:#52657a; font-weight:700; } dd { margin:0; }
        .count { margin:8px 0; color:#52657a; font-size:9pt; }
        table { width:100%; border-collapse:collapse; table-layout:auto; font-size:8.5pt; }
        thead { display:table-header-group; } tr { break-inside:avoid; page-break-inside:avoid; }
        th { background:#eaf3ef; color:#174936; text-align:left; font-size:8pt; }
        th,td { border:1px solid #cad7d1; padding:6px; vertical-align:top; overflow-wrap:anywhere; }
        tbody tr:nth-child(even) { background:#f7faf8; }
        @media screen { body { margin:22px auto; max-width:1180px; padding:0 18px; } }
      </style></head><body><header><div class="brand">Red Solidaria</div><h1>${this.escape(title)}</h1>
      <p class="generated">Generado el ${this.escape(generatedAt)}</p></header><section><h2>Filtros aplicados</h2><dl class="filters">${filterRows}</dl>
      <p class="count">${rows.length} resultado(s)</p><table><thead><tr>${headers}</tr></thead><tbody>${bodyRows}</tbody></table></section>
      <script>window.addEventListener('load',function(){window.focus();setTimeout(function(){window.print();},250);});window.addEventListener('afterprint',function(){window.close();});</script>
      </body></html>`;
    const document = target.document;
    document.open(); document.write(html); document.close();
  }

  static dateStamp(date = new Date()): string {
    const part = (value: number) => String(value).padStart(2, '0');
    return `${date.getFullYear()}-${part(date.getMonth() + 1)}-${part(date.getDate())}`;
  }

  private escape(value: unknown): string {
    const text = value === null || value === undefined || value === '' ? '—' : String(value);
    return text.replace(/[&<>"']/g, character => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[character]!);
  }
}

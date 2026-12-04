import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { firstValueFrom } from 'rxjs';
import { AffectedZone, CreateEmergencyRequest, EmergencyDetail, EmergencyListItem, EmergencyManager, EmergencyPage, ManagerAssignmentHistoryItem, SaveAffectedZoneRequest, SaveEmergencyRequest } from './emergency.model';

@Injectable({ providedIn: 'root' })
export class EmergencyApiService {
  private readonly http = inject(HttpClient);
  private readonly endpoint = '/api/admin/emergencias';

  list(text = '', state = '', page = 0, size = 20, from = '', to = ''): Observable<EmergencyPage> {
    let params = new HttpParams().set('page', page).set('size', size);
    if (text.trim()) params = params.set('texto', text.trim());
    if (state.trim()) params = params.set('estado', state.trim());
    if (from) params = params.set('fechaDesde', from);
    if (to) params = params.set('fechaHasta', to);
    return this.http.get<EmergencyPage>(this.endpoint, { params });
  }
  async all(text: string, state: string, from: string, to: string): Promise<EmergencyListItem[]> {
    const first = await firstValueFrom(this.list(text, state, 0, 100, from, to));
    const rows = [...first.content];
    for (let page = 1; page < first.totalPages; page++) rows.push(...(await firstValueFrom(this.list(text, state, page, 100, from, to))).content);
    return rows;
  }
  findById(id: number): Observable<EmergencyDetail> { return this.http.get<EmergencyDetail>(`${this.endpoint}/${id}`); }
  create(request: CreateEmergencyRequest): Observable<EmergencyDetail> { return this.http.post<EmergencyDetail>(this.endpoint, request); }
  update(id: number, request: SaveEmergencyRequest): Observable<EmergencyDetail> { return this.http.put<EmergencyDetail>(`${this.endpoint}/${id}`, request); }
  changeState(id: number, state: string): Observable<EmergencyDetail> { return this.http.patch<EmergencyDetail>(`${this.endpoint}/${id}/estado`, { estado: state }); }
  createZone(id: number, request: SaveAffectedZoneRequest): Observable<AffectedZone> { return this.http.post<AffectedZone>(`${this.endpoint}/${id}/zonas`, request); }
  updateZone(id: number, zoneId: number, request: SaveAffectedZoneRequest): Observable<AffectedZone> {
    return this.http.put<AffectedZone>(`${this.endpoint}/${id}/zonas/${zoneId}`, request);
  }
  assignManager(id: number, usuarioId: number): Observable<EmergencyManager> {
    return this.http.put<EmergencyManager>(`${this.endpoint}/${id}/encargado`, { usuarioId });
  }
  revokeManager(id: number): Observable<EmergencyManager> {
    return this.http.delete<EmergencyManager>(`${this.endpoint}/${id}/encargado`);
  }
  managerHistory(id: number): Observable<ManagerAssignmentHistoryItem[]> {
    return this.http.get<ManagerAssignmentHistoryItem[]>(`${this.endpoint}/${id}/encargado/historial`);
  }
}

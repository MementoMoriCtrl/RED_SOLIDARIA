export interface AffectedZone {
  id: number;
  nombre: string;
  ubicacion: string | null;
  descripcion: string | null;
  creadoEn: string | null;
}

export interface EmergencyListItem {
  id: number;
  nombre: string;
  tipo: string;
  fechaInicio: string;
  fechaFin: string | null;
  estado: string;
  encargadoId?: number | null;
  encargadoNombre?: string | null;
  encargadoCorreo?: string | null;
}

export interface EmergencyManager {
  emergenciaId: number;
  usuarioId: number | null;
  nombre: string | null;
  apellido: string | null;
  correo: string | null;
  estado: string | null;
}

export interface ManagerAssignmentHistoryItem {
  asignacionId: number;
  emergenciaId: number;
  usuarioId: number;
  nombre: string;
  apellido: string;
  correo: string;
  estado: 'ACTIVA' | 'SUSPENDIDA' | 'REVOCADA';
  creadaEn: string | null;
  actualizadaEn: string | null;
}

export interface EmergencyDetail extends EmergencyListItem {
  descripcion: string | null;
  creadoEn: string | null;
  actualizadoEn: string | null;
  zonas: AffectedZone[];
  encargado?: EmergencyManager;
}

export interface EmergencyPage {
  content: EmergencyListItem[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  last: boolean;
}

export interface SaveEmergencyRequest {
  nombre: string;
  tipo: string;
  descripcion: string | null;
  fechaInicio: string;
  fechaFin: string | null;
}

export interface CreateEmergencyRequest extends SaveEmergencyRequest { estado: string; }

export interface SaveAffectedZoneRequest {
  nombre: string;
  ubicacion: string | null;
  descripcion: string | null;
}

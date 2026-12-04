export interface PublicDonationDetail {
  recursoNombre: string; cantidadDonada: number; cantidadRecibidaAcopio: number;
  unidadCodigo: string; unidadNombre: string; unidadSimbolo: string | null;
}
export interface PublicDonationMovement {
  estadoAnterior: string | null; estadoNuevo: string; fechaHora: string | null; ubicacion: string | null;
  descripcion: string; recurso: string | null; unidad: string | null;
  cantidadEnviada: number | null; cantidadRecibida: number | null;
}
export interface DonationTrace {
  codigoTrazabilidad: string;
  fechaRegistro: string;
  fechaIngreso: string | null;
  estado: string;
  centroAcopio: { nombre: string; ubicacion: string | null } | null;
  detalles: PublicDonationDetail[];
  movimientos: PublicDonationMovement[];
  trazabilidad: import('./donation-custody.model').PublicCustody;
}

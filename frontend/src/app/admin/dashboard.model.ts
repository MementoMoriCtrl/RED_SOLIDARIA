/** Mirrors DashboardDtos.java returned by GET /api/admin/dashboard. */
export interface DashboardResponse {
  general: DashboardGeneral;
  emergencies: DashboardEmergencies;
  zones: DashboardZones;
  needs: DashboardNeeds;
  donations: DashboardDonations;
  inventory: DashboardInventory;
  transfers: DashboardTransfers;
  deliveries: DashboardDeliveries;
}

export interface DashboardGeneral { emergencies: number; needs: number; donations: number; transfers: number; deliveries: number; }
export interface DashboardEmergencies { total: number; byState: DashboardStateCount[]; }
export interface DashboardStateCount { state: string; count: number; }
export interface DashboardZones { total: number; byEmergency: DashboardEmergencyZoneCount[]; }
export interface DashboardEmergencyZoneCount { emergency: string; total: number; }
export interface DashboardNeeds {
  total: number; pending: number; completed: number; cancelled: number;
  byPriority: DashboardPriorityCount[]; required: DashboardQuantity[]; delivered: DashboardQuantity[];
}
export interface DashboardPriorityCount { name: string; total: number; }
export interface DashboardDonations {
  total: number; registered: number; collectionReceived: number; inTransit: number; populationDelivered: number;
}
export interface DashboardInventory {
  collection: DashboardCollectionStock[];
  distribution: DashboardDistributionStock[];
  allocations: DashboardAllocationBalance[];
}
export interface DashboardCollectionStock {
  centerId: number; center: string; resource: string; unit: string;
  grossReceived: number; movedOut: number; historicalReserved: number; available: number;
}
export interface DashboardDistributionStock {
  centerId: number; center: string; resource: string; unit: string; grossReceived: number; inTransit: number;
}
export interface DashboardAllocationBalance {
  resource: string; unit: string; historical: boolean; assigned: number; delivered: number; reserved: number;
}
export interface DashboardTransfers { total: number; inTransit: number; received: number; quantities: DashboardQuantity[]; }
export interface DashboardDeliveries {
  operations: number; operationsWithAssignment: number; operationsWithDelivery: number;
  assigned: number; delivered: number; donationsWithPopulationEvent: number; quantities: DashboardQuantity[];
}
export interface DashboardQuantity { resource: string; unit: string; quantity: number; }

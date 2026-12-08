export type Supply = 'water' | 'food' | 'medical' | 'shelter';
export type Priority = 'critical' | 'high' | 'standard';
export type AgentId = 'coordinator' | 'weather' | 'inventory' | 'routing' | 'fleet' | 'dispatch';
export type Scenario = 'flood' | 'breakdown' | 'surge' | 'clear';
export interface MapNode { id: string; name: string; x: number; y: number; lat: number; lng: number; kind: 'junction' | 'supplier' | 'shelter' | 'hospital'; }
export interface Road { id: string; from: string; to: string; km: number; risk: number; blocked: boolean; }
export interface Supplier { id: string; name: string; nodeId: string; stock: Record<Supply, number>; reserved: Record<Supply, number>; }
export interface Vehicle { id: string; name: string; type: string; nodeId: string; capacityKg: number; status: 'available' | 'assigned' | 'unavailable'; shipmentId?: string; }
export interface ReliefRequest { id: string; title: string; nodeId: string; supply: Supply; quantity: number; priority: Priority; people: number; status: 'pending' | 'active' | 'delivered' | 'blocked'; createdAt: number; delivered: number; allocated: number; reason?: string; }
export interface Shipment { id: string; requestId: string; supplierId: string; vehicleId: string; supply: Supply; quantity: number; status: 'to-supplier' | 'in-transit' | 'held' | 'delivered'; route: string[]; routeIndex: number; edgeProgress: number; pickedUp: boolean; km: number; etaMinutes: number; reroutes: number; createdAt: number; deliveredAt?: number; }
export interface AgentEvent { id: string; agent: AgentId; time: number; kind: 'info' | 'success' | 'warning' | 'error'; title: string; detail: string; requestId?: string; }
export interface WeatherState { temperature: number; rainMm: number; windKph: number; condition: string; level: 'normal' | 'watch' | 'severe'; updatedAt: number; source: 'simulation'; }
export interface SimulationState { version: 1; clock: number; running: boolean; speed: number; nodes: MapNode[]; roads: Road[]; suppliers: Supplier[]; vehicles: Vehicle[]; requests: ReliefRequest[]; shipments: Shipment[]; events: AgentEvent[]; weather: WeatherState; scenario: Scenario | 'normal'; totalReroutes: number; nextId: number; lastError?: string; }
export interface RequestInput { title: string; nodeId: string; supply: Supply; quantity: number; priority: Priority; people: number; }
export type SimulationAction = { type: 'START' } | { type: 'PAUSE' } | { type: 'TICK'; minutes?: number } | { type: 'SPEED'; speed: number } | { type: 'SCENARIO'; scenario: Scenario } | { type: 'REQUEST'; payload: RequestInput } | { type: 'RESTOCK'; supplierId: string; supply: Supply; quantity: number } | { type: 'TOGGLE_ROAD'; roadId: string } | { type: 'SET_ROAD_RISK'; roadId: string; risk: number } | { type: 'RESET' } | { type: 'CLEAR_ERROR' };
export const SUPPLIES: Record<Supply, { label: string; unit: string; weightKg: number; color: string }> = {
  water: { label: 'Drinking water', unit: 'bottles', weightKg: 1, color: '#74baf3' },
  food: { label: 'Food supplies', unit: 'kits', weightKg: 2, color: '#d4ef88' },
  medical: { label: 'Medical kits', unit: 'kits', weightKg: 1.5, color: '#f09c7e' },
  shelter: { label: 'Shelter kits', unit: 'kits', weightKg: 4, color: '#c9b1e7' },
};

import { AGENTS } from './agents';
import { findRoute, type RouteResult } from './engine';
import { SUPPLIES, type AgentEvent, type AgentId, type MapNode, type Priority, type Road, type Shipment, type SimulationState, type Supply } from './types';

export interface VehicleTelemetry {
  id: string;
  name: string;
  type: string;
  status: 'available' | 'assigned' | 'unavailable';
  x: number;
  y: number;
  lat: number;
  lng: number;
  speedKph: number;
  heading: string;
  locationLabel: string;
  nextLabel: string;
  segmentId: string | null;
  payloadKg: number;
  capacityKg: number;
  utilizationPct: number;
  progressPct: number;
  etaMinutes: number;
  shipment?: Shipment;
}

export interface ZoneStatus {
  id: string;
  name: string;
  openRoads: number;
  degradedRoads: number;
  blockedRoads: number;
  avgRiskPct: number;
  activeVehicles: number;
  openRequests: number;
  status: 'nominal' | 'caution' | 'critical';
}

export interface RouteComparison {
  safeRoute: RouteResult | null;
  shortestRoute: RouteResult | null;
  safeAvgRiskPct: number;
  shortestAvgRiskPct: number;
  routesDiffer: boolean;
}

export interface SupplyBreakdown {
  supply: Supply;
  label: string;
  unit: string;
  color: string;
  available: number;
  reserved: number;
  inTransit: number;
  delivered: number;
  requested: number;
  unmet: number;
  fulfillmentPct: number;
}

export interface PriorityBreakdown {
  priority: Priority;
  total: number;
  delivered: number;
  active: number;
  blocked: number;
  pending: number;
}

export interface AgentStats {
  id: AgentId;
  name: string;
  role: string;
  action: string;
  totalEvents: number;
  warningEvents: number;
  successEvents: number;
  latestEvent?: AgentEvent;
}

const CARDINALS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

function compassHeading(dx: number, dy: number): string {
  if (Math.hypot(dx, dy) < 1e-3) return 'PARKED';
  const deg = (Math.atan2(dx, -dy) * 180) / Math.PI;
  const normalized = (deg + 360) % 360;
  return CARDINALS[Math.round(normalized / 45) % 8];
}

function roadBetween(roads: Road[], a: string, b: string): Road | undefined {
  return roads.find(r => (r.from === a && r.to === b) || (r.from === b && r.to === a));
}

function nodeZoneId(node: MapNode): string {
  if (node.y >= 440) return 'south';
  if (node.x < 340) return 'west';
  if (node.x >= 640) return 'east';
  return 'central';
}

export function getVehicleTelemetry(state: SimulationState): VehicleTelemetry[] {
  const nodeMap = new Map(state.nodes.map(n => [n.id, n]));
  return state.vehicles.map(vehicle => {
    const shipment = state.shipments.find(s => s.id === vehicle.shipmentId && s.status !== 'delivered');
    const moving = shipment && shipment.status !== 'held' && vehicle.status !== 'unavailable' && shipment.route.length > 1;
    const parked = nodeMap.get(vehicle.nodeId);
    const from = moving ? nodeMap.get(shipment.route[shipment.routeIndex]) ?? parked : parked;
    const to = moving ? nodeMap.get(shipment.route[shipment.routeIndex + 1]) ?? from : from;
    const progress = moving ? Math.min(1, Math.max(0, shipment.edgeProgress)) : 0;
    const x = from && to ? from.x + (to.x - from.x) * progress : 500;
    const y = from && to ? from.y + (to.y - from.y) * progress : 320;
    const lat = from && to ? from.lat + (to.lat - from.lat) * progress : 17.385;
    const lng = from && to ? from.lng + (to.lng - from.lng) * progress : 78.4867;
    const road = moving && from && to && from.id !== to.id ? roadBetween(state.roads, from.id, to.id) : undefined;
    const speedKph = road && state.running ? Math.round((30 / (1 + road.risk * 0.5)) * 10) / 10 : 0;
    const heading = moving && from && to && from.id !== to.id ? compassHeading(to.x - from.x, to.y - from.y) : vehicle.status === 'unavailable' ? 'OFFLINE' : shipment?.status === 'held' ? 'HOLD' : 'STANDBY';
    const payloadKg = shipment ? Math.round(shipment.quantity * SUPPLIES[shipment.supply].weightKg * 10) / 10 : 0;
    const utilizationPct = Math.min(100, Math.round((payloadKg / vehicle.capacityKg) * 100));
    const totalSegments = shipment && shipment.route.length > 1 ? shipment.route.length - 1 : 0;
    const progressPct = totalSegments ? Math.min(100, Math.round(((shipment!.routeIndex + progress) / totalSegments) * 100)) : 0;
    return {
      id: vehicle.id,
      name: vehicle.name,
      type: vehicle.type,
      status: vehicle.status,
      x,
      y,
      lat,
      lng,
      speedKph,
      heading,
      locationLabel: from?.name ?? vehicle.nodeId,
      nextLabel: moving && to && to.id !== from?.id ? to.name : '—',
      segmentId: road?.id ?? null,
      payloadKg,
      capacityKg: vehicle.capacityKg,
      utilizationPct,
      progressPct,
      etaMinutes: shipment ? Math.ceil(shipment.etaMinutes) : 0,
      shipment,
    };
  });
}

export function getZoneStatus(state: SimulationState): ZoneStatus[] {
  const zones: { id: string; name: string }[] = [
    { id: 'west', name: 'Western Corridor' },
    { id: 'central', name: 'Central Spine' },
    { id: 'east', name: 'Eastern Sector' },
    { id: 'south', name: 'South Relief Zone' },
  ];
  const nodeMap = new Map(state.nodes.map(n => [n.id, n]));
  const vehicles = getVehicleTelemetry(state);

  return zones.map(zone => {
    const zoneRoads = state.roads.filter(road => {
      const a = nodeMap.get(road.from);
      const b = nodeMap.get(road.to);
      return (a && nodeZoneId(a) === zone.id) || (b && nodeZoneId(b) === zone.id);
    });
    const blockedRoads = zoneRoads.filter(r => r.blocked).length;
    const degradedRoads = zoneRoads.filter(r => !r.blocked && r.risk >= 0.25).length;
    const openRoads = zoneRoads.length - blockedRoads - degradedRoads;
    const avgRiskPct = zoneRoads.length
      ? Math.round((zoneRoads.reduce((sum, r) => sum + (r.blocked ? 1 : r.risk), 0) / zoneRoads.length) * 100)
      : 0;
    const activeVehicles = vehicles.filter(v => {
      const nearest = state.nodes.find(n => Math.hypot(n.x - v.x, n.y - v.y) < 120);
      return nearest ? nodeZoneId(nearest) === zone.id : false;
    }).length;
    const openRequests = state.requests.filter(r => {
      const n = nodeMap.get(r.nodeId);
      return r.status !== 'delivered' && n && nodeZoneId(n) === zone.id;
    }).length;
    const status: ZoneStatus['status'] = blockedRoads >= 2 || avgRiskPct >= 35 ? 'critical' : blockedRoads > 0 || degradedRoads > 0 ? 'caution' : 'nominal';
    return { id: zone.id, name: zone.name, openRoads, degradedRoads, blockedRoads, avgRiskPct, activeVehicles, openRequests, status };
  });
}

function findDistanceRoute(nodes: MapNode[], roads: Road[], from: string, to: string): RouteResult | null {
  const remaining = new Set(nodes.map(n => n.id));
  if (!remaining.has(from) || !remaining.has(to)) return null;
  if (from === to) return { route: [from], km: 0, etaMinutes: 0 };
  const distance = new Map<string, number>([[from, 0]]);
  const previous = new Map<string, string>();
  while (remaining.size) {
    let current: string | undefined;
    let best = Infinity;
    for (const id of remaining) if ((distance.get(id) ?? Infinity) < best) { current = id; best = distance.get(id)!; }
    if (!current) break;
    remaining.delete(current);
    if (current === to) break;
    for (const road of roads) {
      if (road.blocked || !Number.isFinite(road.km) || road.km <= 0 || road.risk >= 0.85) continue;
      const neighbor = road.from === current ? road.to : road.to === current ? road.from : undefined;
      if (!neighbor || !remaining.has(neighbor)) continue;
      const candidate = best + road.km;
      if (candidate < (distance.get(neighbor) ?? Infinity)) { distance.set(neighbor, candidate); previous.set(neighbor, current); }
    }
  }
  if (!previous.has(to)) return null;
  const route = [to];
  while (route[0] !== from) { const prev = previous.get(route[0]); if (!prev) return null; route.unshift(prev); }
  let km = 0, etaMinutes = 0;
  for (let i = 0; i < route.length - 1; i++) {
    const r = roadBetween(roads, route[i], route[i + 1])!;
    km += r.km;
    etaMinutes += r.km * 2 * (1 + r.risk * 0.5);
  }
  return { route, km: Math.round(km * 100) / 100, etaMinutes: Math.round(etaMinutes * 100) / 100 };
}

function routeAvgRiskPct(roads: Road[], route: string[] | undefined): number {
  if (!route || route.length < 2) return 0;
  let total = 0;
  for (let i = 0; i < route.length - 1; i++) {
    const r = roadBetween(roads, route[i], route[i + 1]);
    if (r) total += r.risk;
  }
  return Math.round((total / (route.length - 1)) * 100);
}

export function compareRoutes(state: SimulationState, fromId: string, toId: string): RouteComparison {
  const safeRoute = findRoute(state.nodes, state.roads, fromId, toId);
  const shortestRoute = findDistanceRoute(state.nodes, state.roads, fromId, toId);
  return {
    safeRoute,
    shortestRoute,
    safeAvgRiskPct: routeAvgRiskPct(state.roads, safeRoute?.route),
    shortestAvgRiskPct: routeAvgRiskPct(state.roads, shortestRoute?.route),
    routesDiffer: Boolean(safeRoute && shortestRoute && safeRoute.route.join('|') !== shortestRoute.route.join('|')),
  };
}

export function getSupplyAnalytics(state: SimulationState): {
  bySupply: SupplyBreakdown[];
  byPriority: PriorityBreakdown[];
  fleetUtilizationPct: number;
  openRoads: number;
  waterloggedRoads: number;
  blockedRoads: number;
  avgRoadRiskPct: number;
} {
  const supplyKeys = Object.keys(SUPPLIES) as Supply[];
  const bySupply: SupplyBreakdown[] = supplyKeys.map(supply => {
    const available = state.suppliers.reduce((sum, sp) => sum + sp.stock[supply], 0);
    const reserved = state.suppliers.reduce((sum, sp) => sum + sp.reserved[supply], 0);
    const inTransit = state.shipments.filter(sh => sh.supply === supply && sh.pickedUp && sh.status !== 'delivered').reduce((sum, sh) => sum + sh.quantity, 0);
    const delivered = state.requests.filter(r => r.supply === supply).reduce((sum, r) => sum + r.delivered, 0);
    const requested = state.requests.filter(r => r.supply === supply).reduce((sum, r) => sum + r.quantity, 0);
    const unmet = Math.max(0, requested - delivered - state.requests.filter(r => r.supply === supply).reduce((sum, r) => sum + r.allocated, 0));
    const fulfillmentPct = requested > 0 ? Math.min(100, Math.round((delivered / requested) * 100)) : 100;
    return { supply, label: SUPPLIES[supply].label, unit: SUPPLIES[supply].unit, color: SUPPLIES[supply].color, available, reserved, inTransit, delivered, requested, unmet, fulfillmentPct };
  });

  const byPriority: PriorityBreakdown[] = (['critical', 'high', 'standard'] as Priority[]).map(priority => {
    const items = state.requests.filter(r => r.priority === priority);
    return {
      priority,
      total: items.length,
      delivered: items.filter(r => r.status === 'delivered').length,
      active: items.filter(r => r.status === 'active').length,
      blocked: items.filter(r => r.status === 'blocked').length,
      pending: items.filter(r => r.status === 'pending').length,
    };
  });

  const assignedCount = state.vehicles.filter(v => v.status === 'assigned').length;
  const fleetUtilizationPct = state.vehicles.length ? Math.round((assignedCount / state.vehicles.length) * 100) : 0;
  const blockedRoads = state.roads.filter(r => r.blocked).length;
  const waterloggedRoads = state.roads.filter(r => !r.blocked && r.risk >= 0.25).length;
  const openRoads = state.roads.length - blockedRoads - waterloggedRoads;
  const avgRoadRiskPct = state.roads.length
    ? Math.round((state.roads.reduce((sum, r) => sum + (r.blocked ? 1 : r.risk), 0) / state.roads.length) * 100)
    : 0;

  return { bySupply, byPriority, fleetUtilizationPct, openRoads, waterloggedRoads, blockedRoads, avgRoadRiskPct };
}

export function getAgentTelemetry(state: SimulationState): AgentStats[] {
  return AGENTS.map(agent => {
    const events = state.events.filter(e => e.agent === agent.id);
    return {
      id: agent.id,
      name: agent.name,
      role: agent.role,
      action: agent.action,
      totalEvents: events.length,
      warningEvents: events.filter(e => e.kind === 'warning' || e.kind === 'error').length,
      successEvents: events.filter(e => e.kind === 'success').length,
      latestEvent: events.at(-1),
    };
  });
}

import { seedState } from './seed';
import { SUPPLIES } from './types';
import type { AgentId, MapNode, Road, Shipment, SimulationAction, SimulationState, Supplier, ReliefRequest, Vehicle, RequestInput, Supply, Scenario } from './types';

export interface RouteResult { route: string[]; km: number; etaMinutes: number }
const round = (n: number) => Math.round(n * 100) / 100;
const roadBetween = (roads: Road[], a: string, b: string) => roads.find(r => (r.from === a && r.to === b) || (r.from === b && r.to === a));
const travelMinutes = (r: Road) => r.km * 2 * (1 + r.risk * 0.5);
const traversable = (r: Road) => !r.blocked && Number.isFinite(r.km) && r.km > 0 && r.risk < 0.85;

/** Dijkstra minimizes distance plus a risk penalty; closed/high-risk links are excluded. */
export function findRoute(nodes: MapNode[], roads: Road[], from: string, to: string): RouteResult | null {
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
      if (!traversable(road)) continue;
      const neighbor = road.from === current ? road.to : road.to === current ? road.from : undefined;
      if (!neighbor || !remaining.has(neighbor)) continue;
      const candidate = best + road.km * (1 + Math.max(0, road.risk) * 3);
      if (candidate < (distance.get(neighbor) ?? Infinity)) { distance.set(neighbor, candidate); previous.set(neighbor, current); }
    }
  }
  if (!previous.has(to)) return null;
  const route = [to];
  while (route[0] !== from) { const prev = previous.get(route[0]); if (!prev) return null; route.unshift(prev); }
  let km = 0, etaMinutes = 0;
  for (let i = 0; i < route.length - 1; i++) { const r = roadBetween(roads, route[i], route[i + 1])!; km += r.km; etaMinutes += travelMinutes(r); }
  return { route, km: round(km), etaMinutes: round(etaMinutes) };
}

function nextId(s: SimulationState, prefix: string) { return `${prefix}-${s.nextId++}`; }
function event(s: SimulationState, agent: AgentId, kind: 'info' | 'success' | 'warning' | 'error', title: string, detail: string, requestId?: string) {
  s.events.push({ id: nextId(s, 'EV'), agent, kind, title, detail, time: s.clock, ...(requestId ? { requestId } : {}) });
  if (s.events.length > 150) s.events.splice(0, s.events.length - 150);
}
function fail(s: SimulationState, message: string) { s.lastError = message; }
const activeShipments = (s: SimulationState) => s.shipments.filter(sh => sh.status !== 'delivered');
const isSupply = (value: unknown): value is Supply => typeof value === 'string' && Object.hasOwn(SUPPLIES, value);

/** Inventory agent offers only unreserved stock. Quantity is never inferred by an LLM. */
function inventoryAgent(s: SimulationState, request: ReliefRequest) { return s.suppliers.filter(supplier => supplier.stock[request.supply] > 0); }

function routingAgent(s: SimulationState, vehicle: Vehicle, supplier: Supplier, request: ReliefRequest): RouteResult | null {
  const pickup = findRoute(s.nodes, s.roads, vehicle.nodeId, supplier.nodeId);
  const delivery = findRoute(s.nodes, s.roads, supplier.nodeId, request.nodeId);
  if (!pickup || !delivery) return null;
  return { route: [...pickup.route, ...delivery.route.slice(1)], km: round(pickup.km + delivery.km), etaMinutes: round(pickup.etaMinutes + delivery.etaMinutes) };
}

interface Candidate { vehicle: Vehicle; supplier: Supplier; plan: RouteResult; quantity: number; score: number }
function fleetAgent(s: SimulationState, request: ReliefRequest, suppliers: Supplier[]): Candidate | null {
  const remaining = request.quantity - request.delivered - request.allocated;
  let best: Candidate | null = null;
  for (const supplier of suppliers) for (const vehicle of s.vehicles) {
    if (vehicle.status !== 'available' || vehicle.shipmentId) continue;
    const quantity = Math.min(remaining, supplier.stock[request.supply], Math.floor(vehicle.capacityKg / SUPPLIES[request.supply].weightKg));
    if (quantity <= 0) continue;
    const plan = routingAgent(s, vehicle, supplier, request);
    if (!plan) continue;
    // Prefer completing more of the request, then shorter risk-aware trips.
    const score = plan.etaMinutes + (1 - quantity / remaining) * 40;
    if (!best || score < best.score) best = { vehicle, supplier, plan, quantity, score };
  }
  return best;
}

function pickUp(s: SimulationState, shipment: Shipment) {
  if (shipment.pickedUp) return;
  const supplier = s.suppliers.find(x => x.id === shipment.supplierId)!;
  supplier.reserved[shipment.supply] -= shipment.quantity;
  shipment.pickedUp = true;
  shipment.status = 'in-transit';
  event(s, 'dispatch', 'success', 'Supplies collected', `${shipment.quantity} ${SUPPLIES[shipment.supply].unit} loaded from ${supplier.name}. Delivery is in transit.`, shipment.requestId);
}

function dispatchAgent(s: SimulationState, request: ReliefRequest, candidate: Candidate) {
  const { vehicle, supplier, plan, quantity } = candidate;
  const shipment: Shipment = {
    id: nextId(s, 'SHP'), requestId: request.id, supplierId: supplier.id, vehicleId: vehicle.id,
    supply: request.supply, quantity, status: 'to-supplier', route: plan.route, routeIndex: 0,
    edgeProgress: 0, pickedUp: false, km: plan.km, etaMinutes: plan.etaMinutes, reroutes: 0, createdAt: s.clock,
  };
  // Reserve atomically with the assignment: available stock can never be double spent.
  supplier.stock[request.supply] -= quantity;
  supplier.reserved[request.supply] += quantity;
  request.allocated += quantity;
  request.status = 'active';
  delete request.reason;
  vehicle.status = 'assigned'; vehicle.shipmentId = shipment.id;
  s.shipments.push(shipment);
  event(s, 'inventory', 'success', 'Stock reserved', `${quantity} ${SUPPLIES[request.supply].label.toLowerCase()} reserved at ${supplier.name}.`, request.id);
  event(s, 'routing', 'success', 'Open route selected', `${plan.km.toFixed(1)} km across ${plan.route.length - 1} open links; estimated ${Math.ceil(plan.etaMinutes)} simulated minutes.`, request.id);
  event(s, 'fleet', 'success', `${vehicle.name} assigned`, `${round(quantity * SUPPLIES[request.supply].weightKg)} kg load / ${vehicle.capacityKg} kg capacity. No conflicting assignment.`, request.id);
  event(s, 'dispatch', 'info', 'Delivery dispatched', `${shipment.id} → ${request.title}. En route to the supplier.`, request.id);
  if (vehicle.nodeId === supplier.nodeId) pickUp(s, shipment);
}

function refreshRequestStatuses(s: SimulationState) {
  for (const request of s.requests) {
    if (request.delivered >= request.quantity) { request.status = 'delivered'; delete request.reason; continue; }
    const shipments = activeShipments(s).filter(sh => sh.requestId === request.id);
    if (shipments.length) {
      request.status = shipments.every(sh => sh.status === 'held') ? 'blocked' : 'active';
      if (request.status === 'blocked') request.reason = 'Delivery held: waiting for a usable vehicle or an open route.';
      else if (request.delivered + request.allocated >= request.quantity) delete request.reason;
    }
  }
}

/** Coordinator sends the highest-priority unfilled needs to inventory, routing, fleet, dispatch. */
function coordinatorAgent(s: SimulationState) {
  const priority = { critical: 0, high: 1, standard: 2 };
  const ordered = [...s.requests].sort((a, b) => priority[a.priority] - priority[b.priority] || a.createdAt - b.createdAt);
  for (const request of ordered) {
    let dispatches = 0;
    while (request.quantity > request.delivered + request.allocated && dispatches < s.vehicles.length) {
      const suppliers = inventoryAgent(s, request);
      const candidate = fleetAgent(s, request, suppliers);
      if (!candidate) {
        const free = s.vehicles.some(v => v.status === 'available' && !v.shipmentId);
        const reason = !suppliers.length ? 'Waiting for regional stock.' : !free ? 'Waiting for an available vehicle.' : 'No open route or sufficient vehicle capacity.';
        if (request.reason !== reason) event(s, 'coordinator', 'warning', 'Request queued safely', `${request.title}: ${reason}`, request.id);
        request.reason = reason;
        if (!request.allocated) request.status = !suppliers.length || !free ? 'pending' : 'blocked';
        break;
      }
      dispatchAgent(s, request, candidate); dispatches++;
    }
  }
  refreshRequestStatuses(s);
}

function planRemaining(s: SimulationState, shipment: Shipment, vehicle: Vehicle): { plan: RouteResult; progress: number } | null {
  const supplier = s.suppliers.find(x => x.id === shipment.supplierId)!;
  const request = s.requests.find(x => x.id === shipment.requestId)!;
  const nextNode = shipment.route[shipment.routeIndex + 1];
  const currentEdge = nextNode ? roadBetween(s.roads, vehicle.nodeId, nextNode) : undefined;
  // When a link remains open, finish its in-progress traversal; never jump to another junction.
  const preserveEdge = shipment.edgeProgress > 0 && currentEdge && traversable(currentEdge);
  const start = preserveEdge ? nextNode : vehicle.nodeId;
  let plan: RouteResult | null;
  if (shipment.pickedUp) plan = findRoute(s.nodes, s.roads, start, request.nodeId);
  else {
    const a = findRoute(s.nodes, s.roads, start, supplier.nodeId);
    const b = findRoute(s.nodes, s.roads, supplier.nodeId, request.nodeId);
    plan = a && b ? { route: [...a.route, ...b.route.slice(1)], km: a.km + b.km, etaMinutes: a.etaMinutes + b.etaMinutes } : null;
  }
  if (!plan) return null;
  if (preserveEdge) plan = {
    route: [vehicle.nodeId, ...plan.route], km: round(plan.km + currentEdge.km),
    etaMinutes: round(plan.etaMinutes + travelMinutes(currentEdge) * (1 - shipment.edgeProgress)),
  };
  return { plan, progress: preserveEdge ? shipment.edgeProgress : 0 };
}

function replan(s: SimulationState) {
  for (const shipment of activeShipments(s)) {
    const vehicle = s.vehicles.find(v => v.id === shipment.vehicleId)!;
    if (vehicle.status === 'unavailable') continue;
    const wasHeld = shipment.status === 'held';
    const planned = planRemaining(s, shipment, vehicle);
    if (!planned) {
      if (!wasHeld) event(s, 'routing', 'warning', 'Delivery held at a junction', `${shipment.id}: no open path. Vehicle stays at its last confirmed junction; reserved stock is retained.`, shipment.requestId);
      shipment.status = 'held'; shipment.route = []; shipment.routeIndex = 0; shipment.edgeProgress = 0; shipment.etaMinutes = 0;
      continue;
    }
    const { plan, progress } = planned;
    const previous = shipment.route.slice(shipment.routeIndex);
    const changed = previous.join('|') !== plan.route.join('|');
    if (changed || wasHeld) {
      shipment.reroutes++; s.totalReroutes++;
      shipment.route = plan.route; shipment.routeIndex = 0; shipment.edgeProgress = progress; shipment.km = round(plan.km);
      shipment.etaMinutes = round(plan.etaMinutes);
      event(s, 'routing', 'success', wasHeld ? 'Delivery resumed' : 'Route replanned automatically', `${shipment.id}: ${plan.km.toFixed(1)} km via open links; ${Math.ceil(plan.etaMinutes)} simulated minutes remaining.`, shipment.requestId);
      event(s, 'fleet', 'info', 'Vehicle guidance updated', `${vehicle.name} received the revised route.`, shipment.requestId);
    } else {
      shipment.etaMinutes = round(plan.etaMinutes);
    }
    shipment.status = shipment.pickedUp ? 'in-transit' : 'to-supplier';
  }
  refreshRequestStatuses(s);
}

function completeDelivery(s: SimulationState, shipment: Shipment, vehicle: Vehicle) {
  const request = s.requests.find(r => r.id === shipment.requestId)!;
  request.delivered += shipment.quantity; request.allocated -= shipment.quantity;
  shipment.status = 'delivered'; shipment.deliveredAt = s.clock; shipment.etaMinutes = 0; shipment.edgeProgress = 0;
  vehicle.status = 'available'; delete vehicle.shipmentId;
  event(s, 'dispatch', 'success', 'Relief delivered', `${shipment.quantity} ${SUPPLIES[shipment.supply].unit} delivered to ${s.nodes.find(n => n.id === request.nodeId)?.name}.`, request.id);
  if (request.delivered >= request.quantity) { request.status = 'delivered'; delete request.reason; event(s, 'coordinator', 'success', 'Request fulfilled', `${request.title} is complete. ${request.people} people represented by this request.`, request.id); }
  else request.status = request.allocated > 0 ? 'active' : 'pending';
}

function remainingEta(s: SimulationState, shipment: Shipment) {
  let eta = 0;
  for (let i = shipment.routeIndex; i < shipment.route.length - 1; i++) {
    const road = roadBetween(s.roads, shipment.route[i], shipment.route[i + 1]);
    if (road) eta += travelMinutes(road) * (i === shipment.routeIndex ? 1 - shipment.edgeProgress : 1);
  }
  return round(eta);
}

function monitorDeliveries(s: SimulationState, minutes: number) {
  for (const shipment of activeShipments(s)) {
    if (shipment.status === 'held') continue;
    const vehicle = s.vehicles.find(v => v.id === shipment.vehicleId)!;
    if (vehicle.status === 'unavailable') continue;
    const supplier = s.suppliers.find(x => x.id === shipment.supplierId)!;
    let budget = minutes;
    while (budget > 0 && shipment.routeIndex < shipment.route.length - 1) {
      const nextNode = shipment.route[shipment.routeIndex + 1];
      const road = roadBetween(s.roads, vehicle.nodeId, nextNode);
      if (!road || !traversable(road)) break;
      const duration = travelMinutes(road);
      const remaining = duration * (1 - shipment.edgeProgress);
      if (budget + 1e-8 < remaining) { shipment.edgeProgress += budget / duration; budget = 0; }
      else {
        budget -= remaining; vehicle.nodeId = nextNode; shipment.routeIndex++; shipment.edgeProgress = 0;
        if (!shipment.pickedUp && vehicle.nodeId === supplier.nodeId) pickUp(s, shipment);
      }
    }
    shipment.etaMinutes = remainingEta(s, shipment);
    if (shipment.route.length && shipment.routeIndex === shipment.route.length - 1 && shipment.pickedUp) completeDelivery(s, shipment, vehicle);
  }
}

function weatherAgent(s: SimulationState, scenario: Scenario) {
  s.weather.updatedAt = s.clock;
  if (scenario === 'flood') {
    s.weather = { temperature: 23, rainMm: 68, windKph: 42, condition: 'Severe rainfall', level: 'severe', updatedAt: s.clock, source: 'simulation' };
    // Close a future edge on an actual active route to demonstrate reactive collaboration.
    let target: Road | undefined;
    for (const shipment of activeShipments(s)) {
      const start = Math.min(shipment.routeIndex + (shipment.edgeProgress > 0 ? 1 : 0), shipment.route.length - 2);
      for (let i = Math.max(start, 0); i < shipment.route.length - 1; i++) {
        const edge = roadBetween(s.roads, shipment.route[i], shipment.route[i + 1]);
        if (edge && !edge.blocked) { target = edge; break; }
      }
      if (target) break;
    }
    target ??= s.roads.find(r => r.from === 'abids' && r.to === 'afzal' && !r.blocked) ?? s.roads.find(r => !r.blocked);
    if (target) {
      target.blocked = true; target.risk = 1;
      const from = s.nodes.find(n => n.id === target!.from)?.name;
      const to = s.nodes.find(n => n.id === target!.to)?.name;
      event(s, 'weather', 'warning', 'Flood event detected', `${target.id}: ${from} → ${to} closed in the simulation. Routing agent notified.`);
    } else event(s, 'weather', 'warning', 'Flood network already isolated', 'All demonstration links are already closed. Deliveries remain held.');
  }
  if (scenario === 'clear') {
    for (const road of s.roads) { road.blocked = false; road.risk = 0.05; }
    for (const vehicle of s.vehicles) if (vehicle.status === 'unavailable') vehicle.status = vehicle.shipmentId ? 'assigned' : 'available';
    s.weather = { temperature: 27, rainMm: 0, windKph: 10, condition: 'Conditions improving', level: 'normal', updatedAt: s.clock, source: 'simulation' };
    event(s, 'weather', 'success', 'Corridors reopened', 'All demonstration links reopened and unavailable vehicles repaired. Held deliveries will be retried.');
  }
}

function breakdown(s: SimulationState) {
  const shipment = activeShipments(s).find(sh => !sh.pickedUp && s.vehicles.find(v => v.id === sh.vehicleId)?.status !== 'unavailable')
    ?? activeShipments(s).find(sh => s.vehicles.find(v => v.id === sh.vehicleId)?.status !== 'unavailable');
  const vehicle = shipment ? s.vehicles.find(v => v.id === shipment.vehicleId) : s.vehicles.find(v => v.status === 'available');
  if (!vehicle) { event(s, 'fleet', 'warning', 'No available vehicle to interrupt', 'All vehicles are already unavailable. Clear incidents to restore them.'); return; }
  vehicle.status = 'unavailable';
  if (shipment && !shipment.pickedUp) {
    const supplier = s.suppliers.find(x => x.id === shipment.supplierId)!;
    const request = s.requests.find(r => r.id === shipment.requestId)!;
    supplier.stock[shipment.supply] += shipment.quantity; supplier.reserved[shipment.supply] -= shipment.quantity;
    request.allocated -= shipment.quantity; request.status = 'pending'; delete request.reason;
    s.shipments = s.shipments.filter(sh => sh.id !== shipment.id); delete vehicle.shipmentId;
    event(s, 'fleet', 'warning', 'Vehicle interrupted before pickup', `${vehicle.name} is unavailable. ${shipment.quantity} units returned to available stock; coordinator will assign another vehicle.`, request.id);
  } else if (shipment) {
    shipment.status = 'held'; shipment.route = []; shipment.routeIndex = 0; shipment.edgeProgress = 0; shipment.etaMinutes = 0;
    event(s, 'fleet', 'warning', 'Loaded vehicle held for repair', `${vehicle.name} retains its cargo at the last confirmed junction. Clear incidents to repair it; cargo is not duplicated or teleported.`, shipment.requestId);
  } else event(s, 'fleet', 'warning', 'Vehicle unavailable', `${vehicle.name} is removed from the assignment pool until incidents are cleared.`);
}

function validateRequest(s: SimulationState, p: RequestInput): string | null {
  if (!p || typeof p.title !== 'string' || p.title.trim().length < 3 || p.title.trim().length > 100) return 'Use a request title between 3 and 100 characters.';
  if (!s.nodes.some(n => n.id === p.nodeId && (n.kind === 'shelter' || n.kind === 'hospital'))) return 'Select a valid shelter or hospital destination.';
  if (!isSupply(p.supply)) return 'Choose a valid supply type.';
  if (!['critical', 'high', 'standard'].includes(p.priority)) return 'Choose a valid priority.';
  if (!Number.isSafeInteger(p.quantity) || p.quantity < 1 || p.quantity > 100000) return 'Quantity must be a whole number from 1 to 100,000.';
  if (!Number.isSafeInteger(p.people) || p.people < 1 || p.people > 1000000) return 'People must be a whole number from 1 to 1,000,000.';
  return null;
}

function addRequest(s: SimulationState, payload: RequestInput) {
  const error = validateRequest(s, payload);
  if (error) { fail(s, error); return; }
  const request: ReliefRequest = { ...payload, title: payload.title.trim(), id: nextId(s, 'REQ'), createdAt: s.clock, delivered: 0, allocated: 0, status: 'pending' };
  s.requests.push(request);
  event(s, 'coordinator', 'info', 'New relief request', `${request.title}: ${request.quantity} ${SUPPLIES[request.supply].unit}, ${request.priority} priority.`, request.id);
}

export const createInitialState = seedState;

/** All reducer mutations happen on a structured clone; caller state is never mutated. */
export function simulationReducer(state: SimulationState, action: SimulationAction): SimulationState {
  if (action.type === 'RESET') return createInitialState();
  if (action.type === 'TICK' && !state.running) return state;
  const s = structuredClone(state);
  delete s.lastError;
  switch (action.type) {
    case 'START':
      s.running = true;
      if (!state.running) event(s, 'coordinator', 'success', 'Swarm activated', 'Six deterministic specialist agents are coordinating this simulation. Critical requests are evaluated first.');
      replan(s); coordinatorAgent(s); break;
    case 'PAUSE': s.running = false; break;
    case 'CLEAR_ERROR': break;
    case 'SPEED':
      if (Number.isFinite(action.speed) && action.speed > 0 && action.speed <= 20) s.speed = action.speed;
      else fail(s, 'Playback speed must be greater than zero and at most 20.');
      break;
    case 'TICK': {
      const minutes = action.minutes ?? 1;
      if (!Number.isFinite(minutes) || minutes <= 0 || minutes > 60) { fail(s, 'A simulation step must be between 0 and 60 minutes.'); break; }
      s.clock = round(s.clock + minutes); s.weather.updatedAt = s.clock;
      replan(s); monitorDeliveries(s, minutes); coordinatorAgent(s); break;
    }
    case 'REQUEST': addRequest(s, action.payload); if (!s.lastError && s.running) coordinatorAgent(s); break;
    case 'RESTOCK': {
      const supplier = s.suppliers.find(x => x.id === action.supplierId);
      if (!supplier || !isSupply(action.supply) || !Number.isSafeInteger(action.quantity) || action.quantity < 1 || action.quantity > 100000) { fail(s, 'Select a supplier and a restock quantity from 1 to 100,000.'); break; }
      supplier.stock[action.supply] += action.quantity;
      event(s, 'inventory', 'success', 'Regional stock replenished', `${supplier.name} received ${action.quantity} ${SUPPLIES[action.supply].unit} of ${SUPPLIES[action.supply].label.toLowerCase()}.`);
      if (s.running) coordinatorAgent(s); break;
    }
    case 'TOGGLE_ROAD': {
      const road = s.roads.find(r => r.id === action.roadId);
      if (!road) { fail(s, 'That road is not in this demonstration network.'); break; }
      road.blocked = !road.blocked; road.risk = road.blocked ? 1 : 0.05;
      event(s, 'weather', road.blocked ? 'warning' : 'success', road.blocked ? 'Road manually closed' : 'Road reopened', `${road.id} changed in the simulation. Routing agent notified.`);
      replan(s); if (s.running || s.shipments.length) coordinatorAgent(s); break;
    }
    case 'SET_ROAD_RISK': {
      const road = s.roads.find(r => r.id === action.roadId);
      if (!road) { fail(s, 'That road is not in this demonstration network.'); break; }
      if (!Number.isFinite(action.risk) || action.risk < 0 || action.risk > 1) { fail(s, 'Road risk must be between 0 and 1.'); break; }
      road.risk = round(action.risk);
      road.blocked = road.risk >= 0.85;
      const label = road.blocked ? 'impassable' : road.risk >= 0.35 ? 'waterlogged' : 'clear';
      event(s, 'weather', road.risk >= 0.35 ? 'warning' : 'success', `Corridor status: ${label}`, `${road.id} hazard risk updated to ${Math.round(road.risk * 100)}%. Routing agent evaluating detours.`);
      replan(s); if (s.running || s.shipments.length) coordinatorAgent(s); break;
    }
    case 'SCENARIO':
      if (!['flood', 'breakdown', 'surge', 'clear'].includes(action.scenario)) { fail(s, 'Unknown scenario.'); break; }
      s.scenario = action.scenario;
      if (action.scenario === 'flood' || action.scenario === 'clear') weatherAgent(s, action.scenario);
      if (action.scenario === 'breakdown') breakdown(s);
      if (action.scenario === 'surge') addRequest(s, { title: 'Emergency demand surge at Miyapur', nodeId: 'miyapur', supply: 'water', quantity: 700, priority: 'critical', people: 700 });
      replan(s); if (s.running || s.shipments.length) coordinatorAgent(s); break;
    default: return state;
  }
  return s;
}

export function getMetrics(s: SimulationState) {
  return {
    pendingRequests: s.requests.filter(r => r.status !== 'delivered').length,
    activeDeliveries: s.shipments.filter(sh => sh.status !== 'delivered').length,
    deliveredUnits: s.requests.reduce((sum, r) => sum + r.delivered, 0),
    // Request-based estimate; one person may appear in more than one request.
    peopleServed: s.requests.reduce((sum, r) => sum + Math.floor(r.people * Math.min(1, r.delivered / r.quantity)), 0),
    availableVehicles: s.vehicles.filter(v => v.status === 'available').length,
    totalStock: s.suppliers.reduce((sum, sp) => sum + Object.values(sp.stock).reduce((a, b) => a + b, 0), 0),
    blockedRoads: s.roads.filter(r => r.blocked).length,
    reroutes: s.totalReroutes,
  };
}

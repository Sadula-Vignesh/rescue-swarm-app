import { useEffect, useReducer, useState } from 'react';
import { createInitialState, simulationReducer } from './engine';
import { SUPPLIES, type SimulationState, type Supply } from './types';

const KEY = 'rescue-swarm:mission:v1';
const integer = (n: unknown, min = 0, max = 1_000_000_000): n is number => typeof n === 'number' && Number.isSafeInteger(n) && n >= min && n <= max;
const finite = (n: unknown, min = 0, max = 1_000_000_000): n is number => typeof n === 'number' && Number.isFinite(n) && n >= min && n <= max;
const string = (s: unknown, max = 300): s is string => typeof s === 'string' && s.length > 0 && s.length <= max;
const supplies = Object.keys(SUPPLIES) as Supply[];

/** Parse an untrusted local snapshot. Reject corruption rather than resume unsafe assignments. */
export function restoreSimulation(raw: string | null): SimulationState {
  const fresh = createInitialState();
  try {
    if (!raw || raw.length > 2_000_000) return fresh;
    const state = JSON.parse(raw) as SimulationState;
    const arrays = ['nodes', 'roads', 'suppliers', 'vehicles', 'requests', 'shipments', 'events'] as const;
    if (!state || state.version !== 1 || !finite(state.clock) || !integer(state.nextId, 100) || !finite(state.speed, .01, 20)
      || !integer(state.totalReroutes) || !['normal', 'flood', 'breakdown', 'surge', 'clear'].includes(state.scenario)
      || !arrays.every(key => Array.isArray(state[key]))) return fresh;
    if (state.requests.length > 1000 || state.shipments.length > 5000 || state.events.length > 150) return fresh;
    for (const key of arrays) {
      if (state[key].some(item => !item || !string(item.id, 80)) || new Set(state[key].map(item => item.id)).size !== state[key].length) return fresh;
    }
    // The app edits road availability and operational data, never the seed network itself.
    for (const key of ['nodes', 'roads', 'suppliers', 'vehicles'] as const) {
      if (state[key].length !== fresh[key].length || state[key].some(item => !fresh[key].some(known => known.id === item.id))) return fresh;
    }
    const nodeIds = new Set(fresh.nodes.map(node => node.id));
    const destinations = new Set(fresh.nodes.filter(n => n.kind === 'shelter' || n.kind === 'hospital').map(n => n.id));
    for (const road of state.roads) {
      const known = fresh.roads.find(r => r.id === road.id)!;
      if (road.from !== known.from || road.to !== known.to || road.km !== known.km || typeof road.blocked !== 'boolean' || !finite(road.risk, 0, 1)) return fresh;
    }
    for (const supplier of state.suppliers) {
      if (supplier.nodeId !== fresh.suppliers.find(s => s.id === supplier.id)!.nodeId || !supplier.stock || !supplier.reserved
        || supplies.some(s => !integer(supplier.stock[s]) || !integer(supplier.reserved[s]))) return fresh;
    }
    for (const request of state.requests) {
      if (!string(request.title, 100) || !destinations.has(request.nodeId) || !supplies.includes(request.supply)
        || !['critical', 'high', 'standard'].includes(request.priority) || !['pending', 'active', 'delivered', 'blocked'].includes(request.status)
        || !integer(request.quantity, 1, 100000) || !integer(request.people, 1, 1000000) || !integer(request.delivered) || !integer(request.allocated)
        || request.delivered + request.allocated > request.quantity || !finite(request.createdAt, 0, state.clock)
        || (request.reason !== undefined && !string(request.reason))) return fresh;
    }
    for (const vehicle of state.vehicles) {
      if (!nodeIds.has(vehicle.nodeId) || !['available', 'assigned', 'unavailable'].includes(vehicle.status)
        || vehicle.capacityKg !== fresh.vehicles.find(v => v.id === vehicle.id)!.capacityKg
        || (vehicle.shipmentId !== undefined && !string(vehicle.shipmentId, 80))) return fresh;
    }
    for (const shipment of state.shipments) {
      const request = state.requests.find(r => r.id === shipment.requestId);
      const supplier = state.suppliers.find(s => s.id === shipment.supplierId);
      const vehicle = state.vehicles.find(v => v.id === shipment.vehicleId);
      if (!request || !supplier || !vehicle || shipment.supply !== request.supply || !integer(shipment.quantity, 1, request.quantity)
        || shipment.quantity * SUPPLIES[shipment.supply].weightKg > vehicle.capacityKg
        || !['to-supplier', 'in-transit', 'held', 'delivered'].includes(shipment.status)
        || !Array.isArray(shipment.route) || shipment.route.length > 100 || shipment.route.some(id => !nodeIds.has(id))
        || !integer(shipment.routeIndex) || !finite(shipment.edgeProgress, 0, 1) || typeof shipment.pickedUp !== 'boolean'
        || !finite(shipment.km) || !finite(shipment.etaMinutes) || !integer(shipment.reroutes) || !finite(shipment.createdAt, 0, state.clock)) return fresh;
      if (shipment.status === 'held') {
        if (shipment.route.length || shipment.routeIndex || shipment.edgeProgress || shipment.etaMinutes) return fresh;
      } else {
        if (!shipment.route.length || shipment.routeIndex >= shipment.route.length || shipment.route.at(-1) !== request.nodeId) return fresh;
        if (shipment.status !== 'delivered' && vehicle.nodeId !== shipment.route[shipment.routeIndex]) return fresh;
        for (let i = 0; i < shipment.route.length - 1; i++) {
          const road = state.roads.find(r => (r.from === shipment.route[i] && r.to === shipment.route[i + 1]) || (r.to === shipment.route[i] && r.from === shipment.route[i + 1]));
          if (!road || (shipment.status !== 'delivered' && i >= shipment.routeIndex && (road.blocked || road.risk >= .85))) return fresh;
        }
      }
      if (shipment.status === 'to-supplier' && shipment.pickedUp || shipment.status === 'in-transit' && !shipment.pickedUp) return fresh;
      if (shipment.status === 'delivered' && (!shipment.pickedUp || !finite(shipment.deliveredAt, 0, state.clock))) return fresh;
    }
    // These links prevent stale reservations, duplicated cargo, and orphaned vehicle assignments.
    const active = state.shipments.filter(s => s.status !== 'delivered');
    for (const vehicle of state.vehicles) {
      const missions = active.filter(s => s.vehicleId === vehicle.id);
      if (missions.length > 1 || (missions.length && (vehicle.shipmentId !== missions[0].id || vehicle.status === 'available'))
        || (!missions.length && (vehicle.shipmentId !== undefined || vehicle.status === 'assigned'))) return fresh;
    }
    for (const request of state.requests) {
      const assigned = active.filter(s => s.requestId === request.id).reduce((sum, s) => sum + s.quantity, 0);
      const delivered = state.shipments.filter(s => s.requestId === request.id && s.status === 'delivered').reduce((sum, s) => sum + s.quantity, 0);
      if (request.allocated !== assigned || request.delivered !== delivered || (request.status === 'delivered') !== (request.delivered === request.quantity)) return fresh;
    }
    for (const supplier of state.suppliers) for (const supply of supplies) {
      if (supplier.reserved[supply] !== active.filter(s => s.supplierId === supplier.id && s.supply === supply && !s.pickedUp).reduce((sum, s) => sum + s.quantity, 0)) return fresh;
    }
    if (!state.weather || state.weather.source !== 'simulation' || !string(state.weather.condition, 100)
      || !['normal', 'watch', 'severe'].includes(state.weather.level) || !finite(state.weather.temperature, -100, 100)
      || !finite(state.weather.rainMm) || !finite(state.weather.windKph) || !finite(state.weather.updatedAt, 0, state.clock)) return fresh;
    for (const event of state.events) {
      if (!['coordinator', 'weather', 'inventory', 'routing', 'fleet', 'dispatch'].includes(event.agent)
        || !['info', 'success', 'warning', 'error'].includes(event.kind) || !finite(event.time, 0, state.clock)
        || !string(event.title, 100) || !string(event.detail, 1000)
        || (event.requestId !== undefined && !state.requests.some(r => r.id === event.requestId))) return fresh;
    }
    const ids = [...state.requests, ...state.shipments, ...state.events].map(item => Number(item.id.split('-').at(-1)));
    if (ids.some(id => !integer(id) || id >= state.nextId)) return fresh;
    // Static labels and geometry come from trusted seed data, not localStorage.
    state.nodes = fresh.nodes;
    state.suppliers = state.suppliers.map(s => ({ ...fresh.suppliers.find(x => x.id === s.id)!, stock: s.stock, reserved: s.reserved }));
    state.vehicles = state.vehicles.map(v => ({ ...fresh.vehicles.find(x => x.id === v.id)!, nodeId: v.nodeId, status: v.status, ...(v.shipmentId ? { shipmentId: v.shipmentId } : {}) }));
    return { ...state, running: false, lastError: undefined };
  } catch { return fresh; }
}

function load(): SimulationState {
  try { return restoreSimulation(localStorage.getItem(KEY)); }
  catch { return createInitialState(); }
}

export function useSimulation() {
  const [state, dispatch] = useReducer(simulationReducer, undefined, load);
  const [storageWarning, setStorageWarning] = useState(false);
  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(state)); setStorageWarning(false); }
    catch { setStorageWarning(true); }
  }, [state]);
  useEffect(() => {
    if(!state.running) return;
    const timer = window.setInterval(() => {
      if(document.visibilityState === 'visible') dispatch({ type: 'TICK', minutes: .5 * state.speed });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [state.running, state.speed]);
  return { state, dispatch, storageWarning };
}

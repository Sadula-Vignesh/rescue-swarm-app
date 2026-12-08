import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createInitialState, findRoute, getMetrics, simulationReducer } from '../src/core/engine';
import { SUPPLIES } from '../src/core/types';
import type { SimulationState, Supply } from '../src/core/types';

const start = () => simulationReducer(createInitialState(), { type: 'START' });
const supplies = Object.keys(SUPPLIES) as Supply[];
function totals(s: SimulationState) {
  return Object.fromEntries(supplies.map(supply => [supply,
    s.suppliers.reduce((n, sp) => n + sp.stock[supply] + sp.reserved[supply], 0)
    + s.shipments.filter(sh => sh.supply === supply && sh.pickedUp && sh.status !== 'delivered').reduce((n, sh) => n + sh.quantity, 0)
    + s.requests.filter(r => r.supply === supply).reduce((n, r) => n + r.delivered, 0),
  ]));
}
function assertInvariants(s: SimulationState) {
  for (const sp of s.suppliers) for (const supply of supplies) {
    assert.ok(sp.stock[supply] >= 0, 'Available stock cannot be negative');
    assert.ok(sp.reserved[supply] >= 0, 'Reservations cannot be negative');
    const pending = s.shipments.filter(sh => sh.supplierId === sp.id && sh.supply === supply && !sh.pickedUp && sh.status !== 'delivered').reduce((n, sh) => n + sh.quantity, 0);
    assert.equal(sp.reserved[supply], pending, 'Reservations exactly match uncollected cargo');
  }
  for (const vehicle of s.vehicles) {
    const active = s.shipments.filter(sh => sh.vehicleId === vehicle.id && sh.status !== 'delivered');
    assert.ok(active.length <= 1, 'A vehicle cannot have conflicting assignments');
    if (active.length) {
      assert.equal(vehicle.shipmentId, active[0].id);
      assert.ok(active[0].quantity * SUPPLIES[active[0].supply].weightKg <= vehicle.capacityKg);
    }
  }
  for (const request of s.requests) {
    const allocated = s.shipments.filter(sh => sh.requestId === request.id && sh.status !== 'delivered').reduce((n, sh) => n + sh.quantity, 0);
    assert.equal(request.allocated, allocated);
    assert.ok(request.delivered + request.allocated <= request.quantity);
  }
  for (const sh of s.shipments.filter(x => x.status !== 'delivered')) {
    if (sh.status === 'held') { assert.deepEqual(sh.route, []); continue; }
    for (let i = sh.routeIndex; i < sh.route.length - 1; i++) {
      const road = s.roads.find(r => (r.from === sh.route[i] && r.to === sh.route[i + 1]) || (r.to === sh.route[i] && r.from === sh.route[i + 1]));
      assert.ok(road && !road.blocked && road.risk < 0.85, 'Active route cannot contain an unsafe remaining segment');
    }
  }
}

test('seed is independent, fictional and paused; start allocates within all constraints', () => {
  const a = createInitialState(); const b = createInitialState();
  a.suppliers[0].stock.water = 0;
  assert.ok(b.suppliers[0].stock.water > 0);
  assert.equal(b.running, false);
  const s = simulationReducer(b, { type: 'START' });
  assert.equal(s.shipments.length, 4);
  assert.equal(s.requests[0].status, 'active');
  assertInvariants(s);
  assert.deepEqual(totals(s), totals(b));
});

test('Dijkstra excludes blocked roads and reports unreachable destination', () => {
  const s = createInitialState();
  const original = findRoute(s.nodes, s.roads, 'abids', 'koti');
  assert.deepEqual(original?.route, ['abids', 'koti']);
  s.roads.find(r => r.from === 'abids' && r.to === 'koti')!.blocked = true;
  const alternate = findRoute(s.nodes, s.roads, 'abids', 'koti');
  assert.ok(alternate && alternate.route.length > 2);
  for (const road of s.roads) if (road.from === 'koti' || road.to === 'koti') road.blocked = true;
  assert.equal(findRoute(s.nodes, s.roads, 'abids', 'koti'), null);
  assert.equal(findRoute(s.nodes, s.roads, 'missing', 'koti'), null);
});

test('pause stops motion and reducer never mutates previous state', () => {
  const s = start(); const before = structuredClone(s);
  const advanced = simulationReducer(s, { type: 'TICK', minutes: 1 });
  assert.deepEqual(s, before);
  assert.equal(advanced.clock, 1);
  assert.ok(advanced.shipments.some(sh => sh.edgeProgress > 0));
  const paused = simulationReducer(advanced, { type: 'PAUSE' });
  assert.equal(simulationReducer(paused, { type: 'TICK', minutes: 10 }), paused);
});

test('flood triggers collaborative safe rerouting and preserves inventory', () => {
  let s = start(); const before = totals(s);
  s = simulationReducer(s, { type: 'SCENARIO', scenario: 'flood' });
  assert.ok(s.roads.some(r => r.blocked));
  assert.ok(s.totalReroutes > 0);
  assert.equal(s.weather.level, 'severe');
  assert.ok(s.events.some(e => e.agent === 'weather' && e.title.includes('Flood')));
  assert.ok(s.events.some(e => e.agent === 'routing' && e.title.includes('replanned')));
  assert.ok(s.events.some(e => e.agent === 'fleet' && e.title.includes('guidance')));
  assertInvariants(s); assert.deepEqual(totals(s), before);
});

test('safe segment progress survives a future-edge replan', () => {
  let s = simulationReducer(start(), { type: 'TICK', minutes: 1 });
  const id = s.shipments[0].id;
  const before = s.shipments.find(sh => sh.id === id)!;
  const progress = before.edgeProgress;
  const a = before.route[before.routeIndex]; const b = before.route[before.routeIndex + 1];
  s = simulationReducer(s, { type: 'SCENARIO', scenario: 'flood' });
  const after = s.shipments.find(sh => sh.id === id)!;
  assert.equal(after.route[0], a); assert.equal(after.route[1], b);
  assert.equal(after.edgeProgress, progress);
  assertInvariants(s);
});

test('no-route delivery is held with no stale route then resumes after clearing', () => {
  let s = start();
  for (const road of s.roads.filter(r => r.from === 'charminar' || r.to === 'charminar')) s = simulationReducer(s, { type: 'TOGGLE_ROAD', roadId: road.id });
  const held = s.shipments.find(sh => sh.requestId === 'REQ-001')!;
  assert.equal(held.status, 'held'); assert.deepEqual(held.route, []);
  assert.equal(s.requests.find(r => r.id === 'REQ-001')!.status, 'blocked');
  assertInvariants(s);
  s = simulationReducer(s, { type: 'SCENARIO', scenario: 'clear' });
  assert.notEqual(s.shipments.find(sh => sh.id === held.id)!.status, 'held');
  s = simulationReducer(s, { type: 'TICK', minutes: 60 });
  assert.equal(s.requests.find(r => r.id === 'REQ-001')!.status, 'delivered');
  assertInvariants(s);
});

test('complete end-to-end demo reaches delivered and conserves every supply', () => {
  let s = start(); const before = totals(s);
  s = simulationReducer(s, { type: 'SCENARIO', scenario: 'flood' });
  for (let n = 0; n < 4; n++) s = simulationReducer(s, { type: 'TICK', minutes: 60 });
  assert.ok(s.requests.every(r => r.status === 'delivered'));
  assert.equal(getMetrics(s).deliveredUnits, 570);
  assert.equal(getMetrics(s).peopleServed, 820);
  assert.equal(getMetrics(s).availableVehicles, 5);
  assertInvariants(s); assert.deepEqual(totals(s), before);
});

test('vehicle interruption before pickup releases stock then reassigns safely', () => {
  let s = start(); const before = totals(s);
  const first = s.shipments[0];
  s = simulationReducer(s, { type: 'SCENARIO', scenario: 'breakdown' });
  assert.equal(s.vehicles.find(v => v.id === first.vehicleId)!.status, 'unavailable');
  assert.ok(!s.shipments.some(sh => sh.id === first.id));
  assert.ok(s.shipments.some(sh => sh.requestId === first.requestId && sh.vehicleId !== first.vehicleId));
  assertInvariants(s); assert.deepEqual(totals(s), before);
});

test('loaded vehicle keeps cargo when held and repairs without duplicating it', () => {
  let s = start();
  s = simulationReducer(s, { type: 'TICK', minutes: 11 });
  assert.ok(s.shipments.filter(sh => sh.status !== 'delivered').every(sh => sh.pickedUp));
  const before = totals(s);
  s = simulationReducer(s, { type: 'SCENARIO', scenario: 'breakdown' });
  const held = s.shipments.find(sh => sh.status === 'held');
  assert.ok(held && held.pickedUp);
  assertInvariants(s); assert.deepEqual(totals(s), before);
  s = simulationReducer(s, { type: 'SCENARIO', scenario: 'clear' });
  s = simulationReducer(s, { type: 'TICK', minutes: 60 });
  assert.ok(s.requests.every(r => r.status === 'delivered'));
  assert.deepEqual(totals(s), before);
});

test('stock shortage queues demand and restock automatically allocates it', () => {
  let s = createInitialState();
  for (const sp of s.suppliers) sp.stock.medical = 0;
  s = simulationReducer(s, { type: 'START' });
  assert.equal(s.requests[0].allocated, 0);
  assert.equal(s.requests[0].reason, 'Waiting for regional stock.');
  s = simulationReducer(s, { type: 'RESTOCK', supplierId: 'SUP-04', supply: 'medical', quantity: 100 });
  assert.equal(s.requests[0].allocated, 100);
  assertInvariants(s);
});

test('large requests split across capacity-constrained trips without oversupply', () => {
  let s = createInitialState(); s.requests = [];
  s = simulationReducer(s, { type: 'REQUEST', payload: { title: 'Large water request', nodeId: 'attapur', supply: 'water', quantity: 1800, priority: 'critical', people: 1800 } });
  s = simulationReducer(s, { type: 'START' });
  assert.ok(s.shipments.length > 1);
  for (let i = 0; i < 10; i++) { assertInvariants(s); s = simulationReducer(s, { type: 'TICK', minutes: 60 }); }
  assert.equal(s.requests[0].delivered, 1800); assert.equal(s.requests[0].allocated, 0);
  assertInvariants(s);
});

test('invalid inputs do not corrupt state', () => {
  let s = createInitialState();
  const payload = { title: 'Bad request', nodeId: 'attapur', supply: 'water' as const, quantity: -10, priority: 'high' as const, people: 10 };
  s = simulationReducer(s, { type: 'REQUEST', payload });
  assert.ok(s.lastError); assert.equal(s.requests.length, 4);
  s = simulationReducer(s, { type: 'REQUEST', payload: { ...payload, quantity: 5, nodeId: 'does-not-exist' } });
  assert.ok(s.lastError); assert.equal(s.requests.length, 4);
  const stock = s.suppliers[0].stock.water;
  s = simulationReducer(s, { type: 'RESTOCK', supplierId: 'SUP-01', supply: 'water', quantity: -1 });
  assert.ok(s.lastError); assert.equal(s.suppliers[0].stock.water, stock);
  s = simulationReducer(s, { type: 'SPEED', speed: Infinity });
  assert.ok(s.lastError); assert.equal(s.speed, 1);
});

test('repeated coordinator evaluations do not spam an unchanged shortage', () => {
  let s = createInitialState();
  for (const sp of s.suppliers) for (const supply of supplies) sp.stock[supply] = 0;
  s = simulationReducer(s, { type: 'START' });
  const count = s.events.length;
  for (let i = 0; i < 30; i++) s = simulationReducer(s, { type: 'TICK', minutes: 1 });
  assert.equal(s.events.length, count);
});

test('six agents participate and reset returns a clean independent scenario', () => {
  let s = start(); s = simulationReducer(s, { type: 'SCENARIO', scenario: 'flood' });
  assert.equal(new Set(s.events.map(e => e.agent)).size, 6);
  s = simulationReducer(s, { type: 'RESET' });
  assert.equal(s.running, false); assert.equal(s.shipments.length, 0); assert.equal(s.totalReroutes, 0);
  assert.equal(s.roads.filter(r => r.blocked).length, 0); assert.equal(s.requests.length, 4);
});

test('SET_ROAD_RISK adjusts hazard penalty, blocks at >=0.85, and rejects invalid risk values', () => {
  let s = start();
  const abidsKoti = s.roads.find(r => r.from === 'abids' && r.to === 'koti')!;
  s = simulationReducer(s, { type: 'SET_ROAD_RISK', roadId: abidsKoti.id, risk: 0.65 });
  const degraded = s.roads.find(r => r.id === abidsKoti.id)!;
  assert.equal(degraded.risk, 0.65);
  assert.equal(degraded.blocked, false);
  s = simulationReducer(s, { type: 'SET_ROAD_RISK', roadId: abidsKoti.id, risk: 0.9 });
  assert.equal(s.roads.find(r => r.id === abidsKoti.id)!.blocked, true);
  s = simulationReducer(s, { type: 'SET_ROAD_RISK', roadId: abidsKoti.id, risk: 1.5 });
  assert.ok(s.lastError);
});

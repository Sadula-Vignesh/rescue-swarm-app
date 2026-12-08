import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createInitialState, simulationReducer } from '../src/core/engine';
import { compareRoutes, getAgentTelemetry, getSupplyAnalytics, getVehicleTelemetry, getZoneStatus } from '../src/core/telemetry';
import { parseRoute } from '../src/core/router';

test('compareRoutes prefers safer detour when direct link has elevated waterlog risk', () => {
  let state = createInitialState();
  const abidsKoti = state.roads.find(r => r.from === 'abids' && r.to === 'koti')!;
  state = simulationReducer(state, { type: 'SET_ROAD_RISK', roadId: abidsKoti.id, risk: 0.75 });
  const result = compareRoutes(state, 'abids', 'koti');
  assert.ok(result.safeRoute && result.shortestRoute);
  assert.equal(result.routesDiffer, true);
  assert.ok(result.safeAvgRiskPct < result.shortestAvgRiskPct);
});

test('getVehicleTelemetry interpolates GPS coordinates and speed while running', () => {
  let state = simulationReducer(createInitialState(), { type: 'START' });
  const before = getVehicleTelemetry(state);
  state = simulationReducer(state, { type: 'TICK', minutes: 1.5 });
  const after = getVehicleTelemetry(state);
  assert.equal(after.length, 5);
  assert.ok(after.some(v => v.speedKph > 0 && v.progressPct > 0));
  const moved = after.some((v, idx) => v.lat !== before[idx].lat || v.lng !== before[idx].lng);
  assert.equal(moved, true);
});

test('zone status, supply analytics, and agent telemetry reflect mission updates', () => {
  let state = simulationReducer(createInitialState(), { type: 'START' });
  state = simulationReducer(state, { type: 'SCENARIO', scenario: 'flood' });
  const zones = getZoneStatus(state);
  assert.equal(zones.length, 4);
  assert.ok(zones.some(z => z.blockedRoads > 0));

  const analytics = getSupplyAnalytics(state);
  assert.equal(analytics.bySupply.length, 4);
  assert.ok(analytics.fleetUtilizationPct > 0);
  assert.ok(analytics.blockedRoads >= 1);

  const agents = getAgentTelemetry(state);
  assert.equal(agents.length, 6);
  assert.ok(agents.every(a => a.totalEvents >= 1));
});

test('parseRoute resolves hash routes, legacy anchors, and pathnames cleanly', () => {
  assert.deepEqual(parseRoute('#/'), { page: 'overview', anchor: undefined });
  assert.deepEqual(parseRoute('#/console'), { page: 'console', anchor: undefined });
  assert.deepEqual(parseRoute('#/swarm'), { page: 'swarm', anchor: undefined });
  assert.deepEqual(parseRoute('#/telemetry'), { page: 'telemetry', anchor: undefined });
  assert.deepEqual(parseRoute('#/analytics'), { page: 'analytics', anchor: undefined });
  assert.deepEqual(parseRoute('#/scenarios'), { page: 'scenarios', anchor: undefined });
  assert.deepEqual(parseRoute('#command-center'), { page: 'console' });
  assert.deepEqual(parseRoute('#mission'), { page: 'overview', anchor: 'mission' });
  assert.deepEqual(parseRoute('', '/telemetry'), { page: 'telemetry' });
});

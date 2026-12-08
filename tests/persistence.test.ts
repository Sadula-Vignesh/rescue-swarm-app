import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createInitialState, simulationReducer } from '../src/core/engine';
import { restoreSimulation } from '../src/core/useSimulation';

test('valid active and completed snapshots restore without auto-starting', () => {
  let state = simulationReducer(createInitialState(), { type: 'START' });
  state = simulationReducer(state, { type: 'TICK', minutes: 3 });
  state = simulationReducer(state, { type: 'SCENARIO', scenario: 'flood' });
  const restored = restoreSimulation(JSON.stringify(state));
  assert.equal(restored.running, false);
  assert.equal(restored.clock, state.clock);
  assert.deepEqual(restored.shipments, state.shipments);
  state = simulationReducer(state, { type: 'TICK', minutes: 60 });
  assert.deepEqual(restoreSimulation(JSON.stringify(state)).requests, state.requests);
});

test('missing, malformed, obsolete and oversized snapshots reset cleanly', () => {
  for (const raw of [null, '', '{bad json}', 'null', JSON.stringify({ version: 0 }), ' '.repeat(2_000_001)]) {
    assert.deepEqual(restoreSimulation(raw), createInitialState());
  }
});

test('bad supply enums and orphaned shipment references cannot reach the UI or reducer', () => {
  const badSupply = simulationReducer(createInitialState(), { type: 'START' });
  (badSupply.requests[0] as unknown as { supply: string }).supply = 'invalid';
  assert.equal(restoreSimulation(JSON.stringify(badSupply)).shipments.length, 0);
  const orphan = simulationReducer(createInitialState(), { type: 'START' });
  orphan.shipments[0].supplierId = 'missing';
  assert.equal(restoreSimulation(JSON.stringify(orphan)).shipments.length, 0);
});

test('corrupted stock, overlapping assignments and ID counters reset rather than duplicating cargo', () => {
  const badStock = simulationReducer(createInitialState(), { type: 'START' });
  badStock.suppliers[0].reserved.water++;
  assert.equal(restoreSimulation(JSON.stringify(badStock)).shipments.length, 0);
  const badVehicle = simulationReducer(createInitialState(), { type: 'START' });
  badVehicle.shipments[1].vehicleId = badVehicle.shipments[0].vehicleId;
  assert.equal(restoreSimulation(JSON.stringify(badVehicle)).shipments.length, 0);
  const staleId = simulationReducer(createInitialState(), { type: 'START' });
  staleId.nextId = 100;
  assert.equal(restoreSimulation(JSON.stringify(staleId)).shipments.length, 0);
});

test('held breakdown and unreachable-route snapshots are valid and recoverable', () => {
  let state = simulationReducer(createInitialState(), { type: 'START' });
  state = simulationReducer(state, { type: 'TICK', minutes: 11 });
  state = simulationReducer(state, { type: 'SCENARIO', scenario: 'breakdown' });
  const restored = restoreSimulation(JSON.stringify(state));
  assert.ok(restored.shipments.some(s => s.status === 'held'));
  let resumed = simulationReducer(restored, { type: 'SCENARIO', scenario: 'clear' });
  resumed = simulationReducer(resumed, { type: 'START' });
  resumed = simulationReducer(resumed, { type: 'TICK', minutes: 60 });
  assert.ok(resumed.requests.every(r => r.status === 'delivered'));
});

test('stored geometry cannot replace the trusted demonstration map', () => {
  const state = createInitialState();
  state.nodes[0].x = 1e9;
  state.nodes[0].name = 'altered';
  const restored = restoreSimulation(JSON.stringify(state));
  assert.deepEqual(restored.nodes, createInitialState().nodes);
});

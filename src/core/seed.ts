import type { MapNode, Road, SimulationState, Supplier } from './types';

// Fictional, hand-authored demonstration network. These are NOT operational roads.
const node = (id: string, name: string, x: number, y: number, kind: MapNode['kind'] = 'junction'): MapNode => ({
  id, name, x, y, kind, lat: 17.49 - y / 4200, lng: 78.32 + x / 4200,
});

export const SEED_NODES: MapNode[] = [
  node('gachibowli', 'Gachibowli depot', 100, 310, 'supplier'),
  node('hitec', 'HITEC supply hub', 230, 115, 'supplier'),
  node('miyapur', 'Miyapur relief center', 85, 85, 'shelter'),
  node('kukatpally', 'Kukatpally junction', 380, 85),
  node('madhapur', 'Madhapur junction', 255, 275),
  node('jubilee', 'Jubilee Hills junction', 420, 235),
  node('ameerpet', 'Ameerpet junction', 550, 155),
  node('begumpet', 'Begumpet aid station', 710, 105, 'supplier'),
  node('secunderabad', 'Secunderabad shelter', 895, 120, 'shelter'),
  node('tankbund', 'Tank Bund junction', 710, 260),
  node('banjara', 'Banjara field hospital', 435, 355, 'hospital'),
  node('mehdipatnam', 'Mehdipatnam junction', 250, 420),
  node('lakdikapul', 'Lakdikapul junction', 560, 355),
  node('abids', 'Abids relief center', 715, 405, 'shelter'),
  node('koti', 'Koti medical depot', 895, 355, 'supplier'),
  node('attapur', 'Attapur camp', 205, 560, 'shelter'),
  node('purana', 'Purana Pul crossing', 420, 510),
  node('afzal', 'Afzal Gunj crossing', 600, 520),
  node('charminar', 'Charminar field hospital', 745, 565, 'hospital'),
  node('malakpet', 'Malakpet shelter', 925, 520, 'shelter'),
];

const links: [string, string, number, number?][] = [
  ['miyapur', 'hitec', 3.2], ['miyapur', 'gachibowli', 4.3], ['hitec', 'kukatpally', 3.1],
  ['hitec', 'madhapur', 2.7], ['gachibowli', 'madhapur', 3.4], ['gachibowli', 'mehdipatnam', 4.2],
  ['kukatpally', 'ameerpet', 3.3], ['kukatpally', 'jubilee', 2.6], ['madhapur', 'jubilee', 3.1],
  ['madhapur', 'mehdipatnam', 2.7], ['jubilee', 'ameerpet', 2.8], ['jubilee', 'banjara', 2.1],
  ['ameerpet', 'begumpet', 3.0], ['ameerpet', 'lakdikapul', 3.4], ['begumpet', 'secunderabad', 3.5],
  ['begumpet', 'tankbund', 2.7], ['secunderabad', 'tankbund', 3.5], ['secunderabad', 'koti', 4.6],
  ['tankbund', 'lakdikapul', 3.2], ['tankbund', 'abids', 2.5], ['tankbund', 'koti', 3.6],
  ['banjara', 'lakdikapul', 2.3], ['banjara', 'mehdipatnam', 3.3], ['mehdipatnam', 'attapur', 3.1],
  ['mehdipatnam', 'purana', 3.4, 0.25], ['lakdikapul', 'abids', 2.9], ['lakdikapul', 'afzal', 3.0, 0.2],
  ['abids', 'koti', 3.0], ['abids', 'afzal', 2.4, 0.3], ['koti', 'malakpet', 3.3],
  ['attapur', 'purana', 4.0], ['purana', 'afzal', 3.2], ['afzal', 'charminar', 2.8],
  ['charminar', 'malakpet', 3.5], ['abids', 'malakpet', 4.4, 0.15],
];

export const SEED_ROADS: Road[] = links.map(([from, to, km, risk = 0.05], index) => ({
  id: `RD-${String(index + 1).padStart(2, '0')}`, from, to, km, risk, blocked: false,
}));

const empty = () => ({ water: 0, food: 0, medical: 0, shelter: 0 });
const supplier = (id: string, name: string, nodeId: string, stock: Supplier['stock']): Supplier => ({ id, name, nodeId, stock, reserved: empty() });

export function seedState(): SimulationState {
  return {
    version: 1, clock: 0, running: false, speed: 1,
    nodes: structuredClone(SEED_NODES), roads: structuredClone(SEED_ROADS),
    suppliers: [
      supplier('SUP-01', 'West Relief Collective', 'gachibowli', { water: 850, food: 340, medical: 40, shelter: 120 }),
      supplier('SUP-02', 'HITEC Community Hub', 'hitec', { water: 420, food: 500, medical: 130, shelter: 80 }),
      supplier('SUP-03', 'North Response Depot', 'begumpet', { water: 640, food: 250, medical: 90, shelter: 150 }),
      supplier('SUP-04', 'Koti Medical Network', 'koti', { water: 260, food: 180, medical: 320, shelter: 60 }),
    ],
    vehicles: [
      { id: 'VEH-01', name: 'Rescue 01', type: 'Medical van', nodeId: 'abids', capacityKg: 220, status: 'available' },
      { id: 'VEH-02', name: 'Rescue 02', type: 'Relief truck', nodeId: 'madhapur', capacityKg: 650, status: 'available' },
      { id: 'VEH-03', name: 'Rescue 03', type: 'All-terrain van', nodeId: 'ameerpet', capacityKg: 420, status: 'available' },
      { id: 'VEH-04', name: 'Rescue 04', type: 'Relief truck', nodeId: 'mehdipatnam', capacityKg: 800, status: 'available' },
      { id: 'VEH-05', name: 'Rescue 05', type: 'Rapid response', nodeId: 'secunderabad', capacityKg: 320, status: 'available' },
    ],
    requests: [
      { id: 'REQ-001', title: 'Urgent hospital resupply', nodeId: 'charminar', supply: 'medical', quantity: 100, priority: 'critical', people: 180, status: 'pending', createdAt: 0, delivered: 0, allocated: 0 },
      { id: 'REQ-002', title: 'Clean water for displaced families', nodeId: 'attapur', supply: 'water', quantity: 300, priority: 'high', people: 300, status: 'pending', createdAt: 0, delivered: 0, allocated: 0 },
      { id: 'REQ-003', title: 'Food kits at north shelter', nodeId: 'secunderabad', supply: 'food', quantity: 120, priority: 'high', people: 240, status: 'pending', createdAt: 0, delivered: 0, allocated: 0 },
      { id: 'REQ-004', title: 'Temporary shelter supplies', nodeId: 'malakpet', supply: 'shelter', quantity: 50, priority: 'standard', people: 100, status: 'pending', createdAt: 0, delivered: 0, allocated: 0 },
    ],
    shipments: [],
    events: [
      { id: 'EV-001', agent: 'weather', time: 0, kind: 'info', title: 'Weather monitor online', detail: 'Simulated forecast: light rain. All demonstration road links are currently open.' },
      { id: 'EV-002', agent: 'inventory', time: 0, kind: 'info', title: 'Regional suppliers connected', detail: 'Four fictional suppliers report available water, food, medical and shelter stock.' },
      { id: 'EV-003', agent: 'coordinator', time: 0, kind: 'info', title: 'Command center ready', detail: 'Four relief requests are waiting. Start the swarm to coordinate the first deliveries.' },
    ],
    weather: { temperature: 26, rainMm: 3.2, windKph: 14, condition: 'Light rain', level: 'watch', updatedAt: 0, source: 'simulation' },
    scenario: 'normal', totalReroutes: 0, nextId: 100,
  };
}

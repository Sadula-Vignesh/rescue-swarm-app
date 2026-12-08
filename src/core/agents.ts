import { BrainCircuit, CloudRain, Boxes, Route, Truck, Radio, type LucideIcon } from 'lucide-react';
import type { AgentId } from './types';
export const AGENTS: { id: AgentId; name: string; role: string; icon: LucideIcon; description: string; action: string }[] = [
  { id: 'coordinator', name: 'NEXUS', role: 'Coordinator', icon: BrainCircuit, description: 'A shared plan for a changing situation. Nexus ranks incoming requests by urgency, delegates tasks, and keeps every agent aligned.', action: 'Prioritize → delegate → reconcile' },
  { id: 'weather', name: 'SENTINEL', role: 'Hazard intelligence', icon: CloudRain, description: 'Monitors simulated conditions and road disruptions, then alerts the rest of the swarm when a route becomes unavailable.', action: 'Observe → detect → broadcast' },
  { id: 'inventory', name: 'CACHE', role: 'Supply intelligence', icon: Boxes, description: 'Matches nearby suppliers to relief needs and reserves exact quantities. Every allocation is checked against available stock.', action: 'Locate → validate → reserve' },
  { id: 'routing', name: 'PATHFINDER', role: 'Route planning', icon: Route, description: 'Searches the modelled road network, excludes blocked segments, and replans from the last safe junction as conditions change.', action: 'Evaluate → route → adapt' },
  { id: 'fleet', name: 'VECTOR', role: 'Fleet coordination', icon: Truck, description: 'Assigns available vehicles with sufficient carrying capacity. A vehicle can only serve one active assignment at a time.', action: 'Match → assign → track' },
  { id: 'dispatch', name: 'RELAY', role: 'Delivery monitoring', icon: Radio, description: 'Follows each shipment from pickup to arrival. Confirms delivered quantities and releases vehicles for the next mission.', action: 'Dispatch → monitor → confirm' },
];

import type { Dispatch } from 'react';
import { ArrowUpRight, CheckCircle2, HeartPulse, Play, RotateCcw, ShieldAlert, Truck, Waves } from 'lucide-react';
import { ClipHeadline, HairlineDraw } from '../components/ScrollMotion';
import { Reveal, Tag } from '../components/ui';
import { getMetrics } from '../core/engine';
import type { AppPage } from '../core/router';
import type { SimulationAction, SimulationState } from '../core/types';

export default function ScenariosPage({
  state,
  dispatch,
  onNavigate,
}: {
  state: SimulationState;
  dispatch: Dispatch<SimulationAction>;
  onNavigate: (page: AppPage) => void;
}) {
  const metrics = getMetrics(state);

  const launchFloodDrill = () => {
    dispatch({ type: 'RESET' });
    dispatch({ type: 'START' });
    dispatch({ type: 'TICK', minutes: 1.5 });
    dispatch({ type: 'SCENARIO', scenario: 'flood' });
    onNavigate('console');
  };

  const launchBreakdownDrill = () => {
    dispatch({ type: 'RESET' });
    dispatch({ type: 'START' });
    dispatch({ type: 'TICK', minutes: 12 });
    dispatch({ type: 'SCENARIO', scenario: 'breakdown' });
    onNavigate('console');
  };

  const launchCompoundCrisis = () => {
    dispatch({ type: 'RESET' });
    dispatch({ type: 'START' });
    dispatch({ type: 'SET_ROAD_RISK', roadId: 'RD-29', risk: 0.65 });
    dispatch({ type: 'SET_ROAD_RISK', roadId: 'RD-26', risk: 0.65 });
    dispatch({
      type: 'REQUEST',
      payload: {
        title: 'Emergency trauma kit surge',
        nodeId: 'banjara',
        supply: 'medical',
        quantity: 90,
        priority: 'critical',
        people: 140,
      },
    });
    dispatch({ type: 'SCENARIO', scenario: 'flood' });
    onNavigate('console');
  };

  const launchSurgeDrill = () => {
    dispatch({ type: 'START' });
    dispatch({ type: 'SCENARIO', scenario: 'surge' });
    onNavigate('console');
  };

  const walkthrough = [
    { done: state.clock > 0 || state.running, code: '01', title: 'Start the autonomous swarm', detail: 'Agents rank requests, reserve unallocated stock, and assign vehicles within payload limits.' },
    { done: metrics.blockedRoads > 0 || metrics.reroutes > 0, code: '02', title: 'Inject a flood or corridor closure', detail: 'SENTINEL blocks the affected link and PATHFINDER recalculates safe detours immediately.' },
    { done: state.events.length > 8, code: '03', title: 'Inspect vehicle GPS & agent trail', detail: 'Open Telemetry or the Console rail to observe live GPS coordinates, road risk, and causal logs.' },
    { done: metrics.deliveredUnits > 0, code: '04', title: 'Confirm arrival & audit report', detail: 'Follow shipments to delivery and export the JSON or CSV report from Analytics or Console.' },
  ];

  const ps02Matrix = [
    { req: 'Continuous weather monitoring', implementation: 'Simulated monsoon watch/severe states + opt-in Open-Meteo Hyderabad feed + corridor risk controls.', page: 'telemetry' as AppPage, pageName: '04 Telemetry' },
    { req: 'Real-time vehicle location tracking', implementation: 'Edge-by-edge GPS lat/lng interpolation, heading compass, speed km/h, and schematic radar.', page: 'telemetry' as AppPage, pageName: '04 Telemetry' },
    { req: 'Regional supplier stock identification', implementation: 'Atomic unreserved vs reserved accounting across 4 depots with automatic shortage queuing & restock.', page: 'analytics' as AppPage, pageName: '05 Analytics' },
    { req: 'Safe route determination around hazards', implementation: 'Risk-weighted Dijkstra excluding blocked & high-risk (≥ 0.85) links + interactive route comparator.', page: 'swarm' as AppPage, pageName: '03 Swarm' },
    { req: 'Collaborative network of specialized agents', implementation: 'NEXUS, SENTINEL, CACHE, PATHFINDER, VECTOR & RELAY running in a deterministic loop + optional Gemini briefing.', page: 'console' as AppPage, pageName: '02 Command center' },
  ];

  return (
    <div className="subpage-shell">
      <section className="page-hero section-pad">
        <div className="section-kicker">
          <span className="eyebrow">06 — DISASTER SCENARIOS & PLAYBOOK</span>
          <span className="eyebrow">PS 02 VERIFICATION & DEMO LAUNCHER</span>
        </div>
        <HairlineDraw />
        <div className="page-hero-grid">
          <div>
            <ClipHeadline lines={['Stress-test', 'the swarm under', 'compound crises.']} as="h1" />
          </div>
          <Reveal className="page-hero-copy" delay={0.12}>
            <p>
              Launch curated disaster drills straight into the live Command Center to demonstrate
              adaptive flood rerouting, cargo-safe vehicle recovery, compound waterlogging, and
              priority demand surges.
            </p>
            <div className="page-hero-actions">
              <button type="button" className="button button-lime" onClick={() => onNavigate('console')}>
                Open Command Center <ArrowUpRight size={16} />
              </button>
              <button type="button" className="button button-outline" onClick={() => dispatch({ type: 'RESET' })}>
                <RotateCcw size={15} /> Reset baseline
              </button>
            </div>
          </Reveal>
        </div>
      </section>

      <section className="section-pad dark-band">
        <div className="section-kicker">
          <span className="eyebrow">ONE-CLICK DISASTER PRESETS</span>
          <span className="eyebrow">OPENS LIVE IN COMMAND CENTER</span>
        </div>
        <div className="scenarios-grid">
          {[
            {
              code: 'DRILL 01',
              tag: 'ADAPTIVE ROUTING',
              title: 'Monsoon Flood Corridor',
              desc: 'Starts the mission, advances vehicles onto active routes, then floods a forward road segment so PATHFINDER detours mid-delivery.',
              agents: 'SENTINEL → PATHFINDER → VECTOR',
              icon: Waves,
              action: launchFloodDrill,
            },
            {
              code: 'DRILL 02',
              tag: 'CARGO CONSERVATION',
              title: 'Loaded Vehicle Breakdown',
              desc: 'Advances deliveries past depot pickup, disables an active truck, and holds cargo safely at the last confirmed junction without duplicating inventory.',
              agents: 'VECTOR → RELAY → CACHE',
              icon: Truck,
              action: launchBreakdownDrill,
            },
            {
              code: 'DRILL 03',
              tag: 'COMPOUND CRISIS',
              title: 'Multi-Corridor Hazard & Critical Medical Surge',
              desc: 'Degrades central crossings with 65% waterlogging risk, injects a critical hospital trauma request, and closes a southern corridor.',
              agents: 'ALL 06 AGENTS COLLABORATING',
              icon: ShieldAlert,
              action: launchCompoundCrisis,
            },
            {
              code: 'DRILL 04',
              tag: 'CAPACITY SPLITTING',
              title: 'Mass Displacement Water Surge',
              desc: 'Injects a 700-bottle critical request at Miyapur, forcing NEXUS & VECTOR to split shipments across multiple vehicle capacities.',
              agents: 'NEXUS → CACHE → VECTOR',
              icon: HeartPulse,
              action: launchSurgeDrill,
            },
          ].map((drill, idx) => (
            <Reveal key={drill.code} delay={idx * 0.08} className="scenario-drill-card">
              <div className="drill-head">
                <span className="mono">{drill.code}</span>
                <Tag tone="lime">{drill.tag}</Tag>
              </div>
              <div className="drill-icon"><drill.icon size={24} /></div>
              <h3>{drill.title}</h3>
              <p>{drill.desc}</p>
              <div className="drill-foot">
                <span className="mono">{drill.agents}</span>
                <button type="button" className="button button-lime button-sm" onClick={drill.action}>
                  <Play size={13} fill="currentColor" /> Deploy drill
                </button>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="section-pad">
        <div className="section-kicker">
          <span className="eyebrow">LIVE PROGRESS CHECKLIST</span>
          <span className="eyebrow">TWO-MINUTE DEMONSTRATION FLOW</span>
        </div>
        <div className="walkthrough-grid">
          {walkthrough.map((step, idx) => (
            <Reveal key={step.code} delay={idx * 0.07} className={`walkthrough-card ${step.done ? 'is-done' : ''}`}>
              <div className="walkthrough-top">
                <span className="mono">STEP {step.code}</span>
                {step.done ? <Tag tone="lime"><CheckCircle2 size={11} /> OBSERVED</Tag> : <Tag tone="outline">PENDING</Tag>}
              </div>
              <h4>{step.title}</h4>
              <p>{step.detail}</p>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="section-pad dark-band">
        <div className="section-kicker">
          <span className="eyebrow">PS 02 PROBLEM STATEMENT MATRIX</span>
          <span className="eyebrow">REQUIREMENT-TO-MODULE MAPPING</span>
        </div>
        <div className="table-wrap" data-lenis-prevent>
          <table>
            <thead>
              <tr>
                <th>PS 02 Requirement</th>
                <th>Platform Implementation</th>
                <th>Inspect Workspace</th>
              </tr>
            </thead>
            <tbody>
              {ps02Matrix.map(row => (
                <tr key={row.req}>
                  <td><strong>{row.req}</strong></td>
                  <td>{row.implementation}</td>
                  <td>
                    <button type="button" className="inline-link" onClick={() => onNavigate(row.page)}>
                      {row.pageName} <ArrowUpRight size={13} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

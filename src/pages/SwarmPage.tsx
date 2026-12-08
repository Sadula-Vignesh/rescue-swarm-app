import { useMemo, useState, type Dispatch } from 'react';
import { ArrowUpRight, BrainCircuit, CheckCircle2, CloudRain, Route, ShieldCheck, Sparkles, Waves } from 'lucide-react';
import NetworkMap from '../components/NetworkMap';
import { ClipHeadline, HairlineDraw, ScrollPipeline } from '../components/ScrollMotion';
import { formatClock, Reveal, Tag } from '../components/ui';
import { AGENTS } from '../core/agents';
import type { AppPage } from '../core/router';
import { compareRoutes, getAgentTelemetry } from '../core/telemetry';
import type { SimulationAction, SimulationState } from '../core/types';

export default function SwarmPage({
  state,
  dispatch,
  onNavigate,
}: {
  state: SimulationState;
  dispatch: Dispatch<SimulationAction>;
  onNavigate: (page: AppPage) => void;
}) {
  const [fromNode, setFromNode] = useState('gachibowli');
  const [toNode, setToNode] = useState('charminar');
  const agentStats = useMemo(() => getAgentTelemetry(state), [state]);
  const comparison = useMemo(() => compareRoutes(state, fromNode, toNode), [state, fromNode, toNode]);

  const nodeLabel = (id: string) => state.nodes.find(n => n.id === id)?.name ?? id;

  const waterlogDirectLink = () => {
    const route = comparison.shortestRoute?.route;
    if (!route || route.length < 2) return;
    const midIdx = Math.floor((route.length - 1) / 2);
    const a = route[midIdx];
    const b = route[midIdx + 1];
    const road = state.roads.find(r => (r.from === a && r.to === b) || (r.to === a && r.from === b));
    if (road) dispatch({ type: 'SET_ROAD_RISK', roadId: road.id, risk: 0.65 });
  };

  return (
    <div className="subpage-shell">
      <section className="page-hero section-pad">
        <div className="section-kicker">
          <span className="eyebrow">03 — MULTI-AGENT SWARM & ROUTING LAB</span>
          <span className="eyebrow"><span className="status-light" /> DETERMINISTIC COORDINATION</span>
        </div>
        <HairlineDraw />
        <div className="page-hero-grid">
          <div>
            <ClipHeadline lines={['Six specialists.', 'Zero silent failures.']} as="h1" />
          </div>
          <Reveal className="page-hero-copy" delay={0.12}>
            <p>
              RESCUE SWARM runs six deterministic rule-based agents in a strict conservation loop.
              Every inventory reservation, vehicle capacity check, and risk-weighted Dijkstra path
              is computed in code and logged with an explicit causal trail.
            </p>
            <div className="page-hero-actions">
              <button type="button" className="button button-lime" onClick={() => onNavigate('console')}>
                Open Command Center <ArrowUpRight size={16} />
              </button>
              <button type="button" className="button button-outline" onClick={() => onNavigate('telemetry')}>
                Inspect Corridor Risk <ArrowUpRight size={16} />
              </button>
            </div>
          </Reveal>
        </div>
      </section>

      <section className="section-pad dark-band">
        <div className="section-kicker">
          <span className="eyebrow">LIVE AGENT DIAGNOSTICS</span>
          <span className="eyebrow">REAL-TIME SESSION TELEMETRY</span>
        </div>
        <div className="swarm-stats-grid">
          {agentStats.map((stat, idx) => {
            const agent = AGENTS.find(a => a.id === stat.id)!;
            const Icon = agent.icon;
            return (
              <Reveal key={stat.id} delay={idx * 0.06} className="swarm-stat-card">
                <div className="swarm-stat-head">
                  <span className="swarm-stat-icon"><Icon size={20} /></span>
                  <div>
                    <span className="mono subtle">AGENT 0{idx + 1}</span>
                    <h3>{stat.name}</h3>
                    <small>{stat.role}</small>
                  </div>
                  <Tag tone={stat.warningEvents > 0 ? 'orange' : 'lime'}>{stat.totalEvents} events</Tag>
                </div>
                <p className="swarm-stat-desc">{agent.description}</p>
                <div className="swarm-stat-rule mono">{stat.action}</div>
                <div className="swarm-stat-latest">
                  <span className="mono">LATEST DECISION</span>
                  {stat.latestEvent ? (
                    <>
                      <strong>{stat.latestEvent.title} · {formatClock(stat.latestEvent.time)}</strong>
                      <p>{stat.latestEvent.detail}</p>
                    </>
                  ) : (
                    <p>Standing by for first mission tick.</p>
                  )}
                </div>
              </Reveal>
            );
          })}
        </div>
      </section>

      <section className="section-pad route-lab-section">
        <div className="section-kicker">
          <span className="eyebrow">INTERACTIVE PATHFINDER SIMULATOR</span>
          <span className="eyebrow">COST = KM × (1 + 3 × RISK)</span>
        </div>
        <div className="route-lab-layout">
          <Reveal className="route-lab-controls">
            <span className="eyebrow">SAFE vs SHORTEST COMPARISON</span>
            <h2>See why PATHFINDER avoids risky roads.</h2>
            <p>
              Select any two junctions on the Hyderabad sector graph. Waterlogging a link increases its
              risk penalty (`risk = 0.65`) without closing it, demonstrating how PATHFINDER chooses a
              safer corridor while naive distance routing pushes vehicles into hazard zones.
            </p>

            <div className="route-selectors">
              <label>
                Origin node
                <select value={fromNode} onChange={e => setFromNode(e.target.value)}>
                  {state.nodes.map(n => <option key={n.id} value={n.id}>{n.name}</option>)}
                </select>
              </label>
              <label>
                Destination node
                <select value={toNode} onChange={e => setToNode(e.target.value)}>
                  {state.nodes.map(n => <option key={n.id} value={n.id}>{n.name}</option>)}
                </select>
              </label>
            </div>

            <div className="route-quick-actions">
              <button type="button" className="button button-outline button-sm" onClick={waterlogDirectLink}>
                <CloudRain size={14} /> Waterlog midpoint (65% risk)
              </button>
              <button type="button" className="button button-outline button-sm" onClick={() => dispatch({ type: 'SCENARIO', scenario: 'flood' })}>
                <Waves size={14} /> Flood active link
              </button>
              <button type="button" className="button button-outline button-sm" onClick={() => dispatch({ type: 'SCENARIO', scenario: 'clear' })}>
                <ShieldCheck size={14} /> Clear all hazards
              </button>
            </div>

            <div className="route-compare-cards">
              <div className="route-compare-card is-safe">
                <div className="route-compare-head">
                  <span className="mono">PATHFINDER SAFE ROUTE</span>
                  <Tag tone="lime">AVG RISK {comparison.safeAvgRiskPct}%</Tag>
                </div>
                {comparison.safeRoute ? (
                  <>
                    <strong>{comparison.safeRoute.km.toFixed(1)} km · {Math.ceil(comparison.safeRoute.etaMinutes)} sim min</strong>
                    <p className="mono route-chain">{comparison.safeRoute.route.map(nodeLabel).join(' → ')}</p>
                  </>
                ) : (
                  <p className="inline-warning">Destination currently isolated — deliveries hold safely.</p>
                )}
              </div>

              <div className="route-compare-card is-shortest">
                <div className="route-compare-head">
                  <span className="mono">NAIVE SHORTEST DISTANCE</span>
                  <Tag tone={comparison.shortestAvgRiskPct >= 25 ? 'orange' : ''}>AVG RISK {comparison.shortestAvgRiskPct}%</Tag>
                </div>
                {comparison.shortestRoute ? (
                  <>
                    <strong>{comparison.shortestRoute.km.toFixed(1)} km · {Math.ceil(comparison.shortestRoute.etaMinutes)} sim min</strong>
                    <p className="mono route-chain">{comparison.shortestRoute.route.map(nodeLabel).join(' → ')}</p>
                  </>
                ) : (
                  <p className="inline-warning">No unblocked path exists.</p>
                )}
              </div>
            </div>

            {comparison.routesDiffer && (
              <div className="route-diff-banner">
                <CheckCircle2 size={16} />
                <span>
                  PATHFINDER selected a safer detour (+{Math.max(0, (comparison.safeRoute!.km - comparison.shortestRoute!.km)).toFixed(1)} km)
                  reducing corridor risk exposure from {comparison.shortestAvgRiskPct}% to {comparison.safeAvgRiskPct}%.
                </span>
              </div>
            )}
          </Reveal>

          <div className="route-lab-map">
            <NetworkMap
              state={state}
              highlightRoute={comparison.safeRoute?.route ?? null}
              secondaryRoute={comparison.routesDiffer ? comparison.shortestRoute?.route ?? null : null}
              onToggleRoad={roadId => dispatch({ type: 'TOGGLE_ROAD', roadId })}
            />
          </div>
        </div>
      </section>

      <section className="section-pad dark-band">
        <div className="section-kicker">
          <span className="eyebrow">ARCHITECTURAL GUARANTEES</span>
          <span className="eyebrow">RULE ENGINE + OPTIONAL GEMINI</span>
        </div>
        <div className="overview-pipeline-wrap">
          <div className="overview-pipeline-intro">
            <Reveal>
              <span className="eyebrow">COORDINATED LOOP</span>
              <h3>Deterministic invariants at every step</h3>
              <p>
                Scroll through the six-agent execution sequence. Optional Gemini summarizes snapshots
                in plain language without ever overriding inventory, capacity, or safety exclusions.
              </p>
            </Reveal>
            <div className="guardrail-list">
              <Reveal delay={0.08} className="guardrail-item">
                <BrainCircuit size={18} />
                <div>
                  <strong>No double-spending stock</strong>
                  <p>CACHE reserves exact units atomically when shipments are dispatched; cancellation before pickup releases stock cleanly.</p>
                </div>
              </Reveal>
              <Reveal delay={0.14} className="guardrail-item">
                <Route size={18} />
                <div>
                  <strong>Zero unsafe edge traversal</strong>
                  <p>PATHFINDER excludes blocked edges and links with risk ≥ 0.85, holding shipments at safe junctions when isolated.</p>
                </div>
              </Reveal>
              <Reveal delay={0.2} className="guardrail-item">
                <Sparkles size={18} />
                <div>
                  <strong>Explainable AI boundary</strong>
                  <p>Optional server-side Gemini receives sanitized read-only summaries and falls back cleanly to local deterministic briefings.</p>
                </div>
              </Reveal>
            </div>
          </div>
          <ScrollPipeline />
        </div>
      </section>
    </div>
  );
}

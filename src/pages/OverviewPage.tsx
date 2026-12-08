import { useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion, useScroll, useTransform } from 'motion/react';
import { Activity, ArrowDown, ArrowDownRight, ArrowUpRight, BarChart3, Boxes, BrainCircuit, Command, Layers, Play, Radar, Radio, ShieldAlert } from 'lucide-react';
import OrbitalScene from '../components/OrbitalScene';
import { AnimatedNumber, MagneticLink, Reveal } from '../components/ui';
import { ClipHeadline, HairlineDraw, ParallaxLayer, ScrollPipeline, ScrollStory, VelocityStrip } from '../components/ScrollMotion';
import { AGENTS } from '../core/agents';
import { getMetrics } from '../core/engine';
import type { AppPage } from '../core/router';
import type { SimulationState } from '../core/types';

export default function OverviewPage({
  state,
  onStartAndOpenConsole,
  onNavigate,
}: {
  state: SimulationState;
  onStartAndOpenConsole: () => void;
  onNavigate: (page: AppPage, anchor?: string) => void;
}) {
  const reduce = useReducedMotion();
  const [activeAgent, setActiveAgent] = useState(0);
  const heroRef = useRef<HTMLElement>(null);
  const { scrollYProgress: heroProgress } = useScroll({ target: heroRef, offset: ['start start', 'end start'] });
  const heroY = useTransform(heroProgress, [0, 1], [0, 150]);
  const heroScale = useTransform(heroProgress, [0, 1], [1, 0.94]);
  const heroOpacity = useTransform(heroProgress, [0, 0.85], [1, 0]);
  const heroCopyY = useTransform(heroProgress, [0, 1], [0, -48]);

  const metrics = getMetrics(state);
  const active = AGENTS[activeAgent];

  return (
    <>
      <section className="hero" id="top" ref={heroRef}>
        <div className="hero-grid" aria-hidden="true" />
        <motion.div
          className="hero-visual"
          style={reduce ? undefined : { y: heroY, scale: heroScale, opacity: heroOpacity }}
        >
          <OrbitalScene />
          <div className="orbital-coordinate coord-top">
            <span className="crosshair">+</span>17.3850° N<br /><span>78.4867° E</span>
          </div>
          <div className="orbital-coordinate coord-bottom">
            <span className="status-light" />SWARM NETWORK<br /><span>6 NODES · ONE PURPOSE</span>
          </div>
          <div className="orbit-note">
            <span>01 / MISSION CONTROL</span>
            <ArrowDownRight size={20} />
          </div>
        </motion.div>

        <motion.div className="hero-content" style={reduce ? undefined : { y: heroCopyY }}>
          <motion.div className="eyebrow hero-eyebrow" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.1 }}>
            <span className="status-light" /> AUTONOMOUS EMERGENCY RESPONSE · PS 02
          </motion.div>
          <h1 aria-label="When everything stops. Relief moves.">
            {['When everything', 'stops.', 'Relief moves.'].map((line, i) => (
              <span className={`hero-line line-${i}`} key={line}>
                <motion.span
                  initial={reduce ? false : { y: '110%', rotate: 2 }}
                  animate={{ y: 0, rotate: 0 }}
                  transition={{ duration: 1, delay: 0.15 + i * 0.12, ease: [0.22, 1, 0.36, 1] }}
                >
                  {line}
                </motion.span>
              </span>
            ))}
          </h1>
          <motion.p
            className="hero-description"
            initial={reduce ? false : { opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.6, duration: 0.6 }}
          >
            Six specialized software agents monitoring weather, inventory, fleet capacity,
            <br />and safe routes to keep emergency relief moving when infrastructure fails.
          </motion.p>
          <motion.div
            className="hero-actions"
            initial={reduce ? false : { opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.75, duration: 0.6 }}
          >
            <MagneticLink href="#/console" onClick={onStartAndOpenConsole} className="button-lime">
              <Play size={15} fill="currentColor" /> Run the simulation
            </MagneticLink>
            <a className="text-link" href="#mission">
              Explore the mission <ArrowDown size={16} />
            </a>
          </motion.div>
        </motion.div>

        <div className="hero-foot">
          <span className="eyebrow">BUILT FOR THE UNPREDICTABLE.</span>
          <span className="hero-foot-center">PROMPTWARS × NIAT KKH <span>/</span> PS 02</span>
          <a href="#mission" className="scroll-hint">
            <span>SCROLL TO DISCOVER</span>
            <ArrowDown size={15} />
          </a>
        </div>
      </section>

      <VelocityStrip items={['Monitor weather & hazards', 'Verify regional supply stock', 'Compute safe flood detours', 'Coordinate autonomous swarm']} />

      <section className="mission section-pad" id="mission">
        <div className="section-kicker">
          <span className="eyebrow">01 — THE MISSION</span>
          <span className="eyebrow">COORDINATION IS EVERYTHING.</span>
        </div>
        <HairlineDraw className="hairline-dark" />
        <div className="mission-intro">
          <ClipHeadline lines={['Chaos changes.', 'The response', 'should, too.']} />
          <ParallaxLayer offset={24} className="mission-copy">
            <span className="crosshair large-cross">✳</span>
            <p>When roads flood and needs surge, disconnected decisions cost critical hours.</p>
            <p>
              Rescue Swarm unifies weather surveillance, regional depot stock, fleet payload capacity,
              and risk-weighted routing into one deterministic multi-agent system. Every action is
              verifiable, traceable, and built to recover under disruption.
            </p>
            <a
              href="#/console"
              className="text-link dark-link"
              onClick={e => {
                e.preventDefault();
                onNavigate('console');
              }}
            >
              Open the command center <ArrowUpRight size={17} />
            </a>
          </ParallaxLayer>
        </div>

        <div className="mission-cards">
          {[
            { n: '01', icon: Radio, title: 'Know what changed.', text: 'Track weather anomalies, road closures, and live vehicle coordinates continuously across the corridor network.', foot: 'WEATHER & GPS TELEMETRY', target: 'telemetry' as AppPage },
            { n: '02', icon: Command, title: 'Decide together.', text: 'Match prioritized relief orders with unreserved regional stock, exact vehicle weight limits, and safe paths.', foot: 'SIX COLLABORATING AGENTS', target: 'swarm' as AppPage },
            { n: '03', icon: ArrowUpRight, title: 'Keep moving.', text: 'Reroute around flooded edges mid-mission, protect loaded cargo during breakdowns, and log every arrival.', foot: 'SUPPLY & ROUTE ANALYTICS', target: 'analytics' as AppPage },
          ].map((card, i) => (
            <Reveal className="mission-card" key={card.n} delay={i * 0.1}>
              <div className="mission-card-top">
                <span className="mono">/{card.n}</span>
                <card.icon size={26} strokeWidth={1.3} />
              </div>
              <h3>{card.title}</h3>
              <p>{card.text}</p>
              <button
                type="button"
                className="mission-card-foot mono mission-card-link"
                onClick={() => onNavigate(card.target)}
              >
                {card.foot} <ArrowUpRight size={16} />
              </button>
            </Reveal>
          ))}
        </div>
      </section>

      <ScrollStory onLaunch={onStartAndOpenConsole} />

      <section className="swarm section-pad" id="swarm-overview">
        <div className="section-kicker">
          <span className="eyebrow">02 — THE INTELLIGENCE</span>
          <span className="eyebrow"><span className="status-light" /> COLLABORATIVE BY DESIGN</span>
        </div>
        <div className="swarm-title">
          <ClipHeadline lines={['Six perspectives.', 'One shared mission.']} />
          <p>
            A connected team of deterministic specialists.<br />
            Every allocation and route choice leaves an audit trail.
          </p>
        </div>

        <div className="swarm-workbench">
          <div className="agent-selector" role="tablist" aria-label="Specialized agents">
            {AGENTS.map((agent, i) => (
              <button
                type="button"
                role="tab"
                id={`agent-tab-${agent.id}`}
                aria-controls="agent-description"
                aria-selected={activeAgent === i}
                key={agent.id}
                className={activeAgent === i ? 'agent-select active' : 'agent-select'}
                onClick={() => setActiveAgent(i)}
              >
                <span className="mono agent-number">0{i + 1}</span>
                <agent.icon size={20} strokeWidth={1.5} />
                <span>
                  <strong>{agent.name}</strong>
                  <small>{agent.role}</small>
                </span>
                <ArrowUpRight size={17} />
              </button>
            ))}
          </div>
          <div className="agent-stage">
            <svg className="agent-orbit" viewBox="0 0 500 330" aria-hidden="true">
              <defs>
                <radialGradient id="agentGlow">
                  <stop stopColor="#c6ef8c" stopOpacity=".12" />
                  <stop offset="1" stopColor="#c6ef8c" stopOpacity="0" />
                </radialGradient>
              </defs>
              <circle cx="250" cy="163" r="150" fill="url(#agentGlow)" />
              <ellipse cx="250" cy="163" rx="180" ry="112" fill="none" stroke="currentColor" strokeOpacity=".15" strokeDasharray="3 5" />
              <ellipse cx="250" cy="163" rx="120" ry="72" fill="none" stroke="currentColor" strokeOpacity=".1" />
              <circle cx="250" cy="163" r="42" fill="#c7ee93" />
              <g stroke="#152012" strokeWidth="3">
                <path d="M250 137v16m0 20v16m-26-26h16m20 0h16m-44-18 12 12m12 12 12 12m-36 0 12-12m12-12 12-12" />
              </g>
              {AGENTS.map((agent, i) => {
                const a = (Math.PI * 2 * i) / 6 - Math.PI / 2;
                const x = 250 + Math.cos(a) * 180;
                const y = 163 + Math.sin(a) * 112;
                return (
                  <g key={agent.id}>
                    <motion.line
                      x1="250"
                      y1="163"
                      x2={x}
                      y2={y}
                      stroke={activeAgent === i ? '#c7ee93' : '#444d3c'}
                      strokeWidth={activeAgent === i ? 1.5 : 1}
                      strokeDasharray="4 6"
                      animate={reduce ? undefined : { strokeDashoffset: [0, -40] }}
                      transition={{ duration: 3, repeat: Infinity, ease: 'linear' }}
                    />
                    <circle
                      cx={x}
                      cy={y}
                      r={activeAgent === i ? 22 : 17}
                      fill={activeAgent === i ? '#c7ee93' : '#1d241a'}
                      stroke={activeAgent === i ? '#c7ee93' : '#536147'}
                    />
                    <text x={x} y={y + 4} textAnchor="middle" fill={activeAgent === i ? '#141b10' : '#bbc4b2'} fontSize="11" fontFamily="monospace">
                      0{i + 1}
                    </text>
                  </g>
                );
              })}
            </svg>
            <div role="tabpanel" id="agent-description" aria-labelledby={`agent-tab-${active.id}`} className="agent-description">
              <AnimatePresence mode="wait">
                <motion.div
                  key={active.id}
                  initial={reduce ? false : { opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.2 }}
                >
                  <span className="eyebrow">AGENT 0{activeAgent + 1} / {active.role.toUpperCase()}</span>
                  <h3>{active.name}<active.icon size={24} /></h3>
                  <p>{active.description}</p>
                  <span className="agent-action mono">{active.action}</span>
                </motion.div>
              </AnimatePresence>
            </div>
            <div className="agent-mode mono">
              <span className="status-light" /> Deterministic coordination
              <button type="button" className="inline-link" onClick={() => onNavigate('swarm')}>
                Inspect swarm & route simulator <ArrowUpRight size={13} />
              </button>
            </div>
          </div>
        </div>

        <div className="overview-pipeline-wrap">
          <div className="overview-pipeline-intro">
            <Reveal>
              <span className="eyebrow">EXECUTION CASCADE</span>
              <h3>Scroll the coordination sequence</h3>
              <p>
                Every simulation tick evaluates open requests, live corridor hazards, depot stock
                reservations, and vehicle assignments in a strict conservation loop.
              </p>
            </Reveal>
          </div>
          <ScrollPipeline />
        </div>
      </section>

      <section className="platform-modules section-pad" aria-label="Platform pages directory">
        <div className="section-kicker">
          <span className="eyebrow">03 — DEDICATED WORKSPACES</span>
          <span className="eyebrow">LIVE STATE SHARED ACROSS ALL PAGES</span>
        </div>
        <HairlineDraw />
        <div className="modules-head">
          <ClipHeadline lines={['One live simulation.', 'Six focused consoles.']} />
          <div className="modules-live-strip">
            <div><span className="mono">ACTIVE DELIVERIES</span><strong><AnimatedNumber value={metrics.activeDeliveries} /></strong></div>
            <div><span className="mono">UNITS DELIVERED</span><strong><AnimatedNumber value={metrics.deliveredUnits} /></strong></div>
            <div><span className="mono">REGIONAL STOCK</span><strong><AnimatedNumber value={metrics.totalStock} /></strong></div>
            <div><span className="mono">ADAPTIVE REROUTES</span><strong><AnimatedNumber value={metrics.reroutes} /></strong></div>
          </div>
        </div>

        <div className="modules-grid">
          {[
            {
              page: 'console' as AppPage,
              code: '02 / COMMAND CENTER',
              title: 'Live Network & Dispatch',
              desc: 'Operate the interactive Hyderabad corridor schematic, create relief requests, inject disruptions, and generate mission briefings.',
              stat: `${metrics.pendingRequests} open requests · ${metrics.availableVehicles} free vehicles`,
              icon: Activity,
            },
            {
              page: 'swarm' as AppPage,
              code: '03 / SWARM & PATHFINDER',
              title: 'Multi-Agent Architecture',
              desc: 'Test risk-weighted Dijkstra vs shortest-distance paths interactively and inspect live activity across all six specialized agents.',
              stat: `${state.events.length} logged decisions`,
              icon: BrainCircuit,
            },
            {
              page: 'telemetry' as AppPage,
              code: '04 / WEATHER & GPS',
              title: 'Corridor & Fleet Telemetry',
              desc: 'Monitor continuous weather readings, interpolated vehicle GPS coordinates, speeds, zone risk averages, and all 35 road segments.',
              stat: `${state.weather.condition} · ${metrics.blockedRoads} closed links`,
              icon: Radar,
            },
            {
              page: 'analytics' as AppPage,
              code: '05 / SUPPLY ANALYTICS',
              title: 'Optimization & Audit Ledger',
              desc: 'Analyze fulfillment rates across water, food, medical, and shelter kits, restock regional depots, and export JSON or CSV reports.',
              stat: `${metrics.peopleServed} people supported`,
              icon: BarChart3,
            },
            {
              page: 'scenarios' as AppPage,
              code: '06 / DISASTER PLAYBOOK',
              title: 'Scenarios & PS 02 Matrix',
              desc: 'Deploy preset disaster drills—flooding, breakdowns, compound multi-corridor blockades, and surges—into the live console in one click.',
              stat: '4 preset emergency drills',
              icon: ShieldAlert,
            },
            {
              page: 'console' as AppPage,
              code: '01 / SUPPLY HUBS',
              title: 'Regional Inventory Control',
              desc: 'Inspect unreserved stock vs locked shipment reservations across West, HITEC, North, and Koti regional depots.',
              stat: `${state.suppliers.length} regional hubs online`,
              icon: Boxes,
            },
          ].map((item, idx) => (
            <Reveal key={item.title} delay={idx * 0.06} className="module-card">
              <button type="button" className="module-card-btn" onClick={() => onNavigate(item.page)}>
                <div className="module-card-top">
                  <span className="mono">{item.code}</span>
                  <item.icon size={20} strokeWidth={1.5} />
                </div>
                <h3>{item.title}</h3>
                <p>{item.desc}</p>
                <div className="module-card-foot">
                  <span className="mono">{item.stat}</span>
                  <Layers size={14} />
                  <ArrowUpRight size={16} />
                </div>
              </button>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="closing section-pad">
        <Reveal>
          <span className="eyebrow">BUILT FOR PROMPTWARS · PS 02</span>
          <h2>Less delay.<br /><span>More possibility.</span></h2>
          <a
            href="#/console"
            className="closing-link"
            onClick={e => {
              e.preventDefault();
              onNavigate('console');
            }}
          >
            Take command <ArrowUpRight />
          </a>
        </Reveal>
        <div className="closing-detail">
          <span className="crosshair">✳</span>
          <p>Emergency response.<br />Supply intelligence.<br />One coordinated swarm.</p>
        </div>
      </section>
    </>
  );
}

import { useRef, useState, type ReactNode } from 'react';
import { motion, useAnimationFrame, useMotionValue, useMotionValueEvent, useReducedMotion, useScroll, useSpring, useTransform } from 'motion/react';
import { ArrowUp, Boxes, BrainCircuit, CloudRain, Radio, Route, Truck } from 'lucide-react';

export function ClipHeadline({ lines, className = '', as = 'h2' }: { lines: string[]; className?: string; as?: 'h1' | 'h2' | 'h3' }) {
  const reduce = useReducedMotion();
  const TagName = as;
  return (
    <TagName className={className}>
      {lines.map((line, index) => (
        <span className="clip-line" key={`${line}-${index}`}>
          <motion.span
            initial={reduce ? false : { y: '108%', rotate: 1.4, opacity: 0.2 }}
            whileInView={{ y: '0%', rotate: 0, opacity: 1 }}
            viewport={{ once: true, amount: 0.35 }}
            transition={{ duration: 0.78, delay: index * 0.09, ease: [0.22, 1, 0.36, 1] }}
          >
            {line}
          </motion.span>
        </span>
      ))}
    </TagName>
  );
}

export function HairlineDraw({ className = '' }: { className?: string }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      aria-hidden="true"
      className={`hairline-draw ${className}`}
      initial={reduce ? false : { scaleX: 0 }}
      whileInView={{ scaleX: 1 }}
      viewport={{ once: true, amount: 0.5 }}
      transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
    />
  );
}

export function ParallaxLayer({
  children,
  className = '',
  offset = 56,
  scaleFrom = 1,
}: {
  children: ReactNode;
  className?: string;
  offset?: number;
  scaleFrom?: number;
}) {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] });
  const y = useTransform(scrollYProgress, [0, 1], [offset, -offset]);
  const scale = useTransform(scrollYProgress, [0, 0.5, 1], [scaleFrom, 1, scaleFrom]);

  return (
    <div ref={ref} className={className}>
      <motion.div style={reduce ? undefined : { y, scale }}>
        {children}
      </motion.div>
    </div>
  );
}

export function VelocityStrip({ items }: { items: string[] }) {
  const reduce = useReducedMotion();
  const baseX = useMotionValue(0);
  const { scrollY } = useScroll();
  const scrollVelocity = useTransform(useSpring(scrollY, { stiffness: 120, damping: 28 }), value => value);
  const lastScroll = useRef(0);

  useAnimationFrame((_, delta) => {
    if (reduce) return;
    const current = scrollVelocity.get();
    const diff = current - lastScroll.current;
    lastScroll.current = current;
    const step = (delta / 1000) * -2.2 - diff * 0.045;
    let next = baseX.get() + step;
    while (next <= -50) next += 50;
    while (next > 0) next -= 50;
    baseX.set(next);
  });

  const x = useTransform(baseX, v => `${v}%`);
  const track = (
    <div className="velocity-track">
      {items.map((text, index) => (
        <span className="velocity-item" key={`${text}-${index}`}>
          <span className="signal-index">0{index + 1}</span>
          <span>{text}</span>
          <span className="signal-plus" aria-hidden="true">+</span>
        </span>
      ))}
    </div>
  );

  return (
    <section className="signal-strip velocity-strip" aria-label="Platform capabilities">
      {reduce ? (
        <div className="signal-strip-inner">
          {items.map((text, i) => (
            <div key={text}>
              <span className="signal-index">0{i + 1}</span>
              {text}
              <span className="signal-plus">+</span>
            </div>
          ))}
        </div>
      ) : (
        <motion.div className="velocity-marquee" style={{ x }}>
          {track}
          {track}
        </motion.div>
      )}
    </section>
  );
}

interface StoryStep {
  code: string;
  agent: string;
  title: string;
  summary: string;
  telemetry: string;
  icon: typeof CloudRain;
}

const STORY_STEPS: StoryStep[] = [
  {
    code: '01',
    agent: 'SENTINEL / HAZARD',
    title: 'Flooding closes the direct river corridor.',
    summary: 'Heavy monsoon rainfall spikes water levels along Afzal Gunj. Sentinel marks the corridor impassable and broadcasts the closure across the swarm.',
    telemetry: 'RD-29 BLOCKED · RISK 1.00 · MUSI CROSSING',
    icon: CloudRain,
  },
  {
    code: '02',
    agent: 'CACHE + VECTOR / SUPPLY & FLEET',
    title: 'Available stock and vehicle payload match cleanly.',
    summary: 'Cache locks unreserved medical and water units at Koti and West depots while Vector pairs an unallocated 420 kg vehicle without overbooking.',
    telemetry: 'RES-100 LOCKED · 150 KG / 420 KG PAYLOAD',
    icon: Boxes,
  },
  {
    code: '03',
    agent: 'PATHFINDER / ADAPTIVE ROUTING',
    title: 'Risk-weighted Dijkstra finds a safe northern bypass.',
    summary: 'Instead of failing or driving into flooded roads, Pathfinder excludes closed and high-risk links (≥ 0.85) and computes a verified detour from the last safe junction.',
    telemetry: 'DETOUR +2.8 KM · RISK COST 8.4 · ZERO UNSAFE EDGES',
    icon: Route,
  },
  {
    code: '04',
    agent: 'RELAY + NEXUS / VERIFIED ARRIVAL',
    title: 'Live telemetry tracks pickup through confirmed delivery.',
    summary: 'Relay monitors edge-by-edge GPS progression, confirms arrival at the field hospital, and immediately returns the vehicle to the active pool.',
    telemetry: 'DELIVERED · VEHICLE RELEASED · AUDIT LOGGED',
    icon: Radio,
  },
];

export function ScrollStory({ onLaunch }: { onLaunch: () => void }) {
  const reduce = useReducedMotion();
  const containerRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start 0.2', 'end 0.85'],
  });

  const smooth = useSpring(scrollYProgress, { stiffness: 120, damping: 24 });
  const primaryDraw = useTransform(smooth, [0, 0.3], [0, 1]);
  const detourDraw = useTransform(smooth, [0.35, 0.85], [0, 1]);
  const vehicleX = useTransform(smooth, [0.05, 0.4, 0.7, 0.98], [76, 200, 326, 444]);
  const vehicleY = useTransform(smooth, [0.05, 0.4, 0.7, 0.98], [218, 126, 86, 174]);
  const floodScale = useTransform(smooth, [0.05, 0.35, 0.9], [0.4, 1.05, 1]);
  const floodOpacity = useTransform(smooth, [0.02, 0.22], [0.15, 1]);

  useMotionValueEvent(scrollYProgress, 'change', latest => {
    const idx = Math.min(STORY_STEPS.length - 1, Math.max(0, Math.floor(latest * STORY_STEPS.length)));
    setActiveIndex(idx);
  });

  const current = STORY_STEPS[activeIndex];

  return (
    <section className="scroll-story section-pad" ref={containerRef} aria-label="Scroll-driven emergency response narrative">
      <div className="section-kicker">
        <span className="eyebrow">01B — ANATOMY OF AN ADAPTATION</span>
        <span className="eyebrow">SCROLL TO STEP THROUGH THE SWARM LOOP</span>
      </div>

      <div className="scroll-story-grid">
        <div className="scroll-story-sticky">
          <div className="story-stage-card">
            <div className="story-stage-head">
              <span className="eyebrow"><span className="status-light" /> STAGE {current.code} / 04</span>
              <span className="mono story-agent-pill">{current.agent}</span>
            </div>

            <svg className="story-diagram" viewBox="0 0 520 310" role="img" aria-label="Schematic of corridor blockage and autonomous detour around flood zone">
              <defs>
                <pattern id="story-grid" width="26" height="26" patternUnits="userSpaceOnUse">
                  <path d="M 26 0 L 0 0 0 26" fill="none" stroke="rgba(198,239,140,0.06)" strokeWidth="1" />
                </pattern>
                <pattern id="story-hazard" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(-35)">
                  <path d="M 0 0 V 10" stroke="rgba(241,160,126,0.28)" strokeWidth="2" />
                </pattern>
              </defs>
              <rect width="520" height="310" fill="#131910" />
              <rect width="520" height="310" fill="url(#story-grid)" />

              {/* Base corridor network */}
              <path d="M 76 218 L 200 226 L 326 222 L 444 174" stroke="rgba(160,170,149,0.22)" strokeWidth="2" strokeDasharray="5 6" fill="none" />
              <path d="M 76 218 L 200 126 L 326 86 L 444 174" stroke="rgba(160,170,149,0.18)" strokeWidth="1.5" fill="none" />

              {/* Flood hazard zone */}
              <motion.g style={reduce ? undefined : { opacity: floodOpacity, scale: floodScale, transformOrigin: '264px 224px' }}>
                <ellipse cx="264" cy="224" rx="78" ry="44" fill="url(#story-hazard)" stroke="#f1a07e" strokeOpacity="0.48" strokeDasharray="4 4" />
                <text x="264" y="280" textAnchor="middle" fill="#f1a07e" fontSize="9" fontFamily="var(--mono)">FLOODED LINK // BLOCKED</text>
              </motion.g>

              {/* Initial route progress */}
              <motion.path
                d="M 76 218 L 200 226"
                stroke="#c6ef8c"
                strokeOpacity="0.45"
                strokeWidth="2.5"
                fill="none"
                style={reduce ? undefined : { pathLength: primaryDraw }}
              />

              {/* Adaptive detour trajectory */}
              <motion.path
                d="M 76 218 L 200 126 L 326 86 L 444 174"
                stroke="#c6ef8c"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
                style={reduce ? undefined : { pathLength: detourDraw }}
              />

              {/* Nodes */}
              {[
                { x: 76, y: 218, label: 'DEPOT SUP-01', fill: '#c6ef8c' },
                { x: 200, y: 126, label: 'SAFE JUNCTION', fill: '#eef0e5' },
                { x: 326, y: 86, label: 'NORTH BYPASS', fill: '#eef0e5' },
                { x: 264, y: 224, label: 'CLOSED BRIDGE', fill: '#f1a07e' },
                { x: 444, y: 174, label: 'HOSPITAL', fill: '#c6ef8c' },
              ].map(node => (
                <g key={node.label} transform={`translate(${node.x} ${node.y})`}>
                  <circle r="7" fill="#181e16" stroke={node.fill} strokeWidth="2" />
                  <circle r="2.5" fill={node.fill} />
                  <text y="-13" textAnchor="middle" fill="#b4c0a8" fontSize="8.5" fontFamily="var(--mono)">{node.label}</text>
                </g>
              ))}

              {/* Moving vehicle */}
              <motion.g style={reduce ? { x: 326, y: 86 } : { x: vehicleX, y: vehicleY }}>
                <circle r="13" fill="rgba(198,239,140,0.16)" />
                <circle r="6" fill="#c6ef8c" stroke="#10140f" strokeWidth="1.5" />
              </motion.g>
            </svg>

            <div className="story-stage-footer">
              <div>
                <strong>{current.title}</strong>
                <span className="mono">{current.telemetry}</span>
              </div>
              <button type="button" className="button button-lime button-sm" onClick={onLaunch}>
                Test live in console
              </button>
            </div>
          </div>
        </div>

        <div className="scroll-story-steps">
          {STORY_STEPS.map((step, index) => {
            const Icon = step.icon;
            const isActive = index === activeIndex;
            return (
              <motion.article
                key={step.code}
                className={`story-step ${isActive ? 'is-active' : ''}`}
                initial={reduce ? false : { opacity: 0.35, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: false, amount: 0.45 }}
                transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
              >
                <div className="story-step-meta">
                  <span className="mono">STEP {step.code}</span>
                  <span className="story-step-agent mono">{step.agent}</span>
                </div>
                <h3><Icon size={20} strokeWidth={1.5} /> {step.title}</h3>
                <p>{step.summary}</p>
                <div className="story-step-telemetry mono">{step.telemetry}</div>
              </motion.article>
            );
          })}
        </div>
      </div>
    </section>
  );
}

const PIPELINE_STEPS = [
  { code: '01', name: 'NEXUS', role: 'Prioritization', icon: BrainCircuit, detail: 'Orders relief requests by critical → high → standard urgency and creation time.' },
  { code: '02', name: 'SENTINEL', role: 'Hazard watch', icon: CloudRain, detail: 'Flags weather surges, waterlogged roads, and blocked corridors across the graph.' },
  { code: '03', name: 'CACHE', role: 'Inventory lock', icon: Boxes, detail: 'Queries regional depots and commits exact unreserved unit quantities atomically.' },
  { code: '04', name: 'PATHFINDER', role: 'Safe Dijkstra', icon: Route, detail: 'Excludes blocked and high-risk links (≥ 0.85) and minimizes km × (1 + 3 × risk).' },
  { code: '05', name: 'VECTOR', role: 'Fleet match', icon: Truck, detail: 'Checks vehicle availability and payload weight capacity before assigning a single active mission.' },
  { code: '06', name: 'RELAY', role: 'Delivery loop', icon: Radio, detail: 'Tracks edge traversal, logs pickup/arrival timestamps, and releases completed vehicles.' },
];

export function ScrollPipeline() {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 0.78', 'end 0.58'] });
  const spineScale = useSpring(scrollYProgress, { stiffness: 120, damping: 24 });

  return (
    <div className="scroll-pipeline" ref={ref}>
      <div className="pipeline-rail" aria-hidden="true">
        <motion.div className="pipeline-rail-fill" style={reduce ? { scaleY: 1 } : { scaleY: spineScale }} />
      </div>
      <div className="pipeline-items">
        {PIPELINE_STEPS.map((item, idx) => {
          const Icon = item.icon;
          return (
            <motion.div
              className="pipeline-step"
              key={item.code}
              initial={reduce ? false : { opacity: 0.25, x: -18 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true, amount: 0.45 }}
              transition={{ duration: 0.55, delay: idx * 0.04, ease: [0.22, 1, 0.36, 1] }}
            >
              <span className="pipeline-node mono">{item.code}</span>
              <div className="pipeline-card">
                <div className="pipeline-card-top">
                  <strong>{item.name}</strong>
                  <span className="mono">{item.role}</span>
                  <Icon size={17} strokeWidth={1.5} />
                </div>
                <p>{item.detail}</p>
              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}

export function ScrollTelemetryBadge({ pageLabel }: { pageLabel: string }) {
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll();
  const smooth = useSpring(scrollYProgress, { stiffness: 120, damping: 26 });
  const [pct, setPct] = useState(0);

  useMotionValueEvent(smooth, 'change', val => {
    setPct(Math.round(val * 100));
  });

  if (reduce) return null;

  return (
    <button
      type="button"
      className={`scroll-hud mono ${pct > 8 ? 'is-visible' : ''}`}
      onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
      aria-label={`Scroll progress ${pct} percent. Click to return to top.`}
      title="Return to top"
    >
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
        <circle cx="12" cy="12" r="9" fill="none" stroke="rgba(198,239,140,0.2)" strokeWidth="2" />
        <motion.circle
          cx="12"
          cy="12"
          r="9"
          fill="none"
          stroke="#c6ef8c"
          strokeWidth="2"
          strokeLinecap="round"
          transform="rotate(-90 12 12)"
          style={{ pathLength: smooth }}
        />
      </svg>
      <span>{pageLabel.toUpperCase()}</span>
      <b>{String(pct).padStart(2, '0')}%</b>
      <ArrowUp size={12} />
    </button>
  );
}

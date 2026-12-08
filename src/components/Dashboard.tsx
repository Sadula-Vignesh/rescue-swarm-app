import { useEffect, useMemo, useState, type Dispatch, type FormEvent } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Activity, ArrowDownToLine, ArrowRight, ArrowUpRight, Boxes, Check, CheckCircle2, ChevronDown, CircleHelp, Clock3, CloudRain, Crosshair, Droplets, FileText, Filter, Gauge, HeartPulse, LoaderCircle, Map, MapPin, Navigation, Package, Pause, Play, Plus, Radio, RefreshCw, RotateCcw, Route, Search, ShieldCheck, Sparkles, Truck, Users, Waves, Wind, X, Zap } from 'lucide-react';
import NetworkMap from './NetworkMap';
import { AnimatedNumber, formatClock, IconButton, Modal, Reveal, Tag } from './ui';
import { AGENTS } from '../core/agents';
import { getMetrics } from '../core/engine';
import type { AppPage } from '../core/router';
import { SUPPLIES, type AgentId, type Priority, type RequestInput, type Scenario, type SimulationAction, type SimulationState, type Supply } from '../core/types';
import './Dashboard.css';

const OFFLINE = import.meta.env.VITE_STANDALONE === 'true' || window.location.protocol === 'file:';

type Tab = 'overview' | 'requests' | 'supplies' | 'fleet' | 'intelligence';
const TABS = [{ id: 'overview', name: 'Live network', icon: Map }, { id: 'requests', name: 'Relief requests', icon: HeartPulse }, { id: 'supplies', name: 'Supply hubs', icon: Boxes }, { id: 'fleet', name: 'Fleet', icon: Truck }, { id: 'intelligence', name: 'Intelligence', icon: Sparkles }] as const;
const SCENARIOS: { id: Scenario; name: string; description: string; icon: typeof Waves }[] = [
  { id: 'flood', name: 'Flood a route', description: 'Close a road. Watch the swarm find another way.', icon: Waves },
  { id: 'breakdown', name: 'Vehicle breakdown', description: 'Disable a vehicle and test the response.', icon: Truck },
  { id: 'surge', name: 'Demand surge', description: 'Introduce an urgent new relief request.', icon: HeartPulse },
  { id: 'clear', name: 'Clear disruptions', description: 'Reopen roads and restore vehicle availability.', icon: ShieldCheck },
];
const STATUS_LABELS: Record<string, string> = { 'to-supplier': 'Collecting', 'in-transit': 'In transit', held: 'On hold', delivered: 'Delivered', pending: 'Pending', active: 'In progress', blocked: 'Awaiting resources', available: 'Available', assigned: 'On mission', unavailable: 'Unavailable' };
const supplyIcons = { water: Droplets, food: Package, medical: HeartPulse, shelter: Boxes };
function nodeName(state: SimulationState, id: string) { return state.nodes.find(n => n.id === id)?.name ?? id; }
function statusTone(status: string) { return status === 'delivered' || status === 'available' ? 'lime' : status === 'held' || status === 'blocked' || status === 'unavailable' ? 'orange' : ''; }

export default function Dashboard({ state, dispatch, storageWarning, onNavigate }: { state: SimulationState; dispatch: Dispatch<SimulationAction>; storageWarning: boolean; onNavigate?: (page: AppPage) => void }) {
  const reduce = useReducedMotion();
  const metrics = getMetrics(state);
  const [tab, setTab] = useState<Tab>('overview');
  const [selected, setSelected] = useState<string | null>(null);
  const [requestOpen, setRequestOpen] = useState(false);
  const [scenarioOpen, setScenarioOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [toast, setToast] = useState('');
  const [query, setQuery] = useState('');
  const [requestFilter, setRequestFilter] = useState('all');
  const [eventAgent, setEventAgent] = useState<AgentId | 'all'>('all');
  const [brief, setBrief] = useState<{ summary: string; source: 'local' | 'gemini'; reason?: string } | null>(null);
  const [briefing, setBriefing] = useState(false);
  const [liveWeather, setLiveWeather] = useState<{ temperature: number; rainMm: number; windKph: number; observedAt: string; stale: boolean } | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [weatherError, setWeatherError] = useState('');
  const [weatherEnabled, setWeatherEnabled] = useState(false);
  const [aiEnabled, setAiEnabled] = useState(false);
  const focused = state.requests.find(r => r.id === selected);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(''), 4800);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (!state.lastError) return;
    setToast(state.lastError);
    dispatch({ type: 'CLEAR_ERROR' });
  }, [state.lastError, dispatch]);

  useEffect(() => {
    if(OFFLINE) return;
    const controller = new AbortController();
    fetch('/api/config', { signal: controller.signal }).then(r => r.json()).then(data => setAiEnabled(data.aiEnabled === true)).catch(() => {});
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!weatherEnabled) return;
    let alive = true;
    const controller = new AbortController();
    async function loadWeather() {
      setWeatherLoading(true);
      setWeatherError('');
      try {
        const response = await fetch('/api/weather', { signal: controller.signal });
        if(!response.ok) throw new Error('Weather service is temporarily unavailable. The simulation is unaffected.');
        const data = await response.json();
        if (alive) setLiveWeather(data);
      } catch(error) { if(alive && !controller.signal.aborted) setWeatherError(error instanceof Error ? error.message : 'Weather could not be loaded.'); }
      finally { if(alive) setWeatherLoading(false); }
    }
    void loadWeather();
    const timer = window.setInterval(loadWeather, 15 * 60 * 1000);
    return () => { alive = false; controller.abort(); window.clearInterval(timer); };
  }, [weatherEnabled]);

  const generateBrief = async () => {
    setBriefing(true);
    const local = `${metrics.pendingRequests} requests need coordination. ${metrics.activeDeliveries} deliveries are active and ${metrics.availableVehicles} vehicle${metrics.availableVehicles === 1 ? '' : 's'} ${metrics.availableVehicles === 1 ? 'is' : 'are'} available. ${metrics.blockedRoads ? `${metrics.blockedRoads} road segment${metrics.blockedRoads === 1 ? ' is' : 's are'} blocked; routes exclude those segments.` : 'All modelled road segments are open.'} ${metrics.reroutes} reroute${metrics.reroutes === 1 ? '' : 's'} recorded. ${state.requests.some(r => r.status === 'blocked') ? 'Some requests are awaiting resources. Review inventory and vehicle capacity.' : 'Continue monitoring delivery progress and changing conditions.'}`;
    try {
      if (OFFLINE) { setBrief({ source: 'local', summary: local, reason: 'Offline analysis' }); return; }
      const response = await fetch('/api/brief', { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(18000), body: JSON.stringify({ requests: [...state.requests].sort((a,b)=>(a.status==='delivered'?1:0)-(b.status==='delivered'?1:0)||({critical:0,high:1,standard:2}[a.priority]-{critical:0,high:1,standard:2}[b.priority])).slice(0, 30).map(({ id, title, status, priority, supply, quantity, delivered, allocated }) => ({ id, title, status, priority, supply, quantity, delivered, allocated })), shipments: state.shipments.slice(-30).map(({ id, status, quantity, etaMinutes, reroutes }) => ({ id, status, quantity, etaMinutes, reroutes })), weather: state.weather, blockedRoads: metrics.blockedRoads, reroutes: metrics.reroutes }) });
      if (!response.ok) throw new Error('Brief service unavailable');
      const data = await response.json();
      if (!data.summary || !['local', 'gemini'].includes(data.source)) throw new Error('Invalid briefing');
      setBrief(data);
    } catch { setBrief({ source: 'local', summary: local, reason: 'Local analysis · API unavailable' }); }
    finally { setBriefing(false); }
  };

  const exportReport = () => {
    const report = { project: 'RESCUE SWARM', problemStatement: 'PS02', exportedAt: new Date().toISOString(), dataMode: 'SIMULATION', notice: 'Fictional data. Not operational emergency guidance.', metrics, simulation: state };
    const url = URL.createObjectURL(new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a'); a.href = url; a.download = 'rescue-swarm-mission-report.json'; a.click(); window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setToast('Mission report exported, including the retained agent log.');
  };

  const trigger = (scenario: Scenario) => {
    dispatch({ type: 'SCENARIO', scenario });
    setScenarioOpen(false);
    setTab('overview');
    setToast(scenario === 'flood' ? 'Flood event injected. Inspect the route changes and agent log.' : scenario === 'clear' ? 'Disruptions cleared. The swarm is reassessing the network.' : scenario === 'breakdown' ? 'Breakdown injected. Fleet agent is reassessing assignments.' : 'Urgent demand added to the relief queue.');
  };

  const requests = state.requests.filter(r => (requestFilter === 'all' || r.priority === requestFilter || r.status === requestFilter) && `${r.title} ${r.id} ${SUPPLIES[r.supply].label} ${nodeName(state, r.nodeId)}`.toLowerCase().includes(query.toLowerCase()));
  const activeShipments = state.shipments.filter(s => s.status !== 'delivered');
  const events = [...state.events].reverse().filter(e => eventAgent === 'all' || e.agent === eventAgent);

  return <section className="command-section section-pad" id="command-center">
    <div className="section-kicker"><span className="eyebrow">03 — MISSION CONTROL</span><span className="eyebrow">YOUR DECISIONS. THE SWARM’S RESPONSE.</span></div>
    <div className="command-title"><Reveal><h2>Take command.</h2><p>Start a mission. Change the conditions. Watch the network adapt.</p></Reveal><button className="button button-outline" onClick={() => setHelpOpen(true)}><Play size={15}/> Demo guide</button></div>

    <div className="console">
      <div className="console-topbar"><div className="console-location"><span className="console-dot"/><strong>HYDERABAD SECTOR</strong><span className="console-divider"/><span className="mono">17.385° N / 78.487° E</span></div><div className="console-status"><span className={`status-light ${!state.running ? 'paused' : ''}`}/><span className="mono">{state.running ? 'SWARM ACTIVE' : 'STANDBY'}</span><Tag tone="outline">SIMULATED DATA</Tag></div></div>
      <div className="console-toolbar"><div className="mission-title-block"><span className="eyebrow">OPERATION / 001</span><h3>Monsoon response <span className="mission-status">{state.scenario === 'flood' ? 'Flood alert' : state.scenario === 'breakdown' ? 'Fleet disruption' : 'Ready to adapt'}</span></h3></div><div className="mission-actions"><span className="sim-clock mono"><Clock3 size={13}/>{formatClock(state.clock)} <span>SIM</span></span><button className="speed-button mono" aria-label={`Simulation speed ${state.speed}x. Click to change.`} onClick={() => dispatch({ type: 'SPEED', speed: state.speed === 1 ? 2 : state.speed === 2 ? 4 : 1 })}>{state.speed}×</button><IconButton icon={RotateCcw} label="Reset mission" onClick={() => setResetOpen(true)}/><button className={`button button-sm ${state.running ? 'button-outline' : 'button-lime'}`} onClick={() => dispatch({ type: state.running ? 'PAUSE' : 'START' })}>{state.running ? <Pause size={15}/> : <Play size={15} fill="currentColor"/>}{state.running ? 'Pause mission' : state.clock > 0 ? 'Resume mission' : 'Start mission'}</button></div></div>

      <div className="metrics-grid">{[
        { label: 'Open requests', value: metrics.pendingRequests, note: 'Awaiting or in progress', icon: HeartPulse, className: '' },
        { label: 'Active deliveries', value: metrics.activeDeliveries, note: `${metrics.availableVehicles} vehicle${metrics.availableVehicles === 1 ? '' : 's'} available`, icon: Truck, className: 'metric-lime' },
        { label: 'Units delivered', value: metrics.deliveredUnits, note: 'Confirmed arrivals', icon: Package, className: '' },
        { label: 'Adaptive reroutes', value: metrics.reroutes, note: `${metrics.blockedRoads} blocked road segment${metrics.blockedRoads === 1 ? '' : 's'}`, icon: Route, className: '' },
      ].map(m => <div className={`metric ${m.className}`} key={m.label}><div className="metric-label"><span>{m.label}</span><m.icon size={16}/></div><strong><AnimatedNumber value={m.value}/><span className="metric-mini">{m.label === 'Adaptive reroutes' ? <Activity size={26}/> : <ArrowUpRight size={21}/>}</span></strong><span className="metric-note">{m.note}</span></div>)}</div>

      <div className="console-navigation"><div className="console-tabs" role="tablist" aria-label="Command center views">{TABS.map(t => <button key={t.id} type="button" role="tab" id={`console-tab-${t.id}`} aria-controls="console-panel" aria-selected={tab === t.id} className={tab === t.id ? 'active' : ''} onClick={() => setTab(t.id)}><t.icon size={16}/>{t.name}{t.id === 'requests' && <span className="tab-count">{state.requests.length}</span>}</button>)}</div><button className="new-request-button" onClick={() => setRequestOpen(true)}><Plus size={15}/> New request</button></div>

      <div className="console-body">
        <div className="console-main" role="tabpanel" id="console-panel" aria-labelledby={`console-tab-${tab}`}>
          <AnimatePresence mode="wait"><motion.div key={tab} initial={reduce ? false : { opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: .18 }}>
          {tab === 'overview' && <>
            <div className="network-heading"><div><span className="eyebrow">RELIEF NETWORK</span><span className="map-subtitle">A shared view of a changing city.</span></div><button className="scenario-button" onClick={() => setScenarioOpen(true)}><Zap size={14}/> Inject scenario <ChevronDown size={14}/></button></div>
            <NetworkMap state={state} selectedRequestId={selected} onSelectRequest={setSelected} onToggleRoad={roadId => dispatch({ type: 'TOGGLE_ROAD', roadId })}/>
            {focused && <div className="focused-request"><div><span className="eyebrow">SELECTED REQUEST / {focused.id}</span><strong>{focused.title}</strong><span>{focused.quantity} {SUPPLIES[focused.supply].unit} · {nodeName(state, focused.nodeId)}</span></div><Tag tone={statusTone(focused.status)}>{STATUS_LABELS[focused.status]}</Tag><IconButton icon={X} label="Clear selected request" onClick={() => setSelected(null)}/></div>}
            <div className="deliveries-summary"><div className="panel-heading"><h4>On the move <span className="inline-count">{activeShipments.length}</span></h4><button className="inline-link" onClick={() => setTab('fleet')}>View fleet <ArrowUpRight size={13}/></button></div>{activeShipments.length ? activeShipments.slice(0, 3).map(s => { const request = state.requests.find(r => r.id === s.requestId); return <button className="delivery-mini" key={s.id} onClick={() => setSelected(s.requestId)}><span className="delivery-truck"><Truck size={17}/></span><span><strong>{request?.title ?? s.id}</strong><small>{s.quantity} {SUPPLIES[s.supply].unit} · {state.vehicles.find(v => v.id === s.vehicleId)?.name}</small></span><span className="delivery-eta">{s.status === 'held' ? 'ON HOLD' : `${Math.ceil(s.etaMinutes)} min`}<small>{STATUS_LABELS[s.status]}</small></span><ArrowUpRight size={14}/></button>; }) : <div className="empty-inline"><Navigation size={20}/><span>{state.shipments.length ? 'All deliveries complete. Add a new request to keep the mission moving.' : 'Ready when you are. Start the mission to dispatch the first vehicles.'}</span></div>}</div>
          </>}

          {tab === 'requests' && <div className="tab-content"><div className="panel-heading"><div><span className="eyebrow">DEMAND INTELLIGENCE</span><h4>Every request matters.</h4></div><span className="mono subtle">{state.requests.length} REQUESTS</span></div><div className="table-controls"><label className="search-field"><Search size={16}/><input aria-label="Search relief requests" placeholder="Search requests or locations…" value={query} onChange={e=>setQuery(e.target.value)}/></label><select aria-label="Filter requests" value={requestFilter} onChange={e=>setRequestFilter(e.target.value)}><option value="all">All requests</option><option value="critical">Critical</option><option value="high">High priority</option><option value="pending">Pending</option><option value="blocked">Awaiting resources</option><option value="delivered">Delivered</option></select></div><div className="requests-list">{requests.length ? requests.map(r => { const Icon = supplyIcons[r.supply]; const percentage = Math.min(100, (r.delivered / r.quantity)*100); return <article className="request-card" key={r.id}><div className={`request-icon supply-${r.supply}`}><Icon size={22}/></div><div className="request-details"><div className="request-title"><span className="mono subtle">{r.id}</span><Tag tone={r.priority === 'critical' ? 'orange' : r.priority === 'high' ? 'lime' : ''}>{r.priority}</Tag></div><h5>{r.title}</h5><span className="request-location"><MapPin size={12}/>{nodeName(state, r.nodeId)}</span><div className="request-numbers"><span>{r.quantity} {SUPPLIES[r.supply].unit} <span>requested</span></span><span>{r.people} <span>people</span></span></div><div className="progress-track"><span style={{ width: `${percentage}%` }}/></div><small className="progress-caption">{r.delivered} delivered · {r.allocated} allocated {r.reason && <span>· {r.reason}</span>}</small></div><div className="request-end"><Tag tone={statusTone(r.status)}>{STATUS_LABELS[r.status]}</Tag><button className="inline-link" onClick={() => {setSelected(r.id);setTab('overview');}}>Locate <Crosshair size={14}/></button></div></article>; }) : <div className="empty-state"><Search size={28}/><h4>No matching requests</h4><p>Try another search or reset your filter.</p><button className="button button-outline button-sm" onClick={() => {setQuery('');setRequestFilter('all');}}>Clear filters</button></div>}</div></div>}

          {tab === 'supplies' && <div className="tab-content"><div className="panel-heading"><div><span className="eyebrow">REGIONAL RESOURCES</span><h4>Stock, ready for action.</h4></div><Tag tone="lime">{state.suppliers.length} hubs</Tag></div><p className="panel-intro">Available stock excludes reservations. Add simulated stock to test recovery from a shortage.</p><div className="supplier-grid">{state.suppliers.map(s => <article className="supplier-card" key={s.id}><div className="supplier-heading"><span className="supplier-icon"><Boxes size={20}/></span><div><h5>{s.name}</h5><span><MapPin size={11}/>{nodeName(state,s.nodeId)}</span></div><span className="status-light"/></div><div className="supplier-items">{(Object.keys(SUPPLIES) as Supply[]).map(item => { const Icon=supplyIcons[item];return <div className="stock-row" key={item}><Icon size={15} style={{color:SUPPLIES[item].color}}/><span>{SUPPLIES[item].label}<small>{s.reserved[item]} reserved</small></span><strong>{s.stock[item].toLocaleString('en-IN')}</strong><button title={`Add 100 ${SUPPLIES[item].label} at ${s.name}`} aria-label={`Add 100 ${SUPPLIES[item].label} at ${s.name}`} onClick={() => { dispatch({type:'RESTOCK',supplierId:s.id,supply:item,quantity:100});setToast(`100 ${SUPPLIES[item].unit} added at ${s.name}.`); }}><Plus size={12}/><span>100</span></button></div>;})}</div></article>)}</div></div>}

          {tab === 'fleet' && <div className="tab-content"><div className="panel-heading"><div><span className="eyebrow">MOBILITY NETWORK</span><h4>A purpose for every vehicle.</h4></div><Tag tone="lime">{metrics.availableVehicles} available</Tag></div><div className="fleet-list">{state.vehicles.map(v => { const shipment = state.shipments.find(s=>s.id===v.shipmentId && s.status!=='delivered');const capacityUsed = shipment ? shipment.quantity * SUPPLIES[shipment.supply].weightKg : 0;return <article className="vehicle-card" key={v.id}><div className="vehicle-visual"><Truck size={44} strokeWidth={1.1}/><span className="mono">{v.id}</span></div><div className="vehicle-details"><div><h5>{v.name}</h5><Tag tone={statusTone(v.status)}>{STATUS_LABELS[v.status]}</Tag></div><p>{v.type} <span>·</span> {v.capacityKg} kg capacity</p><span className="request-location"><MapPin size={12}/>{nodeName(state,v.nodeId)}</span><div className="progress-track"><span style={{width:`${capacityUsed/v.capacityKg*100}%`}}/></div><small className="progress-caption">{capacityUsed.toFixed(0)} / {v.capacityKg} kg committed {shipment && `· ${shipment.quantity} ${SUPPLIES[shipment.supply].unit}`}</small></div><div className="vehicle-mission">{shipment ? <><span className="mono">{STATUS_LABELS[shipment.status]}</span><strong>{shipment.status==='held'?'—':Math.ceil(shipment.etaMinutes)}<small>{shipment.status==='held'?'Awaiting route':'min remaining'}</small></strong><button className="inline-link" onClick={()=>{setSelected(shipment.requestId);setTab('overview');}}>Track <ArrowUpRight size={13}/></button></>:<><span className="mono">{v.status==='unavailable'?'OFFLINE':'READY FOR DISPATCH'}</span><span className="standby-mark">{v.status==='unavailable'?<Pause size={22}/>:<Check size={23}/>}</span></>}</div></article>;})}</div><div className="delivery-history"><div className="panel-heading"><h4>Delivery ledger</h4><button className="inline-link" onClick={exportReport}>Export <ArrowDownToLine size={14}/></button></div>{state.shipments.length ? <div className="table-wrap" data-lenis-prevent><table><thead><tr><th>Shipment</th><th>Supplies</th><th>Vehicle</th><th>Status</th><th>Reroutes</th></tr></thead><tbody>{[...state.shipments].reverse().map(s=><tr key={s.id}><td className="mono">{s.id}</td><td>{s.quantity} {SUPPLIES[s.supply].unit}</td><td>{state.vehicles.find(v=>v.id===s.vehicleId)?.name ?? s.vehicleId}</td><td><Tag tone={statusTone(s.status)}>{STATUS_LABELS[s.status]}</Tag></td><td>{s.reroutes}</td></tr>)}</tbody></table></div>:<p className="panel-intro">Your first dispatched shipment will appear here.</p>}</div></div>}

          {tab === 'intelligence' && <div className="tab-content"><div className="panel-heading"><div><span className="eyebrow">EXPLAINABLE COORDINATION</span><h4>See the reasoning.</h4></div><Tag tone="lime">{aiEnabled?'Gemini available':'Local intelligence'}</Tag></div><div className="brief-card"><div className="brief-card-heading"><span className="spark-icon"><Sparkles size={19}/></span><div><h5>Mission briefing</h5><span>Turn the current state into a concise operational summary.</span></div></div>{brief ? <div className="brief-result"><Tag tone="lime">{brief.source==='gemini'?'GEMINI EXPLANATION':'RULE-BASED SUMMARY'}</Tag><p>{brief.summary}</p>{brief.reason && <small>{brief.reason}</small>}<small className="subtle">Snapshot when generated. Regenerate after conditions change.</small></div>:<p className="panel-intro">The coordination engine works without an API key. If enabled on the server, Gemini can explain the current simulation state.</p>}<button className="button button-lime button-sm" onClick={generateBrief} disabled={briefing}>{briefing?<LoaderCircle className="spin" size={15}/>:<Sparkles size={15}/>} {briefing?'Preparing briefing…':brief?'Refresh briefing':'Generate briefing'}</button></div><div className="weather-integration"><div><CloudRain size={23}/><div><h5>Outside the simulation</h5><p>Optional real weather for Hyderabad, via Open-Meteo.</p></div></div>{liveWeather && <div className="live-weather-values"><span>{liveWeather.temperature}°C</span><span>{liveWeather.rainMm} mm rain</span><span>{liveWeather.windKph} km/h</span><small>Observed {new Date(liveWeather.observedAt).toLocaleString('en-IN')} {liveWeather.stale?'· Cached':''}</small></div>}{weatherError && <p className="inline-warning">{weatherError}</p>}<button className="button button-outline button-sm" disabled={weatherLoading} onClick={()=>{if(OFFLINE){setWeatherError('Real weather is available after Cloud Run deployment. This offline demo uses simulated conditions.');return;}setWeatherEnabled(v=>!v);}}>{weatherLoading?<LoaderCircle className="spin" size={14}/>:<CloudRain size={14}/>} {weatherEnabled?'Disconnect live weather':'Connect real weather'}</button><p className="weather-note">Context only. Weather observations do not verify whether a road is passable. {weatherEnabled?'Refreshes every 15 minutes while this page is open.':''} <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Weather data by Open-Meteo</a></p></div><div className="agent-health-grid">{AGENTS.map(a => {const last=[...state.events].reverse().find(e=>e.agent===a.id);return <div className="agent-health" key={a.id}><a.icon size={20}/><span className="status-light"/><h5>{a.name}</h5><span>{a.role}</span><p>{last?.title ?? 'Ready for the first mission.'}</p></div>;})}</div><div className="architecture-note"><ShieldCheck size={19}/><p><strong>Decisions you can inspect.</strong> Stock, capacity, and blocked-road constraints are enforced by code. Optional AI explains results; it does not override those checks.</p></div></div>}
          </motion.div></AnimatePresence>
        </div>

        <aside className="console-rail" aria-label="Mission telemetry"><div className={`weather-card level-${state.weather.level}`}><div className="rail-heading"><span className="eyebrow">CONDITIONS</span><Tag tone="outline">SIM</Tag></div><div className="weather-main"><CloudRain size={35} strokeWidth={1.2}/><div><strong>{state.weather.temperature}°<span>C</span></strong><small>{state.weather.condition}</small></div></div><div className="weather-details"><span><Droplets size={13}/>{state.weather.rainMm} mm</span><span><Wind size={13}/>{state.weather.windKph} km/h</span></div><div className="weather-alert"><span className="status-light"/>{state.weather.level === 'severe' ? 'Disruption response in progress' : state.weather.level === 'watch' ? 'Monsoon conditions · monitoring' : 'Network conditions stable'}</div></div>
          <div className="feed-panel"><div className="rail-heading"><h4>Swarm activity</h4><span className="activity-live"><span className={`status-light ${!state.running?'paused':''}`}/>{state.running?'LIVE':'LOG'}</span></div><label className="feed-filter"><Filter size={12}/><select aria-label="Filter activity by agent" value={eventAgent} onChange={e=>setEventAgent(e.target.value as AgentId|'all')}><option value="all">All agents</option>{AGENTS.map(a=><option key={a.id} value={a.id}>{a.name} · {a.role}</option>)}</select></label><div className="event-feed" data-lenis-prevent>{events.length ? events.slice(0, 36).map(e => {const agent=AGENTS.find(a=>a.id===e.agent)!;const Icon=agent?.icon??Radio;return <div className={`event-item event-${e.kind}`} key={e.id}><span className="event-icon"><Icon size={13}/></span><div><div className="event-meta"><strong>{agent?.name??e.agent}</strong><time>{formatClock(e.time)}</time></div><h5>{e.title}</h5><p>{e.detail}</p>{e.requestId && <button className="event-request" onClick={()=>{setSelected(e.requestId!);setTab('overview');}}>{e.requestId} <ArrowUpRight size={10}/></button>}</div></div>;}) : <div className="feed-empty"><Radio size={22}/><p>No agent events yet.<br/>Start the mission to connect the swarm.</p></div>}</div><div className="feed-footer"><span className="mono">{state.events.length} EVENTS IN LOG</span><IconButton icon={ArrowDownToLine} label="Export mission report" onClick={exportReport}/></div></div>
          <div className="rail-footer"><ShieldCheck size={15}/><span>Stock checked. Capacity respected.<br/>Blocked segments excluded.</span></div>
        </aside>
      </div>

      <div className="console-bottom"><span><span className="status-light"/> {state.running?'SIMULATION RUNNING':'SIMULATION PAUSED'} <span className="bottom-divider">/</span> RULE-BASED MULTI-AGENT ENGINE</span><span>LOCAL BROWSER SESSION <span className="bottom-divider">/</span> NO REAL DISPATCHES</span></div>
    </div>
    {storageWarning && <p className="storage-warning">Browser storage is unavailable. This mission will reset when you close the page. Export a report to keep your results.</p>}
    <div className="console-caption"><span>Fictional suppliers, modelled roads, simulated GPS. No real orders are placed.</span><div className="console-caption-actions">{onNavigate && <><button type="button" onClick={() => onNavigate('telemetry')}>GPS & Weather telemetry <ArrowUpRight size={14}/></button><button type="button" onClick={() => onNavigate('analytics')}>Supply analytics <ArrowUpRight size={14}/></button></>}<button onClick={exportReport}>Export mission report <ArrowDownToLine size={14}/></button></div></div>

    <RequestModal open={requestOpen} onClose={()=>setRequestOpen(false)} state={state} onSubmit={payload=>{dispatch({type:'REQUEST',payload});setRequestOpen(false);setTab('requests');setToast('Relief request added. The swarm will allocate available resources.');}}/>
    <Modal open={scenarioOpen} onClose={()=>setScenarioOpen(false)} title="Change the conditions." eyebrow="SCENARIO LAB / SIMULATION"><p className="modal-description">Introduce a disruption and watch the agents respond. {state.running?'Your mission is running.':'Start the mission to see vehicles move.'}</p><div className="scenario-options">{SCENARIOS.map(s=><button key={s.id} onClick={()=>trigger(s.id)}><span><s.icon size={24}/></span><div><strong>{s.name}</strong><small>{s.description}</small></div><ArrowUpRight size={18}/></button>)}</div></Modal>
    <Modal open={resetOpen} onClose={()=>setResetOpen(false)} title="Start with a clean slate?" eyebrow="RESET MISSION"><p className="modal-description">This replaces this browser’s current requests, inventory changes, and activity log with the original scenario. Export your report first if you want to keep it.</p><div className="modal-actions"><button className="button button-outline" onClick={()=>setResetOpen(false)}>Keep mission</button><button className="button button-lime" onClick={()=>{dispatch({type:'RESET'});setResetOpen(false);setSelected(null);setBrief(null);setQuery('');setRequestFilter('all');setToast('Mission reset. Ready for your next simulation.');}}>Reset mission <RotateCcw size={15}/></button></div></Modal>
    <Modal open={helpOpen} onClose={()=>setHelpOpen(false)} title="Your two-minute demo." eyebrow="PRESENTATION MODE"><p className="modal-description">One mission. An unexpected flood. Six agents working together.</p><ol className="guide-steps"><li><span>01</span><div><strong>Start the mission</strong><p>The swarm reserves supplies, checks vehicle capacity, and dispatches deliveries.</p></div></li><li><span>02</span><div><strong>Inject a flood</strong><p>Open “Inject scenario” → “Flood a route” while shipments are active.</p></div></li><li><span>03</span><div><strong>Show the adaptation</strong><p>Point to the blocked road, updated route, reroute counter, and agent decision log.</p></div></li><li><span>04</span><div><strong>Follow through to delivery</strong><p>Switch to 4× speed. Inspect the delivery ledger and generate a mission briefing.</p></div></li></ol><p className="guide-note">Tell judges: this uses a simulated road network and rule-based agents. Gemini explanations are optional; real weather is context only.</p><button className="button button-lime" onClick={()=>{setHelpOpen(false);dispatch({type:'START'});setTab('overview');}}>Start demonstrating <Play size={15}/></button></Modal>
    <AnimatePresence>{toast && <motion.div className="toast" role="status" initial={{opacity:0,y:20}} animate={{opacity:1,y:0}} exit={{opacity:0,y:10}}><CheckCircle2 size={18}/><span>{toast}</span><button aria-label="Dismiss notification" onClick={()=>setToast('')}><X size={15}/></button></motion.div>}</AnimatePresence>
  </section>;
}

function RequestModal({open,onClose,state,onSubmit}:{open:boolean;onClose:()=>void;state:SimulationState;onSubmit:(input:RequestInput)=>void}) {
  const destinations=state.nodes.filter(n=>n.kind==='hospital'||n.kind==='shelter');
  const [title,setTitle]=useState('');
  const [destination,setDestination]=useState(destinations[0]?.id??'');
  const [supply,setSupply]=useState<Supply>('medical');
  const [quantity,setQuantity]=useState('100');
  const [people,setPeople]=useState('100');
  const [priority,setPriority]=useState<Priority>('high');
  const [error,setError]=useState('');
  useEffect(()=>{if(open){setTitle('');setQuantity('100');setPeople('100');setError('');}},[open]);
  const submit=(e:FormEvent)=>{e.preventDefault();const qty=Number(quantity);const count=Number(people);if(title.trim().length<3){setError('Give this request a clear title, at least 3 characters.');return;}if(!Number.isInteger(qty)||qty<1||qty>10000||!Number.isInteger(count)||count<1||count>100000){setError('Use whole numbers: 1–10,000 units and 1–100,000 people.');return;}if(!destinations.some(d=>d.id===destination)){setError('Choose a valid destination.');return;}onSubmit({title:title.trim(),nodeId:destination,supply,quantity:qty,people:count,priority});};
  return <Modal open={open} onClose={onClose} title="Relief starts with a request." eyebrow="NEW RELIEF REQUEST"><form onSubmit={submit} className="request-form"><label>Request title<input autoFocus required minLength={3} maxLength={80} placeholder="e.g. Medical kits for a relief shelter" value={title} onChange={e=>setTitle(e.target.value)}/></label><label>Destination<select value={destination} onChange={e=>setDestination(e.target.value)} required>{destinations.map(n=><option value={n.id} key={n.id}>{n.name}</option>)}</select></label><div className="form-grid"><label>Essential supply<select value={supply} onChange={e=>setSupply(e.target.value as Supply)}>{(Object.keys(SUPPLIES) as Supply[]).map(s=><option key={s} value={s}>{SUPPLIES[s].label}</option>)}</select></label><label>Quantity ({SUPPLIES[supply].unit})<input type="number" required min="1" max="10000" step="1" value={quantity} onChange={e=>setQuantity(e.target.value)}/></label><label>People supported<input type="number" required min="1" max="100000" step="1" value={people} onChange={e=>setPeople(e.target.value)}/></label><label>Urgency<select value={priority} onChange={e=>setPriority(e.target.value as Priority)}><option value="critical">Critical</option><option value="high">High</option><option value="standard">Standard</option></select></label></div><p className="form-note"><ShieldCheck size={14}/>The swarm checks stock, route availability, and vehicle capacity before assigning resources.</p>{error&&<p className="form-error" role="alert">{error}</p>}<div className="modal-actions"><button type="button" className="button button-outline" onClick={onClose}>Cancel</button><button type="submit" className="button button-lime">Create request <ArrowRight size={16}/></button></div></form></Modal>;
}

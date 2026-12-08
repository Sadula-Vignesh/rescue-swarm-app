import { useEffect, useMemo, useState, type Dispatch } from 'react';
import { ArrowUpRight, CloudRain, Compass, Droplets, LoaderCircle, Navigation, Pause, Play, Radar, ShieldCheck, Truck, Waves, Wind } from 'lucide-react';
import NetworkMap from '../components/NetworkMap';
import { ClipHeadline, HairlineDraw } from '../components/ScrollMotion';
import { formatClock, Reveal, Tag } from '../components/ui';
import type { AppPage } from '../core/router';
import { getVehicleTelemetry, getZoneStatus } from '../core/telemetry';
import { SUPPLIES, type SimulationAction, type SimulationState } from '../core/types';

const OFFLINE = import.meta.env.VITE_STANDALONE === 'true' || window.location.protocol === 'file:';

export default function TelemetryPage({
  state,
  dispatch,
  onNavigate,
}: {
  state: SimulationState;
  dispatch: Dispatch<SimulationAction>;
  onNavigate: (page: AppPage) => void;
}) {
  const [roadFilter, setRoadFilter] = useState<'all' | 'hazard' | 'open'>('all');
  const [weatherEnabled, setWeatherEnabled] = useState(false);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [weatherError, setWeatherError] = useState('');
  const [liveWeather, setLiveWeather] = useState<{ temperature: number; rainMm: number; windKph: number; observedAt: string; stale: boolean } | null>(null);

  const vehicles = useMemo(() => getVehicleTelemetry(state), [state]);
  const zones = useMemo(() => getZoneStatus(state), [state]);
  const nodeName = (id: string) => state.nodes.find(n => n.id === id)?.name ?? id;

  useEffect(() => {
    if (!weatherEnabled) return;
    let alive = true;
    const controller = new AbortController();
    async function load() {
      setWeatherLoading(true);
      setWeatherError('');
      try {
        const res = await fetch('/api/weather', { signal: controller.signal });
        if (!res.ok) throw new Error('Live weather service unavailable; simulation weather remains active.');
        const data = await res.json();
        if (alive) setLiveWeather(data);
      } catch (err) {
        if (alive && !controller.signal.aborted) setWeatherError(err instanceof Error ? err.message : 'Unable to fetch weather.');
      } finally {
        if (alive) setWeatherLoading(false);
      }
    }
    void load();
    const timer = window.setInterval(load, 15 * 60 * 1000);
    return () => { alive = false; controller.abort(); window.clearInterval(timer); };
  }, [weatherEnabled]);

  const filteredRoads = state.roads.filter(road => {
    if (roadFilter === 'hazard') return road.blocked || road.risk >= 0.25;
    if (roadFilter === 'open') return !road.blocked && road.risk < 0.25;
    return true;
  });

  return (
    <div className="subpage-shell">
      <section className="page-hero section-pad">
        <div className="section-kicker">
          <span className="eyebrow">04 — WEATHER & FLEET TELEMETRY</span>
          <span className="eyebrow">
            <span className={`status-light ${!state.running ? 'paused' : ''}`} />
            {state.running ? 'STREAMING TELEMETRY' : 'TELEMETRY PAUSED'} · {formatClock(state.clock)} SIM
          </span>
        </div>
        <HairlineDraw />
        <div className="page-hero-grid">
          <div>
            <ClipHeadline lines={['Continuous watch.', 'Weather, corridors,', 'and vehicle GPS.']} as="h1" />
          </div>
          <Reveal className="page-hero-copy" delay={0.12}>
            <p>
              Real-time emergency logistics depends on continuous awareness of road hazards,
              monsoon rainfall, and vehicle positions. Adjust corridor risk levels directly below
              to watch PATHFINDER and active vehicles adapt immediately.
            </p>
            <div className="page-hero-actions">
              <button
                type="button"
                className={`button ${state.running ? 'button-outline' : 'button-lime'}`}
                onClick={() => dispatch({ type: state.running ? 'PAUSE' : 'START' })}
              >
                {state.running ? <><Pause size={15} /> Pause telemetry</> : <><Play size={15} fill="currentColor" /> Start live ticks</>}
              </button>
              <button type="button" className="button button-outline" onClick={() => onNavigate('console')}>
                Command center <ArrowUpRight size={16} />
              </button>
            </div>
          </Reveal>
        </div>
      </section>

      <section className="section-pad dark-band">
        <div className="section-kicker">
          <span className="eyebrow">ATMOSPHERIC & SECTOR WATCH</span>
          <span className="eyebrow">SENTINEL MONITOR</span>
        </div>

        <div className="telemetry-weather-grid">
          <Reveal className={`telemetry-panel weather-level-${state.weather.level}`}>
            <div className="panel-heading">
              <div>
                <span className="eyebrow">SIMULATED METEOROLOGY</span>
                <h3>{state.weather.condition}</h3>
              </div>
              <Tag tone={state.weather.level === 'severe' ? 'orange' : 'lime'}>{state.weather.level.toUpperCase()}</Tag>
            </div>
            <div className="weather-readout-row">
              <div><CloudRain size={18} /><strong>{state.weather.temperature}°C</strong><span>Ambient temp</span></div>
              <div><Droplets size={18} /><strong>{state.weather.rainMm} mm</strong><span>Rainfall rate</span></div>
              <div><Wind size={18} /><strong>{state.weather.windKph} km/h</strong><span>Wind speed</span></div>
            </div>
            <div className="telemetry-weather-actions">
              <button type="button" className="button button-outline button-sm" onClick={() => dispatch({ type: 'SCENARIO', scenario: 'flood' })}>
                <Waves size={14} /> Trigger monsoon flood
              </button>
              <button type="button" className="button button-outline button-sm" onClick={() => dispatch({ type: 'SCENARIO', scenario: 'clear' })}>
                <ShieldCheck size={14} /> Clear corridors
              </button>
            </div>
          </Reveal>

          <Reveal delay={0.08} className="telemetry-panel">
            <div className="panel-heading">
              <div>
                <span className="eyebrow">EXTERNAL WEATHER CONTEXT</span>
                <h3>Hyderabad · Open-Meteo</h3>
              </div>
              <Tag tone="outline">{OFFLINE ? 'OFFLINE DEMO' : 'LIVE API'}</Tag>
            </div>
            {liveWeather ? (
              <div className="weather-readout-row">
                <div><CloudRain size={18} /><strong>{liveWeather.temperature}°C</strong><span>Observed temp</span></div>
                <div><Droplets size={18} /><strong>{liveWeather.rainMm} mm</strong><span>Precipitation</span></div>
                <div><Wind size={18} /><strong>{liveWeather.windKph} km/h</strong><span>Wind speed</span></div>
              </div>
            ) : (
              <p className="panel-intro">
                Optional real weather context from Open-Meteo is cached server-side for 15 minutes and never alters simulated road closures automatically.
              </p>
            )}
            {weatherError && <p className="inline-warning">{weatherError}</p>}
            <button
              type="button"
              className="button button-lime button-sm"
              disabled={weatherLoading}
              onClick={() => {
                if (OFFLINE) {
                  setWeatherError('Live weather requires running the server build (`npm run dev` or Cloud Run). Offline demo uses simulated weather.');
                  return;
                }
                setWeatherEnabled(v => !v);
              }}
            >
              {weatherLoading ? <LoaderCircle size={14} className="spin" /> : <Radar size={14} />}
              {weatherEnabled ? 'Disconnect live feed' : 'Connect live weather feed'}
            </button>
          </Reveal>
        </div>

        <div className="zones-grid">
          {zones.map((zone, idx) => (
            <Reveal key={zone.id} delay={idx * 0.06} className="zone-card">
              <div className="zone-card-head">
                <span className="mono">{zone.name}</span>
                <Tag tone={zone.status === 'critical' ? 'orange' : zone.status === 'caution' ? '' : 'lime'}>{zone.status.toUpperCase()}</Tag>
              </div>
              <div className="zone-metrics">
                <div><strong>{zone.openRoads}</strong><span>Open links</span></div>
                <div><strong>{zone.degradedRoads}</strong><span>Waterlogged</span></div>
                <div><strong>{zone.blockedRoads}</strong><span>Blocked</span></div>
                <div><strong>{zone.avgRiskPct}%</strong><span>Avg hazard</span></div>
              </div>
              <div className="zone-foot mono">
                <span><Truck size={12} /> {zone.activeVehicles} vehicles in zone</span>
                <span>{zone.openRequests} open requests</span>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="section-pad">
        <div className="section-kicker">
          <span className="eyebrow">LIVE VEHICLE GPS TRACKING</span>
          <span className="eyebrow">INTERPOLATED SCHEMATIC COORDINATES</span>
        </div>

        <div className="telemetry-gps-layout">
          <div className="telemetry-gps-table-wrap">
            <div className="table-wrap" data-lenis-prevent>
              <table>
                <thead>
                  <tr>
                    <th>Vehicle</th>
                    <th>Status</th>
                    <th>GPS (Lat / Lng)</th>
                    <th>Heading & Speed</th>
                    <th>Current Corridor</th>
                    <th>Payload</th>
                    <th>ETA</th>
                  </tr>
                </thead>
                <tbody>
                  {vehicles.map(v => (
                    <tr key={v.id}>
                      <td>
                        <strong>{v.name}</strong>
                        <div className="mono subtle">{v.id} · {v.type}</div>
                      </td>
                      <td>
                        <Tag tone={v.status === 'available' ? 'lime' : v.status === 'unavailable' ? 'orange' : ''}>
                          {v.status === 'assigned' ? (v.shipment?.status === 'held' ? 'HELD' : 'EN ROUTE') : v.status.toUpperCase()}
                        </Tag>
                      </td>
                      <td className="mono">
                        {v.lat.toFixed(4)}° N<br />
                        <span className="subtle">{v.lng.toFixed(4)}° E</span>
                      </td>
                      <td className="mono">
                        <span className="gps-heading"><Compass size={12} /> {v.heading}</span>
                        <div className="subtle">{v.speedKph.toFixed(1)} km/h</div>
                      </td>
                      <td>
                        <span>{v.locationLabel}</span>
                        {v.nextLabel !== '—' && <div className="mono subtle">→ {v.nextLabel} ({v.progressPct}%)</div>}
                      </td>
                      <td className="mono">
                        {v.payloadKg} / {v.capacityKg} kg
                        {v.shipment && <div className="subtle">{v.shipment.quantity} {SUPPLIES[v.shipment.supply].unit}</div>}
                      </td>
                      <td className="mono">{v.shipment ? (v.shipment.status === 'held' ? 'HOLD' : `${v.etaMinutes}m`) : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="telemetry-radar-map">
            <NetworkMap state={state} compact onToggleRoad={roadId => dispatch({ type: 'TOGGLE_ROAD', roadId })} />
          </div>
        </div>
      </section>

      <section className="section-pad dark-band">
        <div className="section-kicker">
          <span className="eyebrow">CORRIDOR RISK & CLOSURE INSPECTOR</span>
          <span className="eyebrow">35 MODELLED ROAD LINKS</span>
        </div>

        <div className="road-controls-bar">
          <div>
            <h3>Inspect and test road hazards</h3>
            <p className="panel-intro">Set individual corridors to Clear (5%), Waterlogged (55% risk penalty), or Closed (100% blocked) to observe live replanning.</p>
          </div>
          <div className="road-filter-pills">
            {([['all', `All links (${state.roads.length})`], ['hazard', 'Hazards only'], ['open', 'Clear links']] as const).map(([key, label]) => (
              <button
                key={key}
                type="button"
                className={`button button-sm ${roadFilter === key ? 'button-lime' : 'button-outline'}`}
                onClick={() => setRoadFilter(key)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="table-wrap road-matrix-wrap" data-lenis-prevent>
          <table>
            <thead>
              <tr>
                <th>Link</th>
                <th>Corridor</th>
                <th>Distance</th>
                <th>Hazard Risk</th>
                <th>Status</th>
                <th>Operator Override</th>
              </tr>
            </thead>
            <tbody>
              {filteredRoads.map(road => (
                <tr key={road.id}>
                  <td className="mono">{road.id}</td>
                  <td>{nodeName(road.from)} ↔ {nodeName(road.to)}</td>
                  <td className="mono">{road.km.toFixed(1)} km</td>
                  <td className="mono">{Math.round(road.risk * 100)}%</td>
                  <td>
                    <Tag tone={road.blocked ? 'orange' : road.risk >= 0.25 ? '' : 'lime'}>
                      {road.blocked ? 'BLOCKED' : road.risk >= 0.25 ? 'WATERLOGGED' : 'OPEN'}
                    </Tag>
                  </td>
                  <td>
                    <div className="road-action-btns">
                      <button type="button" onClick={() => dispatch({ type: 'SET_ROAD_RISK', roadId: road.id, risk: 0.05 })}>Clear</button>
                      <button type="button" onClick={() => dispatch({ type: 'SET_ROAD_RISK', roadId: road.id, risk: 0.55 })}>Waterlog 55%</button>
                      <button type="button" onClick={() => dispatch({ type: 'TOGGLE_ROAD', roadId: road.id })}>
                        <Navigation size={11} /> {road.blocked ? 'Reopen' : 'Block'}
                      </button>
                    </div>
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

import { useMemo, type Dispatch } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowDownToLine, ArrowUpRight, Boxes, CheckCircle2, FileSpreadsheet, PackageCheck, Plus, Route, Users } from 'lucide-react';
import { ClipHeadline, HairlineDraw } from '../components/ScrollMotion';
import { AnimatedNumber, formatClock, Reveal, Tag } from '../components/ui';
import { getMetrics } from '../core/engine';
import type { AppPage } from '../core/router';
import { getSupplyAnalytics } from '../core/telemetry';
import { SUPPLIES, type SimulationAction, type SimulationState, type Supply } from '../core/types';

export default function AnalyticsPage({
  state,
  dispatch,
  onNavigate,
}: {
  state: SimulationState;
  dispatch: Dispatch<SimulationAction>;
  onNavigate: (page: AppPage) => void;
}) {
  const reduce = useReducedMotion();
  const metrics = getMetrics(state);
  const analytics = useMemo(() => getSupplyAnalytics(state), [state]);
  const nodeName = (id: string) => state.nodes.find(n => n.id === id)?.name ?? id;

  const exportJson = () => {
    const report = {
      project: 'RESCUE SWARM',
      problemStatement: 'PS02',
      exportedAt: new Date().toISOString(),
      dataMode: 'SIMULATION',
      metrics,
      analytics,
      simulation: state,
    };
    const url = URL.createObjectURL(new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'rescue-swarm-analytics-report.json';
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const exportCsv = () => {
    const header = ['ShipmentID', 'RequestID', 'Supply', 'Quantity', 'WeightKg', 'Supplier', 'Vehicle', 'DistanceKm', 'Reroutes', 'Status', 'CreatedSimMin', 'DeliveredSimMin'];
    const rows = state.shipments.map(sh => [
      sh.id,
      sh.requestId,
      sh.supply,
      sh.quantity,
      Math.round(sh.quantity * SUPPLIES[sh.supply].weightKg * 10) / 10,
      sh.supplierId,
      sh.vehicleId,
      sh.km,
      sh.reroutes,
      sh.status,
      sh.createdAt,
      sh.deliveredAt ?? '',
    ]);
    const csv = [header, ...rows].map(r => r.join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'rescue-swarm-shipments-ledger.csv';
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="subpage-shell">
      <section className="page-hero section-pad">
        <div className="section-kicker">
          <span className="eyebrow">05 — SUPPLY CHAIN OPTIMIZATION & ANALYTICS</span>
          <span className="eyebrow">INVENTORY CONSERVATION & AUDIT TRAIL</span>
        </div>
        <HairlineDraw />
        <div className="page-hero-grid">
          <div>
            <ClipHeadline lines={['Supply balance.', 'Every unit tracked', 'from hub to shelter.']} as="h1" />
          </div>
          <Reveal className="page-hero-copy" delay={0.12}>
            <p>
              Examine how regional inventory is allocated, reserved, carried in transit, and
              confirmed on delivery across water, food, medical, and shelter categories—with
              full JSON and CSV audit export.
            </p>
            <div className="page-hero-actions">
              <button type="button" className="button button-lime" onClick={exportJson}>
                <ArrowDownToLine size={15} /> Export JSON report
              </button>
              <button type="button" className="button button-outline" onClick={exportCsv}>
                <FileSpreadsheet size={15} /> Export CSV ledger
              </button>
            </div>
          </Reveal>
        </div>
      </section>

      <section className="section-pad dark-band">
        <div className="analytics-kpi-grid">
          <Reveal className="analytics-kpi">
            <span className="mono">PEOPLE SUPPORTED</span>
            <strong><AnimatedNumber value={metrics.peopleServed} /></strong>
            <small><Users size={13} /> Proportional to delivered units</small>
          </Reveal>
          <Reveal delay={0.06} className="analytics-kpi">
            <span className="mono">FLEET UTILIZATION</span>
            <strong><AnimatedNumber value={analytics.fleetUtilizationPct} suffix="%" /></strong>
            <small><PackageCheck size={13} /> {state.vehicles.length - metrics.availableVehicles} / {state.vehicles.length} vehicles committed</small>
          </Reveal>
          <Reveal delay={0.12} className="analytics-kpi">
            <span className="mono">CORRIDOR HEALTH</span>
            <strong><AnimatedNumber value={100 - analytics.avgRoadRiskPct} suffix="%" /></strong>
            <small><Route size={13} /> {analytics.openRoads} clear · {analytics.waterloggedRoads} degraded · {analytics.blockedRoads} blocked</small>
          </Reveal>
          <Reveal delay={0.18} className="analytics-kpi">
            <span className="mono">TOTAL REGIONAL STOCK</span>
            <strong><AnimatedNumber value={metrics.totalStock} /></strong>
            <small><Boxes size={13} /> Available unreserved units</small>
          </Reveal>
        </div>

        <div className="analytics-split">
          <Reveal className="analytics-card">
            <div className="panel-heading">
              <div>
                <span className="eyebrow">SUPPLY FULFILLMENT BY CATEGORY</span>
                <h3>Demand vs Delivery Coverage</h3>
              </div>
            </div>
            <div className="supply-bars-list">
              {analytics.bySupply.map(item => (
                <div className="supply-bar-row" key={item.supply}>
                  <div className="supply-bar-head">
                    <strong><i style={{ background: item.color }} /> {item.label}</strong>
                    <span className="mono">{item.delivered} / {item.requested} {item.unit} ({item.fulfillmentPct}%)</span>
                  </div>
                  <div className="supply-bar-track">
                    <motion.span
                      style={{ background: item.color }}
                      initial={reduce ? { width: `${item.fulfillmentPct}%` } : { width: '0%' }}
                      whileInView={{ width: `${item.fulfillmentPct}%` }}
                      viewport={{ once: true }}
                      transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
                    />
                  </div>
                  <div className="supply-bar-meta mono">
                    <span>Avail: {item.available}</span>
                    <span>Reserved: {item.reserved}</span>
                    <span>In transit: {item.inTransit}</span>
                    <span>Unmet: {item.unmet}</span>
                  </div>
                </div>
              ))}
            </div>
          </Reveal>

          <Reveal delay={0.08} className="analytics-card">
            <div className="panel-heading">
              <div>
                <span className="eyebrow">URGENCY QUEUE BREAKDOWN</span>
                <h3>NEXUS Priority Handling</h3>
              </div>
              <button type="button" className="inline-link" onClick={() => onNavigate('console')}>
                Manage requests <ArrowUpRight size={13} />
              </button>
            </div>
            <div className="priority-matrix">
              {analytics.byPriority.map(p => (
                <div className="priority-row" key={p.priority}>
                  <div className="priority-row-top">
                    <Tag tone={p.priority === 'critical' ? 'orange' : p.priority === 'high' ? 'lime' : ''}>
                      {p.priority.toUpperCase()}
                    </Tag>
                    <span className="mono">{p.total} requests</span>
                  </div>
                  <div className="priority-counts mono">
                    <span><CheckCircle2 size={12} /> {p.delivered} delivered</span>
                    <span>{p.active} active</span>
                    <span>{p.pending} pending</span>
                    <span>{p.blocked} blocked</span>
                  </div>
                </div>
              ))}
            </div>
          </Reveal>
        </div>
      </section>

      <section className="section-pad">
        <div className="section-kicker">
          <span className="eyebrow">REGIONAL HUB INVENTORY MATRIX</span>
          <span className="eyebrow">RESTOCK & RESERVATION BALANCE</span>
        </div>
        <div className="supplier-grid">
          {state.suppliers.map((hub, idx) => (
            <Reveal key={hub.id} delay={idx * 0.06} className="supplier-card">
              <div className="supplier-heading">
                <span className="supplier-icon"><Boxes size={20} /></span>
                <div>
                  <h5>{hub.name}</h5>
                  <span>{hub.id} · {nodeName(hub.nodeId)}</span>
                </div>
                <span className="status-light" />
              </div>
              <div className="supplier-items">
                {(Object.keys(SUPPLIES) as Supply[]).map(key => (
                  <div className="stock-row" key={key}>
                    <span>
                      {SUPPLIES[key].label}
                      <small>{hub.reserved[key]} reserved</small>
                    </span>
                    <strong>{hub.stock[key].toLocaleString('en-IN')}</strong>
                    <button
                      type="button"
                      title={`Add 100 ${SUPPLIES[key].label} at ${hub.name}`}
                      onClick={() => dispatch({ type: 'RESTOCK', supplierId: hub.id, supply: key, quantity: 100 })}
                    >
                      <Plus size={12} /><span>100</span>
                    </button>
                  </div>
                ))}
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="section-pad dark-band">
        <div className="section-kicker">
          <span className="eyebrow">SHIPMENT AUDIT LEDGER</span>
          <span className="eyebrow">{state.shipments.length} RECORDED SHIPMENTS</span>
        </div>
        {state.shipments.length ? (
          <div className="table-wrap" data-lenis-prevent>
            <table>
              <thead>
                <tr>
                  <th>Shipment</th>
                  <th>Request</th>
                  <th>Supply & Qty</th>
                  <th>Weight</th>
                  <th>Hub</th>
                  <th>Vehicle</th>
                  <th>Distance</th>
                  <th>Reroutes</th>
                  <th>Status</th>
                  <th>Time</th>
                </tr>
              </thead>
              <tbody>
                {[...state.shipments].reverse().map(sh => {
                  const req = state.requests.find(r => r.id === sh.requestId);
                  const veh = state.vehicles.find(v => v.id === sh.vehicleId);
                  const sup = state.suppliers.find(s => s.id === sh.supplierId);
                  return (
                    <tr key={sh.id}>
                      <td className="mono">{sh.id}</td>
                      <td>{req?.title ?? sh.requestId}</td>
                      <td>{sh.quantity} {SUPPLIES[sh.supply].unit}</td>
                      <td className="mono">{Math.round(sh.quantity * SUPPLIES[sh.supply].weightKg * 10) / 10} kg</td>
                      <td>{sup?.name ?? sh.supplierId}</td>
                      <td>{veh?.name ?? sh.vehicleId}</td>
                      <td className="mono">{sh.km.toFixed(1)} km</td>
                      <td className="mono">{sh.reroutes}</td>
                      <td>
                        <Tag tone={sh.status === 'delivered' ? 'lime' : sh.status === 'held' ? 'orange' : ''}>
                          {sh.status.toUpperCase()}
                        </Tag>
                      </td>
                      <td className="mono">{sh.deliveredAt !== undefined ? formatClock(sh.deliveredAt) : formatClock(sh.createdAt)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <Reveal className="empty-ledger-card">
            <p>No shipments dispatched yet. Launch the simulation from the Command Center or Scenarios page to generate a live audit trail.</p>
            <button type="button" className="button button-lime button-sm" onClick={() => onNavigate('console')}>
              Open Command Center <ArrowUpRight size={14} />
            </button>
          </Reveal>
        )}
      </section>
    </div>
  );
}

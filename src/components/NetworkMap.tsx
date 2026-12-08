import { useId, useMemo, useRef, useState, type PointerEvent } from 'react';
import { Layers2, LocateFixed, Minus, Plus, Radio, Route, Warehouse, Truck, Waves, X } from 'lucide-react';
import type { MapNode, SimulationState } from '../core/types';
import '../styles/map.css';

interface NetworkMapProps {
  state: SimulationState;
  selectedRequestId?: string | null;
  onSelectRequest?: (id: string) => void;
  onToggleRoad?: (id: string) => void;
  highlightRoute?: string[] | null;
  secondaryRoute?: string[] | null;
  compact?: boolean;
}

const limit = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const point = (node: MapNode | undefined) => node ? `${node.x},${node.y}` : '';
const contourPaths = Array.from({ length: 17 }, (_, i) => {
  const y = 24 + i * 40;
  return `M -100 ${y} C 70 ${y - 80} 110 ${y + 98} 255 ${y + 70} S 415 ${y - 54} 555 ${y - 11} S 720 ${y + 76} 830 ${y + 30} S 1070 ${y - 88} 1140 ${y - 4}`;
});

export function NetworkMap({ state, selectedRequestId, onSelectRequest, onToggleRoad, highlightRoute = null, secondaryRoute = null, compact = false }: NetworkMapProps) {
  const patternId = useId().replace(/:/g, '');
  const svgRef = useRef<SVGSVGElement>(null);
  const drag = useRef<{ x: number; y: number; dx: number; dy: number; moved: boolean } | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [editRoads, setEditRoads] = useState(false);
  const [layersOpen, setLayersOpen] = useState(false);
  const [layers, setLayers] = useState({ suppliers: true, vehicles: true, hazards: true });
  const [tooltip, setTooltip] = useState<{ label: string; detail: string; type: string } | null>(null);
  const nodeMap = useMemo(() => new Map(state.nodes.map(node => [node.id, node])), [state.nodes]);
  const activeShipments = state.shipments.filter(shipment => shipment.status !== 'delivered' && shipment.status !== 'held');
  const blocked = state.roads.filter(road => road.blocked);
  const affectedPoints = blocked.flatMap(road => [nodeMap.get(road.from), nodeMap.get(road.to)]).filter(Boolean) as MapNode[];
  const hazardCenter = affectedPoints.length
    ? { x: affectedPoints.reduce((a, node) => a + node.x, 0) / affectedPoints.length, y: affectedPoints.reduce((a, node) => a + node.y, 0) / affectedPoints.length }
    : null;
  const changeZoom = (amount: number) => setZoom(current => limit(Number((current + amount).toFixed(2)), 0.85, 2.5));

  function pointerDown(event: PointerEvent<SVGSVGElement>) {
    if ((event.target as Element).closest('[data-map-interactive]')) return;
    drag.current = { x: event.clientX, y: event.clientY, dx: pan.x, dy: pan.y, moved: false };
    event.currentTarget.setPointerCapture(event.pointerId);
  }
  function pointerMove(event: PointerEvent<SVGSVGElement>) {
    if (!drag.current) return;
    const factor = 1000 / Math.max(1, event.currentTarget.getBoundingClientRect().width);
    const x = (event.clientX - drag.current.x) * factor;
    const y = (event.clientY - drag.current.y) * factor;
    if (Math.abs(x) + Math.abs(y) > 5) drag.current.moved = true;
    setPan({ x: limit(drag.current.dx + x, -450, 450), y: limit(drag.current.dy + y, -300, 300) });
  }
  function stopDrag() { drag.current = null; }

  return (
    <div className={`network-map ${compact ? 'network-map--compact' : ''} ${editRoads ? 'network-map--editing' : ''}`}>
      <div className="map-topline">
        <div className="map-region"><Radio size={13} /><span>HYDERABAD SECTOR</span><b>01</b></div>
        <div className="map-coordinates">17.3850° N / 78.4867° E</div>
      </div>
      <svg ref={svgRef} className="network-map-canvas" viewBox="0 0 1000 640" aria-label="Interactive simulated relief network in Hyderabad. Use the zoom controls and select request markers for details." role="group" onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={stopDrag} onPointerCancel={stopDrag}>
        <defs>
          <pattern id={`${patternId}-grid`} width="40" height="40" patternUnits="userSpaceOnUse"><path d="M40 0H0V40" fill="none" stroke="#b8c7a5" strokeWidth="0.6" opacity="0.06" /></pattern>
          <pattern id={`${patternId}-flood`} width="13" height="13" patternUnits="userSpaceOnUse" patternTransform="rotate(-35)"><rect width="13" height="13" fill="#f29c7e" fillOpacity="0.045" /><path d="M0 0V13" stroke="#ee9678" strokeWidth="2" strokeOpacity="0.18" /></pattern>
          <radialGradient id={`${patternId}-vignette`}><stop offset="0" stopColor="#7e9f60" stopOpacity="0.06" /><stop offset="1" stopColor="#11150f" stopOpacity="0" /></radialGradient>
          <filter id={`${patternId}-glow`} x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="3" /></filter>
        </defs>
        <rect width="1000" height="640" fill="#151a13" />
        <rect width="1000" height="640" fill={`url(#${patternId}-grid)`} />
        <rect width="1000" height="640" fill={`url(#${patternId}-vignette)`} />
        <g transform={`translate(${pan.x + 500} ${pan.y + 320}) scale(${zoom}) translate(-500 -320)`}>
          <g fill="none" stroke="#a2b298" strokeOpacity="0.052" strokeWidth="1.2">{contourPaths.map((d, i) => <path key={i} d={d} />)}</g>
          <path d="M-20 468 C135 435 182 500 290 465 S445 367 555 413 S750 530 1020 433" fill="none" stroke="#293c37" strokeWidth="28" opacity="0.8" />
          <path d="M-20 468 C135 435 182 500 290 465 S445 367 555 413 S750 530 1020 433" fill="none" stroke="#42635a" strokeWidth="1" opacity="0.45" />
          <text x="746" y="491" className="map-water-label" transform="rotate(4 746 491)">MUSI RIVER</text>
          <text x="417" y="334" className="map-city-label">HYDERABAD</text>
          <g className="map-neighborhoods"><text x="92" y="122">WESTERN CORRIDOR</text><text x="703" y="115">EASTERN SECTOR</text><text x="100" y="555">SOUTH RELIEF ZONE</text><text x="796" y="574">17° N</text></g>
          {layers.hazards && hazardCenter && <g className="map-flood-zone"><ellipse cx={hazardCenter.x} cy={hazardCenter.y} rx="108" ry="72" fill={`url(#${patternId}-flood)`} stroke="#ec947b" strokeOpacity="0.35" strokeDasharray="4 5" /><text x={hazardCenter.x} y={hazardCenter.y - 82} textAnchor="middle" fill="#f1a48a" className="map-small-label">RESTRICTED ZONE</text></g>}
          <g>{state.roads.map(road => {
            const a = nodeMap.get(road.from), b = nodeMap.get(road.to);
            if (!a || !b) return null;
            const isBlocked = road.blocked;
            const isDegraded = !isBlocked && road.risk >= 0.25;
            const stroke = isBlocked ? '#f0a187' : isDegraded ? '#e5ce91' : '#607051';
            return <g key={road.id}>
              <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={stroke} strokeWidth={isBlocked ? 2.5 : isDegraded ? 2.1 : 1.25} strokeOpacity={isBlocked ? 0.9 : isDegraded ? 0.78 : 0.5} strokeDasharray={isBlocked ? '5 6' : isDegraded ? '8 4' : undefined} />
              {isBlocked && layers.hazards && <g transform={`translate(${(a.x + b.x) / 2} ${(a.y + b.y) / 2})`}><circle r="8" fill="#342720" stroke="#ed987a" strokeWidth="1" /><path d="M-3 -3L3 3M-3 3L3 -3" stroke="#f2b09a" strokeWidth="1.5" /></g>}
              {isDegraded && layers.hazards && <g transform={`translate(${(a.x + b.x) / 2} ${(a.y + b.y) / 2})`}><circle r="6" fill="#2c2618" stroke="#e5ce91" strokeWidth="1" /><text y="2.5" textAnchor="middle" fill="#e5ce91" fontSize="8" fontFamily="monospace">!</text></g>}
              {editRoads && onToggleRoad && <line data-map-interactive="true" tabIndex={0} role="button" aria-label={`${isBlocked ? 'Reopen' : 'Block'} road from ${a.name} to ${b.name}`} className="map-road-target" x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="transparent" strokeWidth="18" onClick={() => onToggleRoad(road.id)} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onToggleRoad(road.id); } }} onMouseEnter={() => setTooltip({ label: `${a.name} → ${b.name}`, detail: `${road.km.toFixed(1)} km · Risk ${Math.round(road.risk * 100)}% · Click to ${isBlocked ? 'reopen' : 'block'}`, type: 'ROAD CONTROL' })} onMouseLeave={() => setTooltip(null)} />}
            </g>;
          })}</g>
          {secondaryRoute && secondaryRoute.length > 1 && <g opacity="0.72">
            <path
              d={secondaryRoute.slice(0, -1).map((id, i) => {
                const a = nodeMap.get(id), b = nodeMap.get(secondaryRoute[i + 1]);
                return a && b ? `M${point(a)}L${point(b)}` : '';
              }).join(' ')}
              fill="none"
              stroke="#e5ce91"
              strokeWidth="2.5"
              strokeDasharray="6 6"
            />
          </g>}
          {highlightRoute && highlightRoute.length > 1 && <g>
            <path
              d={highlightRoute.slice(0, -1).map((id, i) => {
                const a = nodeMap.get(id), b = nodeMap.get(highlightRoute[i + 1]);
                return a && b ? `M${point(a)}L${point(b)}` : '';
              }).join(' ')}
              fill="none"
              stroke="#c6ee8a"
              strokeWidth="8"
              opacity="0.14"
            />
            <path
              d={highlightRoute.slice(0, -1).map((id, i) => {
                const a = nodeMap.get(id), b = nodeMap.get(highlightRoute[i + 1]);
                return a && b ? `M${point(a)}L${point(b)}` : '';
              }).join(' ')}
              fill="none"
              stroke="#c6ee8a"
              strokeWidth="2.8"
            />
          </g>}
          <g>{activeShipments.map(shipment => {
            const route = shipment.route.slice(shipment.routeIndex);
            const segments = route.slice(0, -1).flatMap((id, i) => {
              const a = nodeMap.get(id), b = nodeMap.get(route[i + 1]);
              const road = state.roads.find(r => (r.from === id && r.to === route[i + 1]) || (r.to === id && r.from === route[i + 1]));
              if (!a || !b || !road || road.blocked) return [];
              return [`M${point(a)}L${point(b)}`];
            }).join(' ');
            return <g key={shipment.id} opacity={!selectedRequestId || shipment.requestId === selectedRequestId ? 1 : 0.24}>
              <path d={segments} fill="none" stroke="#c6ee8a" strokeWidth="7" opacity="0.06" />
              <path d={segments} fill="none" stroke="#c6ee8a" strokeWidth="2" opacity="0.85" />
              <path d={segments} className={`map-route-flow ${state.running ? '' : 'map-motion-paused'}`} fill="none" stroke="#f5ffe4" strokeWidth="2.6" strokeDasharray="5 40" />
            </g>;
          })}</g>
          <g>{state.nodes.filter(node => node.kind === 'junction').map(node => <circle key={node.id} cx={node.x} cy={node.y} r="3" fill="#24301f" stroke="#7b8d66" strokeOpacity="0.6" strokeWidth="1" />)}</g>
          {layers.suppliers && <g>{state.suppliers.map(supplier => {
            const node = nodeMap.get(supplier.nodeId);
            if (!node) return null;
            const stock = Object.values(supplier.stock).reduce((a, n) => a + n, 0);
            return <g key={supplier.id} data-map-interactive="true" tabIndex={0} role="img" aria-label={`${supplier.name}: ${stock} units available`} transform={`translate(${node.x} ${node.y})`} className="map-supplier" onMouseEnter={() => setTooltip({ label: supplier.name, detail: `${stock.toLocaleString()} units available · ${node.name}`, type: 'REGIONAL SUPPLIER' })} onMouseLeave={() => setTooltip(null)} onFocus={() => setTooltip({ label: supplier.name, detail: `${stock.toLocaleString()} units available`, type: 'REGIONAL SUPPLIER' })} onBlur={() => setTooltip(null)}>
              <rect x="-15" y="-15" width="30" height="30" rx="5" fill="#26301f" stroke="#a5bd8b" strokeWidth="1" />
              <path d="M-7 -3L0 -7L7 -3V7H-7ZM-3 7V1H3V7" fill="none" stroke="#d3e8ba" strokeWidth="1.4" strokeLinejoin="round" />
              <text y="31" textAnchor="middle" className="map-node-label">{node.name}</text>
            </g>;
          })}</g>}
          <g>{state.requests.map((request, index) => {
            const node = nodeMap.get(request.nodeId);
            if (!node) return null;
            const duplicates = state.requests.slice(0, index).filter(r => r.nodeId === request.nodeId).length;
            const selected = selectedRequestId === request.id;
            const complete = request.status === 'delivered';
            const color = complete ? '#caed94' : request.priority === 'critical' ? '#efa187' : request.priority === 'high' ? '#e5ce91' : '#b0c79a';
            const showTooltip = () => setTooltip({ label: request.title, detail: `${request.delivered}/${request.quantity} ${request.supply} · ${request.priority} priority`, type: complete ? 'DELIVERED' : 'RELIEF REQUEST' });
            return <g data-map-interactive="true" key={request.id} role="button" tabIndex={0} aria-label={`View ${request.title}, ${request.priority} priority, ${request.status}`} transform={`translate(${node.x + duplicates * 21} ${node.y + duplicates * 8})`} className={`map-request ${selected ? 'is-selected' : ''}`} onClick={() => onSelectRequest?.(request.id)} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelectRequest?.(request.id); } }} onMouseEnter={showTooltip} onMouseLeave={() => setTooltip(null)} onFocus={showTooltip} onBlur={() => setTooltip(null)}>
              {!complete && <circle className={`map-request-pulse ${state.running ? '' : 'map-motion-paused'}`} r="22" fill="none" stroke={color} strokeOpacity="0.18" />}
              {selected && <circle r="26" fill="none" stroke="#f1f2df" strokeOpacity="0.7" strokeDasharray="2 5" />}
              <circle r="13" fill={complete ? '#2a3820' : '#29271f'} stroke={color} strokeWidth="1.5" />
              {complete ? <path d="M-5 0L-1 4L6 -4" fill="none" stroke={color} strokeWidth="1.8" /> : node.kind === 'hospital' ? <path d="M-6 0H6M0 -6V6" stroke={color} strokeWidth="2.4" /> : <><circle cy="-3" r="2.7" fill={color} /><path d="M-5 6C-5 -1 5 -1 5 6" fill="none" stroke={color} strokeWidth="1.6" /></>}
              {duplicates === 0 && <text y="31" textAnchor="middle" className="map-node-label">{node.name}</text>}
            </g>;
          })}</g>
          {layers.vehicles && <g>{state.vehicles.map((vehicle, index) => {
            const shipment = activeShipments.find(s => s.vehicleId === vehicle.id);
            const parkedNode = nodeMap.get(vehicle.nodeId);
            const from = shipment ? nodeMap.get(shipment.route[shipment.routeIndex]) || parkedNode : parkedNode;
            const to = shipment ? nodeMap.get(shipment.route[shipment.routeIndex + 1]) || from : from;
            if (!from || !to) return null;
            const progress = shipment ? limit(shipment.edgeProgress, 0, 1) : 0;
            const offset = shipment ? 0 : 19 + (index % 3) * 12;
            const x = from.x + (to.x - from.x) * progress + offset;
            const y = from.y + (to.y - from.y) * progress - (shipment ? 0 : 15);
            const color = vehicle.status === 'unavailable' ? '#efa187' : shipment ? '#ecffd1' : '#adb89c';
            return <g key={vehicle.id} data-map-interactive="true" transform={`translate(${x} ${y})`} className="map-vehicle" role="img" aria-label={`${vehicle.name}, ${vehicle.status}`} tabIndex={0} onMouseEnter={() => setTooltip({ label: vehicle.name, detail: `${vehicle.capacityKg} kg capacity · ${vehicle.status}${shipment ? ` · ${Math.ceil(shipment.etaMinutes)} min ETA` : ''}`, type: 'SIMULATED VEHICLE GPS' })} onMouseLeave={() => setTooltip(null)} onFocus={() => setTooltip({ label: vehicle.name, detail: `${vehicle.capacityKg} kg capacity · ${vehicle.status}`, type: 'SIMULATED VEHICLE GPS' })} onBlur={() => setTooltip(null)}>
              {shipment && <circle r="13" fill="#c7f08c" opacity="0.16" filter={`url(#${patternId}-glow)`} />}
              <circle r="7.5" fill="#1a2215" stroke={color} strokeWidth="1.2" />
              <path d="M-3.5 2.8L0 -3.8L3.5 2.8L0 1.5Z" fill={color} />
            </g>;
          })}</g>}
          <g transform="translate(946 86)" opacity="0.6"><path d="M0 -15L-5 3L0 0L5 3Z" fill="#c8d1bc" /><text x="0" y="-23" textAnchor="middle" className="map-small-label">N</text></g>
        </g>
      </svg>
      <div className="map-controls" aria-label="Map controls">
        <button type="button" onClick={() => changeZoom(0.25)} disabled={zoom >= 2.5} aria-label="Zoom in"><Plus size={16} /></button>
        <button type="button" onClick={() => changeZoom(-0.25)} disabled={zoom <= 0.85} aria-label="Zoom out"><Minus size={16} /></button>
        <span />
        <button type="button" onClick={() => { setZoom(1); setPan({ x: 0, y: 0 }); }} aria-label="Reset map view"><LocateFixed size={16} /></button>
        <button type="button" onClick={() => setLayersOpen(!layersOpen)} aria-label="Map layers" aria-expanded={layersOpen} aria-pressed={layersOpen}><Layers2 size={16} /></button>
        {onToggleRoad && <button type="button" onClick={() => { setEditRoads(!editRoads); setTooltip(null); }} aria-label="Edit road closures" aria-pressed={editRoads}><Route size={16} /></button>}
      </div>
      {layersOpen && <div className="map-layer-panel"><div><span>MAP LAYERS</span><button type="button" aria-label="Close map layers" onClick={() => setLayersOpen(false)}><X size={13} /></button></div>{([{ key: 'suppliers', label: 'Suppliers', Icon: Warehouse }, { key: 'vehicles', label: 'Vehicles', Icon: Truck }, { key: 'hazards', label: 'Hazard zones', Icon: Waves }] as const).map(({ key, label, Icon }) => <label key={key}><Icon size={13} /><span>{label}</span><input type="checkbox" checked={layers[key]} onChange={event => setLayers(current => ({ ...current, [key]: event.target.checked }))} /></label>)}</div>}
      {editRoads && <div className="map-edit-banner"><Route size={13} /><span>Select a road to block or reopen it.</span><button type="button" onClick={() => setEditRoads(false)}>Done</button></div>}
      {tooltip && <div className="map-tooltip" role="status"><span>{tooltip.type}</span><strong>{tooltip.label}</strong><p>{tooltip.detail}</p></div>}
      <div className="map-bottomline"><div className="map-legend"><span><i className="legend-route" />Active route</span><span><i className="legend-risk" />Elevated risk</span><span><i className="legend-request" />Relief request</span><span><i className="legend-blocked" />Closed road</span></div><span className="map-scale">0 <i /> 5 km*</span></div>
      <div className="map-disclaimer">SIMULATED NETWORK · NOT FOR NAVIGATION <span>* schematic scale</span></div>
    </div>
  );
}

export default NetworkMap;

import { useEffect, useRef, useState } from 'react';
import '../styles/orbit.css';

interface OrbitalSceneProps { className?: string; interactive?: boolean; }
type Point3 = { x: number; y: number; z: number };
type SurfacePoint = Point3 & { land: boolean; size: number };
const RAD = Math.PI / 180;
const continents: number[][][] = [
  [[-168,71],[-130,73],[-103,76],[-57,52],[-62,46],[-82,24],[-89,16],[-103,20],[-116,30],[-128,49],[-161,58]],
  [[-82,12],[-67,11],[-51,0],[-35,-7],[-40,-23],[-53,-34],[-67,-56],[-75,-48],[-72,-20]],
  [[-17,36],[8,37],[32,31],[43,12],[51,11],[42,-15],[32,-32],[18,-35],[9,-20],[0,5],[-17,15]],
  [[-11,36],[-9,44],[7,55],[20,70],[43,69],[66,75],[129,72],[179,61],[157,48],[135,35],[123,21],[110,4],[100,9],[96,23],[78,7],[66,24],[53,27],[42,41],[28,35]],
  [[112,-11],[132,-12],[145,-15],[154,-28],[146,-39],[129,-34],[113,-24]],
  [[47,-13],[51,-16],[49,-25],[44,-26]],
  [[-53,60],[-45,60],[-20,74],[-29,82],[-56,80],[-63,68]],
];

function contains(lng: number, lat: number, polygon: number[][]) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [xi, yi] = polygon[i], [xj, yj] = polygon[j];
    if (((yi > lat) !== (yj > lat)) && lng < (xj - xi) * (lat - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
function sphere(lat: number, lng: number, r = 1): Point3 {
  return { x: Math.cos(lat * RAD) * Math.sin(lng * RAD) * r, y: Math.sin(lat * RAD) * r, z: Math.cos(lat * RAD) * Math.cos(lng * RAD) * r };
}
function sphericalArc(a: Point3, b: Point3, t: number): Point3 {
  const angle = Math.acos(Math.min(1, Math.max(-1, a.x * b.x + a.y * b.y + a.z * b.z)));
  const sin = Math.sin(angle) || 1;
  const w1 = Math.sin((1 - t) * angle) / sin, w2 = Math.sin(t * angle) / sin;
  const lift = 1 + Math.sin(Math.PI * t) * 0.16;
  return { x: (w1 * a.x + w2 * b.x) * lift, y: (w1 * a.y + w2 * b.y) * lift, z: (w1 * a.z + w2 * b.z) * lift };
}

export function OrbitalScene({ className = '', interactive = true }: OrbitalSceneProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const host = hostRef.current, canvas = canvasRef.current;
    if (!host || !canvas) return;
    const context = canvas.getContext('2d', { alpha: true });
    if (!context) return;
    const ctx = context;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let width = 620, height = 620, visible = true, frame = 0, previous = 0, clock = 0, destroyed = false;
    let pointerX = 0, pointerY = 0, smoothX = 0, smoothY = 0;
    const points: SurfacePoint[] = [];
    const total = 3900;
    const golden = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < total; i++) {
      const y = 1 - (i / (total - 1)) * 2;
      const ring = Math.sqrt(1 - y * y), theta = golden * i;
      const x = Math.cos(theta) * ring, z = Math.sin(theta) * ring;
      const lat = Math.asin(y) / RAD, lng = Math.atan2(x, z) / RAD;
      points.push({ x, y, z, land: continents.some(poly => contains(lng, lat, poly)), size: 0.75 + (Math.sin(i * 13.45) + 1) * 0.19 });
    }
    const sites = [sphere(17.4, 78.5), sphere(28.6, 77.2), sphere(1.35, 103.8), sphere(51.5, -0.1), sphere(-1.3, 36.8)];
    const paths = [[sites[0], sites[1]], [sites[0], sites[2]], [sites[0], sites[3]], [sites[0], sites[4]]];

    function draw(time: number) {
      if (destroyed) return;
      ctx.clearRect(0, 0, width, height);
      smoothX += (pointerX - smoothX) * 0.04;
      smoothY += (pointerY - smoothY) * 0.04;
      const angle = -1.12 + (reduced.matches ? 0 : time * 0.000025) + smoothX * 0.14;
      const tilt = -0.14 + smoothY * 0.1;
      const radius = Math.min(width * 0.345, height * 0.345);
      const cx = width * 0.51, cy = height * 0.49;
      const rotate = (p: Point3) => {
        const x = p.x * Math.cos(angle) + p.z * Math.sin(angle);
        const z = p.z * Math.cos(angle) - p.x * Math.sin(angle);
        const y = p.y * Math.cos(tilt) - z * Math.sin(tilt);
        const depth = p.y * Math.sin(tilt) + z * Math.cos(tilt);
        const roll = -0.18;
        return { x: cx + (x * Math.cos(roll) - y * Math.sin(roll)) * radius, y: cy - (x * Math.sin(roll) + y * Math.cos(roll)) * radius, z: depth };
      };
      const halo = ctx.createRadialGradient(cx, cy, radius * 0.5, cx, cy, radius * 1.5);
      halo.addColorStop(0, 'rgba(147,174,102,0.018)'); halo.addColorStop(0.6, 'rgba(147,174,102,0.045)'); halo.addColorStop(1, 'rgba(147,174,102,0)');
      ctx.fillStyle = halo; ctx.fillRect(0, 0, width, height);

      // Fine orbital tracks are drawn behind the sphere before their front sections.
      const orbit = (front: boolean) => {
        for (let o = 0; o < 3; o++) {
          ctx.beginPath();
          let pen = false;
          for (let i = 0; i <= 240; i++) {
            const a = i / 240 * Math.PI * 2;
            const r = o === 0 ? 1.32 : o === 1 ? 1.2 : 1.47;
            const plane = o === 0 ? 0.32 : o === 1 ? 1.09 : -0.68;
            const p = rotate({ x: Math.cos(a) * r, y: Math.sin(a) * Math.sin(plane) * r, z: Math.sin(a) * Math.cos(plane) * r });
            if ((p.z >= 0) === front) { if (pen) ctx.lineTo(p.x, p.y); else { ctx.moveTo(p.x, p.y); pen = true; } } else pen = false;
          }
          ctx.strokeStyle = o === 0 ? (front ? 'rgba(198,231,151,.36)' : 'rgba(198,231,151,.11)') : (front ? 'rgba(204,217,189,.16)' : 'rgba(204,217,189,.06)');
          ctx.lineWidth = o === 0 ? 0.9 : 0.55; ctx.stroke();
        }
      };
      orbit(false);
      const globeShade = ctx.createRadialGradient(cx - radius * 0.2, cy - radius * 0.3, 0, cx, cy, radius);
      globeShade.addColorStop(0, '#1b2117'); globeShade.addColorStop(0.7, '#151a12'); globeShade.addColorStop(1, '#11150f');
      ctx.beginPath(); ctx.arc(cx, cy, radius, 0, Math.PI * 2); ctx.fillStyle = globeShade; ctx.fill();
      ctx.strokeStyle = 'rgba(187,210,162,.2)'; ctx.lineWidth = .65; ctx.stroke();

      // Latitude and meridian lines are intentionally understated beneath the point cloud.
      ctx.lineWidth = 0.45;
      for (let lat = -60; lat <= 60; lat += 30) {
        ctx.beginPath(); let pen = false;
        for (let lng = -180; lng <= 180; lng += 3) {
          const p = rotate(sphere(lat, lng));
          if (p.z > 0) { if (pen) ctx.lineTo(p.x, p.y); else { ctx.moveTo(p.x, p.y); pen = true; } } else pen = false;
        }
        ctx.strokeStyle = 'rgba(199,215,177,.085)'; ctx.stroke();
      }
      for (let lng = -180; lng < 180; lng += 30) {
        ctx.beginPath(); let pen = false;
        for (let lat = -90; lat <= 90; lat += 3) {
          const p = rotate(sphere(lat, lng));
          if (p.z > 0) { if (pen) ctx.lineTo(p.x, p.y); else { ctx.moveTo(p.x, p.y); pen = true; } } else pen = false;
        }
        ctx.strokeStyle = 'rgba(199,215,177,.07)'; ctx.stroke();
      }
      for (const p of points) {
        const q = rotate(p);
        if (q.z <= 0.015) continue;
        const opacity = Math.pow(q.z, 0.6) * (p.land ? 0.86 : 0.12);
        ctx.fillStyle = p.land ? `rgba(220,232,202,${opacity})` : `rgba(167,188,143,${opacity})`;
        const size = p.size * (p.land ? 1.05 : 0.6) * Math.min(1.35, width / 600);
        ctx.beginPath(); ctx.arc(q.x, q.y, size, 0, Math.PI * 2); ctx.fill();
      }
      paths.forEach(([a, b], index) => {
        ctx.beginPath(); let pen = false;
        for (let i = 0; i <= 70; i++) {
          const p = rotate(sphericalArc(a, b, i / 70));
          if (p.z > 0.02) { if (pen) ctx.lineTo(p.x, p.y); else { ctx.moveTo(p.x, p.y); pen = true; } } else pen = false;
        }
        ctx.strokeStyle = index === 1 ? 'rgba(205,244,158,.65)' : 'rgba(202,230,161,.35)'; ctx.lineWidth = 1; ctx.stroke();
        const t = reduced.matches ? .35 : (time * .00012 + index * .28) % 1;
        const packet = rotate(sphericalArc(a, b, t));
        if (packet.z > 0.05) {
          ctx.beginPath(); ctx.arc(packet.x, packet.y, 2.3, 0, Math.PI * 2); ctx.fillStyle = '#e8ffcb'; ctx.fill();
          ctx.beginPath(); ctx.arc(packet.x, packet.y, 7, 0, Math.PI * 2); ctx.fillStyle = 'rgba(197,241,139,.07)'; ctx.fill();
        }
      });
      sites.forEach((site, index) => {
        const q = rotate(site);
        if (q.z < 0.08) return;
        ctx.beginPath(); ctx.arc(q.x, q.y, index === 0 ? 4 : 2.5, 0, Math.PI * 2); ctx.fillStyle = index === 0 ? '#d3f59e' : '#dbe8c6'; ctx.fill();
        ctx.beginPath(); ctx.arc(q.x, q.y, index === 0 ? 10 : 6, 0, Math.PI * 2); ctx.strokeStyle = 'rgba(207,242,165,.4)'; ctx.lineWidth = .7; ctx.stroke();
        if (index === 0) {
          ctx.beginPath(); ctx.moveTo(q.x + 9, q.y - 8); ctx.lineTo(q.x + 29, q.y - 28); ctx.lineTo(q.x + 79, q.y - 28); ctx.strokeStyle = 'rgba(205,231,173,.5)'; ctx.stroke();
          ctx.fillStyle = '#dcecc5'; ctx.font = '8px ui-monospace,monospace'; ctx.fillText('HYD / 01', q.x + 34, q.y - 35);
        }
      });
      orbit(true);
      // A small satellite marker follows the primary orbital track.
      const orbitalAngle = reduced.matches ? .66 : time * .00009 + .66;
      const satellite = rotate({ x: Math.cos(orbitalAngle) * 1.32, y: Math.sin(orbitalAngle) * Math.sin(.32) * 1.32, z: Math.sin(orbitalAngle) * Math.cos(.32) * 1.32 });
      ctx.save(); ctx.translate(satellite.x, satellite.y); ctx.rotate(-.35); ctx.fillStyle = '#d6eead'; ctx.fillRect(-3.5, -3.5, 7, 7); ctx.strokeStyle = 'rgba(212,238,173,.5)'; ctx.lineWidth = .7; ctx.strokeRect(-7, -7, 14, 14); ctx.restore();
      const floorY = cy + radius * 1.32;
      ctx.strokeStyle = 'rgba(168,187,144,.10)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.ellipse(cx, floorY, radius * .65, radius * .065, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(cx, floorY, radius * .85, radius * .085, 0, 0, Math.PI * 2); ctx.stroke();
    }
    function tick(timestamp: number) {
      if (destroyed) return;
      if (visible && !document.hidden && !reduced.matches && timestamp - previous > 32) {
        clock += Math.min(50, timestamp - previous || 32);
        draw(clock); previous = timestamp;
      }
      frame = window.requestAnimationFrame(tick);
    }
    function resize() {
      const bounds = host!.getBoundingClientRect();
      width = bounds.width || 620; height = bounds.height || 620;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas!.width = Math.round(width * dpr); canvas!.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); draw(clock); setReady(true);
    }
    function onMove(event: MouseEvent) {
      if (!interactive || reduced.matches) return;
      const rect = host!.getBoundingClientRect(); pointerX = ((event.clientX - rect.left) / rect.width - .5) * 2; pointerY = ((event.clientY - rect.top) / rect.height - .5) * 2;
    }
    const onLeave = () => { pointerX = 0; pointerY = 0; };
    const onMotionChange = () => draw(clock);
    const observer = new ResizeObserver(resize);
    observer.observe(host);
    const intersection = new IntersectionObserver(entries => { visible = entries[0]?.isIntersecting ?? true; }, { rootMargin: '100px' });
    intersection.observe(host);
    host.addEventListener('mousemove', onMove); host.addEventListener('mouseleave', onLeave);
    reduced.addEventListener('change', onMotionChange);
    resize(); frame = window.requestAnimationFrame(tick);
    return () => { destroyed = true; window.cancelAnimationFrame(frame); observer.disconnect(); intersection.disconnect(); host.removeEventListener('mousemove', onMove); host.removeEventListener('mouseleave', onLeave); reduced.removeEventListener('change', onMotionChange); };
  }, [interactive]);

  return <div ref={hostRef} className={`orbital-scene ${ready ? 'orbital-scene--ready' : ''} ${className}`} role="img" aria-label="An animated globe with connected relief nodes and orbiting signals, illustrating a distributed emergency response network.">
    <div className="orbital-corner orbital-corner--tl" /><div className="orbital-corner orbital-corner--br" />
    <div className="orbital-cross orbital-cross--one">+</div><div className="orbital-cross orbital-cross--two">+</div>
    <div className="orbital-heading"><span className="orbital-indicator" />DISTRIBUTED INTELLIGENCE<span>06 / 06</span></div>
    <canvas ref={canvasRef} className="orbital-canvas" aria-hidden="true" />
    {!ready && <svg className="orbital-fallback" viewBox="0 0 600 600" aria-hidden="true"><g fill="none" stroke="#a9c48d" strokeWidth=".7"><circle cx="300" cy="300" r="180" /><ellipse cx="300" cy="300" rx="90" ry="180" /><ellipse cx="300" cy="300" rx="180" ry="60" /><ellipse cx="300" cy="300" rx="240" ry="85" transform="rotate(-20 300 300)" /><path d="M120 300H480M300 120V480" opacity=".4" /></g><circle cx="355" cy="265" r="5" fill="#c7f08c" /></svg>}
    <div className="orbital-annotation"><span>01 — HUMAN NEED</span><i /><strong>One connected response.</strong></div>
    <div className="orbital-axis"><span>X</span><svg width="38" height="34" viewBox="0 0 38 34" aria-hidden="true"><path d="M4 27L32 20M4 27L10 2M4 27L25 33" stroke="currentColor" strokeWidth=".7" fill="none" /><circle cx="4" cy="27" r="1.8" fill="currentColor" /></svg><span>Y</span></div>
    <div className="orbital-caption"><span>NETWORK TOPOLOGY</span><span>GLOBAL VIEW / SCHEMATIC</span></div>
  </div>;
}

export default OrbitalScene;

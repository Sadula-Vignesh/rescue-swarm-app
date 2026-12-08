import { useEffect, useId, useRef, type ReactNode } from 'react';
import { motion, useReducedMotion, useSpring, useTransform } from 'motion/react';
import { ArrowUpRight, X, type LucideIcon } from 'lucide-react';

export function Brand({ small = false }: { small?: boolean }) {
  return <span className={`brand ${small ? 'brand-small' : ''}`}><svg viewBox="0 0 48 48" fill="none" aria-hidden="true"><g stroke="currentColor" strokeWidth="3"><path d="M24 2v13m0 18v13M2 24h13m18 0h13M8.5 8.5l9.2 9.2m12.6 12.6 9.2 9.2M8.5 39.5l9.2-9.2m12.6-12.6 9.2-9.2"/><circle cx="24" cy="24" r="5"/></g></svg><span>rescue<span className="brand-second">swarm<span className="brand-dot">®</span></span></span></span>;
}

export function Reveal({ children, className = '', delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
  const reduce = useReducedMotion();
  return <motion.div className={className} initial={reduce ? false : { opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: .12 }} transition={{ duration: .7, delay, ease: [.22, 1, .36, 1] }}>{children}</motion.div>;
}

export function MagneticLink({ children, href, onClick, className = '' }: { children: ReactNode; href: string; onClick?: () => void; className?: string }) {
  const reduce = useReducedMotion();
  const x = useSpring(0, { stiffness: 180, damping: 18 });
  const y = useSpring(0, { stiffness: 180, damping: 18 });
  return <motion.a href={href} className={`button magnetic ${className}`} style={{ x, y }} onClick={onClick} onPointerMove={e => { if (reduce || e.pointerType !== 'mouse') return; const rect = e.currentTarget.getBoundingClientRect(); x.set((e.clientX - rect.left - rect.width / 2) * .1); y.set((e.clientY - rect.top - rect.height / 2) * .14); }} onPointerLeave={() => { x.set(0); y.set(0); }}>{children}<ArrowUpRight size={18} /></motion.a>;
}

export function AnimatedNumber({ value, suffix = '' }: { value: number; suffix?: string }) {
  const reduce = useReducedMotion();
  const spring = useSpring(value, { stiffness: 90, damping: 24 });
  const display = useTransform(spring, n => `${Math.round(n).toLocaleString('en-IN')}${suffix}`);
  useEffect(() => { spring.set(value); }, [value, spring]);
  return reduce ? <span>{value.toLocaleString('en-IN')}{suffix}</span> : <motion.span>{display}</motion.span>;
}

export function IconButton({ icon: Icon, label, onClick, className = '', disabled = false }: { icon: LucideIcon; label: string; onClick: () => void; className?: string; disabled?: boolean }) {
  return <button type="button" className={`icon-button ${className}`} onClick={onClick} aria-label={label} title={label} disabled={disabled}><Icon size={17}/></button>;
}

export function Modal({ open, onClose, title, eyebrow, children }: { open: boolean; onClose: () => void; title: string; eyebrow?: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => { const dialog = ref.current; if (!dialog) return; if (open && !dialog.open) dialog.showModal(); if (!open && dialog.open) dialog.close(); }, [open]);
  return <dialog ref={ref} className="modal" onCancel={e => { e.preventDefault(); onClose(); }} onClick={e => { if (e.target === e.currentTarget) { const r = e.currentTarget.getBoundingClientRect(); if(e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) onClose(); } }} aria-labelledby={titleId} data-lenis-prevent><div className="modal-heading"><div>{eyebrow && <span className="eyebrow">{eyebrow}</span>}<h2 id={titleId}>{title}</h2></div><IconButton icon={X} label="Close dialog" onClick={onClose}/></div>{children}</dialog>;
}

export function Tag({ children, tone = '' }: { children: ReactNode; tone?: string }) { return <span className={`tag ${tone}`}>{children}</span>; }

export function formatClock(minutes: number) {
  const total = 10 * 60 + Math.floor(minutes);
  return `${String(Math.floor(total / 60) % 24).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

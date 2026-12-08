import { useState, type ReactNode } from 'react';
import { ArrowUpRight, Menu, Play, Radio, X } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Brand } from './ui';
import { ScrollTelemetryBadge } from './ScrollMotion';
import { NAV_PAGES, type AppPage } from '../core/router';
import type { SimulationState } from '../core/types';

export function SiteHeader({
  page,
  state,
  onNavigate,
  onStartConsole,
}: {
  page: AppPage;
  state: SimulationState;
  onNavigate: (page: AppPage) => void;
  onStartConsole: () => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const activeCount = state.shipments.filter(s => s.status !== 'delivered').length;

  const go = (target: AppPage) => {
    setMenuOpen(false);
    onNavigate(target);
  };

  return (
    <header className={`site-header ${page !== 'overview' ? 'site-header--solid' : ''}`}>
      <a
        href="#/"
        aria-label="Rescue Swarm home"
        onClick={e => {
          e.preventDefault();
          go('overview');
        }}
      >
        <Brand />
      </a>

      <nav className={menuOpen ? 'main-nav is-open' : 'main-nav'} aria-label="Main navigation">
        {NAV_PAGES.map(item => {
          const isCurrent = page === item.id;
          return (
            <a
              key={item.id}
              href={item.hash}
              aria-current={isCurrent ? 'page' : undefined}
              className={isCurrent ? 'is-active' : undefined}
              onClick={e => {
                e.preventDefault();
                go(item.id);
              }}
            >
              {item.label}
              {item.badge && <span>{item.badge}</span>}
              {item.id === 'console' && state.running && activeCount > 0 && (
                <span className="nav-live-pill" title={`${activeCount} active deliveries`}>
                  <i className="status-light" />
                  {activeCount}
                </span>
              )}
            </a>
          );
        })}
      </nav>

      {page === 'console' ? (
        <button type="button" className="header-cta" onClick={onStartConsole}>
          {state.running ? <><Radio size={15} /> Swarm active</> : <><Play size={14} fill="currentColor" /> Start mission</>}
        </button>
      ) : (
        <a
          href="#/console"
          className="header-cta"
          onClick={e => {
            e.preventDefault();
            go('console');
          }}
        >
          Launch console <ArrowUpRight size={17} />
        </a>
      )}

      <button
        type="button"
        className="mobile-menu icon-button"
        aria-label={menuOpen ? 'Close navigation' : 'Open navigation'}
        aria-expanded={menuOpen}
        onClick={() => setMenuOpen(!menuOpen)}
      >
        {menuOpen ? <X size={22} /> : <Menu size={22} />}
      </button>
    </header>
  );
}

export function PageStage({
  page,
  children,
}: {
  page: AppPage;
  children: ReactNode;
}) {
  const reduce = useReducedMotion();
  const activeNav = NAV_PAGES.find(item => item.id === page) ?? NAV_PAGES[0];

  return (
    <>
      <AnimatePresence mode="wait">
        <motion.main
          id="main-content"
          key={page}
          initial={reduce ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduce ? undefined : { opacity: 0, y: -8 }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
        >
          {children}
        </motion.main>
      </AnimatePresence>
      <ScrollTelemetryBadge pageLabel={`${activeNav.code} ${activeNav.label}`} />
    </>
  );
}

export function SiteFooter({ onNavigate }: { onNavigate: (page: AppPage) => void }) {
  return (
    <footer className="footer site-footer-rich">
      <div className="footer-brand-col">
        <a
          href="#/"
          aria-label="Back to overview"
          onClick={e => {
            e.preventDefault();
            onNavigate('overview');
          }}
        >
          <Brand small />
        </a>
        <p>
          Autonomous emergency response & supply chain logistics simulation.
          Built for PromptWars × NIAT KKH — PS 02.
        </p>
      </div>

      <nav className="footer-links-grid" aria-label="Footer navigation">
        {NAV_PAGES.map(item => (
          <a
            key={item.id}
            href={item.hash}
            onClick={e => {
              e.preventDefault();
              onNavigate(item.id);
            }}
          >
            <span className="mono">{item.code}</span>
            <strong>{item.label}</strong>
            <small>{item.subtitle}</small>
          </a>
        ))}
      </nav>

      <div className="footer-meta-col">
        <span className="mono">SIMULATION / NOT FOR REAL EMERGENCIES</span>
        <button
          type="button"
          className="footer-top-btn"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        >
          BACK TO TOP <ArrowUpRight size={14} />
        </button>
      </div>
    </footer>
  );
}

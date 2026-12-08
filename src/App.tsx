import { useEffect, useRef } from 'react';
import Lenis from 'lenis';
import { MotionConfig, motion, useReducedMotion, useScroll, useSpring } from 'motion/react';
import { PageStage, SiteFooter, SiteHeader } from './components/SiteChrome';
import { useAppRoute } from './core/router';
import { useSimulation } from './core/useSimulation';
import AnalyticsPage from './pages/AnalyticsPage';
import ConsolePage from './pages/ConsolePage';
import OverviewPage from './pages/OverviewPage';
import ScenariosPage from './pages/ScenariosPage';
import SwarmPage from './pages/SwarmPage';
import TelemetryPage from './pages/TelemetryPage';
import './styles/landing.css';
import './styles/pages.css';

function AppContent() {
  const reduce = useReducedMotion();
  const { page, anchor, navigate } = useAppRoute();
  const { state, dispatch, storageWarning } = useSimulation();
  const lenisRef = useRef<Lenis | null>(null);
  const { scrollYProgress } = useScroll();
  const progress = useSpring(scrollYProgress, { stiffness: 100, damping: 30 });

  useEffect(() => {
    if (reduce) {
      lenisRef.current = null;
      return;
    }
    const lenis = new Lenis({ duration: 1.15, smoothWheel: true, anchors: { offset: -88 }, autoRaf: true });
    lenisRef.current = lenis;
    return () => {
      lenis.destroy();
      lenisRef.current = null;
    };
  }, [reduce]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (anchor) {
        const el = document.getElementById(anchor);
        if (el) {
          el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
          return;
        }
      }
      if (lenisRef.current) lenisRef.current.scrollTo(0, { immediate: true });
      else window.scrollTo(0, 0);
    }, 40);
    return () => window.clearTimeout(timer);
  }, [page, anchor, reduce]);

  const startAndOpenConsole = () => {
    dispatch({ type: 'START' });
    navigate('console');
  };

  const toggleMissionFromHeader = () => {
    dispatch({ type: state.running ? 'PAUSE' : 'START' });
  };

  return (
    <>
      <a
        className="skip-link"
        href="#/console"
        onClick={e => {
          e.preventDefault();
          navigate('console');
        }}
      >
        Skip to command center
      </a>
      <motion.div className="reading-progress" style={{ scaleX: progress }} />
      <SiteHeader
        page={page}
        state={state}
        onNavigate={target => navigate(target)}
        onStartConsole={toggleMissionFromHeader}
      />

      <PageStage page={page}>
        {page === 'overview' && (
          <OverviewPage
            state={state}
            onStartAndOpenConsole={startAndOpenConsole}
            onNavigate={(target, targetAnchor) => navigate(target, targetAnchor)}
          />
        )}
        {page === 'console' && (
          <ConsolePage
            state={state}
            dispatch={dispatch}
            storageWarning={storageWarning}
            onNavigate={target => navigate(target)}
          />
        )}
        {page === 'swarm' && (
          <SwarmPage state={state} dispatch={dispatch} onNavigate={target => navigate(target)} />
        )}
        {page === 'telemetry' && (
          <TelemetryPage state={state} dispatch={dispatch} onNavigate={target => navigate(target)} />
        )}
        {page === 'analytics' && (
          <AnalyticsPage state={state} dispatch={dispatch} onNavigate={target => navigate(target)} />
        )}
        {page === 'scenarios' && (
          <ScenariosPage state={state} dispatch={dispatch} onNavigate={target => navigate(target)} />
        )}
      </PageStage>

      <SiteFooter onNavigate={target => navigate(target)} />
    </>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <AppContent />
    </MotionConfig>
  );
}

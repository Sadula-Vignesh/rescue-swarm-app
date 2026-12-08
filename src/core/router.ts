import { useCallback, useEffect, useState } from 'react';

export type AppPage = 'overview' | 'console' | 'swarm' | 'telemetry' | 'analytics' | 'scenarios';

export interface NavItem {
  id: AppPage;
  code: string;
  label: string;
  hash: string;
  badge?: string;
  subtitle: string;
}

export const NAV_PAGES: NavItem[] = [
  { id: 'overview', code: '01', label: 'Overview', hash: '#/', subtitle: 'Mission narrative & live overview' },
  { id: 'console', code: '02', label: 'Command center', hash: '#/console', subtitle: 'Operations map, requests & dispatch' },
  { id: 'swarm', code: '03', label: 'Swarm', badge: '06', hash: '#/swarm', subtitle: 'Six specialized agents & route lab' },
  { id: 'telemetry', code: '04', label: 'Telemetry', hash: '#/telemetry', subtitle: 'Weather watch, road risk & vehicle GPS' },
  { id: 'analytics', code: '05', label: 'Analytics', hash: '#/analytics', subtitle: 'Supply optimization & delivery ledger' },
  { id: 'scenarios', code: '06', label: 'Scenarios', hash: '#/scenarios', subtitle: 'Disaster playbooks & PS 02 alignment' },
];

export function parseRoute(hash: string, pathname = ''): { page: AppPage; anchor?: string } {
  const cleanHash = hash.trim();
  if (cleanHash.startsWith('#/')) {
    const [routePart, anchor] = cleanHash.slice(2).split('#');
    const seg = routePart.replace(/\/+$/, '').toLowerCase();
    if (!seg || seg === 'overview') return { page: 'overview', anchor };
    if (seg === 'console' || seg === 'command-center') return { page: 'console', anchor };
    if (seg === 'swarm') return { page: 'swarm', anchor };
    if (seg === 'telemetry') return { page: 'telemetry', anchor };
    if (seg === 'analytics') return { page: 'analytics', anchor };
    if (seg === 'scenarios') return { page: 'scenarios', anchor };
  }
  if (cleanHash === '#command-center') return { page: 'console' };
  if (cleanHash === '#swarm') return { page: 'swarm' };
  if (cleanHash === '#mission') return { page: 'overview', anchor: 'mission' };
  if (cleanHash === '#telemetry') return { page: 'telemetry' };
  if (cleanHash === '#analytics') return { page: 'analytics' };
  if (cleanHash === '#scenarios') return { page: 'scenarios' };

  const cleanPath = pathname.replace(/^\/+|\/+$/g, '').toLowerCase();
  if (cleanPath === 'console' || cleanPath === 'command-center') return { page: 'console' };
  if (cleanPath === 'swarm') return { page: 'swarm' };
  if (cleanPath === 'telemetry') return { page: 'telemetry' };
  if (cleanPath === 'analytics') return { page: 'analytics' };
  if (cleanPath === 'scenarios') return { page: 'scenarios' };

  return { page: 'overview' };
}

export function useAppRoute() {
  const [route, setRoute] = useState<{ page: AppPage; anchor?: string }>(() =>
    parseRoute(window.location.hash, window.location.protocol === 'file:' ? '' : window.location.pathname),
  );

  useEffect(() => {
    const sync = () => {
      setRoute(parseRoute(window.location.hash, window.location.protocol === 'file:' ? '' : window.location.pathname));
    };
    window.addEventListener('hashchange', sync);
    window.addEventListener('popstate', sync);
    return () => {
      window.removeEventListener('hashchange', sync);
      window.removeEventListener('popstate', sync);
    };
  }, []);

  const navigate = useCallback((page: AppPage, anchor?: string) => {
    const target = NAV_PAGES.find(item => item.id === page)?.hash ?? '#/';
    const nextHash = anchor ? `${target}#${anchor}` : target;
    if (window.location.hash !== nextHash) {
      window.location.hash = nextHash;
    } else {
      setRoute({ page, anchor });
    }
  }, []);

  return { page: route.page, anchor: route.anchor, navigate };
}

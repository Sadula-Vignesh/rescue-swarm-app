import type { Dispatch } from 'react';
import { ArrowUpRight, BarChart3, BrainCircuit, Radar, ShieldAlert } from 'lucide-react';
import Dashboard from '../components/Dashboard';
import { Reveal } from '../components/ui';
import type { AppPage } from '../core/router';
import type { SimulationAction, SimulationState } from '../core/types';

export default function ConsolePage({
  state,
  dispatch,
  storageWarning,
  onNavigate,
}: {
  state: SimulationState;
  dispatch: Dispatch<SimulationAction>;
  storageWarning: boolean;
  onNavigate: (page: AppPage) => void;
}) {
  return (
    <div className="subpage-shell">
      <div className="console-subnav section-pad-x">
        <Reveal className="console-subnav-inner">
          <span className="mono">WORKSPACE // LIVE OPERATIONS</span>
          <div className="console-subnav-links">
            <button type="button" onClick={() => onNavigate('telemetry')}><Radar size={14} /> GPS & Weather Telemetry <ArrowUpRight size={13} /></button>
            <button type="button" onClick={() => onNavigate('swarm')}><BrainCircuit size={14} /> Swarm & Route Lab <ArrowUpRight size={13} /></button>
            <button type="button" onClick={() => onNavigate('analytics')}><BarChart3 size={14} /> Supply Analytics <ArrowUpRight size={13} /></button>
            <button type="button" onClick={() => onNavigate('scenarios')}><ShieldAlert size={14} /> Disaster Playbooks <ArrowUpRight size={13} /></button>
          </div>
        </Reveal>
      </div>
      <Dashboard state={state} dispatch={dispatch} storageWarning={storageWarning} onNavigate={onNavigate} />
    </div>
  );
}

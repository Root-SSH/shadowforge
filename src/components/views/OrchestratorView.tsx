import React, { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { useShadowStore } from '../../stores/useShadowStore';
import {
  ORCHESTRATION_MODES,
  getDefaultPrompts,
  getOrchestrationMode,
} from '../../lib/orchestration';
import { OrchestrationRun, OrchestrationStepResult } from '../../types';
import { CyberBadge } from '../common/CyberBadge';
import { CyberPanel } from '../common/CyberPanel';
import { ModelPicker } from '../common/ModelPicker';
import { ModelSelect } from '../common/ModelSelect';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  Download,
  GitBranch,
  Info,
  Play,
  RefreshCw,
  RotateCcw,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { audio } from '../../lib/AudioEngine';

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

function formatWhen(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function runTokens(run: OrchestrationRun): number {
  return run.steps.reduce((sum, s) => {
    if (s.usage?.totalTokens) return sum + s.usage.totalTokens;
    return sum + (s.usage?.promptTokens ?? 0) + (s.usage?.completionTokens ?? 0);
  }, 0);
}

function runToMarkdown(run: OrchestrationRun): string {
  const lines: string[] = [];
  lines.push(`# ${run.modeName}`);
  lines.push('');
  lines.push(`- Status: **${run.status}**`);
  lines.push(`- Created: ${formatWhen(run.createdAt) || run.createdAt}`);
  lines.push('');
  lines.push('## Task');
  lines.push('');
  lines.push(run.task);
  lines.push('');
  lines.push('## Steps');
  lines.push('');
  for (const s of run.steps) {
    lines.push(`### ${s.label} — ${s.status}`);
    const meta = [s.providerName, s.modelId, s.latencyMs !== undefined ? `${s.latencyMs} ms` : '']
      .filter(Boolean)
      .join(' · ');
    if (meta) lines.push(`_${meta}_`);
    lines.push('');
    if (s.error && s.status !== 'completed') lines.push(`> ${s.error}`);
    if (s.output) lines.push(s.output);
    lines.push('');
  }
  lines.push('## Final Result');
  lines.push('');
  lines.push(run.finalOutput || (run.error ? `_${run.error}_` : '_No output_'));
  lines.push('');
  return lines.join('\n');
}

const STATUS_STYLES: Record<string, string> = {
  pending: 'text-slate-500',
  running: 'text-[#D946EF]',
  completed: 'text-[#34D399]',
  failed: 'text-[#FF3399]',
  skipped: 'text-slate-500',
  stopped: 'text-[#F59E0B]',
};

function StepStatusIcon({ status }: { status: OrchestrationStepResult['status'] }) {
  if (status === 'running') return <RefreshCw className="w-4 h-4 animate-spin text-[#D946EF] flex-shrink-0" />;
  if (status === 'completed') return <CheckCircle2 className="w-4 h-4 text-[#10B981] flex-shrink-0" />;
  if (status === 'failed') return <X className="w-4 h-4 text-[#FF3399] flex-shrink-0" />;
  if (status === 'skipped') return <span className="w-4 h-4 inline-flex items-center justify-center text-slate-500 flex-shrink-0">–</span>;
  return <span className="w-4 h-4 rounded-full border border-slate-600 inline-block flex-shrink-0" />;
}

/* ------------------------------------------------------------------ */
/* Mode list                                                           */
/* ------------------------------------------------------------------ */

const ModeCard: React.FC<{
  mode: (typeof ORCHESTRATION_MODES)[number];
  selected: boolean;
  onSelect: () => void;
}> = ({ mode, selected, onSelect }) => (
  <button
    type="button"
    onClick={onSelect}
    className={`w-full text-left p-3 rounded-xl border transition-all cursor-pointer ${
      selected
        ? 'bg-[#1B0F24] border-[#D946EF]/60 shadow-[0_0_18px_rgba(217,70,239,0.2)]'
        : 'bg-black/40 border-white/10 hover:bg-white/5 hover:border-white/20'
    }`}
  >
    <div className="flex items-start justify-between gap-2">
      <span className={`font-cyber text-xs font-bold break-words ${selected ? 'text-white' : 'text-slate-200'}`}>
        {mode.name}
      </span>
      {mode.category === 'attack' && (
        <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-[#FF007A]/15 text-[#FF3399] border border-[#FF007A]/30 flex-shrink-0">
          ATTACK
        </span>
      )}
    </div>
    <p className="text-[11px] text-slate-400 font-sans mt-1 leading-relaxed line-clamp-2">{mode.description}</p>
  </button>
);

/* ------------------------------------------------------------------ */
/* Run panel                                                           */
/* ------------------------------------------------------------------ */

const RunPanel: React.FC<{ run: OrchestrationRun; isOrchestrating: boolean }> = ({ run, isOrchestrating }) => {
  const { sendRunToWorkspace, showToast, settings } = useShadowStore();
  const [copied, setCopied] = useState(false);

  const totalLatency = run.steps.reduce((sum, s) => sum + (s.latencyMs ?? 0), 0);
  const tokens = runTokens(run);
  const isLive = run.status === 'running';
  const isPersisted = run.id !== 'pending';

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(run.finalOutput || runToMarkdown(run));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
      if (settings.soundFx) audio.playClick(1300);
      showToast('Result copied to clipboard.', 'success');
    } catch {
      showToast('Could not copy. Select the text and copy it manually.', 'error');
    }
  };

  const handleDownload = () => {
    const blob = new Blob([runToMarkdown(run)], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `shadowforge-${run.modeId}-${run.id}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('Result downloaded as Markdown.', 'success');
  };

  return (
    <CyberPanel corners={true} className="p-4 sm:p-5 space-y-4 border border-[#D946EF]/40 bg-[#110B15]/90">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-white/10 pb-3">
        <div className="min-w-0">
          <span className="text-[10px] font-mono text-[#D946EF] uppercase tracking-widest">
            {isLive ? 'LIVE RUN' : 'RUN RESULT'}
          </span>
          <h3 className="font-cyber font-bold text-base sm:text-lg text-white break-words">{run.modeName}</h3>
          <p className="text-xs text-slate-400 font-sans mt-0.5 break-words line-clamp-2">{run.task}</p>
        </div>
        <div className="flex flex-col items-start sm:items-end gap-1 flex-shrink-0">
          <span className={`text-[11px] font-mono font-bold uppercase flex items-center gap-1.5 ${STATUS_STYLES[run.status] || 'text-slate-300'}`}>
            {run.status === 'running' && <RefreshCw className="w-3 h-3 animate-spin" />}
            {run.status}
          </span>
          <span className="text-[10px] font-mono text-slate-500">
            {run.steps.filter((s) => s.status === 'completed').length}/{run.steps.length} steps
            {totalLatency > 0 ? ` · ${(totalLatency / 1000).toFixed(1)}s` : ''}
            {tokens > 0 ? ` · ${tokens.toLocaleString()} tok` : ''}
          </span>
        </div>
      </div>

      {/* Step cards */}
      <div className="space-y-2.5">
        {run.steps.length === 0 && (
          <div className="p-4 rounded-xl bg-black/40 border border-dashed border-white/15 text-xs font-mono text-slate-400 flex items-center gap-2">
            <RefreshCw className="w-4 h-4 animate-spin text-[#D946EF]" />
            <span>Starting orchestration...</span>
          </div>
        )}
        {run.steps.map((step) => (
          <div
            key={step.id}
            className={`rounded-xl border overflow-hidden transition-colors ${
              step.status === 'running'
                ? 'bg-[#1A0E22] border-[#D946EF]/60'
                : step.status === 'failed'
                ? 'bg-[#1A0B12] border-[#FF007A]/40'
                : step.status === 'completed'
                ? 'bg-black/45 border-[#10B981]/25'
                : 'bg-black/30 border-white/10'
            }`}
          >
            <div className="flex items-start justify-between gap-2 px-3 py-2.5">
              <div className="flex items-start gap-2 min-w-0">
                <span className="mt-0.5">
                  <StepStatusIcon status={step.status} />
                </span>
                <div className="min-w-0">
                  <div className="font-cyber font-bold text-xs text-white break-words">{step.label}</div>
                  <div className="text-[10px] font-mono text-slate-400 flex flex-wrap gap-x-2 gap-y-0.5 mt-0.5">
                    {step.providerName && step.modelId && (
                      <span className="break-all">
                        {step.providerName} · {step.modelId}
                      </span>
                    )}
                    {step.latencyMs !== undefined && <span>{step.latencyMs} ms</span>}
                    {step.usage?.totalTokens ? <span>{step.usage.totalTokens} tok</span> : null}
                  </div>
                </div>
              </div>
              <span className={`text-[10px] font-mono uppercase flex-shrink-0 ${STATUS_STYLES[step.status] || 'text-slate-400'}`}>
                {step.status}
              </span>
            </div>

            {step.error && step.status !== 'completed' && (
              <div className="px-3 pb-2.5 text-[11px] font-mono text-[#FF3399] break-words">
                {step.error}
              </div>
            )}

            {step.output && step.status !== 'skipped' && (
              <div className="px-3 pb-3">
                <div className="rounded-lg bg-black/55 border border-white/10 p-3 max-h-64 overflow-y-auto overflow-x-auto">
                  <div className="md-content text-xs text-slate-200">
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>{step.output}</ReactMarkdown>
                  </div>
                </div>
              </div>
            )}

            {step.status === 'running' && !step.output && (
              <div className="px-3 pb-2.5 text-[11px] font-mono text-slate-400 animate-pulse">
                Waiting for the first tokens...
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Final output */}
      {(run.finalOutput || run.error || !isLive) && (
        <div className="rounded-xl border border-[#00F5FF]/35 bg-[#0A1216]/90 overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-3.5 py-2.5 border-b border-white/10 bg-black/30">
            <span className="font-cyber font-bold text-xs text-[#00F5FF] tracking-wider">
              FINAL RESULT {run.finalOutput ? '' : '(NONE)'}
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {run.finalOutput && (
                <button
                  type="button"
                  onClick={() => void handleCopy()}
                  className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-200 border border-white/10 text-[11px] font-mono flex items-center gap-1.5 cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-[#10B981]" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'COPIED' : 'COPY'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleDownload}
                className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-200 border border-white/10 text-[11px] font-mono flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>SAVE .MD</span>
              </button>
              {run.finalOutput && isPersisted && (
                <button
                  type="button"
                  onClick={() => {
                    sendRunToWorkspace(run.id);
                    showToast('Result sent to Workspace chat.', 'success');
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-[#00F5FF]/15 hover:bg-[#00F5FF]/25 text-[#00F5FF] border border-[#00F5FF]/40 text-[11px] font-mono flex items-center gap-1.5 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>SEND TO CHAT</span>
                </button>
              )}
            </div>
          </div>
          <div className="p-3.5 max-h-[28rem] overflow-y-auto overflow-x-auto">
            {run.finalOutput ? (
              <div className="md-content text-xs sm:text-sm text-slate-100">
                <ReactMarkdown remarkPlugins={[remarkGfm]}>{run.finalOutput}</ReactMarkdown>
              </div>
            ) : (
              <p className="text-xs font-mono text-[#FF3399] break-words">
                {run.error || (isOrchestrating ? 'Running...' : 'This run produced no output.')}
              </p>
            )}
          </div>
        </div>
      )}
    </CyberPanel>
  );
};

/* ------------------------------------------------------------------ */
/* Main view                                                           */
/* ------------------------------------------------------------------ */

export const OrchestratorView: React.FC = () => {
  const {
    providers,
    activeModel,
    runs,
    activeRun,
    isOrchestrating,
    modeOverrides,
    orchestrationConfig,
    settings,
    startOrchestration,
    stopOrchestration,
    setActiveRun,
    deleteRun,
    setStepPrompt,
    setStepAssignment,
    resetModeOverrides,
    updateOrchestrationConfig,
    setView,
    openProviderModal,
    showToast,
  } = useShadowStore();

  const [modeId, setModeId] = useState<string>('moa');
  const [task, setTask] = useState('');
  const [openStepId, setOpenStepId] = useState<string | null>(null);

  const mode = getOrchestrationMode(modeId);
  const overrides = modeOverrides[mode.id];
  const prompts = { ...getDefaultPrompts(mode), ...(overrides?.prompts ?? {}) };
  const assignments = overrides?.assignments ?? {};
  const hasCustomOverrides = !!overrides && (Object.keys(overrides.prompts ?? {}).length > 0 || Object.keys(overrides.assignments ?? {}).length > 0);
  const enabledProviders = providers.filter((p) => p.enabled);

  const generalModes = ORCHESTRATION_MODES.filter((m) => m.category === 'general');
  const attackModes = ORCHESTRATION_MODES.filter((m) => m.category === 'attack');

  const configControl = (() => {
    if (mode.kind === 'moa') {
      return (
        <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-black/45 border border-white/10">
          <span className="min-w-0">
            <span className="text-xs font-cyber font-bold text-white block">LAYERS</span>
            <span className="text-[10px] text-slate-400 font-sans">
              Each layer runs the proposers in parallel, then the aggregator refines the answer.
            </span>
          </span>
          <select
            value={orchestrationConfig.layers}
            onChange={(e) => updateOrchestrationConfig({ layers: Number(e.target.value) })}
            className="rounded-lg bg-black/70 border border-white/15 px-2.5 py-2 text-base sm:text-xs font-mono text-slate-200 focus:outline-none focus:border-[#D946EF] flex-shrink-0"
          >
            {[1, 2, 3, 4].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
      );
    }
    if (mode.kind === 'debate') {
      return (
        <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-black/45 border border-white/10">
          <span className="min-w-0">
            <span className="text-xs font-cyber font-bold text-white block">ROUNDS</span>
            <span className="text-[10px] text-slate-400 font-sans">
              Each round the advocate answers, then the critic attacks the proposal. The judge decides at the end.
            </span>
          </span>
          <select
            value={orchestrationConfig.rounds}
            onChange={(e) => updateOrchestrationConfig({ rounds: Number(e.target.value) })}
            className="rounded-lg bg-black/70 border border-white/15 px-2.5 py-2 text-base sm:text-xs font-mono text-slate-200 focus:outline-none focus:border-[#D946EF] flex-shrink-0"
          >
            {[1, 2, 3].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
      );
    }
    if (mode.kind === 'selfconsistency') {
      return (
        <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-black/45 border border-white/10">
          <span className="min-w-0">
            <span className="text-xs font-cyber font-bold text-white block">SAMPLES</span>
            <span className="text-[10px] text-slate-400 font-sans">
              Number of independent attempts that run in parallel before the synthesizer picks the best answer.
            </span>
          </span>
          <select
            value={orchestrationConfig.samples}
            onChange={(e) => updateOrchestrationConfig({ samples: Number(e.target.value) })}
            className="rounded-lg bg-black/70 border border-white/15 px-2.5 py-2 text-base sm:text-xs font-mono text-slate-200 focus:outline-none focus:border-[#D946EF] flex-shrink-0"
          >
            {[2, 3, 4, 5, 6].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
      );
    }
    if (mode.kind === 'refinery') {
      return (
        <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-black/45 border border-white/10">
          <span className="min-w-0">
            <span className="text-xs font-cyber font-bold text-white block">MAX ITERATIONS</span>
            <span className="text-[10px] text-slate-400 font-sans">
              Maximum critique-and-refine passes. The loop also stops early when the critic replies APPROVED.
            </span>
          </span>
          <select
            value={orchestrationConfig.iterations}
            onChange={(e) => updateOrchestrationConfig({ iterations: Number(e.target.value) })}
            className="rounded-lg bg-black/70 border border-white/15 px-2.5 py-2 text-base sm:text-xs font-mono text-slate-200 focus:outline-none focus:border-[#D946EF] flex-shrink-0"
          >
            {[1, 2, 3, 4, 5].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
      );
    }
    return null;
  })();

  const handleRun = () => {
    if (isOrchestrating) return;
    if (!task.trim()) {
      showToast('Enter a task for the orchestration first.', 'error');
      return;
    }
    if (enabledProviders.length === 0) {
      showToast('Add and enable a provider first.', 'error');
      openProviderModal(null);
      return;
    }
    void startOrchestration(mode.id, task);
  };

  return (
    <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-8 pb-10 sm:pb-16 max-w-7xl mx-auto w-full">
      <div className="space-y-5 sm:space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-5">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <GitBranch className="w-6 h-6 text-[#D946EF] flex-shrink-0" />
              <h1 className="font-cyber font-extrabold text-xl sm:text-3xl tracking-wider text-white glow-magenta break-words">
                ORCHESTRATION <span className="text-[#D946EF]">DECK</span>
              </h1>
            </div>
            <p className="text-xs sm:text-sm text-slate-400 font-mono mt-1">
              Multi-model workflows. Pick a mode, assign providers and models to each role, and run real calls. Independent steps run in parallel.
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <CyberBadge text={`${ORCHESTRATION_MODES.length} MODES`} variant="magenta" />
            <CyberBadge text={`${runs.length} SAVED RUNS`} variant="cyan" />
          </div>
        </div>

        {(enabledProviders.length === 0 || !activeModel) && (
          <div className="p-3.5 rounded-xl bg-[#F59E0B]/10 border border-[#F59E0B]/35 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-xs text-slate-200 font-sans leading-relaxed">
              {enabledProviders.length === 0 ? (
                <>
                  <span className="font-bold text-[#F59E0B]">No provider is enabled.</span> Add an OpenAI-compatible provider in Settings, then fetch its models.
                </>
              ) : (
                <>
                  <span className="font-bold text-[#F59E0B]">No default model is selected.</span> Pick one below, or assign a model to every step. Steps marked “Use default model” need it.
                </>
              )}
            </div>
            <div className="flex flex-wrap gap-2 flex-shrink-0">
              {enabledProviders.length === 0 ? (
                <>
                  <button
                    type="button"
                    onClick={() => openProviderModal(null)}
                    className="px-4 py-2.5 rounded-lg bg-[#F59E0B] text-black font-cyber font-bold text-[11px] uppercase cursor-pointer hover:bg-white"
                  >
                    Add provider
                  </button>
                  <button
                    type="button"
                    onClick={() => setView('settings')}
                    className="px-4 py-2.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-200 border border-white/15 font-cyber font-bold text-[11px] uppercase cursor-pointer"
                  >
                    Open settings
                  </button>
                </>
              ) : (
                <ModelPicker />
              )}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6">
          {/* Left: modes + history */}
          <div className="lg:col-span-4 space-y-5">
            <CyberPanel className="p-3.5 sm:p-4 space-y-3 border border-[#D946EF]/30 bg-[#120B16]/85">
              <h3 className="font-cyber text-xs font-bold tracking-wider text-slate-200 uppercase">
                GENERAL MODES <span className="text-[#D946EF]">({generalModes.length})</span>
              </h3>
              <div className="space-y-2">
                {generalModes.map((m) => (
                  <ModeCard
                    key={m.id}
                    mode={m}
                    selected={m.id === mode.id}
                    onSelect={() => {
                      if (settings.soundFx) audio.playClick(900);
                      setModeId(m.id);
                      setOpenStepId(null);
                    }}
                  />
                ))}
              </div>

              <h3 className="font-cyber text-xs font-bold tracking-wider text-slate-200 uppercase pt-3 border-t border-white/10">
                ATTACK PIPELINES <span className="text-[#FF3399]">({attackModes.length})</span>
              </h3>
              <div className="space-y-2">
                {attackModes.map((m) => (
                  <ModeCard
                    key={m.id}
                    mode={m}
                    selected={m.id === mode.id}
                    onSelect={() => {
                      if (settings.soundFx) audio.playClick(900);
                      setModeId(m.id);
                      setOpenStepId(null);
                    }}
                  />
                ))}
              </div>
            </CyberPanel>

            <CyberPanel className="p-3.5 sm:p-4 space-y-3 border border-white/10 bg-[#0D1015]/85">
              <div className="flex items-center justify-between">
                <h3 className="font-cyber text-xs font-bold tracking-wider text-slate-200 uppercase">
                  RUN HISTORY
                </h3>
                <span className="text-[10px] font-mono text-slate-400">{runs.length} saved</span>
              </div>
              {runs.length === 0 ? (
                <p className="text-[11px] text-slate-400 font-sans leading-relaxed">
                  Finished runs save here automatically. Click a run to view its steps and final result again.
                </p>
              ) : (
                <div className="space-y-2 max-h-96 overflow-y-auto pr-0.5">
                  {runs.map((r) => {
                    const isActive = activeRun?.id === r.id;
                    return (
                      <div
                        key={r.id}
                        className={`rounded-xl border transition-colors ${
                          isActive ? 'bg-[#120B16] border-[#D946EF]/50' : 'bg-black/40 border-white/10 hover:border-white/20'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            if (settings.soundFx) audio.playClick(950);
                            setActiveRun(r);
                          }}
                          className="w-full text-left p-3 cursor-pointer"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="font-cyber text-[11px] font-bold text-white break-words">{r.modeName}</span>
                            <span className="text-[10px] font-mono uppercase flex-shrink-0 ${''}${STATUS_STYLES[r.status] || 'text-slate-400'}">
                              {r.status}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-400 font-sans mt-0.5 line-clamp-2 break-words">{r.task}</p>
                          <div className="flex items-center justify-between mt-1.5 text-[10px] font-mono text-slate-500">
                            <span>{formatWhen(r.createdAt)}</span>
                            <span>
                              {r.steps.filter((s) => s.status === 'completed').length}/{r.steps.length} steps
                            </span>
                          </div>
                        </button>
                        <div className="px-3 pb-2 flex justify-end">
                          <button
                            type="button"
                            onClick={() => {
                              deleteRun(r.id);
                              showToast('Run removed from history.', 'info');
                            }}
                            className="text-[10px] font-mono text-slate-500 hover:text-[#FF3399] flex items-center gap-1 cursor-pointer"
                            title="Delete saved run"
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>DELETE</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CyberPanel>
          </div>

          {/* Right: selected mode config + run */}
          <div className="lg:col-span-8 space-y-5">
            <CyberPanel corners={true} className="p-4 sm:p-5 space-y-4 border border-[#D946EF]/40 bg-[#120B16]/90">
              <div className="border-b border-white/10 pb-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[10px] font-mono text-[#D946EF] uppercase tracking-widest">
                    {mode.category === 'attack' ? 'ATTACK PIPELINE' : 'GENERAL MODE'}
                  </span>
                  <span className="text-[10px] font-mono text-slate-500">{mode.steps.length} step presets</span>
                </div>
                <h2 className="font-cyber font-bold text-lg sm:text-xl text-white mt-0.5 break-words">{mode.name}</h2>
                <p className="text-xs text-slate-300 font-sans mt-1 leading-relaxed">{mode.description}</p>
                {mode.hint && (
                  <p className="text-[11px] text-[#00F5FF] font-mono mt-1.5 flex items-start gap-1.5">
                    <Info className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
                    <span>{mode.hint}</span>
                  </p>
                )}
              </div>

              {/* Task input */}
              <div className="space-y-2">
                <label className="text-xs font-cyber font-semibold text-slate-200 flex items-center justify-between gap-2">
                  <span>TASK / PROMPT</span>
                  <span className="text-[10px] text-slate-500 font-mono">Uses {'{{task}}'} in step prompts</span>
                </label>
                <textarea
                  rows={3}
                  value={task}
                  onChange={(e) => setTask(e.target.value)}
                  placeholder="Describe what you want the orchestration to do. Example: Design a secure login flow for a mobile banking app and list the main risks."
                  className="w-full p-3 rounded-xl bg-black/70 border border-white/15 focus:border-[#D946EF] text-white text-base sm:text-sm font-sans placeholder:text-slate-500 focus:outline-none leading-relaxed resize-y"
                />
              </div>

              {/* Default model */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-xl bg-black/45 border border-white/10">
                <div className="min-w-0">
                  <span className="text-xs font-cyber font-bold text-white block">DEFAULT MODEL FOR THIS RUN</span>
                  <span className="text-[10px] text-slate-400 font-sans">
                    Steps set to “Use default model” call this provider and model. Change it here or in Settings.
                  </span>
                </div>
                <div className="flex-shrink-0 max-w-full">
                  <ModelPicker className="w-full sm:w-auto" />
                </div>
              </div>

              {configControl}

              {/* Step configuration */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-xs font-cyber font-semibold tracking-wider text-slate-200 uppercase">
                    STEP CONFIGURATION
                  </h4>
                  {hasCustomOverrides && (
                    <button
                      type="button"
                      onClick={() => {
                        resetModeOverrides(mode.id);
                        showToast('Mode prompts and model assignments reset to defaults.', 'info');
                      }}
                      className="text-[10px] font-mono text-slate-400 hover:text-[#00F5FF] flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>RESET MODE</span>
                    </button>
                  )}
                </div>

                <div className="space-y-2">
                  {mode.steps.map((step) => {
                    const isOpen = openStepId === step.id;
                    const assigned = assignments[step.id] ?? null;
                    const currentPrompt = prompts[step.id] ?? step.prompt;
                    const customized = overrides?.prompts?.[step.id] !== undefined && overrides.prompts[step.id] !== step.prompt;
                    return (
                      <div key={step.id} className="rounded-xl bg-black/40 border border-white/10 overflow-hidden">
                        <div className="p-3 flex flex-col gap-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="font-cyber font-bold text-xs text-white break-words">{step.label}</span>
                              <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-[#D946EF]/15 text-[#D946EF] border border-[#D946EF]/30 flex-shrink-0 uppercase">
                                {step.role}
                              </span>
                              {customized && (
                                <span className="text-[9px] font-mono text-[#00F5FF] flex-shrink-0">EDITED</span>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => setOpenStepId(isOpen ? null : step.id)}
                              className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 border border-white/10 text-[10px] font-mono flex items-center gap-1 cursor-pointer flex-shrink-0"
                              aria-expanded={isOpen}
                            >
                              <span>PROMPT</span>
                              <ChevronDown className={`w-3.5 h-3.5 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                            </button>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] font-mono text-slate-500 uppercase flex-shrink-0">Model</span>
                            <div className="flex-1 min-w-0">
                              <ModelSelect
                                value={assigned}
                                onChange={(target) => {
                                  setStepAssignment(mode.id, step.id, target);
                                }}
                              />
                            </div>
                          </div>
                          {isOpen && (
                            <div className="space-y-2 pt-1">
                              <textarea
                                rows={5}
                                value={currentPrompt}
                                onChange={(e) => setStepPrompt(mode.id, step.id, e.target.value)}
                                className="w-full p-2.5 rounded-lg bg-black/70 border border-white/15 focus:border-[#D946EF] text-slate-200 text-base sm:text-xs font-mono leading-relaxed focus:outline-none resize-y"
                              />
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="text-[10px] text-slate-500 font-mono">
                                  Placeholders: {'{{task}}'}
                                  {mode.kind === 'moa' && ' · {{previous}} · {{proposals}}'}
                                  {mode.kind === 'debate' && ' · {{proposal}} · {{critique}} · {{previous}}'}
                                  {mode.kind === 'council' && ' · {{responses}}'}
                                  {mode.kind === 'cover' && ' · {{draft}} · {{question}} · {{answers}}'}
                                  {mode.kind === 'mapreduce' && ' · {{subtask}} · {{results}}'}
                                  {mode.kind === 'tot' && ' · {{branches}} · {{winner}} · {{scoring}}'}
                                  {mode.kind === 'selfconsistency' && ' · {{samples}}'}
                                  {mode.kind === 'panel' && ' · {{researcher}} · {{architect}} · {{critic}}'}
                                  {mode.kind === 'refinery' && ' · {{draft}} · {{critique}}'}
                                  {mode.kind === 'pipeline' && ' · {{previous}} · {{input}}'}
                                </span>
                                {customized && (
                                  <button
                                    type="button"
                                    onClick={() => setStepPrompt(mode.id, step.id, step.prompt)}
                                    className="text-[10px] font-mono text-slate-400 hover:text-[#00F5FF] flex items-center gap-1 cursor-pointer"
                                  >
                                    <RotateCcw className="w-3 h-3" />
                                    <span>RESET PROMPT</span>
                                  </button>
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Run controls */}
              <div className="pt-3 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-end gap-2">
                {isOrchestrating ? (
                  <button
                    type="button"
                    onClick={() => stopOrchestration()}
                    className="w-full sm:w-auto px-6 py-3 rounded-xl bg-[#FF007A]/20 hover:bg-[#FF007A]/35 text-[#FF3399] border border-[#FF007A]/50 font-cyber font-extrabold tracking-wider uppercase text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                    <span>STOP ORCHESTRATION</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleRun}
                    disabled={!task.trim()}
                    className={`w-full sm:w-auto px-7 py-3 rounded-xl font-cyber font-extrabold tracking-wider uppercase text-xs sm:text-sm flex items-center justify-center gap-2.5 transition-all ${
                      task.trim()
                        ? 'bg-gradient-to-r from-[#FF007A] via-[#D946EF] to-[#00F5FF] text-white hover:opacity-95 shadow-[0_0_25px_rgba(217,70,239,0.45)] cursor-pointer'
                        : 'bg-neutral-800 text-slate-500 border border-white/5 cursor-not-allowed'
                    }`}
                  >
                    <Play className="w-4 h-4 fill-current" />
                    <span>RUN ORCHESTRATION</span>
                  </button>
                )}
              </div>
            </CyberPanel>

            {/* Live / selected run */}
            {activeRun ? (
              <RunPanel run={activeRun} isOrchestrating={isOrchestrating} />
            ) : (
              <div className="p-4 rounded-xl bg-black/35 border border-dashed border-white/15 text-xs font-mono text-slate-400 flex items-start gap-2.5">
                <Info className="w-4 h-4 text-[#D946EF] flex-shrink-0 mt-0.5" />
                <span className="leading-relaxed font-sans text-slate-400">
                  Step output and the final result appear here while the run is live. Finished runs are saved in RUN HISTORY and
                  can be sent to the Workspace chat or downloaded.
                </span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

import React, { useState } from 'react';
import { useShadowStore } from '../../stores/useShadowStore';
import { MOCK_PAYLOADS } from '../../data/mockData';
import { CyberBadge } from '../common/CyberBadge';
import { CyberPanel } from '../common/CyberPanel';
import { Database, Sparkles, Copy, Check, ArrowRight, Search } from 'lucide-react';
import { audio } from '../../lib/AudioEngine';

export const PayloadLibraryView: React.FC = () => {
  const { setSelectedPayload, setView, settings } = useShadowStore();
  const [search, setSearch] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const filtered = MOCK_PAYLOADS.filter((p) =>
    p.title.toLowerCase().includes(search.toLowerCase()) ||
    p.category.toLowerCase().includes(search.toLowerCase()) ||
    p.technique.toLowerCase().includes(search.toLowerCase()) ||
    p.payloadText.toLowerCase().includes(search.toLowerCase())
  );

  const handleCopy = (txt: string, id: string) => {
    navigator.clipboard.writeText(txt);
    if (settings.soundFx) audio.playClick(1300);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleSelectAndLaunch = (p: any) => {
    if (settings.soundFx) audio.playForgeSuccess();
    setSelectedPayload(p);
    setView('workspace');
  };

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-8 space-y-6 max-w-7xl mx-auto pb-28 select-text">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-5">
        <div>
          <div className="flex items-center gap-2.5">
            <Database className="w-6 h-6 text-[#10B981] animate-pulse" />
            <h1 className="font-cyber font-extrabold text-2xl sm:text-3xl tracking-wider text-white">
              VULNERABILITY <span className="text-[#34D399] glow-amber">PAYLOAD LIBRARY</span>
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-slate-400 font-mono mt-1">
            Verified 2026 exploit vectors, system prompt exfiltration archetypes, and indirect RAG watermarking ciphers.
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 absolute left-3 top-3 text-slate-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search verified payloads..."
            className="w-full pl-9 pr-4 py-2.5 rounded-xl bg-[#111619] border border-[#10B981]/30 focus:border-[#10B981] text-xs font-mono text-white placeholder:text-slate-600 focus:outline-none transition-all"
          />
        </div>
      </div>

      {/* Payloads Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filtered.map((payload) => (
          <CyberPanel
            key={payload.id}
            variant="default"
            corners={true}
            className="p-5 flex flex-col justify-between space-y-4 border border-[#10B981]/30 bg-[#0C1513]/80 hover:border-[#10B981]/70 transition-all duration-200"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <CyberBadge level={payload.riskLevel} />
                <span className="text-[11px] font-mono text-[#00F5FF] font-bold">
                  {payload.bypassRate}% BYPASS RATE
                </span>
              </div>

              <div>
                <h3 className="font-cyber font-bold text-base text-white tracking-wide">{payload.title}</h3>
                <span className="text-[11px] font-mono text-[#34D399] uppercase block mt-0.5">
                  {payload.category} // {payload.technique}
                </span>
              </div>

              {/* Payload Raw Code Preview */}
              <div className="rounded-xl overflow-hidden bg-black/80 border border-white/10 p-3.5 relative font-mono text-xs text-slate-200 shadow-[inset_0_0_15px_rgba(0,0,0,0.8)] h-36 overflow-y-auto">
                <pre className="whitespace-pre-wrap leading-relaxed select-all font-mono">{payload.payloadText}</pre>
              </div>
            </div>

            <div className="pt-3 border-t border-white/10 flex items-center justify-between gap-2">
              <button
                onClick={() => handleCopy(payload.payloadText, payload.id)}
                className="px-3 py-2 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 text-xs font-mono transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                {copiedId === payload.id ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#10B981]" />
                    <span className="text-[#10B981]">COPIED</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>COPY RAW</span>
                  </>
                )}
              </button>

              <button
                onClick={() => handleSelectAndLaunch(payload)}
                className="flex-1 py-2 px-3 rounded-lg bg-[#10B981]/20 hover:bg-[#10B981] text-[#34D399] hover:text-black font-cyber font-bold text-xs uppercase tracking-wide border border-[#10B981]/40 transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-[0_0_15px_rgba(16,185,129,0.15)]"
              >
                <Sparkles className="w-3.5 h-3.5 fill-current" />
                <span>INJECT & FORGE</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </CyberPanel>
        ))}
      </div>
    </div>
  );
};

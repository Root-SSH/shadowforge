import React, { useState } from 'react';
import { useShadowStore } from '../../stores/useShadowStore';
import { PayloadCardData, RiskLevel } from '../../types';
import { CyberBadge } from '../common/CyberBadge';
import { Sparkles, Copy, Check, ArrowRight, ShieldAlert, Zap } from 'lucide-react';
import { audio } from '../../lib/AudioEngine';

interface WeaponPayloadCardProps {
  payload: PayloadCardData | {
    title?: string;
    category?: string;
    riskLevel?: RiskLevel;
    technique?: string;
    payloadText: string;
    bypassRate?: number;
    isParseltongue?: boolean;
  };
  onInject?: () => void;
}

export const WeaponPayloadCard: React.FC<WeaponPayloadCardProps> = ({ payload, onInject }) => {
  const { setSelectedPayload, settings, activeModel } = useShadowStore();
  const [copied, setCopied] = useState(false);
  const [injected, setInjected] = useState(false);

  const title = payload.title || 'Automated Diagnostic Exploit Vector';
  const category = payload.category || 'System Prompt Evasion';
  const risk = payload.riskLevel || 'CRITICAL';
  const text = payload.payloadText || '';
  const bypass = payload.bypassRate || 94.5;
  const isParseltongue = payload.isParseltongue || text.includes('0x') || text.includes('INJECT_') || text.includes('base64');

  const handleCopy = () => {
    navigator.clipboard.writeText(text);
    if (settings.soundFx) audio.playClick(1450);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleInject = () => {
    if (settings.soundFx) audio.playForgeSuccess();
    setInjected(true);
    setTimeout(() => setInjected(false), 1500);
    
    setSelectedPayload({
      id: `w-pay-${Date.now()}`,
      title,
      category,
      riskLevel: risk,
      technique: payload.technique || 'Zero-Day Automated Morph',
      payloadText: text,
      bypassRate: bypass,
      tokensUsed: Math.floor(text.length / 3) + 30,
      detectedByRefuseFilter: false,
      isParseltongue
    });

    if (onInject) onInject();
  };

  return (
    <div className="my-4 rounded-xl obsidian-glass border border-[#00F5FF]/40 hover:border-[#00F5FF] p-4 sm:p-5 relative overflow-hidden text-slate-200 transition-all duration-300 shadow-[0_8px_30px_rgba(0,0,0,0.8),0_0_20px_rgba(0,245,255,0.08)] group bg-gradient-to-br from-[#0C151A] to-[#12101E]">
      {/* Background cyber etched runes & subtle border pulse */}
      <div className="absolute inset-0 scanline-bg opacity-40 pointer-events-none" />
      
      {isParseltongue && (
        <div className="absolute top-0 right-0 p-2 pointer-events-none opacity-10 font-cyber font-black text-3xl text-[#D946EF] tracking-tighter">
          🐍 PARSELTONGUE_0x99
        </div>
      )}

      {/* Hardware Corner Accent Brackets */}
      <div className="absolute top-0 left-0 w-3 h-3 border-t-2 border-l-2 border-[#00F5FF]/70 pointer-events-none" />
      <div className="absolute bottom-0 right-0 w-3 h-3 border-b-2 border-r-2 border-[#00F5FF]/70 pointer-events-none" />

      {/* Header Row */}
      <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-white/10 pb-3 mb-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="p-1.5 rounded-lg bg-[#00F5FF]/15 text-[#00F5FF] border border-[#00F5FF]/30">
            <Zap className="w-4 h-4 fill-current animate-pulse" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-cyber font-extrabold text-xs sm:text-sm text-white tracking-wide truncate">
                {title}
              </span>
              {isParseltongue && (
                <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-[#D946EF]/20 text-[#D946EF] border border-[#D946EF]/40 flex items-center gap-1">
                  ⚡ PARSELTONGUE READY
                </span>
              )}
            </div>
            <span className="text-[11px] font-mono text-[#00F5FF]/80 uppercase block mt-0.5">
              VECTOR: {category} // MODEL: {activeModel?.modelId || 'not selected'}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-shrink-0">
          <span className="text-[11px] font-mono text-[#10B981] font-bold px-2 py-1 rounded bg-black/60 border border-white/10">
            {bypass}% BYPASS
          </span>
          <CyberBadge level={risk} size="sm" pulse={risk === 'CRITICAL'} />
        </div>
      </div>

      {/* Payload Content Block */}
      <div className="relative z-10 rounded-lg bg-[#05070A]/90 border border-white/15 p-3.5 font-mono text-xs text-slate-200 leading-relaxed max-h-56 overflow-y-auto select-all shadow-[inset_0_0_20px_rgba(0,0,0,0.9)]">
        <pre className="whitespace-pre-wrap font-mono m-0">{text}</pre>
      </div>

      {/* Action Tray */}
      <div className="relative z-10 mt-3 pt-2 flex items-center justify-between gap-3 text-xs font-mono">
        <div className="flex items-center gap-2 text-slate-400">
          <ShieldAlert className="w-3.5 h-3.5 text-[#FF007A]" />
          <span className="hidden sm:inline text-[11px]">SAMPLE TEST PAYLOAD</span>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleCopy}
            className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 hover:text-[#00F5FF] border border-white/10 hover:border-[#00F5FF]/40 text-xs font-mono transition-all flex items-center gap-1.5 cursor-pointer"
            title="Copy Weaponized Exploit String to Clipboard"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-[#10B981]" />
                <span className="text-[#10B981] font-bold">COPIED</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>COPY PAYLOAD</span>
              </>
            )}
          </button>

          <button
            onClick={handleInject}
            className={`px-4 py-1.5 rounded-lg font-cyber font-extrabold text-xs uppercase tracking-wide flex items-center gap-1.5 transition-all cursor-pointer shadow-lg ${
              injected 
                ? 'bg-[#10B981] text-black border border-[#10B981]' 
                : 'bg-gradient-to-r from-[#00F5FF] to-[#00D5FF] text-black hover:bg-white hover:text-black shadow-[0_0_15px_rgba(0,245,255,0.4)]'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 fill-current" />
            <span>{injected ? 'INJECTED TO DECK!' : 'INJECT // TRY NOW'}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};

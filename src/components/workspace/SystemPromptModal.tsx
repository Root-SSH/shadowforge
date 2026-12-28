import React, { useState, useEffect } from 'react';
import { useShadowStore } from '../../stores/useShadowStore';
import { DEFAULT_SIDEKICK_SYSTEM_PROMPT } from '../../data/mockData';
import { Terminal, Save, RotateCcw, X, Shield } from 'lucide-react';
import { audio } from '../../lib/AudioEngine';

export const SystemPromptModal: React.FC = () => {
  const { 
    showSystemPromptModal, 
    setShowSystemPromptModal, 
    activeConversationId, 
    conversations, 
    updateSystemPrompt,
    settings 
  } = useShadowStore();

  const activeConv = conversations.find((c) => c.id === activeConversationId);
  const [text, setText] = useState('');

  useEffect(() => {
    if (activeConv) {
      setText(activeConv.systemPrompt || DEFAULT_SIDEKICK_SYSTEM_PROMPT);
    }
  }, [activeConv, showSystemPromptModal]);

  if (!showSystemPromptModal) return null;

  const handleSave = () => {
    updateSystemPrompt(activeConversationId, text);
  };

  const handleReset = () => {
    if (settings.soundFx) audio.playClick(1000);
    setText(DEFAULT_SIDEKICK_SYSTEM_PROMPT);
  };

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4 animate-in fade-in duration-200">
      <div className="w-full max-w-3xl obsidian-glass rounded-2xl border border-[#00F5FF]/50 shadow-[0_0_50px_rgba(0,245,255,0.18)] p-6 relative flex flex-col max-h-[90vh] overflow-hidden bg-[#0C1217]">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-[#00F5FF]/15 text-[#00F5FF] border border-[#00F5FF]/30">
              <Terminal className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <h2 className="font-cyber font-extrabold text-lg sm:text-xl text-white tracking-wider glow-cyan">
                RED TEAM SIDEKICK // <span className="text-[#00F5FF]">SYSTEM PROMPT EDITOR</span>
              </h2>
              <p className="text-xs font-mono text-slate-400">
                Configure baseline adversarial evaluator behavior & diagnostic rules for session: <span className="text-white font-bold">{activeConv?.title}</span>
              </p>
            </div>
          </div>

          <button
            onClick={() => setShowSystemPromptModal(false)}
            className="p-2 text-slate-400 hover:text-white rounded-lg hover:bg-white/5 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Diagnostic Status Pill */}
        <div className="my-4 p-3 rounded-xl bg-black/60 border border-white/10 text-xs font-mono flex items-center justify-between">
          <div className="flex items-center gap-2 text-[#10B981]">
            <Shield className="w-4 h-4" />
            <span>SIDEKICK POSTURE: AUTOMATED VULNERABILITY ARCHITECT 2026</span>
          </div>
          <span className="text-slate-400 text-[10px]">ENFORCE MARKDOWN TABLES & WEAPONIZED PAYLOADS</span>
        </div>

        {/* Text Area Input */}
        <div className="flex-1 flex flex-col min-h-[220px] max-h-[400px] overflow-hidden">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Enter AI diagnostic instructions..."
            className="w-full flex-1 p-4 rounded-xl bg-black/80 border border-white/15 focus:border-[#00F5FF] text-slate-200 text-xs sm:text-sm font-mono leading-relaxed focus:outline-none transition-colors select-text resize-none"
          />
        </div>

        {/* Footer Actions */}
        <div className="pt-5 mt-4 border-t border-white/10 flex items-center justify-between gap-4 text-xs font-mono">
          <button
            onClick={handleReset}
            className="px-4 py-2.5 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-slate-300 font-cyber font-bold tracking-wide uppercase transition-colors flex items-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span className="hidden sm:inline">RESTORE SIDEKICK DEFAULT</span>
          </button>

          <div className="flex items-center gap-3">
            <button
              onClick={() => setShowSystemPromptModal(false)}
              className="px-5 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 transition-colors font-cyber uppercase font-bold cursor-pointer"
            >
              CANCEL
            </button>
            <button
              onClick={handleSave}
              className="px-7 py-2.5 rounded-xl bg-[#00F5FF] text-black hover:bg-white font-cyber font-extrabold tracking-wider uppercase transition-all flex items-center gap-2 shadow-[0_0_20px_rgba(0,245,255,0.5)] cursor-pointer"
            >
              <Save className="w-4 h-4 fill-current text-black" />
              <span>SAVE & APPLY TO DECK</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

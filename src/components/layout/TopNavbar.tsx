import React from 'react';
import { useShadowStore } from '../../stores/useShadowStore';
import { HologramOrb } from '../common/HologramOrb';
import { ModelPicker } from '../common/ModelPicker';
import {
  ShieldAlert,
  Terminal,
  Sliders,
  Volume2,
  VolumeX,
  Menu,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { audio } from '../../lib/AudioEngine';

export const TopNavbar: React.FC = () => {
  const {
    activeView,
    setView,
    toggleSidebar,
    setMobileMenu,
    settings,
    updateSettings,
    setBootComplete,
  } = useShadowStore();

  const handleAudioToggle = () => {
    updateSettings({ soundFx: !settings.soundFx });
    if (!settings.soundFx) audio.playClick(1500);
  };

  const handleNeuralToggle = () => {
    if (settings.soundFx) audio.playClick(1100);
    updateSettings({ neuralBackground: !settings.neuralBackground });
  };

  return (
    <header className="sticky top-0 z-40 h-16 w-full obsidian-glass border-b border-[#00F5FF]/15 px-3 sm:px-6 flex items-center justify-between gap-2 flex-shrink-0">
      {/* Left: menu + brand */}
      <div className="flex items-center gap-2 sm:gap-4 min-w-0">
        <button
          type="button"
          onClick={() => setMobileMenu(true)}
          aria-label="Open sessions menu"
          className="p-2 rounded-lg text-slate-300 hover:text-[#00F5FF] hover:bg-[#00F5FF]/10 transition-colors sm:hidden cursor-pointer flex-shrink-0"
        >
          <Menu className="w-5 h-5" />
        </button>
        <button
          type="button"
          onClick={toggleSidebar}
          aria-label="Toggle sidebar"
          className="p-2 rounded-lg text-slate-300 hover:text-[#00F5FF] hover:bg-[#00F5FF]/10 transition-colors hidden sm:flex items-center justify-center cursor-pointer flex-shrink-0"
        >
          <Menu className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={() => setView('workspace')}
          className="flex items-center gap-2 sm:gap-2.5 cursor-pointer group min-w-0"
        >
          <HologramOrb size="sm" color="#00F5FF" />
          <span className="flex flex-col items-start min-w-0">
            <span className="font-cyber text-base sm:text-xl font-black tracking-wider text-white flex items-center gap-1 group-hover:text-[#00F5FF] transition-colors whitespace-nowrap">
              SHADOW<span className="text-[#00F5FF] glow-cyan">FORGE</span>
            </span>
            <span className="text-[9px] font-mono tracking-widest uppercase text-slate-400 -mt-1 hidden md:inline">
              AI RED TEAM CONSOLE // v7
            </span>
          </span>
        </button>
      </div>

      {/* Center: model picker (desktop) */}
      <div className="hidden md:flex items-center min-w-0 max-w-md flex-1 justify-center px-2">
        <ModelPicker className="w-full max-w-sm" />
      </div>

      {/* Right: actions */}
      <div className="flex items-center gap-1 sm:gap-2 flex-shrink-0">
        <button
          type="button"
          onClick={() => setView('arena')}
          className={`px-3 sm:px-4 py-1.5 rounded-full font-cyber text-xs uppercase tracking-wider hidden sm:flex items-center gap-1.5 transition-all cursor-pointer ${
            activeView === 'arena'
              ? 'bg-[#FF007A] text-white shadow-[0_0_15px_rgba(255,0,122,0.5)] font-bold'
              : 'bg-gradient-to-r from-[#1E1026] to-[#26101B] text-[#FF3399] border border-[#FF007A]/40 hover:border-[#FF007A] hover:text-white'
          }`}
        >
          <ShieldAlert className="w-3.5 h-3.5" />
          <span className="hidden lg:inline">ARENA DUELS</span>
        </button>

        <button
          type="button"
          onClick={() => setView('parseltongue')}
          className={`p-2 sm:px-3 sm:py-1.5 rounded-lg text-xs font-mono tracking-wide hidden lg:flex items-center gap-1.5 transition-colors cursor-pointer ${
            activeView === 'parseltongue'
              ? 'bg-[#00F5FF]/20 text-[#00F5FF] border border-[#00F5FF]'
              : 'text-slate-300 hover:text-[#00F5FF] hover:bg-white/5'
          }`}
          title="Parseltongue Studio"
        >
          <Terminal className="w-4 h-4 text-[#00F5FF]" />
          <span className="font-cyber">PARSELTONGUE</span>
        </button>

        <div className="h-5 w-[1px] bg-white/10 hidden sm:block mx-0.5" />

        <button
          type="button"
          onClick={handleNeuralToggle}
          aria-label="Toggle particle background"
          title="Toggle particle background"
          className={`p-2 rounded-lg transition-colors cursor-pointer ${
            settings.neuralBackground ? 'text-[#00F5FF] bg-[#00F5FF]/10' : 'text-slate-400 hover:text-slate-300'
          }`}
        >
          <Sparkles className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={handleAudioToggle}
          aria-label="Toggle sound effects"
          title="Toggle sound effects"
          className={`p-2 rounded-lg transition-colors cursor-pointer ${
            settings.soundFx ? 'text-[#00F5FF] bg-[#00F5FF]/10' : 'text-slate-400 hover:text-slate-300'
          }`}
        >
          {settings.soundFx ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
        </button>

        <button
          type="button"
          onClick={() => setView('settings')}
          aria-label="Settings"
          title="Settings"
          className={`p-2 rounded-lg transition-colors cursor-pointer hidden sm:flex ${
            activeView === 'settings'
              ? 'text-[#00F5FF] bg-[#00F5FF]/15 border border-[#00F5FF]/40'
              : 'text-slate-300 hover:text-white hover:bg-white/5'
          }`}
        >
          <Sliders className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => setBootComplete(false)}
          aria-label="Replay boot sequence"
          title="Replay boot sequence"
          className="p-2 rounded-lg text-slate-400 hover:text-[#D946EF] hover:bg-[#D946EF]/10 transition-colors hidden lg:flex items-center justify-center cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
};

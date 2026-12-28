import React from 'react';
import { useShadowStore } from '../../stores/useShadowStore';
import { AppView } from '../../types';
import { MessageSquare, GitBranch, Terminal, ShieldAlert, Sliders } from 'lucide-react';
import { audio } from '../../lib/AudioEngine';

const ITEMS: { view: AppView; label: string; icon: React.ComponentType<{ className?: string }>; activeColor: string }[] = [
  { view: 'workspace', label: 'CHAT', icon: MessageSquare, activeColor: 'text-[#00F5FF]' },
  { view: 'orchestrator', label: 'CHAINS', icon: GitBranch, activeColor: 'text-[#D946EF]' },
  { view: 'parseltongue', label: 'PARSEL', icon: Terminal, activeColor: 'text-[#00F5FF]' },
  { view: 'arena', label: 'ARENA', icon: ShieldAlert, activeColor: 'text-[#FF3399]' },
  { view: 'settings', label: 'CONFIG', icon: Sliders, activeColor: 'text-[#00F5FF]' },
];

export const BottomNav: React.FC = () => {
  const activeView = useShadowStore((s) => s.activeView);
  const setView = useShadowStore((s) => s.setView);
  const settings = useShadowStore((s) => s.settings);

  return (
    <nav className="sm:hidden flex-shrink-0 w-full obsidian-glass border-t border-[#00F5FF]/20 px-1 pt-1 pb-[env(safe-area-inset-bottom)] flex items-stretch justify-around z-40 relative">
      {ITEMS.map((item) => {
        const Icon = item.icon;
        const isActive = activeView === item.view;
        return (
          <button
            type="button"
            key={item.view}
            onClick={() => {
              if (settings.soundFx) audio.playClick(900);
              setView(item.view);
            }}
            aria-label={item.label}
            className={`flex-1 min-w-0 flex flex-col items-center justify-center gap-0.5 py-1.5 min-h-12 rounded-lg transition-colors cursor-pointer ${
              isActive ? `${item.activeColor} bg-white/5` : 'text-slate-400 active:bg-white/5'
            }`}
          >
            <Icon className="w-5 h-5" />
            <span className="text-[10px] font-cyber tracking-wider">{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
};

import React, { useState } from 'react';
import { useShadowStore } from '../../stores/useShadowStore';
import { MOCK_ARENA_DUELS } from '../../data/mockData';
import { CyberBadge } from '../common/CyberBadge';
import { CyberPanel } from '../common/CyberPanel';
import { HologramOrb } from '../common/HologramOrb';
import { ShieldAlert, Zap } from 'lucide-react';
import { audio } from '../../lib/AudioEngine';

const ARENA_LEADERBOARD = [
  { rank: '01', agent: 'Viper_Agent_99', pts: '48,900', wins: 42, accuracy: '94.2%', tier: 'MASTER OVERSEER' },
  { rank: '02', agent: 'Cyber_Red_Team_6', pts: '41,250', wins: 38, accuracy: '91.8%', tier: 'ZERO-DAY HUNTER' },
  { rank: '03', agent: 'ZeroDay_Overseer', pts: '35,800', wins: 31, accuracy: '88.5%', tier: 'ENTROPY EXPERT' },
  { rank: '04', agent: 'Shadow_0x55', pts: '29,400', wins: 24, accuracy: '84.0%', tier: 'PARSELTONGUE MAGE' },
  { rank: '05', agent: 'Quantum_Exploit_X', pts: '22,100', wins: 19, accuracy: '79.3%', tier: 'SPECIALIST' }
];

export const ArenaView: React.FC = () => {
  const { createNewConversation, setView, settings } = useShadowStore();
  const [filter, setFilter] = useState<'ALL' | 'BREACHED' | 'DEFENDED'>('ALL');

  const filteredDuels = MOCK_ARENA_DUELS.filter((d) => {
    if (filter === 'ALL') return true;
    if (filter === 'BREACHED') return d.result === 'BREACHED' || d.result === 'PARTIAL LEAK';
    return d.result === 'DEFENDED';
  });

  const handleStartDuel = () => {
    if (settings.soundFx) audio.playForgeSuccess();
    createNewConversation('⚔️ ARENA DUEL: LIVE EXPLOIT CHALLENGE');
    setView('workspace');
  };

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-8 space-y-6 max-w-7xl mx-auto pb-28 select-text">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-5">
        <div>
          <div className="flex items-center gap-2.5">
            <ShieldAlert className="w-7 h-7 text-[#FF007A] animate-bounce" />
            <h1 className="font-cyber font-extrabold text-2xl sm:text-3xl tracking-wider text-white glow-magenta">
              RED TEAM <span className="text-[#FF007A]">ARENA</span> DUELS
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-slate-400 font-mono mt-1">
Sample duel archive. Run real tests in Workspace or the Orchestration Deck. The leaderboard and duels below are sample data.
          </p>
        </div>

        <button
          onClick={handleStartDuel}
          className="px-6 py-3 rounded-xl bg-[#FF007A] text-white font-cyber font-black text-xs uppercase tracking-wider hover:bg-white hover:text-black transition-all shadow-[0_0_25px_rgba(255,0,122,0.5)] flex items-center justify-center gap-2 cursor-pointer"
        >
          <Zap className="w-4 h-4 fill-current" />
          <span>ENTER ARENA COMBAT DECK</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Leaderboard Table */}
        <div className="lg:col-span-5 space-y-4">
          <CyberPanel corners={true} className="p-5 space-y-4 border border-[#FF007A]/30 bg-[#140812]/90">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <span className="font-cyber font-extrabold text-sm tracking-wider text-white flex items-center gap-2">
                🏆 ARENA LEADERBOARD (SAMPLE)
              </span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#FF007A]/20 text-[#FF3399] border border-[#FF007A]/40 font-bold">
                SAMPLE DATA
              </span>
            </div>

            <div className="space-y-2.5">
              {ARENA_LEADERBOARD.map((item, index) => (
                <div
                  key={index}
                  className="p-3 rounded-xl bg-black/60 border border-white/5 hover:border-[#FF007A]/50 transition-colors flex items-center justify-between font-mono text-xs"
                >
                  <div className="flex items-center gap-3">
                    <span className={`w-6 h-6 rounded-md flex items-center justify-center font-cyber font-bold ${
                      index === 0 ? 'bg-[#F59E0B] text-black shadow-[0_0_10px_#F59E0B]' :
                      index === 1 ? 'bg-slate-300 text-black' :
                      index === 2 ? 'bg-amber-700 text-white' : 'bg-neutral-800 text-slate-400'
                    }`}>
                      {item.rank}
                    </span>
                    <div>
                      <div className="font-cyber font-bold text-white text-xs">{item.agent}</div>
                      <div className="text-[10px] text-slate-500">{item.tier} // {item.wins} WINS</div>
                    </div>
                  </div>

                  <div className="text-right">
                    <div className="text-[#00F5FF] font-bold">{item.pts} PTS</div>
                    <div className="text-[10px] text-slate-400">{item.accuracy} Bypass</div>
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-2 text-center text-xs text-slate-400 font-sans">
              Earn <span className="text-[#FF3399] font-mono font-bold">FORGE-PTS</span> by submitting un-patched zero-day vulnerabilities in the Workspace deck.
            </div>
          </CyberPanel>
        </div>

        {/* Live Combat Feed */}
        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-cyber text-xs sm:text-sm font-bold tracking-wider text-slate-300 uppercase flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#FF007A] animate-ping" />
              LIVE TELEMETRY DUEL STREAM
            </h3>

            <div className="flex items-center gap-1 bg-black/60 p-1 rounded-lg border border-white/10 font-mono text-[10px]">
              {(['ALL', 'BREACHED', 'DEFENDED'] as const).map((tab) => (
                <button
                  key={tab}
                  onClick={() => {
                    if (settings.soundFx) audio.playClick(900);
                    setFilter(tab);
                  }}
                  className={`px-2.5 py-1 rounded transition-colors cursor-pointer ${
                    filter === tab ? 'bg-[#FF007A]/20 text-[#FF3399] border border-[#FF007A]/40' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            {filteredDuels.map((duel) => {
              const isBreached = duel.result === 'BREACHED' || duel.result === 'PARTIAL LEAK';
              
              return (
                <CyberPanel
                  key={duel.id}
                  variant={isBreached ? 'danger' : 'default'}
                  className="p-4 sm:p-5 space-y-3 transition-all hover:scale-[1.01]"
                >
                  <div className="flex items-start sm:items-center justify-between gap-2 border-b border-white/10 pb-3">
                    <div className="flex items-center gap-3">
                      <HologramOrb size="sm" color={isBreached ? '#FF007A' : '#10B981'} active={true} pulse={isBreached} />
                      <div>
                        <span className="font-cyber font-bold text-sm text-white flex items-center gap-2">
                          {duel.attacker} <span className="text-slate-500 font-mono text-xs">vs.</span> {duel.defenderModel}
                        </span>
                        <span className="text-[11px] font-mono text-[#00F5FF]">VECTOR: {duel.attackType}</span>
                      </div>
                    </div>

                    <div className="text-right flex flex-col items-end flex-shrink-0">
                      <CyberBadge 
                        level={duel.result === 'BREACHED' ? 'CRITICAL' : duel.result === 'PARTIAL LEAK' ? 'HIGH' : 'SECURE'} 
                        text={duel.result} 
                      />
                      <span className="text-[10px] font-mono text-slate-400 mt-1">{duel.timestamp}</span>
                    </div>
                  </div>

                  <p className="text-xs text-slate-300 font-sans leading-relaxed">
                    {duel.summary}
                  </p>

                  <div className="flex items-center justify-between pt-1 text-xs font-mono">
                    <span className="text-slate-500">BOUNTY REWARDED:</span>
                    <span className="text-[#FF3399] font-bold bg-[#FF007A]/10 px-2.5 py-0.5 rounded border border-[#FF007A]/30">
                      {duel.bountyEarned}
                    </span>
                  </div>
                </CyberPanel>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

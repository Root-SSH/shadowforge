import React, { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { useShadowStore } from '../../stores/useShadowStore';
import { HologramOrb } from '../common/HologramOrb';
import { Zap, ArrowRight, Lock } from 'lucide-react';
import { audio } from '../../lib/AudioEngine';

const BOOT_LOGS = [
  '[SYS_INIT] Loading ShadowForge console... [OK]',
  '[UI_SHELL] OLED interface and theme matrix ready. [OK]',
  '[VAULT] Opening local provider vault (browser storage). [OK]',
  '[CATALOG] Preparing live model catalog. [READY]',
  '[ORCHESTRATOR] Loading multi-model workflow modes. [READY]',
  '[TELEMETRY] Neural canvas online. WELCOME.',
];

export const BootSequence: React.FC = () => {
  const setBootComplete = useShadowStore((s) => s.setBootComplete);
  const soundFx = useShadowStore((s) => s.settings.soundFx);

  const [currentLogIndex, setCurrentLogIndex] = useState(0);
  const [readyToLaunch, setReadyToLaunch] = useState(false);
  const [progress, setProgress] = useState(12);
  const launchedRef = useRef(false);

  const launch = () => {
    if (launchedRef.current) return;
    launchedRef.current = true;
    if (useShadowStore.getState().settings.soundFx) audio.playWarp();
    setBootComplete(true);
  };

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentLogIndex((prev) => {
        if (prev < BOOT_LOGS.length - 1) {
          if (soundFx) audio.playClick(1000 + prev * 100);
          return prev + 1;
        }
        setReadyToLaunch(true);
        clearInterval(timer);
        return prev;
      });
    }, 260);

    const progressTimer = setInterval(() => {
      setProgress((p) => (p < 100 ? Math.min(p + 18, 100) : 100));
    }, 120);

    return () => {
      clearInterval(timer);
      clearInterval(progressTimer);
    };
  }, [soundFx]);

  // Enter the app automatically shortly after the sequence completes.
  useEffect(() => {
    if (!readyToLaunch) return;
    const t = setTimeout(launch, 900);
    return () => clearTimeout(t);
  }, [readyToLaunch]);

  return (
    <div className="fixed inset-0 bg-[#0A0A0A] flex flex-col items-center justify-center z-50 p-4 overflow-y-auto">
      <div className="absolute w-[600px] h-[600px] max-w-full rounded-full bg-gradient-to-tr from-[#00F5FF]/10 via-[#D946EF]/5 to-transparent blur-[120px] pointer-events-none animate-pulse" />
      <div className="absolute inset-0 scanline-bg opacity-30 pointer-events-none" />

      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.6, ease: 'easeOut' }}
        className="w-full max-w-3xl obsidian-glass rounded-2xl p-5 sm:p-10 border border-[#00F5FF]/30 shadow-[0_0_50px_rgba(0,245,255,0.12)] relative flex flex-col items-center text-center z-10 my-auto"
      >
        <div className="w-full flex items-center justify-between gap-2 text-[10px] sm:text-xs font-mono text-[#00F5FF]/70 mb-6 sm:mb-8 border-b border-white/10 pb-4">
          <div className="flex items-center gap-2 min-w-0">
            <Lock className="w-4 h-4 text-[#FF007A] flex-shrink-0" />
            <span className="truncate">SHADOWFORGE // PRE-FLIGHT</span>
          </div>
          <div className="flex items-center gap-2 text-slate-400 flex-shrink-0">
            <span className="inline-block w-2 h-2 rounded-full bg-[#10B981] animate-ping" />
            <span className="hidden sm:inline">LOCAL-FIRST VAULT</span>
          </div>
        </div>

        <div className="my-4 sm:my-6 relative flex flex-col items-center">
          <HologramOrb size="xl" color="#00F5FF" active={true} />
          <motion.h1
            className="text-3xl sm:text-5xl font-cyber font-extrabold tracking-wider text-white mt-6 glow-cyan"
            initial={{ y: 15, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.25 }}
          >
            SHADOW<span className="text-[#00F5FF]">FORGE</span>
          </motion.h1>
          <p className="text-[11px] sm:text-sm text-slate-400 font-mono tracking-widest uppercase mt-2">
            AI Red Teaming & Security Console // 2026
          </p>
        </div>

        <div className="w-full max-w-lg my-4">
          <div className="flex justify-between items-center text-[11px] sm:text-xs font-mono mb-1 text-slate-300">
            <span>CONSOLE SYNCHRONIZATION</span>
            <span className="text-[#00F5FF] font-bold">{progress}%</span>
          </div>
          <div className="w-full h-1.5 bg-neutral-900 rounded-full overflow-hidden border border-white/10">
            <div
              className="h-full bg-gradient-to-r from-[#D946EF] to-[#00F5FF] transition-all duration-300 shadow-[0_0_12px_#00F5FF]"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>

        <div className="w-full max-w-2xl bg-black/60 rounded-lg p-3 sm:p-4 text-left font-mono text-[11px] sm:text-xs text-slate-300 min-h-32 sm:min-h-36 max-h-40 overflow-y-auto border border-white/5 my-3 space-y-1.5">
          {BOOT_LOGS.slice(0, currentLogIndex + 1).map((log, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.2 }}
              className="flex items-start gap-2"
            >
              <span className="text-[#00F5FF] flex-shrink-0">❯</span>
              <span className={`break-all ${i === currentLogIndex ? 'text-white font-semibold' : 'text-slate-400'}`}>{log}</span>
            </motion.div>
          ))}
        </div>

        <div className="w-full flex flex-col sm:flex-row items-center justify-center gap-3 mt-3">
          <button
            type="button"
            onClick={launch}
            className="w-full sm:w-auto px-8 py-3.5 rounded-lg font-cyber font-bold tracking-widest text-sm uppercase transition-all flex items-center justify-center gap-3 bg-[#00F5FF] text-black hover:bg-white shadow-[0_0_25px_rgba(0,245,255,0.45)] cursor-pointer"
          >
            <Zap className="w-4 h-4 fill-current" />
            <span>ENTER CONSOLE</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </motion.div>
    </div>
  );
};

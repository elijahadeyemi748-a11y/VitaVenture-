import React, { useEffect, useRef, useState } from 'react';
import { Activity, Lock, ShieldCheck, Smartphone, Volume2 } from 'lucide-react';

interface PocketStepOverlayProps {
  open: boolean;
  steps: number;
  stepTarget: number;
  sessionSteps: number;
  sensorLive: boolean;
  wakeLockActive: boolean;
  audioKeepAlive: boolean;
  audioKeepAliveActive: boolean;
  onToggleAudioKeepAlive: () => void;
  onExit: () => void;
}

export const PocketStepOverlay: React.FC<PocketStepOverlayProps> = ({
  open,
  steps,
  stepTarget,
  sessionSteps,
  sensorLive,
  wakeLockActive,
  audioKeepAlive,
  audioKeepAliveActive,
  onToggleAudioKeepAlive,
  onExit,
}) => {
  const [holdProgress, setHoldProgress] = useState(0);
  const holdTimerRef = useRef<number | null>(null);
  const holdStartRef = useRef(0);

  const clearHold = () => {
    if (holdTimerRef.current !== null) {
      window.clearInterval(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    setHoldProgress(0);
  };

  useEffect(() => {
    if (!open) {
      clearHold();
    }
    return () => clearHold();
  }, [open]);

  if (!open) return null;

  const pct = Math.min(100, Math.round((steps / Math.max(1, stepTarget)) * 100));

  const startHold = () => {
    clearHold();
    holdStartRef.current = Date.now();
    holdTimerRef.current = window.setInterval(() => {
      const elapsed = Date.now() - holdStartRef.current;
      const p = Math.min(100, Math.round((elapsed / 950) * 100));
      setHoldProgress(p);
      if (elapsed >= 950) {
        clearHold();
        onExit();
      }
    }, 30);
  };

  return (
    <div
      className="fixed inset-0 z-[90] flex flex-col items-center justify-between bg-black px-6 py-[max(2rem,env(safe-area-inset-top))] pb-[max(2.5rem,env(safe-area-inset-bottom))] select-none touch-none"
      role="dialog"
      aria-label="Pocket Mode Step Tracker"
    >
      {/* Top Status */}
      <div className="flex flex-col items-center gap-2 text-center">
        <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3.5 py-1.5 text-xs text-white/70">
          <span
            className={`h-2 w-2 rounded-full ${
              sensorLive ? 'bg-[#2EE58B] animate-pulse' : 'bg-sky-400'
            }`}
          />
          <span>{sensorLive ? 'Walking Detected · Live' : 'Always-On Listening'}</span>
        </div>
        <div className="flex items-center gap-2 text-[11px] text-white/40">
          <ShieldCheck className="h-3.5 w-3.5 text-[#2EE58B]/70" />
          <span>
            {wakeLockActive
              ? 'Wake Lock Active · Screen won’t auto-lock'
              : 'Pocket Shield Active · Tap protection ON'}
          </span>
        </div>
      </div>

      {/* Center OLED Readout */}
      <div className="flex flex-col items-center text-center">
        <div className="flex items-center gap-2 text-xs uppercase tracking-widest text-white/35">
          <Activity className="h-3.5 w-3.5 text-[#2EE58B]/60" />
          <span>Today&apos;s Steps</span>
        </div>
        <div className="mt-2 font-mono text-6xl font-semibold tabular-nums tracking-tight text-white/90">
          {steps.toLocaleString()}
        </div>
        <div className="mt-2 text-xs font-mono text-white/45">
          Goal {stepTarget.toLocaleString()} · {pct}%
        </div>

        <div className="mt-4 h-1.5 w-52 overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full bg-[#2EE58B]/80 transition-all duration-300"
            style={{ width: `${pct}%` }}
          />
        </div>

        {sessionSteps > 0 && (
          <div className="mt-4 rounded-xl border border-[#2EE58B]/20 bg-[#2EE58B]/[0.08] px-3.5 py-1.5 font-mono text-xs text-[#2EE58B]">
            +{sessionSteps.toLocaleString()} steps counted this session
          </div>
        )}
      </div>

      {/* Bottom Controls & Anti-Touch Unlock */}
      <div className="w-full max-w-xs space-y-3">
        <button
          type="button"
          onClick={onToggleAudioKeepAlive}
          className={`flex w-full items-center justify-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-medium transition-colors ${
            audioKeepAlive
              ? 'border-sky-400/40 bg-sky-500/15 text-sky-300'
              : 'border-white/10 bg-white/[0.03] text-white/50 hover:text-white/80'
          }`}
        >
          <Volume2 className="h-3.5 w-3.5" />
          {audioKeepAlive
            ? audioKeepAliveActive
              ? 'Silent Keep-Alive: ON'
              : 'Silent Keep-Alive: Armed'
            : 'Extra No-Sleep Guard (Off)'}
        </button>

        <button
          type="button"
          onPointerDown={startHold}
          onPointerUp={clearHold}
          onPointerLeave={clearHold}
          onPointerCancel={clearHold}
          className="relative flex w-full items-center justify-center gap-2 overflow-hidden rounded-2xl border border-white/15 bg-white/[0.06] py-3.5 text-xs font-semibold text-white/85"
        >
          <div
            className="absolute inset-y-0 left-0 bg-[#2EE58B]/30 transition-none"
            style={{ width: `${holdProgress}%` }}
          />
          <Lock className="relative z-10 h-4 w-4 text-white/70" />
          <span className="relative z-10">
            {holdProgress > 0 ? 'Keep Holding to Unlock…' : 'Hold 1s to Exit Pocket Mode'}
          </span>
        </button>

        <div className="flex items-center justify-center gap-1.5 text-[10px] text-white/30">
          <Smartphone className="h-3 w-3" />
          <span>Screen dimmed &amp; touch-shielded for pocket walking</span>
        </div>
      </div>
    </div>
  );
};

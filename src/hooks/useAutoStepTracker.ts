import { useCallback, useEffect, useRef, useState } from 'react';

export type StepPermissionState = 'prompt' | 'granted' | 'denied' | 'unsupported';
export type StepSensitivity = 'sensitive' | 'balanced' | 'strict';

const STEP_ALWAYS_ON_KEY = 'vitaventure_step_always_on_v1';
const STEP_SENS_KEY = 'vitaventure_step_sens_v1';
const STEP_WAKE_KEY = 'vitaventure_keep_screen_on_v1';
const STEP_AUDIO_KEEPALIVE_KEY = 'vitaventure_step_audio_keepalive_v1';
const PENDING_STEPS_KEY = 'vitaventure_pending_steps_v1';

// Tiny valid 1-second 8kHz mono PCM silence WAV (zero audible output) for optional iOS background keep-alive
function createSilentWavUrl(): string {
  try {
    const sampleRate = 8000;
    const numSamples = sampleRate; // 1 second
    const buffer = new ArrayBuffer(44 + numSamples * 2);
    const view = new DataView(buffer);
    const writeStr = (offset: number, str: string) => {
      for (let i = 0; i < str.length; i++) {
        view.setUint8(offset + i, str.charCodeAt(i));
      }
    };
    writeStr(0, 'RIFF');
    view.setUint32(4, 36 + numSamples * 2, true);
    writeStr(8, 'WAVE');
    writeStr(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    writeStr(36, 'data');
    view.setUint32(40, numSamples * 2, true);
    const blob = new Blob([buffer], { type: 'audio/wav' });
    return URL.createObjectURL(blob);
  } catch {
    return '';
  }
}

interface SensitivityConfig {
  threshold: number; // m/s^2 linear acceleration to arm a heel-strike peak
  release: number; // m/s^2 below which the stride returns to valley
  minIntervalMs: number; // fastest natural stride (~180-200 SPM max)
  maxIntervalMs: number; // slowest rhythmic stride before streak resets
  confirmSteps: number; // consecutive rhythmic strides required before counting
  label: string;
}

export const STEP_SENSITIVITY_CONFIG: Record<StepSensitivity, SensitivityConfig> = {
  sensitive: {
    threshold: 1.55,
    release: 0.55,
    minIntervalMs: 300,
    maxIntervalMs: 1150,
    confirmSteps: 4,
    label: 'Sensitive',
  },
  balanced: {
    threshold: 2.05,
    release: 0.7,
    minIntervalMs: 320,
    maxIntervalMs: 1100,
    confirmSteps: 5,
    label: 'Balanced',
  },
  strict: {
    threshold: 2.65,
    release: 0.9,
    minIntervalMs: 340,
    maxIntervalMs: 1000,
    confirmSteps: 6,
    label: 'Strict',
  },
};

function getLocalTodayKey(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function readStoredAlwaysOn(): boolean {
  try {
    const val = localStorage.getItem(STEP_ALWAYS_ON_KEY);
    // Default ON unless explicitly disabled by user
    if (val === '0') return false;
    return true;
  } catch {
    return true;
  }
}

function writeStoredAlwaysOn(val: boolean): void {
  try {
    localStorage.setItem(STEP_ALWAYS_ON_KEY, val ? '1' : '0');
  } catch {
    // ignore storage errors
  }
}

function readStoredSensitivity(): StepSensitivity {
  try {
    const val = localStorage.getItem(STEP_SENS_KEY);
    if (val === 'sensitive' || val === 'balanced' || val === 'strict') return val;
    return 'balanced';
  } catch {
    return 'balanced';
  }
}

function writeStoredSensitivity(val: StepSensitivity): void {
  try {
    localStorage.setItem(STEP_SENS_KEY, val);
  } catch {
    // ignore
  }
}

function readStoredKeepScreenOn(): boolean {
  try {
    const val = localStorage.getItem(STEP_WAKE_KEY);
    // Default ON so walks don't die when screen auto-locks after 30s
    if (val === '0') return false;
    return true;
  } catch {
    return true;
  }
}

function writeStoredKeepScreenOn(val: boolean): void {
  try {
    localStorage.setItem(STEP_WAKE_KEY, val ? '1' : '0');
  } catch {
    // ignore
  }
}

function readStoredAudioKeepAlive(): boolean {
  try {
    return localStorage.getItem(STEP_AUDIO_KEEPALIVE_KEY) === '1';
  } catch {
    return false;
  }
}

function writeStoredAudioKeepAlive(val: boolean): void {
  try {
    localStorage.setItem(STEP_AUDIO_KEEPALIVE_KEY, val ? '1' : '0');
  } catch {
    // ignore
  }
}

function readPendingSteps(): number {
  try {
    const raw = localStorage.getItem(PENDING_STEPS_KEY);
    if (!raw) return 0;
    const parsed = JSON.parse(raw);
    if (
      parsed &&
      parsed.date === getLocalTodayKey() &&
      typeof parsed.count === 'number' &&
      Number.isFinite(parsed.count) &&
      parsed.count > 0
    ) {
      return Math.min(25000, Math.round(parsed.count));
    }
    return 0;
  } catch {
    return 0;
  }
}

function writePendingSteps(count: number): void {
  try {
    if (count <= 0) {
      localStorage.removeItem(PENDING_STEPS_KEY);
    } else {
      localStorage.setItem(
        PENDING_STEPS_KEY,
        JSON.stringify({ date: getLocalTodayKey(), count: Math.round(count) })
      );
    }
  } catch {
    // ignore
  }
}

function needsExplicitMotionPrompt(): boolean {
  if (typeof window === 'undefined' || !('DeviceMotionEvent' in window)) return false;
  const DME: any = DeviceMotionEvent;
  return typeof DME.requestPermission === 'function';
}

interface UseAutoStepTrackerOptions {
  enabled: boolean;
  canFlushToToday: boolean;
  currentSteps: number;
  onAddStepsDelta: (delta: number) => void;
}

export function useAutoStepTracker({
  enabled,
  canFlushToToday,
  currentSteps,
  onAddStepsDelta,
}: UseAutoStepTrackerOptions) {
  const supported = typeof window !== 'undefined' && 'DeviceMotionEvent' in window;
  const wakeLockSupported =
    typeof navigator !== 'undefined' &&
    'wakeLock' in navigator &&
    typeof (navigator as any).wakeLock?.request === 'function';

  const [alwaysOn, setAlwaysOnState] = useState<boolean>(readStoredAlwaysOn);
  const [permission, setPermission] = useState<StepPermissionState>(() => {
    if (!supported) return 'unsupported';
    if (!readStoredAlwaysOn()) return 'prompt';
    // Non-iOS-prompt devices start immediately with zero popups
    return needsExplicitMotionPrompt() ? 'prompt' : 'granted';
  });

  const [sensitivity, setSensitivityState] = useState<StepSensitivity>(readStoredSensitivity);
  const [active, setActive] = useState(false);
  const [sensorLive, setSensorLive] = useState(false);
  const [needsSessionGesture, setNeedsSessionGesture] = useState<boolean>(() =>
    supported && readStoredAlwaysOn() && needsExplicitMotionPrompt()
  );
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [sessionSteps, setSessionSteps] = useState(0);
  const [lastPeak, setLastPeak] = useState(0);
  const [keepScreenOn, setKeepScreenOn] = useState<boolean>(readStoredKeepScreenOn);
  const [wakeLockActive, setWakeLockActive] = useState(false);
  const [audioKeepAlive, setAudioKeepAliveState] = useState<boolean>(readStoredAudioKeepAlive);
  const [audioKeepAliveActive, setAudioKeepAliveActive] = useState(false);
  const [pocketMode, setPocketMode] = useState(false);

  const lastStepTimeRef = useRef(0);
  const lastMotionEventRef = useRef(0);
  const sensorLiveRef = useRef(false);
  const gravityVecRef = useRef<{ x: number; y: number; z: number } | null>(null);
  const peakArmedRef = useRef(false);
  const peakStartTimeRef = useRef(0);
  const maxPeakRef = useRef(0);
  // Rhythmic walking cadence gate: discards isolated bed/hand bumps until sustained walking begins
  const strideBufferRef = useRef(0);
  const walkingConfirmedRef = useRef(false);
  const pendingRef = useRef(readPendingSteps());
  const wakeLockRef = useRef<any>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string>('');
  const requestingGestureRef = useRef(false);
  const pausedForSessionRef = useRef(false);
  const onAddRef = useRef(onAddStepsDelta);
  const stepsRef = useRef(currentSteps);
  const canFlushRef = useRef(canFlushToToday);
  const sensitivityRef = useRef<StepSensitivity>(sensitivity);
  const lastMeterUpdateRef = useRef(0);

  useEffect(() => {
    onAddRef.current = onAddStepsDelta;
  }, [onAddStepsDelta]);

  useEffect(() => {
    stepsRef.current = currentSteps;
  }, [currentSteps]);

  useEffect(() => {
    canFlushRef.current = canFlushToToday;
  }, [canFlushToToday]);

  useEffect(() => {
    sensitivityRef.current = sensitivity;
  }, [sensitivity]);

  const setSensitivity = useCallback((next: StepSensitivity) => {
    setSensitivityState(next);
    sensitivityRef.current = next;
    writeStoredSensitivity(next);
  }, []);

  const flushPending = useCallback(() => {
    if (!canFlushRef.current) return;
    if (pendingRef.current > 0) {
      const delta = pendingRef.current;
      pendingRef.current = 0;
      writePendingSteps(0);
      onAddRef.current(delta);
    }
  }, []);

  // Flush any recovered steps from localStorage as soon as today's log is ready
  useEffect(() => {
    if (enabled && canFlushToToday && pendingRef.current > 0) {
      flushPending();
    }
  }, [enabled, canFlushToToday, flushPending]);

  // Silent Audio Keep-Alive (prevents iOS/mobile tab suspension during Pocket Walks when enabled)
  const stopAudioKeepAlive = useCallback(() => {
    const el = audioElRef.current;
    if (el) {
      try {
        el.pause();
        el.currentTime = 0;
      } catch {
        // ignore
      }
    }
    setAudioKeepAliveActive(false);
  }, []);

  const startAudioKeepAlive = useCallback(async () => {
    if (typeof window === 'undefined') return;
    try {
      if (!audioUrlRef.current) {
        audioUrlRef.current = createSilentWavUrl();
      }
      if (!audioUrlRef.current) return;
      if (!audioElRef.current) {
        const el = new Audio(audioUrlRef.current);
        el.loop = true;
        el.setAttribute('playsinline', 'true');
        el.volume = 0.01;
        audioElRef.current = el;
      }
      await audioElRef.current.play();
      setAudioKeepAliveActive(true);
      if ('mediaSession' in navigator) {
        try {
          (navigator as any).mediaSession.metadata = new (window as any).MediaMetadata({
            title: 'Always-On Step Counter',
            artist: 'VitaVenture',
            album: 'Active Step Tracking',
          });
          (navigator as any).mediaSession.playbackState = 'playing';
        } catch {
          // ignore unsupported mediaSession fields
        }
      }
    } catch {
      setAudioKeepAliveActive(false);
    }
  }, []);

  useEffect(() => {
    return () => {
      if (audioElRef.current) {
        audioElRef.current.pause();
        audioElRef.current = null;
      }
      if (audioUrlRef.current) {
        URL.revokeObjectURL(audioUrlRef.current);
        audioUrlRef.current = '';
      }
    };
  }, []);

  // Screen Wake Lock management (auto-acquires when Always-On & Keep Screen On are enabled)
  const releaseWakeLock = useCallback(async () => {
    try {
      if (wakeLockRef.current) {
        await wakeLockRef.current.release();
        wakeLockRef.current = null;
      }
    } catch {
      wakeLockRef.current = null;
    } finally {
      setWakeLockActive(false);
    }
  }, []);

  const acquireWakeLock = useCallback(async () => {
    if (!wakeLockSupported || document.visibilityState !== 'visible') return;
    if (wakeLockRef.current) return;
    try {
      const sentinel = await (navigator as any).wakeLock.request('screen');
      wakeLockRef.current = sentinel;
      setWakeLockActive(true);
      sentinel.addEventListener?.('release', () => {
        if (wakeLockRef.current === sentinel) {
          wakeLockRef.current = null;
        }
        setWakeLockActive(false);
      });
    } catch {
      setWakeLockActive(false);
    }
  }, [wakeLockSupported]);

  useEffect(() => {
    const shouldHoldWake = enabled && active && (keepScreenOn || pocketMode);
    if (!shouldHoldWake || !wakeLockSupported) {
      void releaseWakeLock();
      return;
    }

    void acquireWakeLock();

    const handleResumeWake = () => {
      if (document.visibilityState === 'visible') {
        void acquireWakeLock();
      } else {
        setWakeLockActive(false);
        wakeLockRef.current = null;
      }
    };

    const handleInteractionWake = () => {
      if (!wakeLockRef.current && document.visibilityState === 'visible') {
        void acquireWakeLock();
      }
    };

    document.addEventListener('visibilitychange', handleResumeWake);
    window.addEventListener('focus', handleResumeWake);
    window.addEventListener('pageshow', handleResumeWake);
    window.addEventListener('touchend', handleInteractionWake, { passive: true });
    window.addEventListener('click', handleInteractionWake, { passive: true });
    return () => {
      document.removeEventListener('visibilitychange', handleResumeWake);
      window.removeEventListener('focus', handleResumeWake);
      window.removeEventListener('pageshow', handleResumeWake);
      window.removeEventListener('touchend', handleInteractionWake);
      window.removeEventListener('click', handleInteractionWake);
      void releaseWakeLock();
    };
  }, [enabled, active, keepScreenOn, pocketMode, wakeLockSupported, acquireWakeLock, releaseWakeLock]);

  useEffect(() => {
    if (enabled && active && audioKeepAlive) {
      void startAudioKeepAlive();
    } else {
      stopAudioKeepAlive();
    }
  }, [enabled, active, audioKeepAlive, startAudioKeepAlive, stopAudioKeepAlive]);

  const toggleKeepScreenOn = useCallback(() => {
    setKeepScreenOn((prev) => {
      const next = !prev;
      writeStoredKeepScreenOn(next);
      return next;
    });
  }, []);

  const toggleAudioKeepAlive = useCallback(() => {
    setAudioKeepAliveState((prev) => {
      const next = !prev;
      writeStoredAudioKeepAlive(next);
      if (next) {
        void startAudioKeepAlive();
      } else {
        stopAudioKeepAlive();
      }
      return next;
    });
  }, [startAudioKeepAlive, stopAudioKeepAlive]);

  // Auto-arm on every app open whenever Always-On is enabled (never blocked by sensorLive dropping!)
  useEffect(() => {
    if (!enabled || !supported) {
      setActive(false);
      return;
    }

    if (!alwaysOn || pausedForSessionRef.current) {
      setActive(false);
      return;
    }

    if (!needsExplicitMotionPrompt()) {
      setPermission('granted');
      setNeedsSessionGesture(false);
      setActive(true);
      setStatusMessage(
        'Always-On tracking is active across all tabs (idle bed & hand bumps filtered).'
      );
      return;
    }

    // On iOS devices: attach listener right away in case Standalone PWA / Safari already emits events
    setActive(true);
    if (!sensorLiveRef.current && permission !== 'granted') {
      setNeedsSessionGesture(true);
      setStatusMessage(
        'Always-On is armed — tap anywhere once per visit to connect iPhone motion sensors.'
      );
    }
  }, [enabled, supported, alwaysOn, permission]);

  // Re-arm automatically when page returns to foreground
  useEffect(() => {
    if (!enabled || !supported) return;
    const handleVisibilityResume = () => {
      if (document.visibilityState === 'visible' && alwaysOn && !pausedForSessionRef.current) {
        setActive(true);
        if (audioKeepAlive) {
          void startAudioKeepAlive();
        }
      }
    };
    window.addEventListener('focus', handleVisibilityResume);
    window.addEventListener('pageshow', handleVisibilityResume);
    document.addEventListener('visibilitychange', handleVisibilityResume);
    return () => {
      window.removeEventListener('focus', handleVisibilityResume);
      window.removeEventListener('pageshow', handleVisibilityResume);
      document.removeEventListener('visibilitychange', handleVisibilityResume);
    };
  }, [enabled, supported, alwaysOn, audioKeepAlive, startAudioKeepAlive]);

  // iOS silent universal tap unlock: ANY click or touchend anywhere unlocks DeviceMotion cleanly
  useEffect(() => {
    if (!enabled || !supported || !alwaysOn || pausedForSessionRef.current) return;
    if (!needsExplicitMotionPrompt()) return;
    if (permission === 'granted' && !needsSessionGesture) return;

    const handleGesture = async () => {
      if (requestingGestureRef.current) return;
      requestingGestureRef.current = true;
      try {
        const DME: any = DeviceMotionEvent;
        const perm = await DME.requestPermission();
        if (perm === 'granted') {
          setPermission('granted');
          setNeedsSessionGesture(false);
          setActive(true);
          setStatusMessage('Always-On motion tracking is live (idle motion filtered).');
          if (keepScreenOn || pocketMode) {
            void acquireWakeLock();
          }
          if (audioKeepAlive) {
            void startAudioKeepAlive();
          }
        } else if (perm === 'denied') {
          setPermission('denied');
          setActive(false);
          setNeedsSessionGesture(false);
          setStatusMessage(
            'Motion access was blocked in iOS Settings. Allow Motion & Orientation or use Health Sync.'
          );
        }
      } catch {
        // Keep listener active so the next genuine tap can still activate motion permission
      } finally {
        requestingGestureRef.current = false;
      }
    };

    window.addEventListener('touchend', handleGesture, { capture: true });
    window.addEventListener('click', handleGesture, { capture: true });
    return () => {
      window.removeEventListener('touchend', handleGesture, { capture: true });
      window.removeEventListener('click', handleGesture, { capture: true });
    };
  }, [
    enabled,
    supported,
    alwaysOn,
    permission,
    needsSessionGesture,
    keepScreenOn,
    pocketMode,
    audioKeepAlive,
    acquireWakeLock,
    startAudioKeepAlive,
  ]);

  // Global DeviceMotion listener using cadence-gated peak-and-valley walking detection
  useEffect(() => {
    if (!active || !supported) {
      sensorLiveRef.current = false;
      setSensorLive(false);
      return;
    }

    let receivedAnyEvent = false;
    const handleMotion = (event: DeviceMotionEvent) => {
      const now = Date.now();
      let linearMag = 0;

      // Prefer OS-filtered gravity-removed linear acceleration when available
      const lin = event.acceleration;
      if (lin && lin.x != null && lin.y != null && lin.z != null) {
        linearMag = Math.sqrt(lin.x * lin.x + lin.y * lin.y + lin.z * lin.z);
      } else {
        const acc = event.accelerationIncludingGravity;
        if (!acc || acc.x == null || acc.y == null || acc.z == null) return;
        const prevG = gravityVecRef.current;
        if (!prevG) {
          gravityVecRef.current = { x: acc.x, y: acc.y, z: acc.z };
          return;
        }
        const alpha = 0.85;
        const gx = alpha * prevG.x + (1 - alpha) * acc.x;
        const gy = alpha * prevG.y + (1 - alpha) * acc.y;
        const gz = alpha * prevG.z + (1 - alpha) * acc.z;
        gravityVecRef.current = { x: gx, y: gy, z: gz };
        const dx = acc.x - gx;
        const dy = acc.y - gy;
        const dz = acc.z - gz;
        linearMag = Math.sqrt(dx * dx + dy * dy + dz * dz);
      }

      lastMotionEventRef.current = now;
      if (!receivedAnyEvent || !sensorLiveRef.current) {
        receivedAnyEvent = true;
        sensorLiveRef.current = true;
        setSensorLive(true);
        setPermission('granted');
        setNeedsSessionGesture(false);
        setStatusMessage('Always-On motion tracking is live (idle motion filtered).');
      }

      const cfg = STEP_SENSITIVITY_CONFIG[sensitivityRef.current];

      // Check angular rotation rate to reject flipping/tilting the phone while resting
      const rot = event.rotationRate;
      const rotMag =
        rot && rot.alpha != null && rot.beta != null && rot.gamma != null
          ? Math.sqrt(rot.alpha * rot.alpha + rot.beta * rot.beta + rot.gamma * rot.gamma)
          : 0;

      // Reset walking streak if user stopped stepping for longer than max cadence window
      if (lastStepTimeRef.current > 0 && now - lastStepTimeRef.current > cfg.maxIntervalMs + 250) {
        strideBufferRef.current = 0;
        walkingConfirmedRef.current = false;
      }

      // Throttled live signal bar update (~8 Hz)
      if (now - lastMeterUpdateRef.current > 125) {
        lastMeterUpdateRef.current = now;
        const pct = Math.min(100, Math.round((linearMag / (cfg.threshold * 1.8)) * 100));
        setLastPeak(pct);
      }

      // Peak-and-valley crossing detector + rhythmic walking cadence gate
      if (!peakArmedRef.current) {
        // Reject rapid phone flipping/rotation (> 220 deg/s) and shakes
        if (linearMag >= cfg.threshold && linearMag <= 18 && rotMag < 220) {
          peakArmedRef.current = true;
          peakStartTimeRef.current = now;
          maxPeakRef.current = linearMag;
        }
      } else {
        if (linearMag > maxPeakRef.current) {
          maxPeakRef.current = linearMag;
        } else if (linearMag <= cfg.release || now - peakStartTimeRef.current > 650) {
          const peakValue = maxPeakRef.current;
          const peakDuration = now - peakStartTimeRef.current;
          peakArmedRef.current = false;
          maxPeakRef.current = 0;

          // Real footfalls last ~40-600ms and stay under hard shake speeds (<= 18 m/s^2)
          const elapsed = now - lastStepTimeRef.current;
          if (
            peakValue >= cfg.threshold &&
            peakValue <= 18 &&
            peakDuration >= 35 &&
            peakDuration <= 600 &&
            elapsed >= cfg.minIntervalMs
          ) {
            const withinCadence = lastStepTimeRef.current > 0 && elapsed <= cfg.maxIntervalMs;
            lastStepTimeRef.current = now;

            if (withinCadence) {
              if (walkingConfirmedRef.current) {
                pendingRef.current += 1;
                writePendingSteps(pendingRef.current);
                setSessionSteps((s) => s + 1);
                if (pendingRef.current >= 2) {
                  flushPending();
                }
              } else {
                strideBufferRef.current += 1;
                if (strideBufferRef.current >= cfg.confirmSteps) {
                  const committed = strideBufferRef.current;
                  strideBufferRef.current = 0;
                  walkingConfirmedRef.current = true;
                  pendingRef.current += committed;
                  writePendingSteps(pendingRef.current);
                  setSessionSteps((s) => s + committed);
                  if (pendingRef.current >= 2) {
                    flushPending();
                  }
                }
              }
            } else {
              // Start a fresh candidate stride; isolated bumps expire uncounted
              walkingConfirmedRef.current = false;
              strideBufferRef.current = 1;
            }
          }
        }
      }
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        strideBufferRef.current = 0;
        walkingConfirmedRef.current = false;
        flushPending();
      }
    };

    const handlePageHide = () => {
      strideBufferRef.current = 0;
      walkingConfirmedRef.current = false;
      flushPending();
    };

    window.addEventListener('devicemotion', handleMotion);
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('pagehide', handlePageHide);

    const flushTimer = window.setInterval(flushPending, 3000);
    const liveCheckTimer = window.setInterval(() => {
      if (lastMotionEventRef.current > 0 && Date.now() - lastMotionEventRef.current > 4000) {
        sensorLiveRef.current = false;
        setSensorLive(false);
        setLastPeak(0);
      }
    }, 2000);

    return () => {
      window.removeEventListener('devicemotion', handleMotion);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('pagehide', handlePageHide);
      window.clearInterval(flushTimer);
      window.clearInterval(liveCheckTimer);
      flushPending();
    };
  }, [active, supported, flushPending]);

  const requestAndEnable = useCallback(async (): Promise<boolean> => {
    if (!supported) {
      setPermission('unsupported');
      setStatusMessage(
        'Motion sensors are not supported in this browser. Use Health App sync or log steps manually.'
      );
      return false;
    }

    pausedForSessionRef.current = false;
    writeStoredAlwaysOn(true);
    setAlwaysOnState(true);

    try {
      const DME: any = DeviceMotionEvent;
      if (typeof DME.requestPermission === 'function') {
        const perm = await DME.requestPermission();
        if (perm !== 'granted') {
          setPermission('denied');
          setActive(false);
          setNeedsSessionGesture(false);
          setStatusMessage(
            'Motion permission was denied by your device. Allow Motion access or use 24/7 Health Sync.'
          );
          return false;
        }
      }
      setPermission('granted');
      setNeedsSessionGesture(false);
      setActive(true);
      if (keepScreenOn || pocketMode) {
        void acquireWakeLock();
      }
      if (audioKeepAlive) {
        void startAudioKeepAlive();
      }
      setStatusMessage('Always-On motion tracking is live (idle motion filtered).');
      return true;
    } catch {
      setStatusMessage('Tap Allow Motion Access again to activate your motion sensor.');
      return false;
    }
  }, [supported, keepScreenOn, pocketMode, audioKeepAlive, acquireWakeLock, startAudioKeepAlive]);

  const toggleAlwaysOn = useCallback(
    async (next?: boolean) => {
      const target = typeof next === 'boolean' ? next : !alwaysOn;
      if (target) {
        await requestAndEnable();
      } else {
        strideBufferRef.current = 0;
        walkingConfirmedRef.current = false;
        flushPending();
        writeStoredAlwaysOn(false);
        setAlwaysOnState(false);
        setActive(false);
        setPocketMode(false);
        sensorLiveRef.current = false;
        setSensorLive(false);
        setLastPeak(0);
        setNeedsSessionGesture(false);
        setStatusMessage('Always-On tracking turned off. Turn back on anytime.');
      }
    },
    [alwaysOn, flushPending, requestAndEnable]
  );

  // Temporary pause for current session only; Always-On auto-resumes next time the app opens
  const pauseTracking = useCallback(() => {
    strideBufferRef.current = 0;
    walkingConfirmedRef.current = false;
    flushPending();
    pausedForSessionRef.current = true;
    setActive(false);
    setPocketMode(false);
    sensorLiveRef.current = false;
    setSensorLive(false);
    setLastPeak(0);
    setNeedsSessionGesture(false);
    setStatusMessage('Paused for now (Always-On will auto-resume next visit).');
  }, [flushPending]);

  const enterPocketMode = useCallback(async () => {
    await requestAndEnable();
    setKeepScreenOn(true);
    writeStoredKeepScreenOn(true);
    setPocketMode(true);
    void acquireWakeLock();
  }, [requestAndEnable, acquireWakeLock]);

  const exitPocketMode = useCallback(() => {
    setPocketMode(false);
  }, []);

  return {
    supported,
    alwaysOn,
    permission,
    active,
    sensorLive,
    needsSessionGesture,
    statusMessage,
    sessionSteps,
    lastPeak,
    sensitivity,
    setSensitivity,
    wakeLockSupported,
    keepScreenOn,
    wakeLockActive,
    toggleKeepScreenOn,
    audioKeepAlive,
    audioKeepAliveActive,
    toggleAudioKeepAlive,
    pocketMode,
    enterPocketMode,
    exitPocketMode,
    requestAndEnable,
    toggleAlwaysOn,
    pauseTracking,
  };
}

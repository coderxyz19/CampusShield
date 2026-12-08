/**
 * CampusShield Audio & Buzzer Engine
 * Generates loud continuous hardware-style piezo buzzer + siren playback (WAV loop + Web Audio + vibration + wake lock)
 */

let audioCtx: AudioContext | null = null;
let sirenOsc1: OscillatorNode | null = null;
let sirenOsc2: OscillatorNode | null = null;
let sirenGain: GainNode | null = null;
let sirenInterval: ReturnType<typeof setInterval> | null = null;
let vibrateInterval: ReturnType<typeof setInterval> | null = null;
let buzzerAudioEl: HTMLAudioElement | null = null;
let buzzerWavUrl: string | null = null;
let wakeLockSentinel: { release: () => Promise<void> } | null = null;
let pendingGestureRetry = false;
let isAudioActive = false;
let isAudioMuted = false;

function getAudioContext(): AudioContext {
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    audioCtx = new AudioContextClass();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

/**
 * Synthesizes an in-memory 1.6s 16-bit PCM WAV of an urgent Campus Piezo Buzzer + Siren cadence.
 * Played via HTMLAudioElement loop so mobile OS media audio keeps ringing even when screen-locked / minimized.
 */
function getBuzzerWavUrl(): string | null {
  if (buzzerWavUrl) return buzzerWavUrl;
  if (typeof window === 'undefined' || typeof Blob === 'undefined' || typeof URL === 'undefined') {
    return null;
  }

  try {
    const sampleRate = 22050;
    const durationSec = 1.6;
    const numSamples = Math.floor(sampleRate * durationSec);
    const dataSize = numSamples * 2;
    const buffer = new ArrayBuffer(44 + dataSize);
    const view = new DataView(buffer);

    const writeStr = (offset: number, str: string) => {
      for (let i = 0; i < str.length; i += 1) {
        view.setUint8(offset + i, str.charCodeAt(i));
      }
    };

    writeStr(0, 'RIFF');
    view.setUint32(4, 36 + dataSize, true);
    writeStr(8, 'WAVE');
    writeStr(12, 'fmt ');
    view.setUint32(16, 16, true); // PCM header size
    view.setUint16(20, 1, true); // Linear PCM
    view.setUint16(22, 1, true); // Mono
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    writeStr(36, 'data');
    view.setUint32(40, dataSize, true);

    let phase = 0;
    for (let i = 0; i < numSamples; i += 1) {
      const t = i / sampleRate;
      const cyclePos = t % 0.4; // 4 rapid 0.4s buzzer pulses per 1.6s loop
      const isGap = cyclePos > 0.32;
      const freq = cyclePos < 0.16 ? 2150 : 1550; // Urgent piezo alternating buzzer pitch
      phase += (2 * Math.PI * freq) / sampleRate;

      // Soft-clipped square/saw blend for loud, cutting hardware buzzer sound
      const raw = isGap ? 0 : Math.sin(phase) * 0.7 + Math.sign(Math.sin(phase)) * 0.3;
      const sample = Math.max(-1, Math.min(1, raw * 0.85));
      view.setInt16(44 + i * 2, Math.floor(sample * 32767), true);
    }

    const blob = new Blob([buffer], { type: 'audio/wav' });
    buzzerWavUrl = URL.createObjectURL(blob);
    return buzzerWavUrl;
  } catch {
    return null;
  }
}

function getBuzzerAudioElement(): HTMLAudioElement | null {
  if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
  if (!buzzerAudioEl) {
    const wavUrl = getBuzzerWavUrl();
    if (!wavUrl) return null;
    buzzerAudioEl = new Audio(wavUrl);
    buzzerAudioEl.loop = true;
    buzzerAudioEl.volume = 1.0;
    buzzerAudioEl.preload = 'auto';
  }
  return buzzerAudioEl;
}

function attachMediaSessionMetadata() {
  try {
    if ('mediaSession' in navigator) {
      const MediaMeta = (window as unknown as { MediaMetadata?: new (init: Record<string, unknown>) => MediaMetadata }).MediaMetadata;
      if (MediaMeta) {
        navigator.mediaSession.metadata = new MediaMeta({
          title: '🚨 CAMPUS EMERGENCY BUZZER',
          artist: 'CampusShield SOS Alert',
          album: 'Urgent Response Required',
          artwork: [{ src: '/icons/security-icon-192.png', sizes: '192x192', type: 'image/png' }]
        });
      }
      navigator.mediaSession.playbackState = 'playing';
    }
  } catch {}
}

function scheduleGestureUnlockRetry() {
  if (pendingGestureRetry || typeof window === 'undefined') return;
  pendingGestureRetry = true;
  const retry = () => {
    pendingGestureRetry = false;
    if (isAudioActive && !isAudioMuted) {
      startAudioEngines();
    }
  };
  window.addEventListener('pointerdown', retry, { once: true, passive: true });
  window.addEventListener('touchstart', retry, { once: true, passive: true });
  window.addEventListener('keydown', retry, { once: true, passive: true });
}

function startAudioEngines() {
  // 1. HTMLAudioElement WAV loop (continues in background tabs / locked phone screens)
  try {
    const audioEl = getBuzzerAudioElement();
    if (audioEl && audioEl.paused) {
      audioEl.play().then(attachMediaSessionMetadata).catch(() => {
        scheduleGestureUnlockRetry();
      });
    } else if (audioEl) {
      attachMediaSessionMetadata();
    }
  } catch {}

  // 2. Web Audio synthesizer backup/overlay
  try {
    const ctx = getAudioContext();
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {
        scheduleGestureUnlockRetry();
      });
    }

    if (!sirenOsc1) {
      const now = ctx.currentTime;
      sirenGain = ctx.createGain();
      sirenGain.gain.setValueAtTime(0.32, now);
      sirenGain.connect(ctx.destination);

      sirenOsc1 = ctx.createOscillator();
      sirenOsc1.type = 'sawtooth';
      sirenOsc1.frequency.setValueAtTime(1400, now);
      sirenOsc1.connect(sirenGain);
      sirenOsc1.start();

      let high = true;
      sirenInterval = setInterval(() => {
        if (!sirenOsc1 || !audioCtx) return;
        const targetFreq = high ? 2100 : 1250;
        sirenOsc1.frequency.exponentialRampToValueAtTime(targetFreq, audioCtx.currentTime + 0.18);
        high = !high;
      }, 280);
    }
  } catch {
    scheduleGestureUnlockRetry();
  }
}

/**
 * Unlocks/resumes the shared Web AudioContext & Audio playback on a user gesture so incoming alarms play cleanly.
 */
export function unlockEmergencyAudio(): void {
  if (typeof window === 'undefined') return;
  try {
    const ctx = getAudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.01);
  } catch {}
  // Pre-warm WAV blob so it starts with zero latency on emergency
  getBuzzerAudioElement();
}

/**
 * Start high-urgency continuous campus emergency buzzer + vibration until acknowledged/resolved
 */
export function startEmergencySiren() {
  if (isAudioMuted) return;

  if (!isAudioActive) {
    isAudioActive = true;

    // Continuous vibration pattern on mobile devices
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      try {
        navigator.vibrate([800, 250, 800, 250, 800]);
      } catch {}
      if (!vibrateInterval) {
        vibrateInterval = setInterval(() => {
          if (!isAudioActive || isAudioMuted) return;
          try {
            navigator.vibrate([800, 250, 800, 250, 800]);
          } catch {}
        }, 3200);
      }
    }

    // Request Screen Wake Lock while ringing so responder sees live alert immediately
    try {
      const wakeLockApi = (navigator as unknown as { wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> } }).wakeLock;
      if (wakeLockApi && !wakeLockSentinel) {
        wakeLockApi.request('screen').then(sentinel => {
          wakeLockSentinel = sentinel;
        }).catch(() => {});
      }
    } catch {}
  }

  startAudioEngines();
}

/**
 * Stop active emergency buzzer, vibration, and wake lock
 */
export function stopEmergencySiren() {
  isAudioActive = false;

  try {
    const cap = typeof window !== 'undefined'
      ? (window as unknown as {
          Capacitor?: { isNativePlatform?: () => boolean; Plugins?: { CampusAlarm?: { silenceCurrentAlarm?: () => Promise<unknown> } } };
        }).Capacitor
      : undefined;
    if (cap?.isNativePlatform?.() && cap.Plugins?.CampusAlarm?.silenceCurrentAlarm) {
      cap.Plugins.CampusAlarm.silenceCurrentAlarm().catch(() => {});
    }
  } catch {}

  if (sirenInterval) {
    clearInterval(sirenInterval);
    sirenInterval = null;
  }
  if (vibrateInterval) {
    clearInterval(vibrateInterval);
    vibrateInterval = null;
  }
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    try {
      navigator.vibrate(0);
    } catch {}
  }
  if (buzzerAudioEl) {
    try {
      buzzerAudioEl.pause();
      buzzerAudioEl.currentTime = 0;
    } catch {}
  }
  try {
    if ('mediaSession' in navigator) {
      navigator.mediaSession.playbackState = 'none';
    }
  } catch {}
  if (wakeLockSentinel) {
    wakeLockSentinel.release().catch(() => {});
    wakeLockSentinel = null;
  }
  if (sirenOsc1) {
    try {
      sirenOsc1.stop();
      sirenOsc1.disconnect();
    } catch {}
    sirenOsc1 = null;
  }
  if (sirenOsc2) {
    try {
      sirenOsc2.stop();
      sirenOsc2.disconnect();
    } catch {}
    sirenOsc2 = null;
  }
  if (sirenGain) {
    try {
      sirenGain.disconnect();
    } catch {}
    sirenGain = null;
  }
}

/**
 * Play a single hardware buzzer pulse (ESP32 buzzer simulation)
 */
export function playHardwareBuzzerBeep(freq = 2400, durationMs = 250) {
  if (isAudioMuted) return;
  try {
    const ctx = getAudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'square';
    osc.frequency.setValueAtTime(freq, ctx.currentTime);

    gain.gain.setValueAtTime(0.18, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + durationMs / 1000);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start();
    osc.stop(ctx.currentTime + durationMs / 1000);
  } catch {
    // browser audio may be locked prior to user interaction
  }
}

/**
 * Toggle audio mute
 */
export function toggleAudioMute(): boolean {
  isAudioMuted = !isAudioMuted;
  if (isAudioMuted && isAudioActive) {
    stopEmergencySiren();
  }
  return isAudioMuted;
}

export function isMuted(): boolean {
  return isAudioMuted;
}

/**
 * Web Push / Desktop Notification Dispatcher
 */
export function triggerDesktopNotification(title: string, body: string, incidentId?: string) {
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    try {
      navigator.vibrate([400, 150, 400, 150, 400]);
    } catch {}
  }

  if (!('Notification' in window)) return;

  if (Notification.permission === 'granted') {
    const notifOptions: NotificationOptions & { vibrate?: number[]; renotify?: boolean; data?: { url: string } } = {
      body,
      icon: '/icons/security-icon-192.png',
      badge: '/icons/icon-192.png',
      vibrate: [500, 200, 500, 200, 500],
      tag: incidentId ? `campus-sos-${incidentId}` : 'emergency-alert',
      renotify: true,
      requireInteraction: true,
      data: { url: incidentId ? `/?sos=${encodeURIComponent(incidentId)}` : '/' }
    };

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.getRegistration().then(reg => {
        if (reg && 'showNotification' in reg) {
          reg.showNotification(title, notifOptions).catch(() => {});
          return;
        }
        try {
          const notif = new Notification(title, notifOptions);
          notif.onclick = () => {
            window.focus();
            notif.close();
          };
        } catch {}
      }).catch(() => {});
      return;
    }

    try {
      const notif = new Notification(title, notifOptions);
      notif.onclick = () => {
        window.focus();
        notif.close();
      };
    } catch (e) {
      console.warn('Desktop notification error:', e);
    }
  } else if (Notification.permission !== 'denied') {
    Notification.requestPermission();
  }
}

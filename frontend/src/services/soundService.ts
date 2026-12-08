/**
 * CampusShield Web Audio Synthesizer
 * Generates emergency sirens and hardware piezo buzzer sounds without external audio assets
 */

let audioCtx: AudioContext | null = null;
let sirenOsc1: OscillatorNode | null = null;
let sirenOsc2: OscillatorNode | null = null;
let sirenGain: GainNode | null = null;
let sirenInterval: any = null;
let isAudioActive = false;
let isAudioMuted = false;

function getAudioContext(): AudioContext {
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    audioCtx = new AudioContextClass();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
  return audioCtx;
}

/**
 * Unlocks/resumes the shared Web AudioContext on a user gesture so incoming alarms play cleanly.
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
}

/**
 * Start high-urgency emergency siren (alternating alarm tone)
 */
export function startEmergencySiren() {
  if (isAudioActive || isAudioMuted) return;

  try {
    const ctx = getAudioContext();
    const now = ctx.currentTime;

    sirenGain = ctx.createGain();
    sirenGain.gain.setValueAtTime(0.18, now);
    sirenGain.connect(ctx.destination);

    sirenOsc1 = ctx.createOscillator();
    sirenOsc1.type = 'sawtooth';
    sirenOsc1.frequency.setValueAtTime(800, now);
    sirenOsc1.connect(sirenGain);
    sirenOsc1.start();

    let high = true;
    sirenInterval = setInterval(() => {
      if (!sirenOsc1 || !audioCtx) return;
      const targetFreq = high ? 1200 : 750;
      sirenOsc1.frequency.exponentialRampToValueAtTime(targetFreq, audioCtx.currentTime + 0.25);
      high = !high;
    }, 350);

    isAudioActive = true;
  } catch (err) {
    console.warn('AudioContext failed to start:', err);
  }
}

/**
 * Stop active emergency siren
 */
export function stopEmergencySiren() {
  if (sirenInterval) {
    clearInterval(sirenInterval);
    sirenInterval = null;
  }
  if (sirenOsc1) {
    try {
      sirenOsc1.stop();
      sirenOsc1.disconnect();
    } catch (e) {}
    sirenOsc1 = null;
  }
  if (sirenOsc2) {
    try {
      sirenOsc2.stop();
      sirenOsc2.disconnect();
    } catch (e) {}
    sirenOsc2 = null;
  }
  if (sirenGain) {
    try {
      sirenGain.disconnect();
    } catch (e) {}
    sirenGain = null;
  }
  isAudioActive = false;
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

    gain.gain.setValueAtTime(0.12, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + durationMs / 1000);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start();
    osc.stop(ctx.currentTime + durationMs / 1000);
  } catch (err) {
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
    const notifOptions: any = {
      body,
      icon: '/icons/security-icon-192.png',
      badge: '/icons/icon-192.png',
      vibrate: [500, 200, 500, 200, 500],
      tag: incidentId || 'emergency-alert',
      renotify: true,
      requireInteraction: true,
      data: { url: '/' }
    };

    // Prefer Service Worker notification when available (works in background tabs & PWAs)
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

let audioContext: AudioContext | null = null;

function contextOrNull(): AudioContext | null {
  if (typeof window === 'undefined' || typeof AudioContext === 'undefined') {
    return null;
  }

  if (audioContext === null) {
    try {
      audioContext = new AudioContext();
    } catch {
      return null;
    }
  }

  if (audioContext.state === 'suspended') {
    void audioContext.resume();
  }

  return audioContext;
}

// Browsers keep an AudioContext suspended until a gesture in this document; the
// first click or key press unlocks it so a later poll can ring.
if (typeof document !== 'undefined') {
  const unlock = (): void => {
    contextOrNull();
  };
  document.addEventListener('pointerdown', unlock, { once: true, capture: true });
  document.addEventListener('keydown', unlock, { once: true, capture: true });
}

/**
 * Plays a short two-note chime for a newly arrived support message.
 *
 * Synthesised with the Web Audio API instead of shipping an audio file: the
 * only sound in the panel is this notification, and one oscillator pair keeps
 * it working offline and without a new asset. When the browser has not been
 * unlocked by a gesture yet the call is silently a no-op.
 */
export function playNotificationSound(): void {
  const context = contextOrNull();

  if (context === null) {
    return;
  }

  const start = context.currentTime;

  for (const [offset, frequency] of [
    [0, 880],
    [0.18, 1174.66],
  ] as const) {
    const oscillator = context.createOscillator();
    const gain = context.createGain();

    oscillator.type = 'sine';
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0.0001, start + offset);
    gain.gain.exponentialRampToValueAtTime(0.18, start + offset + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + offset + 0.16);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(start + offset);
    oscillator.stop(start + offset + 0.18);
  }
}

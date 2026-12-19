export const ALARM_SOUNDS = [
  { id: 'pulse', label: 'Pulse Beacon' },
  { id: 'chime', label: 'Chime Bell' },
  { id: 'siren', label: 'Cyber Siren' },
  { id: 'gong', label: 'Deep Gong' },
];

let audioCtx = null;
let loopTimer = null;

function getAudioContext() {
  if (!audioCtx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (Ctx) audioCtx = new Ctx();
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(ctx, freq, startOffset, duration, type = 'sine', gainPeak = 0.25) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ctx.currentTime + startOffset);

  gain.gain.setValueAtTime(0.001, ctx.currentTime + startOffset);
  gain.gain.exponentialRampToValueAtTime(
    gainPeak,
    ctx.currentTime + startOffset + 0.02
  );
  gain.gain.exponentialRampToValueAtTime(
    0.001,
    ctx.currentTime + startOffset + duration
  );

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(ctx.currentTime + startOffset);
  osc.stop(ctx.currentTime + startOffset + duration + 0.02);
}

export function playAlarmOnce(soundId = 'pulse') {
  const ctx = getAudioContext();
  if (!ctx) return;

  switch (soundId) {
    case 'chime':
      playTone(ctx, 587.33, 0, 0.25, 'triangle', 0.24);
      playTone(ctx, 880, 0.18, 0.35, 'triangle', 0.26);
      playTone(ctx, 1174.66, 0.38, 0.45, 'sine', 0.2);
      break;
    case 'siren':
      playTone(ctx, 660, 0, 0.18, 'sawtooth', 0.14);
      playTone(ctx, 920, 0.18, 0.18, 'sawtooth', 0.16);
      playTone(ctx, 660, 0.36, 0.18, 'sawtooth', 0.14);
      playTone(ctx, 920, 0.54, 0.22, 'sawtooth', 0.16);
      break;
    case 'gong':
      playTone(ctx, 196, 0, 0.9, 'sine', 0.32);
      playTone(ctx, 293.66, 0.04, 0.75, 'triangle', 0.18);
      break;
    case 'pulse':
    default:
      playTone(ctx, 880, 0, 0.12, 'square', 0.14);
      playTone(ctx, 880, 0.18, 0.12, 'square', 0.14);
      playTone(ctx, 1046.5, 0.36, 0.18, 'square', 0.16);
      break;
  }
}

export function startAlarmLoop(soundId = 'pulse') {
  stopAlarmLoop();
  playAlarmOnce(soundId);
  loopTimer = setInterval(() => {
    playAlarmOnce(soundId);
  }, 1600);
}

export function stopAlarmLoop() {
  if (loopTimer) {
    clearInterval(loopTimer);
    loopTimer = null;
  }
}

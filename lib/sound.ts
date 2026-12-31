// Each effect is a short pitch sweep with a soft attack and a decaying tail.
// Frequencies in Hz, duration in seconds. No samples or network requests.
const cues = {
  draw: [740, 410, 0.085],
  equip: [680, 1200, 0.115],
  deal: [160, 390, 0.22],
  land: [180, 76, 0.075],
  tip: [156, 42, 0.2],
  verdict: [430, 290, 0.1],
  hop: [340, 810, 0.21],
  unlock: [510, 1720, 0.33],
  sparkle: [1700, 650, 0.22],
  open: [410, 690, 0.095],
  meter: [410, 850, 0.14],
  tap: [670, 450, 0.045],
  close: [480, 260, 0.065],
  toggle: [480, 780, 0.06],
  start: [340, 700, 0.13],
  select: [430, 590, 0.055],
  move: [315, 120, 0.085],
  capture: [240, 65, 0.14],
  reply: [245, 105, 0.08],
  mistake: [195, 90, 0.21],
  hint: [710, 1110, 0.13],
  reveal: [870, 1460, 0.15],
  flip: [200, 465, 0.11],
  pass: [370, 170, 0.15],
  retry: [210, 400, 0.1],
  promote: [510, 1020, 0.16],
  solve: [465, 1395, 0.26],
  reward: [950, 1540, 0.18],
  travel: [310, 515, 0.09],
  step: [375, 290, 0.04],
} as const;

type Cue = keyof typeof cues;
// Double the amplitude of both layers (+6 dB) while keeping map ticks soft.
const boost = 2;
let enabled = false;
let context: AudioContext | undefined;

export function setSoundEnabled(value: boolean) {
  enabled = value;
  if (!enabled && context) {
    void context.close().catch(() => {});
    context = undefined;
  }
}

export function sound(cue: Cue) {
  if (!enabled || !window.AudioContext) return;
  try {
    const audio = (context ??= new AudioContext());
    if (audio.state === "suspended") void audio.resume().catch(() => {});
    const [from, to, duration] = cues[cue];
    const now = audio.currentTime;
    const tone = audio.createOscillator();
    const gain = audio.createGain();
    tone.type = from < 400 ? "triangle" : "sine";
    tone.frequency.setValueAtTime(from, now);
    tone.frequency.exponentialRampToValueAtTime(to, now + duration);
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(
      boost *
        (["step", "land", "meter", "sparkle"].includes(cue) ? 0.04 : 0.12),
      now + 0.004,
    );
    gain.gain.exponentialRampToValueAtTime(boost * 0.0001, now + duration);
    tone.connect(gain).connect(audio.destination);
    tone.start(now);
    tone.stop(now + duration);
    // Add a percussive transient to landings and a longer fizz to fireworks.
    if (["land", "capture", "tip", "sparkle", "deal"].includes(cue)) {
      const seconds = cue === "sparkle" ? 0.32 : cue === "deal" ? 0.14 : 0.038;
      const buffer = audio.createBuffer(
        1,
        Math.ceil(seconds * audio.sampleRate),
        audio.sampleRate,
      );
      const samples = buffer.getChannelData(0);
      let filtered = 0;
      for (let i = 0; i < samples.length; i++) {
        filtered = 0.72 * filtered + 0.28 * (Math.random() * 2 - 1);
        samples[i] = filtered * boost * 0.256 * (1 - i / samples.length) ** 3;
      }
      const noise = audio.createBufferSource();
      noise.buffer = buffer;
      noise.connect(audio.destination);
      noise.start(now);
    }
  } catch {
    // Browsers may disallow audio. The interaction must still complete.
  }
}

// Click covers keyboard, touch and mouse. Board and promotion moves are
// handled by the game, which also knows about drags, captures and mistakes.
export function soundForControl(target: EventTarget) {
  if (!(target instanceof Element)) return;
  const control = target.closest("button, summary, a");
  if (
    !control ||
    control.matches(":disabled, [data-square], .promotion button")
  )
    return;
  const cue = control.getAttribute("data-sound");
  sound(cue && Object.hasOwn(cues, cue) ? (cue as Cue) : "tap");
}

const greetingRoleNames = ["man", "woman", "child", "santa"];
let greetings;
let activeGreeting;

export async function loadGreetings() {
  try {
    const response = await fetch("voices.json?v=4");
    if (!response.ok) return;
    const files = await response.json();
    greetings = new Map(greetingRoleNames
      .filter((role) => files.includes(role))
      .map((role) => [role, new Audio(`voices/${role}.mp3`)]));
    for (const clip of greetings.values()) clip.preload = "auto";
  } catch { /* Animated greetings still work when audio is unavailable. */ }
}

export function stopGreeting() {
  activeGreeting?.pause();
  activeGreeting = undefined;
}

export function speakGreeting(role) {
  stopGreeting();
  const clip = greetings?.get(role);
  if (!clip) return;
  activeGreeting = clip;
  clip.currentTime = 0;
  clip.volume = .85;
  clip.play().catch(() => {});
}
let context;
export function enableWhistle() {
  const Context = window.AudioContext ?? window.webkitAudioContext;
  if (!Context) return;
  context ??= new Context();
  if (context.state === "suspended") context.resume().catch(() => {});
}

export function whistleTwice() {
  if (!context || context.state !== "running") return;
  const starts = [context.currentTime + .025, context.currentTime + .61];
  for (const [index, start] of starts.entries()) {
    const end = start + (index ? .42 : .34);
    const mix = context.createGain();
    mix.gain.setValueAtTime(.0001, start);
    mix.gain.exponentialRampToValueAtTime(.17, start + .045);
    mix.gain.setValueAtTime(.15, end - .10);
    mix.gain.exponentialRampToValueAtTime(.0001, end);
    mix.connect(context.destination);
    const tones = [[367,.30], [444,.35], [530,.24], [1059,.08]];
    for (const [frequency, level] of tones) {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      gain.gain.value = level;
      oscillator.frequency.setValueAtTime(frequency * .97, start);
      oscillator.frequency.linearRampToValueAtTime(frequency, start + .085);
      oscillator.frequency.linearRampToValueAtTime(frequency * .96, end);
      oscillator.connect(gain).connect(mix);
      oscillator.start(start);
      oscillator.stop(end + .015);
      if (frequency === tones.at(-1)[0]) oscillator.onended = () => mix.disconnect();
    }
  }
}


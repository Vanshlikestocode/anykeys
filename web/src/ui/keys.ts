/** Two rows of a computer keyboard laid out like a piano, 32 keys from C. By position, so any keyboard language works. */
const LOWER = ["KeyZ", "KeyS", "KeyX", "KeyD", "KeyC", "KeyV", "KeyG", "KeyB", "KeyH", "KeyN", "KeyJ", "KeyM", "Comma", "KeyL", "Period"];
const UPPER = ["KeyQ", "Digit2", "KeyW", "Digit3", "KeyE", "KeyR", "Digit5", "KeyT", "Digit6", "KeyY", "Digit7", "KeyU", "KeyI", "Digit9", "KeyO", "Digit0", "KeyP"];
export function keyFor(code: string, octave: number): number | null {
  let i = LOWER.indexOf(code); if (i < 0) { i = UPPER.indexOf(code); if (i < 0) return null; i += 12; }
  const m = 48 + octave * 12 + i; return m >= 21 && m <= 108 ? m : null;
}

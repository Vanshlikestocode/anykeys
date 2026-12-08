import type { Mood } from "./player";
// Seeds are our own short progressions, not taken from any piece.
const MAJOR = [0, 2, 4, 5, 7, 9, 11], MINOR = [0, 2, 3, 5, 7, 8, 10];
const tr = (pcs: number[], k: number) => pcs.map((p) => (p + k) % 12);
const up = (s: number[][], k: number) => s.map((c) => c.map((n) => n + k));
const A = [[67, 60, 52, 48], [64], [69, 60, 53], [67], [65, 59, 55, 43], [62], [64, 60, 55, 48], [67], [72, 64, 57, 45], [71], [69, 60, 53, 41], [67], [65, 59, 50, 43], [64, 60, 55, 48]];
const B = [[72, 63, 55, 48], [70], [68, 60, 53], [67], [65, 60, 56, 41], [67], [63, 58, 55, 51], [65], [67, 59, 55, 43], [68], [67, 60, 51, 48], [62], [63, 60, 55, 48]];
export const MOODS: Mood[] = [
  { id: "first-light", name: "First light", line: "Barely awake. Leave gaps.", seed: up(A, -5), home: tr(MAJOR, 7), pull: 1.6, low: 52, high: 84, gap: 0.55, temp: 0.6 },
  { id: "long-shadow", name: "Long shadow", line: "Slow hands. Low notes.", seed: up(B, -3), home: tr(MINOR, 9), pull: 1.5, low: 45, high: 79, gap: 0.6, temp: 0.6 },
  { id: "run-home", name: "Run home", line: "Quick and light. Don't stop.", seed: up(A, 2), home: tr(MAJOR, 2), pull: 1.6, low: 55, high: 89, gap: 0.24, temp: 0.6 },
  { id: "before-rain", name: "Before rain", line: "Something is coming. Press harder.", seed: up(B, 2), home: tr(MINOR, 2), pull: 1.4, low: 48, high: 82, gap: 0.36, temp: 0.65 },
  { id: "far-window", name: "Far window", line: "As if from another room.", seed: up(A, -2), home: tr(MAJOR, 10), pull: 1.6, low: 55, high: 86, gap: 0.5, temp: 0.6 },
  { id: "small-hours", name: "Small hours", line: "Nobody is listening. Wander.", seed: up(B, 4), home: tr(MINOR, 4), pull: 1.2, low: 48, high: 81, gap: 0.7, temp: 0.7 },
  { id: "good-news", name: "Good news", line: "Reach up. Let it ring.", seed: up(A, 5), home: tr(MAJOR, 5), pull: 1.6, low: 53, high: 88, gap: 0.32, temp: 0.6 },
];
/** Same mood for everyone on the same UTC date, no repeats within a week. */
export function moodOf(day: Date): Mood {
  const n = Math.floor(Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate()) / 864e5);
  return MOODS[(n * 3) % MOODS.length];
}

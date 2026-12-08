"use client";
import { useEffect, useState } from "react";
import { Piano } from "@/engine/audio"; import { Net } from "@/engine/net"; import { Player, moveFrom } from "@/engine/player"; import { MOODS } from "@/engine/moods";
// Stage 1 delay test: key event time -> note scheduled, plus the output delay the browser reports.
export default function Lab() {
  const [s, set] = useState("tap to start");
  useEffect(() => {
    let piano: Piano | null = null, pl: Player | null = null, lastK = 3, lastT = 0; const rows: number[] = [], think: number[] = [];
    const start = async () => { if (piano) return; piano = new Piano(); piano.out.gain.value = 0; /* always silent */ await piano.ctx.resume(); const n = new Net(await (await fetch("/model.bin")).arrayBuffer()); pl = new Player(n, MOODS[0]); for (let i = 0; i < 80; i++) pl.press(1, 0.2, 0.5, 0.5); pl.setMood(MOODS[0]); await piano.load("/piano", () => {}); set("ready"); };
    const key = (e: KeyboardEvent) => {
      const k = "asdfjkl;".indexOf(e.key); if (k < 0 || !pl || !piano) return;
      const a = performance.now(), notes = pl.press(moveFrom(k - lastK), (a - lastT) / 1000, 0.5, k / 7); lastK = k; lastT = a;
      const b = performance.now(); for (const n of notes) piano.note(n, 0.5); const c = performance.now();
      think.push(b - a); rows.push(c - e.timeStamp + piano.delay * 1000);
      (window as unknown as Record<string, unknown>).lab = { rows, think, base: piano.ctx.baseLatency * 1000, out: piano.ctx.outputLatency * 1000, stats: () => { const c = piano!.ctx as unknown as Record<string, { toJSON?: () => unknown }>; return c.playbackStats?.toJSON?.() ?? c.playoutStats?.toJSON?.() ?? null; } };
    };
    window.addEventListener("pointerdown", start); window.addEventListener("keydown", key);
    return () => { window.removeEventListener("pointerdown", start); window.removeEventListener("keydown", key); };
  }, []);
  return <main>{s}</main>;
}

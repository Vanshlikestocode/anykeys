"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Instrument, type Heard } from "@/engine/instrument"; import { moodOf } from "@/engine/moods"; import type { Field } from "@/scene/field";
export const HOME = "asdfjkl;";
export type Status = "idle" | "tuning" | "ready" | "failed" | "answering" | "replaying";
/** One instrument and one field, joined. Story and play pages share it. */
export function usePlay(free: boolean) {
  const box = useRef<HTMLDivElement>(null), field = useRef<Field | null>(null), inst = useRef<Instrument | null>(null), one = useRef(false);
  const [status, setStatus] = useState<Status>("idle"), [live, setLive] = useState(false), [volume, setVol] = useState(80), [muted, setMuted] = useState(false), [duet, setDuetState] = useState(true), [last, setLast] = useState<{ n: number; ms: number; notes: number[]; who: string } | null>(null), [held, setHeld] = useState("");
  const onOdds = useRef<(o: Float32Array) => void>(() => {}), count = useRef(0);
  useEffect(() => {
    const el = box.current!; let gone = false;
    const I = (inst.current = new Instrument(moodOf(new Date()), { state: setStatus, heard: (h: Heard) => {
      h.notes.forEach((n, i) => field.current?.strike(n, h.force * (i ? 0.7 : 1), h.who, i === 0)); if (I.player && h.who !== "plain") onOdds.current(I.player.odds);
      setLast({ n: ++count.current, ms: I.thought, notes: h.notes, who: h.who }); } }));
    (window as unknown as Record<string, unknown>).play = { inst: I, get field() { return field.current; } };
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const idle = window.setTimeout(() => { void import("@/scene/field").then(({ Field }) => { if (gone) return; try { field.current = new Field(el, { lite: innerWidth < 700 || matchMedia("(pointer: coarse)").matches, still }); setLive(true); } catch (e) { console.warn("No 3D here; the instrument still plays.", e); } }); I.wake().catch(() => {}); }, 30);
    // pointer: press, or sweep across the stems
    const zone = new Map<number, number>(), at = (e: PointerEvent) => ({ x: e.clientX / innerWidth, y: e.clientY / innerHeight });
    const place = (x: number) => { const m = field.current?.midiAt(x) ?? 36 + x * 56, d = moodOf(new Date()); return Math.max(0, Math.min(0.999, (m - d.low) / (d.high - d.low))); };
    const hit = (x: number, y: number) => I.press(one.current ? null : place(x), 0.3 + 0.6 * Math.max(0, Math.min(1, y)));
    const down = (e: PointerEvent) => { if (e.button) return; const p = at(e); zone.set(e.pointerId, Math.floor(p.x * 14)); field.current?.point(p.x, p.y, true); if (e.pointerType !== "touch" || free) hit(p.x, p.y); if (e.pointerType !== "touch") el.setPointerCapture(e.pointerId); };
    const move = (e: PointerEvent) => { const p = at(e); field.current?.point(p.x, p.y, true); const z = zone.get(e.pointerId), n = Math.floor(p.x * 14); if (z === undefined || z === n || one.current) return; zone.set(e.pointerId, n); hit(p.x, p.y); };
    const up = (e: PointerEvent) => { const p = at(e); if (e.type === "pointerup" && e.pointerType === "touch" && !free && zone.get(e.pointerId) === Math.floor(p.x * 14)) hit(p.x, p.y); zone.delete(e.pointerId); if (e.pointerType === "touch") field.current?.point(p.x, p.y, false); };
    const glide = (e: PointerEvent) => { if (e.pointerType === "mouse") field.current?.point(e.clientX / innerWidth, e.clientY / innerHeight, true); };
    const key = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement; if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || t.closest("input,textarea,select,[contenteditable],[role=slider]")) return;
      if (e.code === "Space" && !t.closest("button,a,summary,audio") && (free || one.current)) { e.preventDefault(); I.press(null, e.shiftKey ? 0.95 : 0.55); return; }
      const k = HOME.indexOf(e.key.toLowerCase() === ":" ? ";" : e.key.toLowerCase()); if (k < 0) return; setHeld(HOME[k]); const x = (k + 0.5) / 8; field.current?.point(x, 0.4, true);
      I.press(one.current ? null : (k + 0.5) / 8, e.shiftKey ? 0.95 : 0.55);
    };
    const lift = () => setHeld(""), allow = () => { const c = I.piano?.ctx; if (c?.state === "suspended") void c.resume(); }; // touch only counts as a gesture when the finger lifts
    el.addEventListener("pointerdown", down); el.addEventListener("pointermove", move); el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up); window.addEventListener("pointermove", glide, { passive: true }); window.addEventListener("keydown", key); window.addEventListener("keyup", lift); window.addEventListener("pointerup", allow);
    return () => { gone = true; clearTimeout(idle); window.removeEventListener("pointerup", allow); window.removeEventListener("pointermove", glide); window.removeEventListener("keydown", key); window.removeEventListener("keyup", lift); el.removeEventListener("pointerdown", down); el.removeEventListener("pointermove", move); el.removeEventListener("pointerup", up); el.removeEventListener("pointercancel", up); field.current?.close(); field.current = null; I.close(); };
  }, [free]);
  useEffect(() => { inst.current?.volume(muted ? 0 : volume / 100); }, [volume, muted]);
  const setDuet = useCallback((d: boolean) => { if (inst.current) inst.current.duet = d; setDuetState(d); }, []);
  return { box, field, inst, one, onOdds, status, live, volume, setVol, muted, setMuted, duet, setDuet, last, held };
}

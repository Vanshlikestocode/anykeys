"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Instrument, type Heard } from "@/engine/instrument"; import { moodOf } from "@/engine/moods"; import type { Grand } from "@/scene/grand"; import { keyFor } from "./keys";
export type Status = "idle" | "tuning" | "ready" | "failed" | "answering" | "replaying";
/** One instrument and one piano, joined. Story and play pages share it. */
export function usePlay(stage: boolean) {
  const box = useRef<HTMLDivElement>(null), piano = useRef<Grand | null>(null), inst = useRef<Instrument | null>(null), one = useRef(false), keysOn = useRef(true), octave = useRef(0), centre = useRef(64);
  const [status, setStatus] = useState<Status>("idle"), [live, setLive] = useState(false), [calm, setCalm] = useState(false), [played, setPlayed] = useState(false), [typing, setTypingState] = useState(true), [volume, setVol] = useState(80), [muted, setMuted] = useState(false), [duet, setDuetState] = useState(true), [help, setHelpState] = useState(true), [last, setLast] = useState<{ n: number; ms: number; notes: number[]; who: string } | null>(null);
  const onOdds = useRef<(o: Float32Array) => void>(() => {}), count = useRef(0);
  /** An octave along the piano: what the computer keys reach, and what a phone shows. */
  const slide = useCallback((d: number) => { octave.current = Math.max(-3, Math.min(3, octave.current + d)); centre.current = Math.max(28, Math.min(101, centre.current + d * 12)); piano.current?.centre(centre.current); }, []);
  useEffect(() => {
    const el = box.current!; let gone = false;
    const I = (inst.current = new Instrument(moodOf(new Date()), { state: setStatus, heard: (h: Heard) => {
      h.notes.forEach((n, i) => piano.current?.strike(n, h.force * (i ? 0.7 : 1), h.who, i === 0)); if (I.player && h.who !== "plain") onOdds.current(I.player.odds);
      if (h.who === "you") setPlayed(true);
      setLast({ n: ++count.current, ms: I.thought, notes: h.notes, who: h.who }); } }));
    (window as unknown as Record<string, unknown>).play = { inst: I, get field() { return piano.current; } };
    const q = new URLSearchParams(location.search), still = matchMedia("(prefers-reduced-motion: reduce)").matches; setCalm(still);
    const idle = window.setTimeout(() => { void import("@/scene/grand").then(({ Grand }) => { let lost = 0; const make = () => { if (gone) return; try { piano.current = new Grand(el, { onLost: () => { if (gone) return; piano.current?.close(); piano.current = null; setLive(false); if (++lost < 4) window.setTimeout(make, 500); }, lite: innerWidth < 700 || matchMedia("(pointer: coarse)").matches, still, stage, look: q.get("look") ?? undefined }); piano.current.centre(centre.current); setLive(true); } catch (e) { console.warn("No 3D here; the instrument still plays.", e); } }; make(); }, () => {}); I.wake().catch(() => {}); }, 30);
    const at = (e: PointerEvent): [number, number] => [e.clientX / innerWidth, e.clientY / innerHeight], keyAt = (x: number, y: number) => piano.current?.keyAt(x, y) ?? 21 + Math.round(x * 87), on = new Map<number, number>(), slid = new Set<number>();
    const hit = (k: number, y: number) => I.press(one.current ? null : k, 0.35 + 0.5 * Math.max(0, Math.min(1, y)));
    const down = (e: PointerEvent) => { if (e.button) return; const [x, y] = at(e), k = keyAt(x, y); on.set(e.pointerId, k); piano.current?.point(x, y, true); if (e.pointerType !== "touch" || stage) hit(k, y); if (e.pointerType !== "touch") el.setPointerCapture(e.pointerId); };
    const move = (e: PointerEvent) => { const was = on.get(e.pointerId); if (was === undefined || one.current) return; if (!e.buttons) { on.delete(e.pointerId); return; } const [x, y] = at(e), k = keyAt(x, y); if (k === was) return; on.set(e.pointerId, k); slid.add(e.pointerId); hit(k, y); };
    const up = (e: PointerEvent) => { const [x, y] = at(e); if (e.type === "pointerup" && e.pointerType === "touch" && !stage && on.has(e.pointerId) && !slid.has(e.pointerId)) hit(keyAt(x, y), y); on.delete(e.pointerId); slid.delete(e.pointerId); if (e.pointerType === "touch") piano.current?.point(x, y, false); };
    const glide = (e: PointerEvent) => { if (e.pointerType === "mouse") piano.current?.point(...at(e), e.target === el || el.contains(e.target as Node)); };
    const key = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement; if (!keysOn.current || (!stage && innerWidth < 700) || e.repeat || e.metaKey || e.ctrlKey || e.altKey || t.closest("input,textarea,select,[contenteditable],dialog,[role=slider]")) return;
      if (e.code === "Space" && !t.closest("button,a,summary,audio") && (stage || one.current)) { e.preventDefault(); I.press(null, e.shiftKey ? 0.95 : 0.55); return; }
      if (e.code === "ArrowLeft" || e.code === "ArrowRight") { e.preventDefault(); slide(e.code === "ArrowLeft" ? -1 : 1); return; }
      const m = keyFor(e.code, octave.current); if (m !== null) I.press(one.current ? null : m, e.shiftKey ? 0.95 : 0.55);
    };
    const allow = () => { const c = I.piano?.ctx; if (c && c.state !== "running" && c.state !== "closed") void c.resume(); }; // touch only counts as a gesture when the finger lifts
    el.addEventListener("pointerdown", down); el.addEventListener("pointermove", move); el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up); window.addEventListener("pointermove", glide, { passive: true }); window.addEventListener("keydown", key); window.addEventListener("pointerup", allow);
    return () => { gone = true; clearTimeout(idle); window.removeEventListener("pointerup", allow); window.removeEventListener("pointermove", glide); window.removeEventListener("keydown", key); el.removeEventListener("pointerdown", down); el.removeEventListener("pointermove", move); el.removeEventListener("pointerup", up); el.removeEventListener("pointercancel", up); piano.current?.close(); piano.current = null; I.close(); };
  }, [stage, slide]);
  useEffect(() => { if (piano.current) piano.current.turnGoal = status === "answering" ? 1 : 0; }, [status, live]);
  useEffect(() => { piano.current?.setStill(calm); }, [calm, live]);
  useEffect(() => { inst.current?.volume(muted ? 0 : volume / 100); }, [volume, muted]);
  const setDuet = useCallback((d: boolean) => { if (inst.current) { inst.current.duet = d; if (!d) inst.current.stopOthers(); } setDuetState(d); }, []), setHelp = useCallback((d: boolean) => { if (inst.current) { inst.current.help = d; if (!d) inst.current.stopOthers(); } setHelpState(d); }, []);
  const setTyping = useCallback((d: boolean) => { keysOn.current = d; setTypingState(d); }, []);
  return { calm, setCalm, played, typing, setTyping, box, piano, inst, one, onOdds, status, live, volume, setVol, muted, setMuted, duet, setDuet, help, setHelp, slide, last };
}

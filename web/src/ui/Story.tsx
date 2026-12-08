"use client";
import { animate, stagger } from "animejs"; import Link from "next/link"; import { useEffect, useRef, useState } from "react"; import { moodOf } from "@/engine/moods"; import VariableProximity from "./reactbits/VariableProximity"; import { Sound } from "./Sound"; import { usePlay } from "./usePlay";
const NOTE = ["C", "C sharp", "D", "E flat", "E", "F", "F sharp", "G", "A flat", "A", "B flat", "B"];
// data/proof.json: 117 unseen Beethoven and Schubert recordings, 215,186 presses
const PROOF = [{ name: "This AI", v: 70.0, note: "It chose the exact note the pianist played 70.0% of the time, from the same up-or-down hints." }, { name: "Careful rules", v: 53.4, note: "Music rules counted from the same training pieces: 53.4%." }, { name: "Snap to scale", v: 48.7, note: "What most easy-play apps do, keeping you inside a scale: 48.7%." }];
export default function Story() {
  const p = usePlay(false), [scene, setScene] = useState(0), sceneRef = useRef(0), [pick, setPick] = useState(0), [mood, setMood] = useState<ReturnType<typeof moodOf> | null>(null), odds = useRef<Float32Array | null>(null), bars = useRef<HTMLDivElement>(null);
  const { piano: field, one, onOdds, inst, live } = p;
  useEffect(() => { setMood(moodOf(new Date())); }, []);
  useEffect(() => {
    const show = () => { const s = sceneRef.current, f = field.current; if (!f) return; if (s === 1) { const o = odds.current; f.levels(o ? Array.from(o, (v) => Math.min(1, Math.pow(v, 0.4))) : null); } else f.levels(null); one.current = s === 3; };
    onOdds.current = (o) => { odds.current = o; if (sceneRef.current === 1) show(); };
    if (inst.current?.player && !odds.current) { const pl = inst.current.player; pl.press(1, 0.5, 0.5, 0.5); odds.current = pl.odds.slice(); }
    const scroll = () => { const els = document.querySelectorAll<HTMLElement>(".scene"), y = scrollY; let prog = 0; els.forEach((e, i) => { const n = els[i + 1]; const a = e.offsetTop; if (y >= a) { const len = (n ? n.offsetTop : document.body.scrollHeight) - a, hold = 0.35; prog = i + Math.max(0, Math.min(1, ((y - a) / len - hold) / (1 - hold))); } }); if (field.current) field.current.progress = Math.min(els.length - 1, prog); const s = Math.min(els.length - 1, Math.round(prog)); if (s !== sceneRef.current) { sceneRef.current = s; setScene(s); show(); } };
    const late = setInterval(() => { if (inst.current?.player && !odds.current) { const pl = inst.current.player; pl.press(1, 0.5, 0.5, 0.5); odds.current = pl.odds.slice(); show(); } }, 800);
    addEventListener("scroll", scroll, { passive: true }); scroll(); show(); return () => { clearInterval(late); removeEventListener("scroll", scroll); };
  }, [field, one, onOdds, inst, live]);
  useEffect(() => { if (scene === 4 && bars.current && !matchMedia("(prefers-reduced-motion: reduce)").matches) animate(bars.current.children, { scaleY: [0.05, 1], duration: 900, delay: stagger(120), ease: "outElastic(1, .7)" }); }, [scene]);
  // a silent breath of wind until someone plays
  useEffect(() => { if (p.last || !live || p.calm) return; const t = setInterval(() => field.current?.strike(50 + Math.floor(Math.random() * 30), 0.3, "you", true, false), 2600); return () => clearInterval(t); }, [p.last, p.calm, live, field]);
  const L = p.last;
  return <>
    <div ref={p.box} className={`field${live ? " live" : ""}`} aria-hidden="true" />
    <header className="top"><Link href="/" className="name">Anykeys</Link><div className="set"><Sound p={p} /><Link href="/play" className="btn hot">Play now</Link></div></header>
    <p className="chip early" role="status">{p.status === "tuning" ? "Warming up the piano..." : p.status === "failed" ? "The piano didn't load. Check your connection and play again." : ""}</p>
    <main className="story" data-scene={scene}>
      <section className="scene"><div className="pin hero"><h1 className="loud say"><VariableProximity label="Anybody can play this." fromFontVariationSettings="'wght' 620" toFontVariationSettings="'wght' 900" radius={240} falloff="gaussian" style={{ fontFamily: "inherit" }} /></h1>
        <div className="card plaque"><p><b>{L?.who === "you" ? "That's you playing." : "Press any key."}</b> {L ? "Play a few notes, then pause. It answers." : <>A small AI helps you land on the right note.</>}</p><p className="desk small">88 keys. Or type: <kbd>Z</kbd> to <kbd>M</kbd> and <kbd>Q</kbd> to <kbd>P</kbd>. Arrows change octave. <button className="link" onClick={() => p.setTyping(!p.typing)}>Typing plays: {p.typing ? "on" : "off"}</button></p><Link href="/play" className="btn hot phone">Play the full piano</Link><p className="small"><button className="link" onClick={() => p.setCalm(!p.calm)}>Motion: {p.calm ? "off" : "on"}</button></p></div></div></section>
      <section className="scene"><div className="pin"><h2 className="loud say mid">You aim. It finds the note.</h2>
        <div className="card right plaque"><p>Taller lights are notes it thinks fit best. Play, and watch it change its mind.</p><p className="read" aria-live="off">{L && L.who === "you" ? <>It chose <b>{NOTE[L.notes[0] % 12]}</b> in <b>{L.ms.toFixed(1)} ms</b>.</> : <>It weighs all 88 notes on every press.</>}</p><div className="set"><button className="btn" onClick={() => inst.current?.press(50, 0.5)}>Go low</button><button className="btn" onClick={() => inst.current?.press(74, 0.5)}>Go high</button></div></div></div></section>
      <section className="scene"><div className="pin"><h2 className="loud say mid">Stop, and it answers you.</h2><div className="card plaque"><p>It borrows your rhythm and plays something new back. Interrupt whenever you like.</p><div className="set"><button className="btn hot" onClick={() => { void inst.current?.lead().catch(() => {}); }}>{p.status === "answering" ? "It's playing..." : "Let it start"}</button></div></div></div></section>
      <section className="scene"><div className="pin"><h2 className="loud say mid">One button is enough.</h2><button className="big" onClick={() => inst.current?.press(null, 0.6)}>Press</button><div className="card plaque"><p>One finger, one switch, one key. You give it the moment; it finds the tune. Always free.</p></div></div></section>
      <section className="scene"><div className="pin"><h2 className="loud say mid">How often does it find the pianist&apos;s note?</h2>
        <div className="proof"><div className="bars" ref={bars}>{PROOF.map((x, i) => <button key={x.name} className="bar" aria-pressed={pick === i} style={{ height: `${x.v}%` }} onPointerEnter={() => setPick(i)} onFocus={() => setPick(i)} onClick={() => setPick(i)}><b>{x.v.toFixed(0)}%</b><span>{x.name}</span></button>)}</div>
        <div className="card right"><p aria-live="polite">{PROOF[pick].note}</p><div className="set"><button className="btn" disabled={!p.played} onClick={() => inst.current?.plain()}>{p.played ? "Hear your taps without the AI" : "Play first, then compare"}</button></div>
          <p className="small">It missed one target: in 9 of 300 test runs (3.0%) it played a long passage from its training music, all public domain. Our limit was 2%.</p>
          <details><summary>How we tested, and where it falls short</summary><ul><li>215,186 notes in 117 real Beethoven and Schubert recordings. It never trained on either composer.</li><li>It follows your hand&apos;s rise and fall far more than your rhythm.</li><li>No outside listener has judged how it sounds yet.</li><li>These scores test the AI alone. On this piano it is also held within three keys of the one you press, which we have not scored.</li></ul></details></div></div></div></section>
      <section className="scene"><div className="pin"><h2 className="loud say mid">{p.played ? "Those lights are your notes." : "The notes you play hang up there."}</h2>
        <div className="card"><p>{mood ? <><b>Today&apos;s mood: {mood.name}.</b> {mood.line} Tomorrow brings a new one.</> : "A new mood every day."}</p><div className="set"><Link href="/play" className="btn hot">Play today&apos;s mood</Link></div><p className="small">Free: playing, duet, one button and saving. Plus, planned at $4 a month: past moods, more instruments, MIDI files.</p><p className="small">Your playing stays on this device. No microphone, no camera. Piano samples: Salamander Grand by Alexander Holm, CC BY 3.0. Trained on PDMX and MusicNet, CC BY 4.0.</p></div></div></section>
    </main>
  </>;
}

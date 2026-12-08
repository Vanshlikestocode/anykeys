"use client";
import Link from "next/link"; import { useEffect, useRef, useState } from "react"; import { moodOf, MOODS } from "@/engine/moods"; import { Sound } from "./Sound"; import { usePlay } from "./usePlay";
const LIMIT = 60;
export default function Play() {
  const p = usePlay(true), [mood, setMood] = useState<(typeof MOODS)[number] | null>(null), [single, setSingle] = useState(false), [rec, setRec] = useState(-1), [take, setTake] = useState<{ url: string; file: File } | null>(null), [note, setNote] = useState(""), tick = useRef(0);
  const { inst, one, box } = p;
  useEffect(() => { setMood(moodOf(new Date())); return () => clearInterval(tick.current); }, []);
  useEffect(() => { box.current?.classList.add("free"); }, [box]);
  useEffect(() => () => { if (take) URL.revokeObjectURL(take.url); }, [take]);
  const stop = () => { clearInterval(tick.current); setRec(-1); inst.current?.stopRecord(); };
  const record = async () => {
    if (rec >= 0) return stop();
    const I = inst.current!; if (!I.canRecord) return setNote("This browser can't record. Playing still works."); setNote("");
    try { await I.start(); const done = I.record(); setTake(null); setRec(0); const t0 = Date.now(); tick.current = window.setInterval(() => { const s = (Date.now() - t0) / 1000; if (s >= LIMIT) stop(); else setRec(s); }, 200);
      const blob = await done; if (blob.size) { const file = new File([blob], `easy-instrument-${new Date().toISOString().slice(0, 10)}.${blob.type.includes("mp4") ? "m4a" : "webm"}`, { type: blob.type }); setTake({ url: URL.createObjectURL(blob), file }); }
    } catch { clearInterval(tick.current); setRec(-1); setNote("Recording didn't start. Try again."); }
  };
  const share = async () => { try { await navigator.share({ files: [take!.file], title: "Something I played" }); } catch (e) { if ((e as Error).name !== "AbortError") setNote("Sharing didn't work here. Save the file instead."); } };
  const chip = note || (p.status === "tuning" ? "Warming up the piano..." : p.status === "failed" ? "The piano didn't load. Tap to try again." : p.status === "answering" ? "Its turn. Play to interrupt." : p.status === "replaying" ? "The keys you pressed, without help" : !p.last ? (single ? "Press space, or tap anywhere" : "Press any of the 88 keys") : "");
  return <>
    <div ref={p.box} className={`field${p.live ? " live" : ""}`} aria-hidden="true" />
    <header className="top"><Link href="/" className="name">Easy Instrument</Link><Sound p={p} /></header>
    <main><div className="mood"><h1 className="loud">{mood?.name ?? " "}</h1><p>{mood?.line ?? " "}</p></div><p className="chip" role="status">{chip}</p>
      {take && <div className="take" role="group" aria-label="Your recording"><b>Yours to keep</b><audio controls src={take.url} /><div className="set"><a className="btn hot" href={take.url} download={take.file.name}>Save</a>{typeof navigator !== "undefined" && navigator.canShare?.({ files: [take.file] }) && <button className="btn" onClick={share}>Share</button>}<button className="btn" onClick={() => setTake(null)}>Discard</button></div></div>}
      <div className="slide"><button className="btn round" aria-label="Lower notes" onClick={() => p.slide(-1)}>&#8592;</button><button className="btn round" aria-label="Higher notes" onClick={() => p.slide(1)}>&#8594;</button></div>
      <div className="dock"><div className="set"><button className="btn hot" aria-pressed={undefined} onClick={record}><span className="ring" style={{ ["--p" as string]: rec < 0 ? 100 : (rec / LIMIT) * 100 }} />{rec < 0 ? "Record" : `Stop at ${Math.floor(rec)}s`}</button><button className="btn" aria-pressed={p.help} onClick={() => p.setHelp(!p.help)}>AI help</button><button className="btn" disabled={!p.help} aria-pressed={p.duet && p.help} onClick={() => p.setDuet(!p.duet)}>Duet</button><button className="btn" aria-pressed={single} onClick={() => { one.current = !single; setSingle(!single); }}>One button</button><button className="btn" disabled={!p.last} onClick={() => inst.current?.plain()}>Replay without help</button></div></div>
    </main>
  </>;
}

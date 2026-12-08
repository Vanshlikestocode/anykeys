"use client";
import Link from "next/link"; import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react"; import { moodOf, MOODS } from "@/engine/moods"; import { drop, fileName, keep, list, MAX, type Take } from "./shelf"; import { Sound } from "./Sound"; import { usePlay } from "./usePlay";
import { SITE } from "@/site";
const LIMIT = 60;
function Row({ t, onDrop, onNote }: { t: Take; onDrop: () => void; onNote: (s: string) => void }) {
  const [url, setUrl] = useState(""), [sure, setSure] = useState(false), file = new File([t.blob], fileName(t), { type: t.blob.type });
  useLayoutEffect(() => { const u = URL.createObjectURL(t.blob); setUrl(u); return () => URL.revokeObjectURL(u); }, [t.blob]);
  const share = async () => { try { await navigator.share({ files: [file], title: "Something I played on Anykeys", text: `I played this on Anykeys: ${SITE}` }); } catch (e) { if ((e as Error).name !== "AbortError") onNote("Sharing didn't work here. Save the file instead."); } };
  const when = new Date(t.id).toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  return <li><p><b>{t.mood}</b>, {when}</p>{url && <audio controls src={url} aria-label={`${t.mood}, ${when}`} />}<div className="set">{url && <a className="btn hot" href={url} download={file.name}>Save file</a>}{navigator.canShare?.({ files: [file] }) && <button className="btn" onClick={share}>Share</button>}<button className="btn" onClick={() => (sure ? onDrop() : setSure(true))} onBlur={() => setSure(false)}>{sure ? "Delete for good?" : "Delete"}</button></div></li>;
}
export default function Play() {
  const p = usePlay(true), [mood, setMood] = useState<(typeof MOODS)[number] | null>(null), [single, setSingle] = useState(false), [rec, setRec] = useState(-1), [takes, setTakes] = useState<Take[]>([]), [loose, setLoose] = useState<Take[]>([]), [shelf, setShelf] = useState(false), [note, setNote] = useState(""), tick = useRef(0), busy = useRef(false), press = useRef<HTMLButtonElement>(null), dialog = useRef<HTMLDialogElement>(null);
  const { inst, one } = p;
  const refresh = useCallback(() => list().then(setTakes, () => {}), []);
  useEffect(() => { setMood(moodOf(new Date())); void refresh(); return () => clearInterval(tick.current); }, [refresh]);
  useEffect(() => { const d = dialog.current; if (shelf && !d?.open) d?.showModal(); if (!shelf && d?.open) d.close(); }, [shelf]);
  useEffect(() => { if (single) press.current?.focus(); }, [single]);
  const mine = p.last?.who === "you" ? p.last.n : 0; useEffect(() => { if (mine) setNote(""); }, [mine]);
  useEffect(() => { const hide = () => { if (document.hidden) inst.current?.stopRecord(); }; document.addEventListener("visibilitychange", hide); return () => document.removeEventListener("visibilitychange", hide); }, [inst]); // a phone may drop a hidden page, so keep what there is
  const stop = () => { clearInterval(tick.current); setRec(-1); inst.current?.stopRecord(); };
  const record = async () => {
    if (rec >= 0) return stop();
    const I = inst.current!; if (busy.current) return; if (!I.canRecord) return setNote("This browser can't record. Playing still works."); if (takes.length >= MAX) return setNote("You have 20 recordings. Delete one first."); setNote("");
    busy.current = true; try { await I.start(); if (I.closed) return; void navigator.storage?.persist?.().catch(() => {}); const done = I.record(); setRec(0); const t0 = Date.now(); tick.current = window.setInterval(() => { const s = (Date.now() - t0) / 1000; if (s >= LIMIT) stop(); else setRec(s); }, 200);
      const blob = await done; clearInterval(tick.current); setRec(-1); if (!blob.size) return setNote("Nothing was recorded. Try again.");
      const t = { id: t0, mood: mood?.name ?? "Untitled", blob };
      try { await keep(t); await refresh(); } catch (e) { setLoose((l) => [t, ...l]); setNote((e as Error).message === "full" ? "Your shelf is full. Save this one as a file, or delete another." : "This browser won't keep it. Save it as a file before you leave."); }
      setShelf(true);
    } catch (e) { console.warn("Recording failed", e); clearInterval(tick.current); setRec(-1); setNote("Recording didn't start. Try again."); } finally { busy.current = false; }
  };
  const all = [...loose, ...takes];
  const chip = note || (p.status === "tuning" ? "Warming up the piano..." : p.status === "failed" ? "The piano didn't load. Press a key to try again." : p.status === "answering" ? "Its turn. Play to interrupt." : p.status === "replaying" ? single ? "Your timing, without help" : "The keys you pressed, without help" : !p.last ? (single ? "Press space, or tap anywhere" : "Press any of the 88 keys") : "");
  return <>
    <div ref={p.box} className={`field free${p.live ? " live" : ""}`} aria-hidden="true" />
    <header className="top"><Link href="/" className="name">Anykeys</Link><Sound p={p} /></header>
    <main><div className="mood"><h1 className="loud">{mood?.name ?? " "}</h1><p>{mood?.line ?? " "} <span className="desk">A new mood every day.</span></p></div><p className="chip" role="status">{chip}</p>
      <div className="dock" onClick={(e) => { if (e.detail && single) press.current?.focus(); }}><div className="slide"><button className="btn round" aria-label="Lower notes" onClick={() => p.slide(-1)}>&#8592;</button><button className="btn round" aria-label="Higher notes" onClick={() => p.slide(1)}>&#8594;</button></div><div className="set"><button className="btn hot" onClick={record}><span className="ring" aria-hidden="true" style={{ ["--p" as string]: rec < 0 ? 100 : (rec / LIMIT) * 100 }} />{rec < 0 ? "Record" : `Stop at ${Math.floor(rec)}s`}</button>{all.length > 0 && <button className="btn" onClick={() => setShelf(true)}>Saved ({all.length})</button>}<button className="btn" aria-pressed={p.help} onClick={() => p.setHelp(!p.help)}>AI help</button><button className="btn" disabled={!p.help} aria-pressed={p.duet && p.help} onClick={() => p.setDuet(!p.duet)}>Duet</button><button className="btn" aria-pressed={single} onClick={() => { one.current = !single; setSingle(!single); }}>One button</button><details className="more"><summary className="btn">More</summary><div><button className="btn" disabled={!p.played} onClick={() => inst.current?.plain()}>Replay without help</button><button className="btn" aria-pressed={p.typing} onClick={() => p.setTyping(!p.typing)}>Typing plays</button><button className="btn" aria-pressed={!p.calm} onClick={() => p.setCalm(!p.calm)}>Motion</button></div></details></div></div>
      {single && <button ref={press} className="big float" onClick={() => inst.current?.press(null, 0.6)}>Press</button>}
      <dialog ref={dialog} className="take" aria-labelledby="shelf" onClose={() => setShelf(false)}>{shelf && <><div className="head"><h2 id="shelf" className="loud">Yours to keep</h2><button className="btn" onClick={() => setShelf(false)}>Back to playing</button></div>{note && <p role="status">{note}</p>}<p className="small">Kept in this browser, which may clear it if you stay away. Save a file to be safe.</p><ul>{all.map((t) => <Row key={t.id} t={t} onNote={setNote} onDrop={() => { if (loose.includes(t)) setLoose((l) => l.filter((x) => x !== t)); else drop(t.id).then(refresh, () => setNote("That didn't delete. Try again.")); if (all.length === 1) setShelf(false); }} />)}</ul></>}</dialog>
    </main>
  </>;
}

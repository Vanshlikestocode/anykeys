"use client";
import ElasticSlider from "./reactbits/ElasticSlider"; import "./reactbits/ElasticSlider.css"; import type { usePlay } from "./usePlay";
export function Sound({ p }: { p: ReturnType<typeof usePlay> }) {
  return <div className="set"><div className="vol"><ElasticSlider ariaLabel="Volume" value={p.volume} onChange={p.setVol} valuePosition="none" restOpacity={1} maxStretch={16} trackColor="var(--line)" rangeColor="var(--ink)" /></div>
    <button className="btn round" aria-pressed={p.muted} aria-label={p.muted ? "Unmute" : "Mute"} onClick={() => p.setMuted(!p.muted)}><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z" />{p.muted ? <path d="M17 9l5 6m0-6l-5 6" /> : <path d="M17 9a4 4 0 010 6" />}</svg></button></div>;
}

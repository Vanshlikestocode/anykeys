"use client";
import { useEffect, useRef } from "react"; import { Field } from "@/scene/field";
// Colour and camera frames: /lab/field?pal=persimmon&p=0
export default function FieldLab() {
  const el = useRef<HTMLDivElement>(null);
  useEffect(() => { const q = new URLSearchParams(location.search), f = new Field(el.current!, { palette: q.get("pal") ?? undefined, progress: +(q.get("p") ?? 0), lite: innerWidth < 700 }); (window as unknown as Record<string, unknown>).field = f; return () => f.close(); }, []);
  return <div ref={el} style={{ position: "fixed", inset: 0 }} />;
}

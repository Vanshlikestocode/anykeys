/** Recordings kept on this device only, newest first, 20 at most. */
export type Take = { id: number; mood: string; blob: Blob };
export const MAX = 20;
const open = () => new Promise<IDBDatabase>((yes, no) => { const r = indexedDB.open("anykeys", 1); r.onupgradeneeded = () => r.result.createObjectStore("takes", { keyPath: "id" }); r.onsuccess = () => yes(r.result); r.onerror = () => no(r.error); });
async function run<T>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open(); try { return await new Promise<T>((yes, no) => { const t = db.transaction("takes", mode), r = f(t.objectStore("takes")); t.oncomplete = () => yes(r.result); t.onerror = t.onabort = () => no(t.error ?? new Error("not kept")); }); } finally { db.close(); }
}
export const list = async (): Promise<Take[]> => (await run<Take[]>("readonly", (s) => s.getAll())).sort((a, b) => b.id - a.id);
export const drop = (id: number) => run("readwrite", (s) => s.delete(id));
/** Refuses when full, so nothing you saved is ever thrown away for you. */
export async function keep(t: Take) { if ((await list()).length >= MAX) throw new Error("full"); await run("readwrite", (s) => s.put(t)); }
export const fileName = (t: Take) => `anykeys-${new Date(t.id).toISOString().slice(0, 10)}.${t.blob.type.includes("mp4") ? "m4a" : "webm"}`;

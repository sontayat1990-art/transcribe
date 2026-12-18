// เก็บงานไว้ในเครื่องผู้ใช้ (IndexedDB) — ไม่มีอะไรถูกส่งออกนอกเครื่อง
// project = {id, name, created, language, task, model, segments, pcm(Float32Array)}

const DB = "transcribe-web", STORE = "projects";

function open() {
  return new Promise((resolve, reject) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: "id" });
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

async function tx(mode, fn) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const t = db.transaction(STORE, mode);
    const req = fn(t.objectStore(STORE));
    t.oncomplete = () => resolve(req?.result);
    t.onerror = () => reject(t.error);
  });
}

export const saveProject = (p) => tx("readwrite", (s) => s.put(p));
export const getProject = (id) => tx("readonly", (s) => s.get(id));
export const deleteProject = (id) => tx("readwrite", (s) => s.delete(id));

/** รายการงาน (ไม่รวมเสียง เพื่อความเร็ว) เรียงใหม่สุดก่อน */
export async function listProjects() {
  const all = (await tx("readonly", (s) => s.getAll())) || [];
  return all
    .map(({ pcm, ...rest }) => ({ ...rest, duration: pcm ? pcm.length / 16000 : 0 }))
    .sort((a, b) => b.created - a.created);
}

// Web Worker: ลบพื้นหลังด้วย Transformers.js (pipeline "background-removal") แยกจาก UI thread
// โปรโตคอล (ทุกข้อความมี id):
//   in : {id, type:"load", model, forceCpu}      -> out: {type:"progress", ...}*, {id, type:"ready", device, dtype}
//   in : {id, type:"run", bitmap}  (ImageBitmap, transfer) -> out: {id, type:"result", width, height, rgba(ArrayBuffer), ms}
//   error                                        -> out: {id, type:"error", message}
import { TRANSFORMERS_URL } from "../js/config.js";

// ห้าม top-level await: ข้อความที่ส่งมาระหว่างรอ import จะหายไป (ยังไม่มี onmessage) — ตั้ง handler ก่อนแล้วค่อยรอ lib
const lib = import(TRANSFORMERS_URL).then((m) => { m.env.allowLocalModels = false; return m; });

let seg = null, loadedKey = null, device = null, gpuAdapter = null;
const post = (m, transfer) => self.postMessage(m, transfer || []);

async function create(model, dev, dtype, id) {
  const { pipeline } = await lib;
  const files = new Map(); // รวมความคืบหน้าทุกไฟล์ (config + onnx)
  return pipeline("background-removal", model.id, {
    device: dev, dtype,
    revision: model.revision || "main", // pin commit กันไฟล์โมเดลถูกแก้ภายหลัง
    ...(model.config ? { config: model.config } : {}), // ทับ config.json ของ repo (เช่น model_type ที่ไลบรารีไม่รู้จัก)
    progress_callback: (p) => {
      if (p.status === "progress" && p.file) files.set(p.file, { loaded: p.loaded || 0, total: p.total || 0 });
      else if (p.status === "done" && files.has(p.file)) files.get(p.file).loaded = files.get(p.file).total;
      else return;
      let loaded = 0, total = 0;
      for (const f of files.values()) { loaded += f.loaded; total += f.total; }
      post({ id, type: "progress", loaded, total });
    },
  });
}

async function load(id, model, forceCpu) {
  const key = `${model.id}|${forceCpu}`;
  if (seg && loadedKey === key) return post({ id, type: "ready", device, cached: true });
  await seg?.dispose?.();
  seg = null;
  // ใช้ adapter เดิมตลอดอายุ worker (ORT สร้าง GPU device ครั้งเดียว)
  gpuAdapter ??= forceCpu ? null : await navigator.gpu?.requestAdapter?.({ powerPreference: "high-performance" }).catch(() => null);
  const adapter = forceCpu ? null : gpuAdapter;
  let dtype;
  if (adapter) {
    device = "webgpu";
    dtype = adapter.features.has("shader-f16") ? model.dtype.webgpu : model.dtype.noF16;
    try {
      seg = await create(model, device, dtype, id);
    } catch (e) {
      // บางการ์ด/ไดรเวอร์สร้าง session WebGPU ไม่ได้ → ถอยไป CPU
      console.warn("webgpu failed, fallback to wasm", e);
      seg = null;
    }
  }
  if (!seg) {
    if (!model.dtype.wasm) throw new Error("rb.err.noCpu"); // โมเดลนี้ใช้กับ CPU ไม่ได้ (UI จะสลับไปรุ่นเร็ว)
    device = "wasm";
    dtype = model.dtype.wasm;
    seg = await create(model, device, dtype, id);
  }
  loadedKey = key;
  post({ id, type: "ready", device, dtype });
}

async function run(id, bitmap) {
  const t0 = performance.now();
  const { width: w, height: h } = bitmap;
  const ctx = new OffscreenCanvas(w, h).getContext("2d", { willReadFrequently: true });
  ctx.drawImage(bitmap, 0, 0);
  bitmap.close();
  const { RawImage } = await lib;
  const img = new RawImage(ctx.getImageData(0, 0, w, h).data, w, h, 4);
  const out = await seg(img); // RawImage RGBA (alpha = mask)
  const rgba = out.rgba().data;
  post({ id, type: "result", width: out.width, height: out.height, rgba: rgba.buffer, ms: performance.now() - t0 }, [rgba.buffer]);
}

self.onmessage = async ({ data: m }) => {
  try {
    if (m.type === "load") await load(m.id, m.model, m.forceCpu);
    else if (m.type === "run") await run(m.id, m.bitmap);
  } catch (e) {
    post({ id: m.id, type: "error", message: String(e?.message || e) });
  }
};

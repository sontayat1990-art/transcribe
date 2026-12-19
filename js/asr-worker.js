// Web Worker: รัน Whisper ด้วย Transformers.js (WebGPU) แยกจาก UI thread ไม่ให้หน้าเว็บค้าง
// โปรโตคอลข้อความ (ทุกข้อความมี id เพื่อจับคู่ request/response):
//   in : {id, type:"load", key, model, forceCpu}        -> out: progress*, {id, type:"ready", device, dtype}
//   in : {id, type:"transcribe", audio, language, task, offset}
//                                                      -> out: {id, type:"result", segments:[{start,end,text}]}
//   in : {id, type:"relisten", audio, language, task}   -> out: {id, type:"result", candidates:[{text,how}]}
//   error ทุกแบบ                                        -> out: {id, type:"error", message}
import { TRANSFORMERS_URL } from "./config.js";

// ห้าม top-level await: ข้อความที่ส่งมาระหว่างรอ import จะหายไปเงียบๆ (onmessage ยังไม่ถูกตั้ง)
// จึงโหลดไลบรารีเป็น promise แล้วให้ทุกข้อความรอ libReady ก่อน
let pipeline, env;
const libReady = import(TRANSFORMERS_URL).then((m) => {
  ({ pipeline, env } = m);
  env.allowLocalModels = false; // โหลดจาก Hugging Face Hub เท่านั้น (เบราว์เซอร์ cache ไว้ให้)
});

let asr = null, loadedKey = null;

async function pickDevice(model, forceCpu) {
  const adapter = forceCpu ? null : await navigator.gpu?.requestAdapter?.();
  if (!adapter) {
    if (!model.dtype.wasm) throw new Error("err.noWebgpuModel"); // key ของ i18n (แปลที่ UI)
    return { device: "wasm", dtype: model.dtype.wasm };
  }
  const f16 = adapter.features.has("shader-f16");
  return { device: "webgpu", dtype: f16 ? model.dtype.webgpu : model.dtype.noF16 };
}

async function load(id, key, model, forceCpu) {
  const cacheKey = `${key}|${forceCpu ? "cpu" : "auto"}`;
  if (loadedKey === cacheKey && asr) return post({ id, type: "ready", cached: true });
  await asr?.dispose?.();
  asr = null;
  const { device, dtype } = await pickDevice(model, forceCpu);
  asr = await pipeline("automatic-speech-recognition", model.id, {
    device, dtype,
    progress_callback: (p) => post({ id, type: "progress", ...p }),
  });
  loadedKey = cacheKey;
  post({ id, type: "ready", device, dtype });
}

async function transcribe(id, { audio, language, task, offset }) {
  const out = await asr(audio, { language, task, return_timestamps: true });
  const dur = audio.length / 16000;
  const segments = (out.chunks || [{ timestamp: [0, dur], text: out.text }])
    .map((c) => ({
      start: +(offset + (c.timestamp[0] ?? 0)).toFixed(2),
      end: +(offset + (c.timestamp[1] ?? dur)).toFixed(2),
      text: c.text.trim(),
    }))
    .filter((s) => s.text);
  post({ id, type: "result", segments });
}

// ถอดซ้ำหลายแบบ: greedy ปกติ + สุ่ม (sampling) เพื่อให้ได้สมมติฐานอื่น (ชื่อแบบเป็น key ของ i18n)
const VARIANTS = [
  ["how.normal", {}],
  ["how.soft", { do_sample: true, temperature: 0.4, top_k: 20 }],
  ["how.strong", { do_sample: true, temperature: 0.8, top_k: 40 }],
  ["how.strong2", { do_sample: true, temperature: 0.8, top_k: 40 }],
];
async function relisten(id, { audio, language, task }) {
  const seen = new Set(), candidates = [];
  for (const [how, opts] of VARIANTS) {
    try {
      const out = await asr(audio, { language, task, ...opts });
      const text = out.text.trim();
      if (text && !seen.has(text)) { seen.add(text); candidates.push({ text, how }); }
    } catch (e) {
      console.warn("relisten variant failed", how, e);
    }
  }
  post({ id, type: "result", candidates });
}

function post(msg) { self.postMessage(msg); }

self.onmessage = async ({ data }) => {
  try {
    await libReady;
    if (data.type === "load") await load(data.id, data.key, data.model, data.forceCpu);
    else if (data.type === "transcribe") await transcribe(data.id, data);
    else if (data.type === "relisten") await relisten(data.id, data);
  } catch (e) {
    post({ id: data.id, type: "error", message: e?.message || String(e) });
  }
};

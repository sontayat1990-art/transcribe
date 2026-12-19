// Web Worker: หาช่วงที่มีเสียงพูดด้วย Silero VAD (MIT, ~2MB ONNX) ผ่าน Transformers.js บน CPU (WASM)
// โปรโตคอล:
//   in : {audio: Float32Array (16kHz mono)}
//   out: {type:"progress", done, total} * n -> {type:"result", probs: Float32Array (1 ค่า/เฟรม 512 samples = 32ms)}
//   error -> {type:"error", message}
// โมเดลเล็กมาก รันบน CPU เร็วพอ (~25x realtime บนเครื่องทดสอบ) ไม่แย่ง GPU กับ Whisper
import { TRANSFORMERS_URL } from "./config.js";

// import แบบไม่ await ที่ระดับบนสุด — ไม่งั้นข้อความแรกที่ส่งมาทันทีหลังสร้าง worker จะหาย (onmessage ยังไม่ถูกตั้ง)
const lib = import(TRANSFORMERS_URL).then((m) => { m.env.allowLocalModels = false; return m; });

const FRAME = 512; // Silero v5 ที่ 16kHz รับทีละ 512 samples
const CONTEXT = 64; // เหมือนตัวห่อ Python ของ Silero: แนบ 64 samples ท้ายเฟรมก่อนหน้าไว้ข้างหน้า

let model = null;

async function run(audio) {
  const { AutoModel, Tensor } = await lib;
  model ??= await AutoModel.from_pretrained("onnx-community/silero-vad", {
    config: { model_type: "custom" }, // ไม่มี config.json ใน repo — บอกว่าเป็นโมเดลทั่วไป
    dtype: "fp32",
    device: "wasm",
  });
  const n = Math.floor(audio.length / FRAME);
  const probs = new Float32Array(n);
  const sr = new Tensor("int64", [16000n], []);
  let state = new Tensor("float32", new Float32Array(2 * 1 * 128), [2, 1, 128]);
  const buf = new Float32Array(CONTEXT + FRAME);
  for (let i = 0; i < n; i++) {
    buf.copyWithin(0, FRAME, FRAME + CONTEXT); // context = 64 samples ท้ายของเฟรมก่อน
    buf.set(audio.subarray(i * FRAME, (i + 1) * FRAME), CONTEXT);
    const input = new Tensor("float32", buf.slice(), [1, buf.length]);
    const out = await model({ input, sr, state });
    probs[i] = out.output.data[0];
    state = out.stateN;
    if (i % 200 === 0) self.postMessage({ type: "progress", done: i, total: n });
  }
  return probs;
}

self.onmessage = async ({ data }) => {
  try {
    const probs = await run(data.audio);
    self.postMessage({ type: "result", probs }, [probs.buffer]);
  } catch (e) {
    self.postMessage({ type: "error", message: e?.message || String(e) });
  }
};

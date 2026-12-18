// ตัวห่อ Web Worker ให้เรียกแบบ Promise — ส่วนอื่นของแอปใช้แค่ไฟล์นี้ ไม่ต้องรู้เรื่อง worker
import { MODELS } from "./config.js";

export class ASR {
  constructor() {
    this.worker = new Worker(new URL("./asr-worker.js", import.meta.url), { type: "module" });
    this.pending = new Map();
    this.seq = 0;
    this.worker.onmessage = ({ data }) => {
      const p = this.pending.get(data.id);
      if (!p) return;
      if (data.type === "progress") return p.onProgress?.(data);
      this.pending.delete(data.id);
      data.type === "error" ? p.reject(new Error(data.message)) : p.resolve(data);
    };
    this.worker.onerror = (e) => {
      for (const p of this.pending.values()) p.reject(new Error(e.message || "worker error"));
      this.pending.clear();
    };
  }

  _call(msg, onProgress, transfer = []) {
    const id = ++this.seq;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject, onProgress });
      this.worker.postMessage({ ...msg, id }, transfer);
    });
  }

  /**
   * โหลดโมเดล (ดาวน์โหลดครั้งแรก, ครั้งต่อไปใช้ cache ของเบราว์เซอร์)
   * onProgress({loaded,total,percent}) รวมทุกไฟล์
   */
  load(key, onProgress, { forceCpu = false } = {}) {
    const files = new Map();
    return this._call({ type: "load", key, model: MODELS[key], forceCpu }, (p) => {
      if (p.status === "progress" && p.file) files.set(p.file, { loaded: p.loaded, total: p.total });
      if (p.status === "done" && p.file && files.has(p.file)) files.get(p.file).loaded = files.get(p.file).total;
      let loaded = 0, total = 0;
      for (const f of files.values()) { loaded += f.loaded || 0; total += f.total || 0; }
      onProgress?.({ loaded, total, percent: total ? (loaded / total) * 100 : 0 });
    });
  }

  /** ถอดเสียงหนึ่งหน้าต่าง (≤30 วิ) offset = เวลาเริ่มของหน้าต่าง (วินาที) */
  async transcribe(audio, { language, task, offset }) {
    const a = audio.slice(); // copy แล้ว transfer ไป worker (ไม่ทำให้ต้นฉบับหาย)
    const r = await this._call({ type: "transcribe", audio: a, language, task, offset }, null, [a.buffer]);
    return r.segments;
  }

  /** ถอดเสียงช่วงสั้นซ้ำหลายแบบ คืน [{text, how}] */
  async relisten(audio, { language, task }) {
    const a = audio.slice();
    const r = await this._call({ type: "relisten", audio: a, language, task }, null, [a.buffer]);
    return r.candidates;
  }
}

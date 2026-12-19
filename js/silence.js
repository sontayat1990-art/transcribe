// ตัดช่วงเงียบอัตโนมัติ — logic ล้วน (ไม่มี UI): หาช่วงพูด, คำนวณช่วงที่เก็บ, ตัดเสียง, สร้างไฟล์ส่งออก
//   detectSpeech(pcm16k, onProgress) -> {probs, method}      ความน่าจะเป็นว่ามีเสียงพูด ทีละเฟรม 32ms
//   computeRanges(probs, durSec, opts) -> [{start,end}]      ช่วงที่ "เก็บไว้" (วินาที) หลังตัดช่วงเงียบ
//   retimeSegments(segs, ranges)                             เลื่อนเวลาซับให้ตรงกับคลิปที่ตัดแล้ว
//   cutChannels / toWav / toEdl / toFcpxml / toFfmpegCmd     ไฟล์ส่งออกที่ไม่ต้องใช้ ffmpeg
// ทุกอย่างทำในเครื่อง ไม่มีอะไรถูกส่งออกนอกเครื่อง

export const VAD_SR = 16000;
export const FRAME_SEC = 512 / VAD_SR; // 32ms ต่อเฟรม (ตรงกับ vad-worker.js)
export const DEFAULTS = { minSilence: 0.5, pad: 0.15, threshold: 0.5 };

// ---------- หาช่วงพูด ----------

/** Silero VAD ใน worker; ถ้าโหลดไม่ได้ (offline / CDN ล่ม) ใช้ระดับเสียง (RMS) แทน */
export async function detectSpeech(pcm, onProgress = () => {}) {
  try {
    const probs = await new Promise((resolve, reject) => {
      const w = new Worker(new URL("./vad-worker.js", import.meta.url), { type: "module" });
      const done = (fn, v) => { w.terminate(); fn(v); };
      w.onmessage = ({ data }) => {
        if (data.type === "progress") onProgress(data.done / data.total);
        else if (data.type === "result") done(resolve, data.probs);
        else done(reject, new Error(data.message));
      };
      w.onerror = (e) => done(reject, new Error(e.message || "vad worker error"));
      const a = pcm.slice(); // copy แล้ว transfer (ไม่ทำให้ต้นฉบับหาย)
      w.postMessage({ audio: a }, [a.buffer]);
    });
    return { probs, method: "vad" };
  } catch (e) {
    console.warn("Silero VAD failed, using energy fallback", e);
    return { probs: energyProbs(pcm), method: "energy" };
  }
}

/** สำรอง: เทียบความดังแต่ละเฟรมกับระดับเสียงพื้น (percentile ที่ 10) → ค่า 0..1 */
export function energyProbs(pcm) {
  const F = Math.round(FRAME_SEC * VAD_SR), n = Math.floor(pcm.length / F);
  const db = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let s = 0;
    for (let j = i * F; j < (i + 1) * F; j++) s += pcm[j] * pcm[j];
    db[i] = 10 * Math.log10(s / F + 1e-10);
  }
  const sorted = Float32Array.from(db).sort();
  const floor = sorted[Math.floor(n * 0.1)] ?? -100, peak = sorted[Math.floor(n * 0.98)] ?? 0;
  // เส้นแบ่ง: สูงกว่าเสียงพื้น 12dB แต่ไม่เกินครึ่งทางไปยังจุดดังสุด (กันคลิปที่ noise ดัง)
  const thr = Math.min(floor + 12, (floor + peak) / 2);
  return db.map((d) => 1 / (1 + Math.exp(-(d - thr) / 2)));
}

// ---------- คำนวณช่วงที่เก็บ ----------

/**
 * @param probs ความน่าจะเป็นต่อเฟรม (FRAME_SEC)
 * @param opts.minSilence ช่วงเงียบที่สั้นกว่านี้ (วินาที) ไม่ตัด — กันจังหวะหายใจ/เว้นวรรคปกติหาย
 * @param opts.pad เผื่อหัว-ท้ายเสียงพูด (วินาที) กันพยัญชนะต้น/ท้ายคำถูกตัด
 * @returns {{start:number,end:number}[]} ช่วงที่เก็บไว้ เรียงตามเวลา ไม่ซ้อนกัน
 */
export function computeRanges(probs, durSec, { minSilence = DEFAULTS.minSilence, pad = DEFAULTS.pad, threshold = DEFAULTS.threshold } = {}) {
  // hysteresis แบบ Silero: เริ่มพูดเมื่อ ≥ threshold, จบเมื่อ < threshold - 0.15 (กันกระพริบ)
  const off = Math.max(0.05, threshold - 0.15);
  const speech = [];
  let s = null;
  for (let i = 0; i < probs.length; i++) {
    if (s == null && probs[i] >= threshold) s = i;
    else if (s != null && probs[i] < off) { speech.push([s * FRAME_SEC, i * FRAME_SEC]); s = null; }
  }
  if (s != null) speech.push([s * FRAME_SEC, durSec]);
  // ทิ้งเสียงสั้นมาก (คลิก/เคาะ < 80ms) ที่อยู่โดดๆ
  const sp = speech.filter(([a, b]) => b - a >= 0.08);
  // รวมช่วงพูดที่เว้นห่างกันน้อยกว่า minSilence
  const merged = [];
  for (const [a, b] of sp) {
    const last = merged[merged.length - 1];
    if (last && a - last[1] < minSilence) last[1] = b;
    else merged.push([a, b]);
  }
  // เผื่อหัวท้าย แล้วรวมช่วงที่ทับกัน
  const out = [];
  for (const [a, b] of merged) {
    const st = Math.max(0, a - pad), en = Math.min(durSec, b + pad);
    const last = out[out.length - 1];
    if (last && st <= last.end) last.end = en;
    else out.push({ start: st, end: en });
  }
  return out.map((r) => ({ start: +r.start.toFixed(3), end: +r.end.toFixed(3) }));
}

export function stats(ranges, durSec) {
  const kept = ranges.reduce((n, r) => n + r.end - r.start, 0);
  let cuts = 0, prev = 0;
  for (const r of ranges) { if (r.start - prev > 0.01) cuts++; prev = r.end; }
  if (durSec - prev > 0.01) cuts++;
  return { kept, removed: Math.max(0, durSec - kept), cuts };
}

/** ปัดขอบช่วงให้ตรงเฟรมวิดีโอ (ใช้กับ EDL/FCPXML/วิดีโอ ให้เสียงกับภาพยาวเท่ากันพอดี) */
export function snapRanges(ranges, fps) {
  return ranges
    .map((r) => ({ start: Math.round(r.start * fps) / fps, end: Math.round(r.end * fps) / fps }))
    .filter((r) => r.end - r.start > 0.5 / fps);
}

/** เวลาเดิม → เวลาในคลิปที่ตัดแล้ว (ถ้าตกในช่วงที่ถูกตัด = จุดต่อระหว่างช่วงก่อน/หลัง) */
export function mapTime(t, ranges) {
  let acc = 0;
  for (const r of ranges) {
    if (t < r.start) return acc;
    if (t <= r.end) return acc + (t - r.start);
    acc += r.end - r.start;
  }
  return acc;
}

/** เลื่อนเวลาซับ (segment {start,end,text}) ให้ตรงกับคลิปที่ตัด — ทิ้งบรรทัดที่อยู่ในช่วงที่ถูกตัดทั้งหมด */
export function retimeSegments(segs, ranges) {
  return segs
    .map((s) => ({ ...s, start: +mapTime(s.start, ranges).toFixed(3), end: +mapTime(s.end, ranges).toFixed(3) }))
    .filter((s) => s.end - s.start >= 0.05);
}

// ---------- ตัดเสียง / WAV ----------

/**
 * ต่อเฉพาะช่วงที่เก็บ (ทุก channel) + fade สั้นๆ ที่รอยต่อ กันเสียงคลิก
 * @param channels Float32Array[] ; sr sample rate
 */
export function cutChannels(channels, sr, ranges, fadeSec = 0.006) {
  const parts = ranges.map((r) => [Math.max(0, Math.round(r.start * sr)), Math.min(channels[0].length, Math.round(r.end * sr))]);
  const total = parts.reduce((n, [a, b]) => n + Math.max(0, b - a), 0);
  const fade = Math.round(fadeSec * sr);
  return channels.map((ch) => {
    const out = new Float32Array(total);
    let pos = 0;
    for (const [a, b] of parts) {
      if (b <= a) continue;
      out.set(ch.subarray(a, b), pos);
      const len = b - a, f = Math.min(fade, len >> 1);
      for (let i = 0; i < f; i++) { const g = i / f; out[pos + i] *= g; out[pos + len - 1 - i] *= g; }
      pos += len;
    }
    return out;
  });
}

/** Float32Array[] → WAV 16-bit PCM (Blob) */
export function toWav(channels, sr) {
  const nch = channels.length, len = channels[0].length, bytes = len * nch * 2;
  const buf = new ArrayBuffer(44 + bytes), v = new DataView(buf);
  const str = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  str(0, "RIFF"); v.setUint32(4, 36 + bytes, true); str(8, "WAVE");
  str(12, "fmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, nch, true);
  v.setUint32(24, sr, true); v.setUint32(28, sr * nch * 2, true); v.setUint16(32, nch * 2, true); v.setUint16(34, 16, true);
  str(36, "data"); v.setUint32(40, bytes, true);
  const out = new Int16Array(buf, 44);
  for (let i = 0, k = 0; i < len; i++)
    for (let c = 0; c < nch; c++, k++) {
      const x = Math.max(-1, Math.min(1, channels[c][i]));
      out[k] = x < 0 ? x * 0x8000 : x * 0x7fff;
    }
  return new Blob([buf], { type: "audio/wav" });
}

// ---------- รายการตัดสำหรับโปรแกรมตัดต่อ ----------

/** fps → อัตราแบบเศษส่วน {num, den} (frame = den/num วินาที) เช่น 29.97 → 30000/1001 */
export function fpsRational(fps) {
  for (const base of [24, 30, 60]) if (Math.abs(fps - (base * 1000) / 1001) < 0.01) return { num: base * 1000, den: 1001, base };
  const r = Math.round(fps);
  return { num: r * 100, den: 100, base: r };
}

/** จำนวนเฟรม → timecode HH:MM:SS:FF แบบ non-drop (ฐานเลขเฟรม = base) */
function tc(frames, base) {
  const p = (n) => String(n).padStart(2, "0");
  const f = frames % base, s = Math.floor(frames / base);
  return `${p(Math.floor(s / 3600))}:${p(Math.floor(s / 60) % 60)}:${p(s % 60)}:${p(f)}`;
}

/**
 * CMX3600 EDL — นำเข้าได้ใน Premiere Pro (File > Import) และ DaVinci Resolve (Timelines > Import > EDL)
 * แต่ละช่วงที่เก็บ = 1 event (ภาพ+เสียง 2 ช่อง) จากคลิปต้นฉบับชื่อเดียวกัน
 */
export function toEdl(ranges, { name, fps, hasVideo = true }) {
  const { num, den, base } = fpsRational(fps);
  const fr = (sec) => Math.round((sec * num) / den);
  const title = name.replace(/\.[^.]+$/, "").replace(/[^\x20-\x7e]/g, "_").slice(0, 60) || "cut";
  const lines = [`TITLE: ${title} (cut)`, "FCM: NON-DROP FRAME", ""];
  let rec = 0;
  ranges.forEach((r, i) => {
    const a = fr(r.start), b = fr(r.end);
    if (b <= a) return;
    const ev = String(i + 1).padStart(3, "0");
    lines.push(`${ev}  AX       ${(hasVideo ? "AA/V" : "AA").padEnd(4)}  C        ${tc(a, base)} ${tc(b, base)} ${tc(rec, base)} ${tc(rec + b - a, base)}`);
    lines.push(`* FROM CLIP NAME: ${name}`, "");
    rec += b - a;
  });
  return lines.join("\r\n");
}

const xmlEsc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" }[c]));

/**
 * FCPXML 1.9 — นำเข้าได้ใน Final Cut Pro และ DaVinci Resolve (File > Import > Timeline)
 * เวลาเป็นเศษส่วนที่ลงตัวกับเฟรมเสมอ (FCP บังคับ); ไฟล์ต้นฉบับอ้างด้วยชื่อ — โปรแกรมจะให้ relink
 */
export function toFcpxml(ranges, { name, fps, width, height, duration, audioRate = 48000, audioChannels = 2 }) {
  const { num, den } = fpsRational(fps);
  const fr = (sec) => Math.round((sec * num) / den);
  const t = (frames) => (frames ? `${frames * den}/${num}s` : "0s");
  const base = xmlEsc(name.replace(/\.[^.]+$/, ""));
  let off = 0;
  const clips = ranges.map((r) => {
    const a = fr(r.start), len = fr(r.end) - a;
    if (len <= 0) return "";
    const x = `        <asset-clip ref="r2" offset="${t(off)}" name="${base}" start="${t(a)}" duration="${t(len)}" format="r1" tcFormat="NDF"/>`;
    off += len;
    return x;
  }).filter(Boolean);
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE fcpxml>
<fcpxml version="1.9">
  <resources>
    <format id="r1" frameDuration="${den}/${num}s" width="${width}" height="${height}"/>
    <asset id="r2" name="${base}" start="0s" duration="${t(fr(duration))}" hasVideo="1" format="r1" hasAudio="1" audioSources="1" audioChannels="${audioChannels}" audioRate="${audioRate}">
      <media-rep kind="original-media" src="file:///${encodeURIComponent(name)}"/>
    </asset>
  </resources>
  <library>
    <event name="${base} (auto-cut)">
      <project name="${base} (cut)">
        <sequence format="r1" duration="${t(off)}" tcStart="0s" tcFormat="NDF" audioLayout="stereo" audioRate="${audioRate >= 96000 ? "96k" : audioRate >= 48000 ? "48k" : "44.1k"}">
          <spine>
${clips.join("\n")}
          </spine>
        </sequence>
      </project>
    </event>
  </library>
</fcpxml>
`;
}

/** คำสั่ง ffmpeg ตัดให้เสร็จในคำสั่งเดียว (สำหรับคนที่มี ffmpeg ในเครื่อง — re-encode ตัดตรงเฟรม) */
export function toFfmpegCmd(ranges, { name, hasVideo = true }) {
  const sel = ranges.map((r) => `between(t,${r.start.toFixed(3)},${r.end.toFixed(3)})`).join("+");
  const ext = (name.match(/\.[^.]+$/) || [".mp4"])[0];
  const out = name.replace(/\.[^.]+$/, "") + "_cut" + (hasVideo ? ext : ".wav");
  const q = (s) => `"${s.replace(/"/g, '\\"')}"`;
  const v = hasVideo ? ` -vf "select='${sel}',setpts=N/FRAME_RATE/TB"` : "";
  return `ffmpeg -i ${q(name)}${v} -af "aselect='${sel}',asetpts=N/SR/TB" ${q(out)}\n`;
}

/** ดาวน์โหลด Blob/ข้อความเป็นไฟล์ */
export function saveAs(data, fileName, type = "text/plain;charset=utf-8") {
  const blob = data instanceof Blob ? data : new Blob([data], { type });
  const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: fileName });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}

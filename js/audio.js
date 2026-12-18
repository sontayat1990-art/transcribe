// โมดูลเสียง: แปลงไฟล์วิดีโอ/เสียง -> PCM 16kHz mono, แบ่งช่วง, เล่นเสียงบางช่วง
// ไม่มี dependency ภายนอก ใช้ Web Audio API ของเบราว์เซอร์

export const SAMPLE_RATE = 16000;

/** File -> Float32Array (16kHz mono). decodeAudioData จะ resample ให้ตาม sampleRate ของ context */
export async function fileToPcm(file) {
  const buf = await file.arrayBuffer();
  const ctx = new OfflineAudioContext(1, 1, SAMPLE_RATE);
  let audio;
  try {
    audio = await ctx.decodeAudioData(buf);
  } catch {
    throw new Error("err.decode"); // key ของ i18n
  }
  if (audio.numberOfChannels === 1) return audio.getChannelData(0).slice();
  const out = new Float32Array(audio.length);
  for (let c = 0; c < audio.numberOfChannels; c++) {
    const ch = audio.getChannelData(c);
    for (let i = 0; i < ch.length; i++) out[i] += ch[i] / audio.numberOfChannels;
  }
  return out;
}

/**
 * แบ่ง PCM เป็นหน้าต่างไม่เกิน windowSec วินาที โดยตัดที่จุดเงียบที่สุด (RMS ต่ำสุด)
 * ในช่วง searchSec วินาทีท้ายหน้าต่าง เพื่อลดโอกาสตัดกลางคำ
 * @returns {{start:number,end:number}[]} ตำแหน่งเป็น sample
 */
export function splitWindows(pcm, windowSec, searchSec) {
  const win = windowSec * SAMPLE_RATE, search = searchSec * SAMPLE_RATE, frame = SAMPLE_RATE / 10;
  const out = [];
  let start = 0;
  while (start < pcm.length) {
    let end = start + win;
    if (end >= pcm.length) { out.push({ start, end: pcm.length }); break; }
    let best = end, bestRms = Infinity;
    for (let f = end - search; f + frame <= end; f += frame / 2) {
      let s = 0;
      for (let i = f; i < f + frame; i++) s += pcm[i] * pcm[i];
      if (s < bestRms) { bestRms = s; best = f + frame / 2; }
    }
    end = Math.floor(best);
    out.push({ start, end });
    start = end;
  }
  return out;
}

/** ตัดเสียงช่วงเวลา (วินาที) พร้อมเผื่อหัวท้าย */
export function slice(pcm, startSec, endSec, pad = 0.25) {
  const a = Math.max(0, Math.floor((startSec - pad) * SAMPLE_RATE));
  const b = Math.min(pcm.length, Math.ceil((endSec + pad) * SAMPLE_RATE));
  return pcm.slice(a, b);
}

let playCtx, playing;
/** เล่นเสียงช่วงเวลาที่กำหนด (หยุดอันเดิมก่อน) */
export function play(pcm, startSec, endSec) {
  playCtx ??= new AudioContext();
  playing?.stop();
  const part = slice(pcm, startSec, endSec, 0.3);
  const buf = playCtx.createBuffer(1, part.length, SAMPLE_RATE);
  buf.copyToChannel(part, 0);
  playing = playCtx.createBufferSource();
  playing.buffer = buf;
  playing.connect(playCtx.destination);
  playing.start();
}

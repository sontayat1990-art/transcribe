// ส่งออกวิดีโอที่ตัดช่วงเงียบแล้ว — WebCodecs (ถอด/เข้ารหัสด้วยฮาร์ดแวร์ของเบราว์เซอร์) + mp4box.js + mp4-muxer
// โหลดแบบ lazy: app โหลดไฟล์นี้ (และไลบรารีจาก CDN) เฉพาะตอนผู้ใช้กดส่งออก MP4 / อ่าน fps ของคลิป
//   probeMp4(file)                           -> {fps, width, height, duration, rotation, hasAudio, ...} | null (ไม่ใช่ MP4/MOV)
//   cutVideo(file, probe, ranges, opts)      -> {blob (video/mp4), audioCodec: "aac"|"opus"|null}
// error เป็น key ของ i18n (cut.err.*) ให้ UI แปล
import { VIDEO_LIBS } from "./config.js";
import { cutChannels, snapRanges } from "./silence.js";

export const canCutVideo = () =>
  typeof VideoDecoder !== "undefined" && typeof VideoEncoder !== "undefined" && typeof AudioEncoder !== "undefined";

let libsP = null;
const libs = () => (libsP ??= Promise.all([import(VIDEO_LIBS.mp4box), import(VIDEO_LIBS.muxer)]).catch((e) => {
  libsP = null;
  console.error(e);
  throw new Error("cut.err.libs");
}));

const CHUNK = 8 << 20; // อ่านไฟล์ทีละ 8MB (ไม่โหลดทั้งไฟล์เข้า RAM)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// fps ที่คำนวณจากจำนวนเฟรม/ความยาว มักคลาดนิดหน่อย (เช่น 30.000000000000004) → ปัดเข้าค่ามาตรฐาน
const STD_FPS = [23.976, 24, 25, 29.97, 30, 48, 50, 59.94, 60, 120];
const snapFps = (f) => STD_FPS.find((x) => Math.abs(x - f) < 0.02) ?? f;

/** อ่านเฉพาะส่วนหัว (moov) ของ MP4/MOV — mp4box ข้ามข้อมูลภาพ (mdat) ให้เอง */
export async function probeMp4(file) {
  const [{ createFile, MP4BoxBuffer }] = await libs();
  const mp4 = createFile(false);
  let info = null, bad = false;
  mp4.onReady = (i) => (info = i);
  mp4.onError = () => (bad = true);
  let pos = 0;
  try {
    while (!info && !bad && pos < file.size) {
      const ab = await file.slice(pos, pos + CHUNK).arrayBuffer();
      const next = mp4.appendBuffer(MP4BoxBuffer.fromArrayBuffer(ab, pos));
      pos = Number.isFinite(next) && next > pos ? next : pos + ab.byteLength;
    }
  } catch (e) {
    console.warn("mp4 probe failed", e);
    return null;
  }
  const v = info?.videoTracks?.[0];
  if (!v) return info?.audioTracks?.length ? { hasVideo: false } : null;
  const trak = mp4.getTrackById(v.id);
  const sec = v.samples_duration / v.timescale;
  const m = v.matrix || [65536, 0, 0, 0, 65536, 0];
  const deg = ((Math.round((Math.atan2(m[1], m[0]) * 180) / Math.PI / 90) * 90) % 360 + 360) % 360;
  const a = info.audioTracks?.[0];
  return {
    hasVideo: true, mp4, trak, track: v,
    codec: v.codec,
    fps: snapFps(v.nb_samples / sec),
    width: v.video.width, height: v.video.height,
    duration: info.duration / info.timescale,
    rotation: deg,
    bitrate: v.bitrate,
    hasAudio: !!a,
    audioRate: a?.audio?.sample_rate, audioChannels: a?.audio?.channel_count,
  };
}

/** กล่อง avcC/hvcC/vpcC/av1C → description สำหรับ VideoDecoder */
async function decoderDescription(trak) {
  const [{ DataStream, Endianness }] = await libs();
  const entry = trak.mdia.minf.stbl.stsd.entries[0];
  const box = entry.avcC || entry.hvcC || entry.vpcC || entry.av1C;
  if (!box) return undefined;
  const s = new DataStream(undefined, 0, Endianness.BIG_ENDIAN);
  box.write(s);
  return new Uint8Array(s.buffer, 8); // ตัดหัวกล่อง 8 ไบต์ (size + type)
}

/** เลือก H.264 profile/level ตามขนาดภาพ × fps แล้วถามเบราว์เซอร์ว่าเข้ารหัสได้ไหม */
async function pickEncoder(width, height, fps, bitrate) {
  const mbs = Math.ceil(width / 16) * Math.ceil(height / 16), mbps = mbs * fps;
  // [level, MaxFS, MaxMBPS] ตามมาตรฐาน H.264
  const LEVELS = [[0x1f, 3600, 108000], [0x28, 8192, 245760], [0x2a, 8704, 522240], [0x32, 22080, 589824], [0x33, 36864, 983040], [0x34, 36864, 2073600]];
  const lv = (LEVELS.find(([, fs, ps]) => mbs <= fs && mbps <= ps) || LEVELS[LEVELS.length - 1])[0];
  for (const profile of ["64", "4d", "42"]) { // High → Main → Baseline
    const cfg = {
      codec: `avc1.${profile}00${lv.toString(16).padStart(2, "0")}`,
      width, height, bitrate, framerate: fps,
      avc: { format: "avc" }, latencyMode: "quality",
    };
    if ((await VideoEncoder.isConfigSupported(cfg).catch(() => ({}))).supported) return cfg;
  }
  throw new Error("cut.err.encode");
}

async function pickAudioEncoder(sampleRate, numberOfChannels) {
  for (const [codec, muxCodec] of [["mp4a.40.2", "aac"], ["opus", "opus"]]) {
    const cfg = { codec, sampleRate, numberOfChannels, bitrate: 160000 };
    if ((await AudioEncoder.isConfigSupported(cfg).catch(() => ({}))).supported) return { cfg, muxCodec };
  }
  return null;
}

/**
 * ตัดวิดีโอตามช่วงที่เก็บ: ถอดทุกเฟรม → เก็บเฉพาะเฟรมในช่วงที่เก็บ (เลื่อนเวลาใหม่) → เข้ารหัส H.264
 * เสียง: decodeAudioData ทั้งไฟล์ (48kHz) → ตัดด้วย cutChannels → AAC (หรือ Opus ถ้าเบราว์เซอร์ไม่มี AAC)
 * @param opts.onProgress(0..1) ; opts.signal AbortSignal
 * ผลลัพธ์อยู่ใน RAM ทั้งไฟล์ (in-memory fast start) — คลิปยาวมากบนเครื่อง RAM น้อยอาจไม่พอ
 */
export async function cutVideo(file, probe, ranges, { onProgress = () => {}, signal } = {}) {
  const [, { Muxer, ArrayBufferTarget }] = await libs();
  const { trak, fps, width, height, rotation } = probe;
  const keep = snapRanges(ranges, fps);
  if (!keep.length) throw new Error("cut.err.empty");
  const aborted = () => { if (signal?.aborted) throw new Error("cut.err.cancelled"); };

  // ---- ตรวจว่าถอด/เข้ารหัสได้ ----
  const decCfg = {
    codec: probe.codec, codedWidth: width, codedHeight: height,
    description: await decoderDescription(trak),
  };
  if (!(await VideoDecoder.isConfigSupported(decCfg).catch(() => ({}))).supported) throw new Error("cut.err.codec");
  const bitrate = Math.round(Math.min(25e6, Math.max(2e6, (probe.bitrate || 8e6) * 1.1)));
  const encCfg = await pickEncoder(width, height, fps, bitrate);

  // ---- เสียง: ถอดทั้งไฟล์ที่ 48kHz แล้วตัด ----
  let audio = null;
  if (probe.hasAudio) {
    const SR = 48000;
    const buf = await new OfflineAudioContext(1, 1, SR).decodeAudioData(await file.arrayBuffer()).catch(() => null);
    if (buf) {
      const chs = Array.from({ length: Math.min(2, buf.numberOfChannels) }, (_, c) => buf.getChannelData(c));
      const enc = await pickAudioEncoder(SR, chs.length);
      if (enc) audio = { SR, chs: cutChannels(chs, SR, keep), ...enc };
    }
  }
  aborted();

  const muxer = new Muxer({
    target: new ArrayBufferTarget(),
    fastStart: "in-memory", // moov ไว้หน้าไฟล์ — อัปโหลด TikTok/YouTube แล้วประมวลผลได้ทันที
    video: { codec: "avc", width, height, rotation }, // frameRate ต้องเป็นจำนวนเต็ม (29.97 ใช้ไม่ได้) จึงไม่ใส่
    ...(audio && { audio: { codec: audio.muxCodec, numberOfChannels: audio.chs.length, sampleRate: audio.SR } }),
  });
  let failure = null;
  const fail = (e) => { failure ??= e; };

  // ---- เข้ารหัสเสียง (เร็ว ทำก่อน) ----
  if (audio) {
    const ae = new AudioEncoder({ output: (c, m) => muxer.addAudioChunk(c, m), error: fail });
    ae.configure(audio.cfg);
    const N = audio.chs[0].length, STEP = 4800;
    for (let i = 0; i < N; i += STEP) {
      const n = Math.min(STEP, N - i), planar = new Float32Array(n * audio.chs.length);
      audio.chs.forEach((ch, c) => planar.set(ch.subarray(i, i + n), c * n));
      const ad = new AudioData({ format: "f32-planar", sampleRate: audio.SR, numberOfFrames: n, numberOfChannels: audio.chs.length, timestamp: Math.round((i / audio.SR) * 1e6), data: planar });
      ae.encode(ad);
      ad.close();
    }
    await ae.flush();
    ae.close();
    audio.chs = null;
  }

  // ---- ภาพ: ถอด → กรองเฟรม → เข้ารหัส ----
  const samples = trak.samples;
  const t0 = Math.min(...samples.slice(0, 32).map((s) => s.cts)) / samples[0].timescale; // เวลาเฟรมแรก (เผื่อ edit list/B-frame)
  const eps = 0.25 / fps, gop = Math.max(1, Math.round(fps * 2)); // keyframe ทุก ~2 วิ
  const offsets = []; // เวลาเริ่มของแต่ละช่วงในคลิปใหม่
  keep.reduce((acc, r) => (offsets.push(acc), acc + r.end - r.start), 0);
  let ri = 0, outFrames = 0;
  const encoder = new VideoEncoder({ output: (c, m) => muxer.addVideoChunk(c, m), error: fail });
  encoder.configure(encCfg);
  const decoder = new VideoDecoder({
    error: fail,
    output: (frame) => {
      const t = frame.timestamp / 1e6 - t0;
      while (ri < keep.length && t >= keep[ri].end - eps) ri++;
      if (ri < keep.length && t >= keep[ri].start - eps && !failure) {
        const ts = Math.round((offsets[ri] + Math.max(0, t - keep[ri].start)) * 1e6);
        const f = new VideoFrame(frame, { timestamp: ts, duration: Math.round(1e6 / fps) });
        encoder.encode(f, { keyFrame: outFrames++ % gop === 0 });
        f.close();
      }
      frame.close();
    },
  });
  decoder.configure(decCfg);

  // อ่านข้อมูลเฟรมจากไฟล์ทีละก้อน (เฟรมเรียงตาม offset อยู่แล้วเกือบทั้งหมด)
  let blk = null, blkStart = 0;
  const read = async (s) => {
    if (!blk || s.offset < blkStart || s.offset + s.size > blkStart + blk.byteLength) {
      blkStart = s.offset;
      blk = new Uint8Array(await file.slice(s.offset, s.offset + Math.max(CHUNK, s.size)).arrayBuffer());
    }
    return blk.subarray(s.offset - blkStart, s.offset - blkStart + s.size);
  };
  const lastKeep = keep[keep.length - 1].end + t0 + 1; // หลังช่วงสุดท้ายไม่ต้องถอดต่อ
  try {
    for (let i = 0; i < samples.length; i++) {
      const s = samples[i];
      if (failure) break;
      if (s.dts / s.timescale > lastKeep && s.is_sync) break;
      aborted();
      // backpressure: อย่าให้คิวยาวเกิน (กัน RAM/VRAM เต็ม)
      while (decoder.decodeQueueSize > 16 || encoder.encodeQueueSize > 16) await sleep(1);
      decoder.decode(new EncodedVideoChunk({
        type: s.is_sync ? "key" : "delta",
        timestamp: Math.round((s.cts / s.timescale) * 1e6),
        duration: Math.round((s.duration / s.timescale) * 1e6),
        data: await read(s),
      }));
      if (i % 30 === 0) onProgress(i / samples.length);
    }
    await decoder.flush().catch(fail);
    await encoder.flush().catch(fail);
  } finally {
    if (decoder.state !== "closed") decoder.close();
    if (encoder.state !== "closed") encoder.close();
  }
  if (failure) { console.error(failure); throw new Error("cut.err.encode"); }
  muxer.finalize();
  onProgress(1);
  return { blob: new Blob([muxer.target.buffer], { type: "video/mp4" }), audioCodec: audio?.muxCodec || null };
}

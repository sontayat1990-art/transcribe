// กล่อง "ตัดช่วงเงียบอัตโนมัติ": หาช่วงพูด → แสดงไทม์ไลน์ + ปรับค่า → ดูตัวอย่าง → ส่งออก
//   initSilence(el, {getSegments, track}) -> {setFile(file)}
//   getSegments(file) คืนซับของไฟล์เดียวกัน (ถ้าถอดเสียงไว้แล้ว) เพื่อส่งออก SRT ตามเวลาใหม่
// logic อยู่ใน silence.js / video-cut.js (โหลดเมื่อจำเป็น) — ข้อความทั้งหมดผ่าน t()
import { fileToPcm, SAMPLE_RATE } from "./audio.js";
import { t } from "./i18n.js";
import { toSrt } from "./export.js";
import { IS_MOBILE } from "./gpu.js";
import {
  DEFAULTS, detectSpeech, computeRanges, stats, snapRanges, retimeSegments,
  cutChannels, toWav, toEdl, toFcpxml, toFfmpegCmd, saveAs,
} from "./silence.js";

const PREF_KEY = "transcribe-web.silence";
const FPS_LIST = [23.976, 24, 25, 29.97, 30, 50, 59.94, 60];
const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const fmtSec = (s) => (s < 60 ? t("cut.sec", { n: s.toFixed(1) }) : fmt(s));
const baseName = (n) => n.replace(/\.[^.]+$/, "");

export function initSilence(el, { getSegments = () => null, track = () => {} } = {}) {
  const pref = { ...DEFAULTS, skip: true, ...JSON.parse(localStorage.getItem(PREF_KEY) || "{}") };
  let file = null, url = null, isVideo = false;
  let pcm = null, probs = null, method = null, dur = 0;
  let probe = null, probeP = null; // ข้อมูล MP4 (fps/ขนาด) — อ่านเมื่อจำเป็น
  let ranges = [], busy = false, abort = null, lastMsg = null;

  el.innerHTML = `
    <div class="head"><b data-t="cut.title"></b><button id="sil-go" class="primary" disabled></button></div>
    <p class="muted small" data-t="cut.desc"></p>
    <div class="small" id="sil-msg" hidden></div>
    <div class="bar" id="sil-bar" hidden><div></div></div>
    <div id="sil-body" hidden>
      <canvas class="sil-tl" id="sil-tl" height="64"></canvas>
      <div class="sil-legend small muted"><span class="k"></span><span data-t="cut.keep"></span> <span class="c"></span><span data-t="cut.cut"></span> <span id="sil-method"></span></div>
      <div class="row">
        <label><span><span data-t="cut.minSilence"></span> <b id="sil-ms-v"></b></span><input type="range" id="sil-ms" min="0.2" max="2" step="0.1"></label>
        <label><span><span data-t="cut.pad"></span> <b id="sil-pad-v"></b></span><input type="range" id="sil-pad" min="0" max="0.5" step="0.05"></label>
      </div>
      <p id="sil-stats"></p>
      <video id="sil-video" class="sil-video" controls playsinline preload="metadata"></video>
      <label class="sil-skip"><span><input type="checkbox" id="sil-skip"> <span data-t="cut.skip"></span></span></label>
      <div class="sil-export">
        <b data-t="cut.export"></b>
        <div class="row-actions">
          <button id="sil-mp4" class="primary" data-t="cut.btnMp4"></button>
          <button id="sil-wav" data-t="cut.btnWav"></button>
          <button id="sil-srt" data-t="cut.btnSrt"></button>
          <button id="sil-edl" data-t="cut.btnEdl"></button>
          <button id="sil-fcp" data-t="cut.btnFcpxml"></button>
          <button id="sil-ff" data-t="cut.btnFfmpeg"></button>
          <label class="sil-fps"><span data-t="cut.fps"></span><select id="sil-fps"></select></label>
        </div>
        <p class="muted small" id="sil-hint"></p>
      </div>
    </div>`;
  const $ = (s) => el.querySelector(s);
  const canvas = $("#sil-tl"), video = $("#sil-video");
  $("#sil-ms").value = pref.minSilence; $("#sil-pad").value = pref.pad; $("#sil-skip").checked = pref.skip;
  $("#sil-fps").innerHTML = FPS_LIST.map((f) => `<option value="${f}">${f}</option>`).join("");
  $("#sil-fps").value = 30;

  // ---------- ข้อความ (แปลใหม่ได้ตอนสลับภาษา) ----------
  function msg(key, vars = {}, pct = null, isErr = false) {
    lastMsg = key ? { key, vars, pct, isErr } : null;
    $("#sil-msg").hidden = !key;
    $("#sil-msg").className = "small" + (isErr ? " error" : "");
    if (key) $("#sil-msg").textContent = t(key, vars);
    $("#sil-bar").hidden = pct == null;
    $("#sil-bar").firstElementChild.style.width = `${pct ?? 0}%`;
  }
  function render() {
    el.querySelectorAll("[data-t]").forEach((n) => (n.innerHTML = t(n.dataset.t)));
    $("#sil-go").textContent = t(probs ? "cut.btnReanalyze" : "cut.btnAnalyze");
    $("#sil-go").disabled = !file || busy;
    $("#sil-go").title = file ? "" : t("cut.needFile");
    $("#sil-ms-v").textContent = t("cut.sec", { n: (+$("#sil-ms").value).toFixed(1) });
    $("#sil-pad-v").textContent = t("cut.sec", { n: (+$("#sil-pad").value).toFixed(2) });
    $("#sil-method").textContent = method === "energy" ? "· " + t("cut.energy") : "";
    if (lastMsg) msg(lastMsg.key, lastMsg.vars, lastMsg.pct, lastMsg.isErr);
    if (!probs) return;
    const st = stats(ranges, dur);
    $("#sil-stats").innerHTML = ranges.length
      ? t("cut.stats", { a: fmt(dur), b: fmt(st.kept), c: fmtSec(st.removed), n: st.cuts, p: Math.round((st.removed / dur) * 100) })
      : `<span class="error">${t("cut.noSpeech")}</span>`;
    const hasSegs = !!getSegments(file)?.length;
    $("#sil-mp4").hidden = !isVideo;
    $("#sil-fcp").hidden = !isVideo;
    $("#sil-srt").disabled = !hasSegs;
    $("#sil-srt").title = hasSegs ? "" : t("cut.srtNeed");
    el.querySelectorAll(".sil-export button").forEach((b) => b.id !== "sil-srt" && (b.disabled = busy || !ranges.length));
    if (busy) $("#sil-srt").disabled = true;
    if (abort) { $("#sil-mp4").disabled = false; $("#sil-mp4").textContent = t("cut.cancel"); } // ปุ่มเดิมกลายเป็น "ยกเลิก"
    $("#sil-hint").innerHTML = t("cut.hint") + (IS_MOBILE && file?.size > 300 << 20 ? `<br><b>${t("cut.warnBig")}</b>` : "");
    draw();
  }
  window.addEventListener("langchange", render);

  // ---------- ไทม์ไลน์ ----------
  let peaks = null;
  function draw() {
    const dpr = window.devicePixelRatio || 1, W = Math.max(100, canvas.clientWidth) * dpr, H = canvas.height * dpr;
    if (canvas.width !== W) { canvas.width = W; peaks = null; }
    canvas.style.height = `${canvas.height}px`;
    const g = canvas.getContext("2d");
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, W, canvas.height);
    if (!pcm) return;
    if (!peaks) { // ค่าสูงสุดต่อพิกเซล (คำนวณครั้งเดียวต่อขนาด)
      peaks = new Float32Array(W);
      const per = pcm.length / W;
      for (let x = 0; x < W; x++) {
        let m = 0;
        for (let i = Math.floor(x * per), e = Math.floor((x + 1) * per); i < e; i += 4) m = Math.max(m, Math.abs(pcm[i]));
        peaks[x] = m;
      }
    }
    const h = canvas.height, sx = W / dur;
    g.fillStyle = "#fde2e2"; g.fillRect(0, 0, W, h); // ช่วงที่ถูกตัด = พื้นแดงอ่อน
    g.fillStyle = "#e6eeff";
    for (const r of ranges) g.fillRect(r.start * sx, 0, (r.end - r.start) * sx, h);
    const norm = 1 / Math.max(0.05, Math.max(...peaks));
    for (let x = 0; x < W; x++) {
      const tt = x / sx, kept = ranges.some((r) => tt >= r.start && tt < r.end);
      g.fillStyle = kept ? "#2563eb" : "#e48a8a";
      const ph = Math.max(1, peaks[x] * norm * (h / 2 - 2));
      g.fillRect(x, h / 2 - ph, 1, ph * 2);
    }
    if (video.src) { // ตำแหน่งที่กำลังเล่น
      g.fillStyle = "#111";
      g.fillRect(Math.round(video.currentTime * sx), 0, 2 * dpr, h);
    }
  }
  canvas.onclick = (e) => {
    if (!dur || !video.src) return;
    const b = canvas.getBoundingClientRect();
    video.currentTime = ((e.clientX - b.left) / b.width) * dur;
  };
  window.addEventListener("resize", () => probs && draw());

  // ---------- ปรับค่า ----------
  function recompute() {
    pref.minSilence = +$("#sil-ms").value; pref.pad = +$("#sil-pad").value; pref.skip = $("#sil-skip").checked;
    localStorage.setItem(PREF_KEY, JSON.stringify({ minSilence: pref.minSilence, pad: pref.pad, skip: pref.skip }));
    if (probs) ranges = computeRanges(probs, dur, pref);
    render();
  }
  $("#sil-ms").oninput = $("#sil-pad").oninput = $("#sil-skip").onchange = recompute;

  // ---------- ดูตัวอย่าง: เล่นไฟล์จริงแต่กระโดดข้ามช่วงที่ตัด ----------
  function tick() {
    if (pref.skip && ranges.length && !video.paused) {
      const tt = video.currentTime;
      const r = ranges.find((x) => tt < x.end);
      if (!r) video.pause();
      else if (tt < r.start - 0.02) video.currentTime = r.start;
    }
    draw();
    if (!video.paused) requestAnimationFrame(tick);
  }
  video.onplay = () => requestAnimationFrame(tick);
  video.onseeked = draw;

  // ---------- เลือกไฟล์ / วิเคราะห์ ----------
  function setFile(f) {
    file = f; probs = null; pcm = null; ranges = []; probe = null; probeP = null; peaks = null; method = null;
    isVideo = !!f && (f.type.startsWith("video") || /\.(mp4|mov|m4v|webm|mkv)$/i.test(f.name));
    if (url) URL.revokeObjectURL(url);
    url = null; video.removeAttribute("src"); video.load();
    $("#sil-body").hidden = true;
    msg(null);
    render();
  }

  // fps/ขนาดจากไฟล์ MP4/MOV (ใช้กับ EDL/FCPXML/วิดีโอ) — โหลด video-cut.js เฉพาะเมื่อเป็นไฟล์วิดีโอ
  function getProbe() {
    if (!isVideo) return Promise.resolve(null);
    probeP ??= import("./video-cut.js").then((m) => m.probeMp4(file)).catch((e) => (console.warn(e), null)).then((p) => {
      probe = p?.hasVideo ? p : null;
      if (probe) {
        const near = FPS_LIST.reduce((a, b) => (Math.abs(b - probe.fps) < Math.abs(a - probe.fps) ? b : a));
        $("#sil-fps").value = near;
      }
      return probe;
    });
    return probeP;
  }

  $("#sil-go").onclick = async () => {
    if (!file || busy) return;
    busy = true; render();
    const f = file, t0 = performance.now();
    try {
      msg("cut.decoding", {}, null);
      pcm ??= await fileToPcm(f);
      if (f !== file) return;
      dur = pcm.length / SAMPLE_RATE;
      msg("cut.analyzing", { p: 0 }, 0);
      const r = await detectSpeech(pcm, (p) => msg("cut.analyzing", { p: Math.round(p * 100) }, p * 100));
      if (f !== file) return;
      ({ probs, method } = r);
      ranges = computeRanges(probs, dur, pref);
      url = URL.createObjectURL(f);
      video.src = url;
      $("#sil-body").hidden = false;
      msg(null);
      getProbe().then(render);
      track("cut_analyze", { minutes: Math.ceil(dur / 60), method, sec: Math.round((performance.now() - t0) / 1000) });
    } catch (e) {
      console.error(e);
      msg("cut.error", { msg: t(e?.message || String(e)) }, null, true);
    } finally {
      busy = false; render();
    }
  };

  // ---------- ส่งออก ----------
  const fps = () => probe?.fps || +$("#sil-fps").value;
  // วิดีโอ: ปัดขอบให้ตรงเฟรม → ไฟล์ทุกแบบ (MP4/WAV/SRT/EDL) ได้เวลาเดียวกันพอดี
  const finalRanges = () => (isVideo ? snapRanges(ranges, fps()) : ranges);
  const exported = (format) => track("cut_export", { format, minutes: Math.ceil(dur / 60) });

  $("#sil-edl").onclick = async () => {
    await getProbe();
    saveAs(toEdl(finalRanges(), { name: file.name, fps: fps(), hasVideo: isVideo }), `${baseName(file.name)}_cut.edl`);
    exported("edl");
  };
  $("#sil-fcp").onclick = async () => {
    await getProbe();
    const w = probe ? (probe.rotation % 180 ? probe.height : probe.width) : 1920;
    const h = probe ? (probe.rotation % 180 ? probe.width : probe.height) : 1080;
    saveAs(toFcpxml(finalRanges(), { name: file.name, fps: fps(), width: w, height: h, duration: dur, audioRate: probe?.audioRate || 48000, audioChannels: probe?.audioChannels || 2 }),
      `${baseName(file.name)}_cut.fcpxml`, "application/xml");
    exported("fcpxml");
  };
  $("#sil-ff").onclick = async () => {
    await getProbe();
    saveAs(toFfmpegCmd(finalRanges(), { name: file.name, hasVideo: isVideo }), `${baseName(file.name)}_cut_ffmpeg.txt`);
    exported("ffmpeg");
  };
  $("#sil-srt").onclick = async () => {
    const segs = getSegments(file);
    if (!segs?.length) return;
    await getProbe();
    saveAs(toSrt(retimeSegments(segs, finalRanges())), `${baseName(file.name)}_cut.srt`);
    exported("srt");
  };
  $("#sil-wav").onclick = async () => {
    if (busy) return;
    busy = true; render();
    try {
      await getProbe();
      msg("cut.wavWorking", {}, null);
      // ถอดเสียงคุณภาพเต็ม (48kHz สเตอริโอ) ไม่ใช่ 16kHz ที่ใช้วิเคราะห์
      const SR = 48000;
      const buf = await new OfflineAudioContext(1, 1, SR).decodeAudioData(await file.arrayBuffer());
      const chs = Array.from({ length: Math.min(2, buf.numberOfChannels) }, (_, c) => buf.getChannelData(c));
      saveAs(toWav(cutChannels(chs, SR, finalRanges()), SR), `${baseName(file.name)}_cut.wav`);
      msg(null);
      exported("wav");
    } catch (e) {
      console.error(e);
      msg("cut.error", { msg: t("err.decode") }, null, true);
    } finally {
      busy = false; render();
    }
  };

  $("#sil-mp4").onclick = async () => {
    if (busy) return;
    if (abort) return abort.abort();
    const vc = await import("./video-cut.js").catch(() => null);
    if (!vc?.canCutVideo()) return msg("cut.err.webcodecs", {}, null, true);
    busy = true; render();
    abort = new AbortController();
    render();
    const t0 = performance.now();
    try {
      msg("cut.preparing", {}, 0);
      const p = await getProbe();
      if (!p) throw new Error("cut.err.container");
      const { blob, audioCodec } = await vc.cutVideo(file, p, ranges, {
        signal: abort.signal,
        onProgress: (x) => msg("cut.exporting", { p: Math.round(x * 100) }, x * 100),
      });
      const sec = (performance.now() - t0) / 1000;
      saveAs(blob, `${baseName(file.name)}_cut.mp4`);
      // เบราว์เซอร์ที่ไม่มีตัวเข้ารหัส AAC (เช่น Chromium บางรุ่น) จะได้เสียง Opus — บอกผู้ใช้ไว้
      msg(audioCodec === "opus" ? "cut.exportedOpus" : "cut.exported", { sec: fmt(sec), size: (blob.size / 1048576).toFixed(1) }, null);
      track("cut_export", { format: "mp4", minutes: Math.ceil(dur / 60), speed: +(dur / sec).toFixed(1) });
    } catch (e) {
      console.error(e);
      const key = /^(cut|err)\./.test(e?.message) ? e.message : "cut.err.encode"; // error ของไลบรารี → ข้อความกลาง
      msg(key === "cut.err.cancelled" ? key : "cut.error", { msg: t(key) }, null, key !== "cut.err.cancelled");
    } finally {
      busy = false; abort = null; render();
    }
  };

  render();
  return { setFile, refresh: render };
}

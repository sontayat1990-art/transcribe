// ตัวประสานงาน: ผูก UI เข้ากับโมดูลต่างๆ — logic เฉพาะทางอยู่ในโมดูลของมันเอง
// ข้อความที่แสดงทั้งหมดมาจาก i18n.js (t) — ห้ามเขียนข้อความภาษาใดภาษาหนึ่งตายตัวในไฟล์นี้
import { MODELS, DEFAULT_MODEL, MODEL_BY_LANG, LANGUAGES, WINDOW_SEC, CUT_SEARCH_SEC, SPEED, GPU_LIMIT_LEVELS } from "./config.js";
import { fileToPcm, splitWindows, slice, play, SAMPLE_RATE } from "./audio.js";
import { ASR } from "./asr.js";
import { createEditor } from "./editor.js";
import { download } from "./export.js";
import { saveProject, getProject, listProjects, deleteProject } from "./store.js";
import { detectGpu, FORCE_CPU, IS_MOBILE, DEVICE_MEMORY } from "./gpu.js";
import { renderDonate, renderThanks, recordJob, shouldAsk } from "./donate.js";
import { renderAd } from "./ads.js";
import { renderFeedback, fbContext, errorReportLink } from "./feedback.js";
import { initAnalytics, track } from "./analytics.js";
import { t, getLang, setLang, applyDom } from "./i18n.js";
import { initSilence } from "./silence-ui.js";

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmtDur = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
/** ระยะเวลาแบบอ่านง่าย เช่น "4 นาที", "1 ชม. 20 นาที" */
function fmtLong(s) {
  if (s < 60) return t("time.sec", { n: Math.max(1, Math.round(s)) });
  if (s < 3600) return t("time.min", { n: Math.round(s / 60) });
  const h = Math.floor(s / 3600), m = Math.round((s % 3600) / 60);
  if (m === 60) return t("time.hourOnly", { h: h + 1 });
  return m ? t("time.hour", { h, m }) : t("time.hourOnly", { h });
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const asr = new ASR();
let current = null; // project ที่เปิดอยู่ {id,name,language,task,model,segments,pcm}
let busy = false;
let gpuInfo = null;
let lastStatus = null; // {key, vars, pct} เก็บไว้แปลใหม่ตอนสลับภาษา
let device = null;
let thanksJob = null; // กล่องขอบริจาคหลังถอดเสร็จ (null = ไม่แสดง)

// ---------- render ส่วนที่ขึ้นกับภาษา ----------
function renderSelects() {
  const m = $("#model").value || DEFAULT_MODEL, l = $("#language").value || "th";
  $("#model").innerHTML = Object.entries(MODELS).map(([k, x]) => `<option value="${k}">${t(x.labelKey)}</option>`).join("");
  $("#language").innerHTML = LANGUAGES.map((k) => `<option value="${k}">${t("lang." + k)}</option>`).join("");
  $("#model").value = m; $("#language").value = l;
  const lv = +$("#limit-level").value || limitPref.level;
  $("#limit-level").innerHTML = GPU_LIMIT_LEVELS.map((n) => `<option value="${n}">${t("lbl.limitLevel", { n })}</option>`).join("");
  $("#limit-level").value = lv;
}

// ---------- จำกัดการใช้การ์ดจอ (จำค่าไว้ในเครื่อง) ----------
const LIMIT_KEY = "transcribe-web.gpuLimit";
const limitPref = { on: false, level: 50, ...JSON.parse(localStorage.getItem(LIMIT_KEY) || "{}") };
// ใช้ได้เฉพาะตอนมี GPU (โหมด CPU ช้าอยู่แล้ว ไม่ต้องพักเพิ่ม)
const limitLevel = () => (limitPref.on && gpuInfo?.ok ? limitPref.level : 100);
function saveLimit() {
  limitPref.on = $("#limit").checked;
  limitPref.level = +$("#limit-level").value;
  $("#limit-level").disabled = !limitPref.on;
  localStorage.setItem(LIMIT_KEY, JSON.stringify(limitPref));
  updateWarnings();
}

// ---------- คำเตือนก่อนเริ่ม: เครื่องไม่มี GPU / มือถือ / RAM น้อย / ประมาณเวลา ----------
let fileDuration = null;
function probeDuration(f) {
  return new Promise((res) => {
    const m = document.createElement(f.type.startsWith("audio") ? "audio" : "video");
    m.preload = "metadata";
    // ถอด src ก่อน revoke ไม่งั้นเบราว์เซอร์ยังโหลดต่อแล้วขึ้น ERR_FILE_NOT_FOUND blob:
    const done = (v) => { const u = m.src; m.removeAttribute("src"); m.load(); URL.revokeObjectURL(u); res(v); };
    m.onloadedmetadata = () => done(Number.isFinite(m.duration) ? m.duration : null);
    m.onerror = () => done(null);
    m.src = URL.createObjectURL(f);
  });
}

function updateWarnings() {
  if (!gpuInfo) return;
  const model = $("#model").value, lang = $("#language").value, dur = fileDuration;
  const noGpu = !gpuInfo.ok, slow = 100 / limitLevel();
  const items = [];
  if (noGpu) {
    let html = t("warn.noGpu");
    const [lo, hi] = SPEED.wasm[model] || [];
    if (dur && lo) html += `<br>${t("warn.cpuEstimate", { dur: fmtDur(dur), a: fmtLong((dur / hi) * slow), b: fmtLong((dur / lo) * slow) })}`;
    items.push(["high", html]);
  } else if (dur && SPEED.webgpu[model]) {
    items.push(["info", t("warn.gpuEstimate", { dur: fmtDur(dur), t: fmtLong((dur / SPEED.webgpu[model]) * slow) })]);
  }
  if (limitLevel() < 100) items.push(["info", t("warn.limitSlower", { n: limitPref.level, x: slow.toFixed(1).replace(/\.0$/, "") })]);
  if (IS_MOBILE) items.push(["mid", t("warn.mobile")]);
  if (DEVICE_MEMORY && DEVICE_MEMORY < 8 && model.startsWith("large")) items.push(["mid", t("warn.lowMem", { n: DEVICE_MEMORY })]);
  if (lang === "th" && model === "small") items.push(["mid", t("warn.smallThai")]);
  if (noGpu || IS_MOBILE) items.push(["info", `<b>${t("warn.altsTitle")}</b><ul>${t("warn.alts")}</ul>`]);
  $("#warn").hidden = !items.length;
  $("#warn").innerHTML = items.map(([lvl, html]) => `<div class="w ${lvl}">${html}</div>`).join("");
}

function renderGpu() {
  if (!gpuInfo) return;
  const g = gpuInfo;
  $("#gpu").innerHTML = g.ok
    ? `<span class="ok">${t("gpu.ok")}</span> · ${esc(g.name)}${g.f16 ? "" : " · " + t("gpu.noF16")}`
    : `<span class="error">✗ ${t(g.reason)}</span> — ${t("gpu.fallback")}`;
}

function status(key, vars = {}, pct = null) {
  lastStatus = { key, vars, pct };
  $("#status").hidden = false;
  if (vars.errKey) vars = { ...vars, msg: t(vars.errKey) };
  $("#status-text").textContent = t(key, vars) + (vars.etaSec != null ? t("st.eta", { t: fmtLong(vars.etaSec) }) : "");
  $("#status-bar").style.width = pct == null ? "0" : `${Math.max(0, Math.min(100, pct))}%`;
  $("#status-bar").parentElement.hidden = pct == null;
  $("#device").textContent = device ? t(`device.${device}`) : "";
  const fb = key === "st.error" ? errorReportLink() : null;
  $("#status-fb").hidden = !fb;
  if (fb) $("#status-fb").href = fb;
}

function renderAll() {
  renderSelects();
  renderGpu();
  updateWarnings();
  renderDonate($("#donate"));
  renderFeedback($("#feedback"));
  showThanks();
  if (lastStatus) status(lastStatus.key, lastStatus.vars, lastStatus.pct);
  editor.rerender();
  refreshHistory();
}

function showThanks() {
  renderThanks($("#thanks"), thanksJob, fmtLong, (ev) => {
    if (ev === "later" || ev === "snooze") thanksJob = null;
    track(`thanks_${ev}`);
  });
}

// ---------- init ----------
applyDom();
renderSelects();
renderDonate($("#donate"));
renderFeedback($("#feedback"));
renderAd($("#ad"));
initAnalytics();
$("#lang-switch").onclick = () => setLang(getLang() === "th" ? "en" : "th");

// เปลี่ยนภาษาในคลิป -> เลือกโมเดลที่เหมาะให้ (ถ้าผู้ใช้ยังไม่ได้เลือกโมเดลเอง และเครื่องมี GPU)
let modelPickedByUser = false;
$("#model").addEventListener("change", () => (modelPickedByUser = true));
$("#language").addEventListener("change", () => {
  if (!modelPickedByUser && gpuInfo?.ok !== false) $("#model").value = MODEL_BY_LANG[$("#language").value];
  updateWarnings();
});
$("#model").addEventListener("change", updateWarnings);
$("#limit").checked = limitPref.on;
$("#limit-level").disabled = !limitPref.on;
$("#limit").onchange = saveLimit;
$("#limit-level").onchange = saveLimit;
window.addEventListener("langchange", () => { renderAll(); track("lang_switch", { lang: getLang() }); });

detectGpu().then((g) => {
  gpuInfo = g;
  fbContext.gpu = g;
  renderGpu();
  if (!g.ok) {
    $("#model").value = "small";
    $("#limit").disabled = $("#limit-level").disabled = true;
  }
  updateWarnings();
  track("gpu_check", { webgpu: g.ok ? "yes" : "no", mobile: IS_MOBILE ? "yes" : "no" });
});

// ตัดช่วงเงียบ: ใช้ไฟล์เดียวกับที่เลือกไว้; ส่งซับให้เฉพาะเมื่อถอดเสียงไฟล์ชื่อเดียวกันแล้ว (SRT ตามเวลาใหม่)
const silence = initSilence($("#silence"), {
  getSegments: (f) => (f && current?.name === f.name ? current.segments : null),
  track,
});

const editor = createEditor($("#editor"), {
  onPlay: (line) => { const s = current.segments[line]; play(current.pcm, s.start, s.end); },
  onRelisten: async (line) => {
    if (busy) throw new Error("err.busy");
    const s = current.segments[line];
    await ensureModel(current.model);
    track("relisten");
    return asr.relisten(slice(current.pcm, s.start, s.end), { language: current.language, task: current.task });
  },
  onChange: () => saveProject(current).then(refreshHistory),
});

// ---------- เลือกไฟล์ ----------
let file = null;
const drop = $("#drop");
drop.onclick = () => $("#file").click();
drop.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") $("#file").click(); };
$("#file").onchange = (e) => pick(e.target.files[0]);
["dragover", "dragenter"].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add("over"); }));
["dragleave", "drop"].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.remove("over"); }));
drop.addEventListener("drop", (e) => pick(e.dataTransfer.files[0]));
async function pick(f) {
  if (!f) return;
  file = f;
  silence.setFile(f);
  $("#picked").textContent = `${f.name} (${(f.size / 1048576).toFixed(1)} MB)`;
  $("#go").disabled = busy;
  fileDuration = await probeDuration(f);
  if (fileDuration) $("#picked").textContent += ` · ${fmtDur(fileDuration)}`;
  updateWarnings();
}

// ---------- โมเดล ----------
let loadedModel = null;
async function ensureModel(key) {
  if (loadedModel === key) return;
  status("st.loadingModel", {}, 0);
  const r = await asr.load(key, (p) => {
    if (p.total) status("st.downloading", { a: (p.loaded / 1048576).toFixed(0), b: (p.total / 1048576).toFixed(0) }, p.percent);
  }, { forceCpu: FORCE_CPU });
  loadedModel = key;
  if (r.device) device = r.device;
}

// ---------- ถอดเสียง ----------
$("#go").onclick = async () => {
  if (!file || busy) return;
  thanksJob = null; showThanks();
  busy = true; $("#go").disabled = true;
  let t0;
  try {
    // ข้อมูลเครื่องสำหรับปุ่มแจ้งปัญหา (ตั้งก่อน decode เผื่อพังตั้งแต่ขั้นแรก)
    Object.assign(fbContext, {
      model: $("#model").value, language: $("#language").value, task: $("#task").value,
      minutes: fileDuration ? Math.ceil(fileDuration / 60) : null, speed: null, error: null,
      gpuLimit: limitLevel() < 100 ? limitLevel() : null,
    });
    status("st.decoding");
    const pcm = await fileToPcm(file);
    const duration = pcm.length / SAMPLE_RATE;
    current = {
      id: crypto.randomUUID(), name: file.name, created: Date.now(),
      language: $("#language").value, task: $("#task").value, model: $("#model").value,
      segments: [], pcm,
    };
    $("#result").hidden = false;
    $("#result-name").textContent = current.name;
    editor.setSegments(current.segments);
    fbContext.minutes = Math.ceil(duration / 60);

    await ensureModel(current.model);
    t0 = performance.now(); // จับเวลาเฉพาะการถอดเสียง ไม่รวมดาวน์โหลดโมเดล
    const windows = splitWindows(pcm, WINDOW_SEC, CUT_SEARCH_SEC);
    for (const [i, w] of windows.entries()) {
      // ETA จากความเร็วจริง (รวมเวลาพักถ้าจำกัด GPU) — เริ่มแสดงหลังช่วงแรก
      const doneSec = w.start / SAMPLE_RATE, elapsed = (performance.now() - t0) / 1000;
      const etaSec = i > 0 ? ((duration - doneSec) * elapsed) / doneSec : null;
      status("st.transcribing", { pos: fmtDur(doneSec), dur: fmtDur(duration), i: i + 1, n: windows.length, etaSec },
        (w.start / pcm.length) * 100);
      const tw = performance.now();
      const segs = await asr.transcribe(pcm.subarray(w.start, w.end), {
        language: current.language, task: current.task, offset: w.start / SAMPLE_RATE,
      });
      current.segments.push(...segs);
      editor.setSegments(current.segments, { live: true });
      // จำกัด GPU แบบ duty cycle: ทำงาน work ms แล้วพัก work*(100/n-1) → โหลดเฉลี่ย ≈ n%
      const lvl = limitLevel();
      if (lvl < 100 && i < windows.length - 1) {
        const rest = (performance.now() - tw) * (100 / lvl - 1);
        status("st.resting", { s: (rest / 1000).toFixed(1), n: lvl, pos: fmtDur(w.end / SAMPLE_RATE), dur: fmtDur(duration) },
          (w.end / pcm.length) * 100);
        await sleep(rest);
      }
    }
    const sec = (performance.now() - t0) / 1000, x = duration / sec;
    Object.assign(fbContext, { device, speed: x.toFixed(2) });
    status(x >= 1 ? "st.done" : "st.doneSlow",
      { dur: fmtDur(duration), sec: fmtDur(sec), x: (x >= 1 ? x : 1 / x).toFixed(1) }, 100);
    // สถิติ: เฉพาะตัวเลข/ชนิด ไม่ส่งชื่อไฟล์หรือข้อความ
    track("transcribe_done", {
      minutes: Math.ceil(duration / 60), model: current.model, language: current.language, task: current.task, device,
      speed: Math.round(duration / sec),
    });
    await saveProject(current);
    refreshHistory();
    silence.refresh(); // มีซับแล้ว → เปิดปุ่ม SRT ตามเวลาใหม่
    // ช่วงที่คนเพิ่งได้ประโยชน์ = ขอบริจาค (ข้ามคลิปสั้น / คนที่กด "ไม่ต้องถาม")
    const job = recordJob(duration, sec);
    if (shouldAsk(job)) { thanksJob = job; showThanks(); track("thanks_shown", { minutes: Math.ceil(duration / 60) }); }
  } catch (e) {
    console.error(e);
    Object.assign(fbContext, { device, error: e?.message || String(e) });
    status("st.error", { errKey: e?.message || String(e) }); // แปลตอนแสดง เพื่อให้สลับภาษาได้
    track("transcribe_error", { model: current?.model, device });
  } finally {
    busy = false; $("#go").disabled = !file;
  }
};

// ---------- ส่งออก ----------
document.querySelectorAll("[data-export]").forEach((b) =>
  (b.onclick = () => {
    if (!current) return;
    download(current.segments, b.dataset.export, current.name);
    track("export", { format: b.dataset.export });
  }));
$("#copy").onclick = async () => {
  if (!current) return;
  await navigator.clipboard.writeText(current.segments.map((s) => s.text).join("\n"));
  $("#copy").textContent = t("btn.copied");
  setTimeout(() => ($("#copy").textContent = t("btn.copy")), 1500);
  track("export", { format: "copy" });
};

// ---------- ประวัติ (เก็บในเครื่อง) ----------
async function refreshHistory() {
  const list = await listProjects();
  const locale = getLang() === "th" ? "th-TH" : "en-GB";
  $("#history").innerHTML = list.length
    ? list.map((p) => `<div class="hist">
        <div><b>${esc(p.name)}</b><div class="muted small">${new Date(p.created).toLocaleString(locale)} · ${fmtDur(p.duration)} · ${t("lang." + p.language)} · ${t("hist.lines", { n: p.segments.length })}</div></div>
        <div><button data-open="${p.id}">${t("btn.open")}</button> <button data-del="${p.id}">${t("btn.delete")}</button></div></div>`).join("")
    : `<div class="muted">${t("hist.empty")}</div>`;
}
$("#history").onclick = async (e) => {
  const openId = e.target.dataset.open, delId = e.target.dataset.del;
  if (openId) {
    current = await getProject(openId);
    thanksJob = null; showThanks();
    $("#result").hidden = false;
    $("#result-name").textContent = current.name;
    editor.setSegments(current.segments);
    $("#result").scrollIntoView({ behavior: "smooth" });
  }
  if (delId && confirm(t("hist.confirmDelete"))) {
    await deleteProject(delId);
    if (current?.id === delId) { current = null; $("#result").hidden = true; }
    refreshHistory();
  }
};
refreshHistory();

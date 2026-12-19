// หน้า "ลบพื้นหลังรูป": ผูก UI กับ worker (rmbg-worker.js) และ compose.js
// ข้อความทั้งหมดมาจาก t() (i18n-rmbg.js) — ห้ามเขียนข้อความตายตัวในไฟล์นี้
import "./i18n-rmbg.js"; // ต้อง import ก่อนเรียก applyDom (เติมคีย์ rb.* เข้า DICT)
import { t, getLang, setLang, applyDom } from "../js/i18n.js";
import { detectGpu, FORCE_CPU, IS_MOBILE } from "../js/gpu.js";
import { renderDonate, qrUrl } from "../js/donate.js";
import { renderFeedback, fbContext } from "../js/feedback.js";
import { initAnalytics, track } from "../js/analytics.js";
import { DONATE } from "../js/config.js";
import { RMBG_MODELS, DEFAULT_RMBG, CPU_RMBG, MAX_SIDE, WARN_MOBILE, ASK_AFTER_IMAGES, ASK_AGAIN_EVERY } from "./rmbg-config.js";
import { toCanvas, compose } from "./compose.js";

const $ = (s) => document.querySelector(s);
const FFLATE_URL = "https://cdn.jsdelivr.net/npm/fflate@0.8.2/esm/browser.js"; // MIT, โหลดเมื่อกด ZIP เท่านั้น
const COUNT_KEY = "remove-bg.count";
const SNOOZE_KEY = "remove-bg.donateSnooze";
const ASKED_KEY = "remove-bg.askedAt"; // จำนวนรูปสะสมตอนที่ขอครั้งล่าสุด
const maxSide = IS_MOBILE ? MAX_SIDE.mobile : MAX_SIDE.desktop;

let gpuInfo = null, worker = null, ready = null, busy = false, lastStatus = null, runDevice = null, runDtype = null;
let nextId = 1, thanksShown = false, thanksN = 0, gpuBroken = false; // gpuBroken: WebGPU รันไม่ผ่าน → ใช้ CPU แทน
/** item = {id, file, name, beforeUrl, srcW, srcH, state:"wait"|"run"|"done"|"err", cut, out:{blob,url,width,height,ext}, ms, err} */
const items = [];

// ---------- worker ----------
const pending = new Map();
let reqId = 0;
function getWorker() {
  if (worker) return worker;
  worker = new Worker(new URL("./rmbg-worker.js", import.meta.url), { type: "module" });
  worker.onmessage = ({ data: m }) => {
    if (m.type === "progress") return onProgress(m);
    const p = pending.get(m.id);
    if (!p) return;
    pending.delete(m.id);
    m.type === "error" ? p.reject(new Error(m.message)) : p.resolve(m);
  };
  worker.onerror = (e) => { for (const p of pending.values()) p.reject(new Error(e.message || "worker")); pending.clear(); };
  return worker;
}
function call(msg, transfer) {
  const id = ++reqId;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    getWorker().postMessage({ ...msg, id }, transfer || []);
  });
}

const useCpu = () => FORCE_CPU || gpuBroken || gpuInfo?.ok === false;
function modelKey() {
  const q = new URLSearchParams(location.search).get("model"); // ?model=fast สำหรับทดสอบ
  const k = RMBG_MODELS[q] ? q : $("#model").value || DEFAULT_RMBG;
  return useCpu() && !RMBG_MODELS[k].dtype.wasm ? CPU_RMBG : k;
}

async function loadModel() {
  const key = modelKey(), cpu = useCpu();
  if (ready?.key === key && ready.cpu === cpu) return ready.p;
  const p = call({ type: "load", model: RMBG_MODELS[key], forceCpu: cpu }).then((m) => {
    if (m.device) { runDevice = m.device; runDtype = m.dtype ?? runDtype; }
    Object.assign(fbContext, { model: key, device: runDevice });
    showDevice();
    return m;
  });
  ready = { key, cpu, p };
  p.catch(() => (ready = null));
  return p;
}

function onProgress(m) {
  if (!m.total) return;
  status("rb.status.load", { pct: Math.round((m.loaded / m.total) * 100), mb: Math.round(m.total / 1048576) }, (m.loaded / m.total) * 100);
}

// ---------- UI helpers ----------
function status(key, vars = {}, pct = null) {
  lastStatus = { key, vars, pct };
  $("#status").hidden = false;
  $("#status-text").innerHTML = t(key, vars);
  if (pct != null) $("#status-bar").style.width = `${Math.min(100, pct)}%`;
}
function showDevice() {
  $("#device").textContent = runDevice ? t(`rb.device.${runDevice}`, { dtype: runDtype || "" }) : "";
}
function showGpu() {
  const el = $("#gpu");
  if (!gpuInfo) return (el.textContent = t("gpu.checking"));
  el.className = "small " + (gpuInfo.ok ? "ok" : "muted");
  el.textContent = gpuInfo.ok ? `${t("gpu.ok")} · ${gpuInfo.name}` : `${t(gpuInfo.reason)} — ${t("rb.gpu.cpu")}`;
}
function renderModels() {
  const sel = $("#model"), cur = sel.value || DEFAULT_RMBG;
  const dev = useCpu() ? "wasm" : gpuInfo?.f16 === false ? "noF16" : "webgpu";
  const list = Object.entries(RMBG_MODELS).filter(([, m]) => m.dtype[dev]); // ซ่อนรุ่นที่ใช้กับเครื่องนี้ไม่ได้
  sel.innerHTML = list.map(([k, m]) => `<option value="${k}">${t(m.labelKey, { mb: m.mb[dev] })}</option>`).join("");
  sel.value = list.some(([k]) => k === cur) ? cur : list[0]?.[0];
}
function renderModeHelp() {
  const mode = $("#mode").value;
  $("#mode-help").textContent = t(`rb.help.${mode}`);
  $("#color-wrap").hidden = mode !== "color";
}
function updateGo() {
  const n = items.filter((x) => x.state === "wait").length;
  $("#go").disabled = busy || !n;
  $("#go").textContent = n > 1 ? t("rb.btn.startN", { n }) : t("rb.btn.start");
  $("#dl-all").disabled = busy || !items.some((x) => x.out);
  $("#results").hidden = !items.length;
}
function updateWarnings() {
  const w = [];
  const waiting = items.filter((x) => x.state === "wait");
  const mp = waiting.reduce((s, x) => s + (x.srcW * x.srcH || 0), 0) / 1e6;
  if (useCpu()) w.push(["mid", t("rb.warn.cpu")]);
  if (IS_MOBILE) w.push(["info", t("rb.warn.mobile", { count: WARN_MOBILE.count, max: maxSide })]);
  if (waiting.length > (IS_MOBILE ? WARN_MOBILE.count : 30) || (IS_MOBILE && mp > WARN_MOBILE.mp * WARN_MOBILE.count))
    w.push(["mid", t("rb.warn.many", { n: waiting.length, mp: Math.round(mp) })]);
  $("#warn").hidden = !w.length;
  $("#warn").innerHTML = w.map(([lv, s]) => `<div class="w ${lv}">${s}</div>`).join("");
}

const outName = (it) => `${it.name.replace(/\.[^.]+$/, "")}-${{ square: "white", transparent: "nobg", color: "bg" }[it.outMode]}.${it.out.ext}`;

function itemHtml(it) {
  const after = it.out
    ? `<img src="${it.out.url}" alt="">`
    : `<div class="rb-ph">${it.state === "run" ? '<span class="spin"></span>' : ""}</div>`;
  let st = t(`rb.st.${it.state}`);
  if (it.state === "done") st = t("rb.st.done", { w: it.out.width, h: it.out.height, kb: Math.round(it.out.blob.size / 1024), sec: (it.ms / 1000).toFixed(1) });
  if (it.state === "err") st = `${t("rb.st.err")}: ${t(it.err)}`;
  if (it.resized) st += ` · ${t("rb.st.resized", { w: it.srcW, h: it.srcH })}`;
  return `
    <div class="rb-pair">
      <figure><img src="${it.beforeUrl}" alt=""><figcaption>${t("rb.before")}</figcaption></figure>
      <figure class="rb-after ${it.outMode === "transparent" || !it.out ? "checker" : ""}">${after}<figcaption>${t("rb.after")}</figcaption></figure>
    </div>
    <div class="rb-meta">
      <span class="rb-name" title=""></span>
      <span class="muted small ${it.state === "err" ? "error" : ""}">${st}</span>
      <span class="row-actions">
        ${it.out ? `<a class="btn primary-link" data-dl="${it.id}" href="${it.out.url}" download="">${t("rb.btn.dl")}</a>` : ""}
        <button data-rm="${it.id}" ${it.state === "run" ? "disabled" : ""}>${t("rb.btn.remove")}</button>
      </span>
    </div>`;
}
function renderItem(it) {
  let el = document.getElementById(`it-${it.id}`);
  if (!el) {
    el = document.createElement("div");
    el.className = "rb-item";
    el.id = `it-${it.id}`;
    $("#list").appendChild(el);
  }
  el.innerHTML = itemHtml(it);
  el.querySelector(".rb-name").textContent = it.name; // ชื่อไฟล์ผ่าน textContent (กัน HTML injection)
  const a = el.querySelector("[data-dl]");
  if (a) a.download = outName(it);
}
const renderList = () => items.forEach(renderItem);

// ---------- เพิ่มรูป ----------
async function addFiles(files) {
  let added = 0;
  for (const file of files) {
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) continue;
    const it = { id: nextId++, file, name: file.name || `image-${Date.now()}.png`, beforeUrl: URL.createObjectURL(file), state: "wait" };
    try {
      const bm = await createImageBitmap(file);
      it.srcW = bm.width; it.srcH = bm.height;
      bm.close();
    } catch {
      it.state = "err"; it.err = "rb.err.decode";
    }
    items.push(it);
    renderItem(it);
    added++;
  }
  if (!added && files.length) status("rb.err.notImage");
  updateGo();
  updateWarnings();
  if (added) track("rmbg_add", { n: added });
}

// ---------- ประมวลผล ----------
async function processAll() {
  if (busy) return;
  busy = true;
  updateGo();
  const queue = items.filter((x) => x.state === "wait");
  const t0 = performance.now();
  let ok = 0, msSum = 0;
  try {
    status("rb.status.init", {}, 0);
    await loadModel();
  } catch (e) {
    fbContext.error = e.message;
    status("rb.err.load", { msg: t(e.message) });
    busy = false; updateGo();
    return;
  }
  for (let i = 0; i < queue.length; i++) {
    const it = queue[i];
    if (!items.includes(it)) continue; // ผู้ใช้ลบออกระหว่างรอ
    status("rb.status.run", { i: i + 1, n: queue.length }, (i / queue.length) * 100);
    it.state = "run"; renderItem(it);
    try {
      const scale = Math.min(1, maxSide / Math.max(it.srcW, it.srcH));
      it.resized = scale < 1;
      const bitmap = await createImageBitmap(it.file, it.resized
        ? { resizeWidth: Math.round(it.srcW * scale), resizeHeight: Math.round(it.srcH * scale), resizeQuality: "high" }
        : {});
      const r = await runWithFallback(bitmap, it);
      it.cut = toCanvas(r.width, r.height, r.rgba);
      it.ms = r.ms;
      await recompose(it);
      it.state = "done";
      ok++; msSum += r.ms;
    } catch (e) {
      it.state = "err";
      it.err = e.message?.startsWith("rb.") ? e.message : "rb.err.run";
      fbContext.error = e.message;
      console.error(e);
    }
    renderItem(it);
  }
  const sec = ((performance.now() - t0) / 1000).toFixed(1);
  status("rb.status.done", { n: ok, sec }, 100);
  busy = false;
  updateGo();
  updateWarnings();
  if (ok) {
    track("rmbg_done", { n: ok, model: modelKey(), device: runDevice, mode: $("#mode").value, avg_ms: Math.round(msSum / ok) });
    afterBatch(ok);
  }
}

/** รันโมเดล — ถ้า WebGPU พัง (การ์ด/ไดรเวอร์ไม่รองรับบาง op, หน่วยความจำไม่พอ) สลับไป CPU แล้วลองใหม่ครั้งเดียว */
async function runWithFallback(bitmap, it) {
  const copy = runDevice === "webgpu" && !gpuBroken ? await createImageBitmap(bitmap) : null; // bitmap ถูกโอนไป worker แล้วใช้ซ้ำไม่ได้
  try {
    return await call({ type: "run", bitmap }, [bitmap]);
  } catch (e) {
    if (!copy) throw e;
    console.warn("WebGPU run failed → CPU", e);
    fbContext.error = `webgpu: ${e.message}`;
    gpuBroken = true;
    worker.terminate(); worker = null; ready = null; pending.clear();
    renderModels(); updateWarnings();
    status("rb.status.init", {}, 0);
    await loadModel();
    return call({ type: "run", bitmap: copy }, [copy]);
  }
}

async function recompose(it) {
  if (!it.cut) return;
  const mode = $("#mode").value;
  const out = await compose(it.cut, { mode, color: $("#color").value });
  if (it.out) URL.revokeObjectURL(it.out.url);
  it.out = { ...out, url: URL.createObjectURL(out.blob) };
  it.outMode = mode;
}
let recomposeTimer = 0;
function recomposeAll() {
  clearTimeout(recomposeTimer);
  recomposeTimer = setTimeout(async () => {
    for (const it of items.filter((x) => x.cut)) { await recompose(it); renderItem(it); }
    updateGo();
  }, 150);
}

// ---------- ดาวน์โหลด ----------
async function downloadAll() {
  const done = items.filter((x) => x.out);
  if (!done.length) return;
  if (done.length === 1) return saveBlob(done[0].out.blob, outName(done[0]));
  const prev = lastStatus;
  status("rb.status.zip");
  const { zipSync } = await import(FFLATE_URL);
  const files = {}, used = new Set();
  for (const it of done) {
    let name = outName(it), n = 1;
    while (used.has(name)) name = outName(it).replace(/(\.\w+)$/, `-${++n}$1`);
    used.add(name);
    files[name] = [new Uint8Array(await it.out.blob.arrayBuffer()), { level: 0 }]; // PNG/JPG บีบอัดแล้ว ไม่ต้องบีบซ้ำ
  }
  saveBlob(new Blob([zipSync(files)], { type: "application/zip" }), "remove-bg.zip");
  if (prev) status(prev.key, prev.vars, prev.pct);
  track("rmbg_download", { kind: "zip", n: done.length });
}
function saveBlob(blob, name) {
  const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: name });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}

// ---------- ขอบริจาคแบบเบาๆ หลังทำเสร็จ (ไม่เกินครั้งเดียวต่อการเปิดหน้า) ----------
function afterBatch(n) {
  const total = +(localStorage.getItem(COUNT_KEY) || 0) + n;
  localStorage.setItem(COUNT_KEY, String(total));
  // ถามครั้งแรกเมื่อครบ ASK_AFTER_IMAGES รูป แล้วเว้นทุก ASK_AGAIN_EVERY รูป (ไม่ถามซ้ำทุกครั้งที่เปิดหน้า)
  const next = +(localStorage.getItem(ASKED_KEY) || 0) + (localStorage.getItem(ASKED_KEY) ? ASK_AGAIN_EVERY : ASK_AFTER_IMAGES);
  if (thanksShown || total < next || Date.now() < +(localStorage.getItem(SNOOZE_KEY) || 0) || !DONATE.promptpayQr) return;
  localStorage.setItem(ASKED_KEY, String(total));
  thanksShown = true; thanksN = total;
  renderThanksBox();
  track("thanks_show", { page: "rmbg" });
}
function renderThanksBox() {
  const el = $("#thanks");
  if (!thanksN) return;
  const qr = qrUrl();
  el.hidden = false;
  el.innerHTML = `
    <div class="thanks">
      <a href="${qr}" target="_blank" rel="noopener" data-ev="qr"><img src="${qr}" alt="PromptPay QR" class="qr-mini"></a>
      <div class="thanks-body">
        <b>${t("rb.thx.title", { n: thanksN })}</b>
        <p>${t("rb.thx.text")}</p>
        <div class="row-actions">
          <a class="btn primary-link" href="${qr}" target="_blank" rel="noopener" data-ev="qr">${t("rb.thx.btnQr")}</a>
          <button data-ev="later">${t("rb.thx.later")}</button>
          <button data-ev="snooze">${t("rb.thx.snooze")}</button>
        </div>
      </div>
    </div>`;
  el.querySelectorAll("[data-ev]").forEach((b) => b.addEventListener("click", () => {
    const ev = b.dataset.ev;
    track(`thanks_${ev}`, { page: "rmbg" });
    if (ev === "snooze") localStorage.setItem(SNOOZE_KEY, String(Date.now() + 30 * 864e5));
    if (ev !== "qr") { el.hidden = true; thanksN = 0; }
  }));
}

// ---------- events ----------
const drop = $("#drop"), input = $("#file");
drop.onclick = () => input.click();
drop.onkeydown = (e) => (e.key === "Enter" || e.key === " ") && input.click();
input.onchange = () => { addFiles([...input.files]); input.value = ""; };
drop.ondragover = (e) => { e.preventDefault(); drop.classList.add("over"); };
drop.ondragleave = () => drop.classList.remove("over");
// รับ drop ทั้งหน้า (รวมกรอบ #drop ที่ bubble ขึ้นมา) — วางพลาดนอกกรอบก็ไม่ให้เบราว์เซอร์เปิดรูปแทนหน้าเว็บ
window.addEventListener("dragover", (e) => e.preventDefault());
window.addEventListener("drop", (e) => {
  e.preventDefault();
  drop.classList.remove("over");
  if (e.dataTransfer?.files?.length) addFiles([...e.dataTransfer.files]);
});
window.addEventListener("paste", (e) => {
  const files = [...(e.clipboardData?.files || [])];
  if (files.length) { e.preventDefault(); addFiles(files); }
});
$("#go").onclick = processAll;
$("#mode").onchange = () => { renderModeHelp(); recomposeAll(); };
$("#color").oninput = recomposeAll;
$("#dl-all").onclick = downloadAll;
$("#clear").onclick = () => {
  for (let i = items.length - 1; i >= 0; i--) if (items[i].state !== "run") removeItem(items[i]);
};
$("#list").addEventListener("click", (e) => {
  const rm = e.target.closest("[data-rm]");
  if (rm) removeItem(items.find((x) => x.id === +rm.dataset.rm));
  if (e.target.closest("[data-dl]")) track("rmbg_download", { kind: "one", mode: $("#mode").value });
});
function removeItem(it) {
  if (!it || it.state === "run") return;
  URL.revokeObjectURL(it.beforeUrl);
  if (it.out) URL.revokeObjectURL(it.out.url);
  items.splice(items.indexOf(it), 1);
  document.getElementById(`it-${it.id}`)?.remove();
  updateGo(); updateWarnings();
}
$("#lang-switch").onclick = () => setLang(getLang() === "th" ? "en" : "th");
window.addEventListener("langchange", () => {
  renderAll();
  track("lang_switch", { lang: getLang() });
});

function renderAll() {
  showGpu(); renderModels(); renderModeHelp(); updateGo(); updateWarnings(); showDevice();
  renderDonate($("#donate")); renderFeedback($("#feedback")); renderList(); renderThanksBox();
  if (lastStatus) status(lastStatus.key, lastStatus.vars, lastStatus.pct);
}

// ---------- init ----------
Object.assign(fbContext, { language: "-", task: "remove-bg" });
applyDom();
renderAll();
initAnalytics();
detectGpu().then((g) => {
  gpuInfo = g;
  fbContext.gpu = g;
  renderAll();
  track("gpu_check", { ok: g.ok, page: "rmbg" });
});

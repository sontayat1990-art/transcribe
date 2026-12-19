// กล่องบริจาค — ตั้งค่าที่ config.js (DONATE), ข้อความอยู่ใน i18n.js (don.*)
import { DONATE, ADS } from "./config.js";
import { t } from "./i18n.js";

/** path รูป QR ใน config เป็น path จาก root ของเว็บ — แปลงเป็น URL เต็มให้ใช้ได้จากหน้าในโฟลเดอร์ย่อย (เช่น remove-bg/) */
export const qrUrl = () => DONATE.promptpayQr && new URL(DONATE.promptpayQr, new URL("../", import.meta.url)).href;

export function renderDonate(el) {
  const { promptpayName, kofi } = DONATE;
  const promptpayQr = qrUrl();
  const qr = promptpayQr
    ? `<a href="${promptpayQr}" target="_blank" rel="noopener" title="${t("don.zoom")}"><img src="${promptpayQr}" alt="PromptPay QR" class="qr qr-img" loading="lazy"></a>${promptpayName ? `<div class="muted small">${promptpayName}</div>` : ""}`
    : `<div class="qr qr-empty">${t("don.qrEmpty")}</div>`;
  el.innerHTML = `
    <div class="donate">
      <div class="donate-qr">${qr}</div>
      <div>
        <b>${t(ADS.enabled ? "don.freeAds" : "don.free")}</b>
        <p class="muted">${t("don.message")}</p>
        <p class="muted small">${t("don.scan")}</p>
        ${kofi ? `<a class="btn" href="${kofi}" target="_blank" rel="noopener">${t("don.kofi")}</a>` : ""}
      </div>
    </div>`;
}

// ---------- ขอบริจาคตอนถอดเสียงเสร็จ (ช่วงที่คนเพิ่งได้ประโยชน์) ----------
// ประเมินว่าพิมพ์เองใช้เวลา ~4 เท่าของความยาวคลิป (ค่าต่ำสุดที่คนถอดเทปมืออาชีพใช้ — ไม่โม้)
export const TYPING_FACTOR = 4;
const MIN_CLIP_SEC = 30; // คลิปสั้นกว่านี้ไม่ขอ (ไม่คุ้มที่จะรบกวน)
const SNOOZE_DAYS = 30;
const STATS_KEY = "transcribe-web.saved"; // { sec, jobs } สะสมในเครื่องนี้เท่านั้น
const SNOOZE_KEY = "transcribe-web.donateSnooze";

const getStats = () => ({ sec: 0, jobs: 0, ...JSON.parse(localStorage.getItem(STATS_KEY) || "{}") });

/** บันทึกงานที่เสร็จ แล้วคืนตัวเลขสำหรับกล่องขอบคุณ — เรียกครั้งเดียวต่องาน */
export function recordJob(durSec, procSec) {
  const saved = Math.max(0, durSec * TYPING_FACTOR - procSec);
  const s = getStats();
  s.sec += saved; s.jobs += 1;
  localStorage.setItem(STATS_KEY, JSON.stringify(s));
  return { durSec, typingSec: durSec * TYPING_FACTOR, saved, totalSec: s.sec, jobs: s.jobs };
}

export const shouldAsk = (job) =>
  job.durSec >= MIN_CLIP_SEC && job.saved >= 60 && Date.now() > +(localStorage.getItem(SNOOZE_KEY) || 0);

/**
 * กล่อง "เสร็จแล้ว ประหยัดไป X" + QR เล็ก — fmt(sec) แปลงวินาทีเป็นข้อความ (ส่งมาจาก app.js)
 * onEvent(name) ใช้เก็บสถิติ (แสดง/คลิก/ปิด)
 */
export function renderThanks(el, job, fmt, onEvent = () => {}) {
  if (!job) { el.hidden = true; return; }
  const { promptpayQr, kofi } = DONATE;
  el.hidden = false;
  el.innerHTML = `
    <div class="thanks">
      ${promptpayQr ? `<a href="${promptpayQr}" target="_blank" rel="noopener" data-ev="qr" title="${t("don.zoom")}"><img src="${promptpayQr}" alt="PromptPay QR" class="qr-mini"></a>` : ""}
      <div class="thanks-body">
        <b>${t("thx.title", { saved: fmt(job.saved) })}</b>
        <p class="muted small">${t("thx.detail", { dur: fmt(job.durSec), typing: fmt(job.typingSec) })}</p>
        ${job.jobs > 1 ? `<p class="small">${t("thx.total", { n: job.jobs, total: fmt(job.totalSec) })}</p>` : ""}
        <p>${t(ADS.enabled ? "thx.askAds" : "thx.ask")}</p>
        <div class="row-actions">
          ${promptpayQr ? `<a class="btn primary-link" href="${promptpayQr}" target="_blank" rel="noopener" data-ev="qr">${t("thx.btnQr")}</a>` : ""}
          ${kofi ? `<a class="btn" href="${kofi}" target="_blank" rel="noopener" data-ev="kofi">${t("don.kofi")}</a>` : ""}
          <button data-ev="later">${t("thx.later")}</button>
          <button data-ev="snooze">${t("thx.snooze")}</button>
        </div>
      </div>
    </div>`;
  el.querySelectorAll("[data-ev]").forEach((b) =>
    b.addEventListener("click", () => {
      const ev = b.dataset.ev;
      onEvent(ev);
      if (ev === "snooze") localStorage.setItem(SNOOZE_KEY, String(Date.now() + SNOOZE_DAYS * 864e5));
      if (ev === "later" || ev === "snooze") el.hidden = true;
    }));
}

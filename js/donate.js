// กล่องบริจาค — ตั้งค่าที่ config.js (DONATE), ข้อความอยู่ใน i18n.js (don.*)
import { DONATE, ADS } from "./config.js";
import { t } from "./i18n.js";

export function renderDonate(el) {
  const { promptpayQr, promptpayName, kofi } = DONATE;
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

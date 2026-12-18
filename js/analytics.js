// สถิติการใช้งาน (ปิดเป็นค่าเริ่มต้น) — ตั้งค่าใน config.js > ANALYTICS
// กฎ: ส่งเฉพาะตัวเลข/ชนิด (ความยาวคลิป, โมเดล, ภาษา, device) ห้ามส่งชื่อไฟล์หรือข้อความที่ถอดได้
//   initAnalytics()            โหลดสคริปต์ของผู้ให้บริการ
//   track(name, params)        นับเหตุการณ์ เช่น track("transcribe_done", {minutes: 3, model: "turbo"})
import { ANALYTICS } from "./config.js";

function addScript(src, attrs = {}) {
  const s = document.createElement("script");
  s.src = src;
  s.async = true;
  for (const [k, v] of Object.entries(attrs)) s.setAttribute(k, v);
  document.head.appendChild(s);
}

export function initAnalytics() {
  const a = ANALYTICS;
  if (a.provider === "cloudflare" && a.cloudflareToken) {
    // นับ page view อย่างเดียว ไม่ใช้ cookie (ไม่รองรับ custom event)
    addScript("https://static.cloudflareinsights.com/beacon.min.js", { "data-cf-beacon": JSON.stringify({ token: a.cloudflareToken }) });
  } else if (a.provider === "goatcounter" && a.goatcounterCode) {
    addScript("https://gc.zgo.at/count.js", { "data-goatcounter": `https://${a.goatcounterCode}.goatcounter.com/count` });
  } else if (a.provider === "ga4" && a.ga4Id) {
    addScript(`https://www.googletagmanager.com/gtag/js?id=${a.ga4Id}`);
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag("js", new Date());
    window.gtag("config", a.ga4Id, { anonymize_ip: true });
  }
}

export function track(name, params = {}) {
  try {
    if (ANALYTICS.provider === "ga4") window.gtag?.("event", name, params);
    else if (ANALYTICS.provider === "goatcounter") {
      // GoatCounter นับ event เป็น path; ใส่ค่าที่ต้องการแยกกลุ่มไว้ใน path เลย
      const suffix = Object.values(params).join("-");
      window.goatcounter?.count?.({ path: `${name}${suffix ? "-" + suffix : ""}`, title: name, event: true });
    }
  } catch { /* สถิติล้มเหลวต้องไม่กระทบการใช้งาน */ }
}

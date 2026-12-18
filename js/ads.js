// โฆษณา Google AdSense (ปิดเป็นค่าเริ่มต้น) — ตั้งค่าใน config.js > ADS
// วางไว้ "นอก" พื้นที่ทำงาน (ใต้ผลลัพธ์/ท้ายหน้า) ไม่ให้กดผิดตอนลากไฟล์หรือแก้ข้อความ
import { ADS } from "./config.js";

let loaded = false;

export function renderAd(el) {
  if (!ADS.enabled || !ADS.adsenseClient || !ADS.slot) { el.hidden = true; return; }
  el.hidden = false;
  if (!loaded) {
    const s = document.createElement("script");
    s.async = true;
    s.crossOrigin = "anonymous";
    s.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADS.adsenseClient}`;
    document.head.appendChild(s);
    loaded = true;
  }
  el.innerHTML = `<ins class="adsbygoogle" style="display:block" data-ad-client="${ADS.adsenseClient}"
    data-ad-slot="${ADS.slot}" data-ad-format="auto" data-full-width-responsive="true"></ins>`;
  (window.adsbygoogle = window.adsbygoogle || []).push({});
}

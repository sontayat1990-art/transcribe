// แจ้งปัญหา / เสนอแนะ — ตั้งค่าที่ config.js (FEEDBACK), ข้อความอยู่ใน i18n.js (fb.*)
// แนบ "ข้อมูลเครื่อง" ให้อัตโนมัติเพื่อช่วยไล่ปัญหา: เบราว์เซอร์ / การ์ดจอ / รุ่นโมเดล / ความเร็ว
// ห้ามแนบชื่อไฟล์หรือข้อความที่ถอดได้เด็ดขาด (ความเป็นส่วนตัว)
import { FEEDBACK } from "./config.js";
import { t, getLang } from "./i18n.js";
import { IS_MOBILE, DEVICE_MEMORY, FORCE_CPU } from "./gpu.js";

/** app.js อัปเดตค่าพวกนี้ระหว่างใช้งาน (เฉพาะข้อมูลทางเทคนิค) */
export const fbContext = {
  gpu: null, // ผลจาก detectGpu()
  model: null, language: null, task: null, device: null,
  minutes: null, speed: null, gpuLimit: null, error: null,
};

export const hasForm = () => !!FEEDBACK.formUrl;
export const hasGithub = () => !!FEEDBACK.githubRepo;

function browserName() {
  const b = navigator.userAgentData?.brands?.filter((x) => !/Not.?A.?Brand|Chromium/i.test(x.brand));
  if (b?.length) return b.map((x) => `${x.brand} ${x.version}`).join(", ");
  return navigator.userAgent;
}

/** ข้อความสรุปเครื่อง (หลายบรรทัด) สำหรับแนบไปกับฟอร์ม / issue */
export function diagInfo() {
  const c = fbContext, g = c.gpu;
  const lines = [
    `page: ${location.origin}${location.pathname} (ui=${getLang()})`,
    `browser: ${browserName()}`,
    `os: ${navigator.userAgentData?.platform || navigator.platform}${IS_MOBILE ? " (mobile)" : ""}`,
    `cpu cores: ${navigator.hardwareConcurrency || "?"}, ram: ${DEVICE_MEMORY ? `~${DEVICE_MEMORY}GB` : "?"}, isolated: ${self.crossOriginIsolated}`,
    `webgpu: ${g ? (g.ok ? `yes · ${g.name} · f16=${g.f16} · maxBuffer=${g.maxBufferMB}MB` : `no (${g.reason})`) : "?"}${FORCE_CPU ? " · forced cpu" : ""}`,
  ];
  if (c.model) lines.push(`run: model=${c.model} lang=${c.language} task=${c.task} device=${c.device ?? "?"}`);
  if (c.minutes != null) lines.push(`clip: ~${c.minutes} min${c.speed ? `, speed ${c.speed}x realtime` : ""}`);
  if (c.gpuLimit) lines.push(`gpu limit: ${c.gpuLimit}%`);
  if (c.error) lines.push(`error: ${String(c.error).slice(0, 300)}`);
  return lines.join("\n");
}

/** ลิงก์ฟอร์ม (Google Forms / Tally) — ข้อมูลเครื่องแทนที่ตัวยึด __INFO__ ใน formUrl */
export function formLink() {
  return FEEDBACK.formUrl.replace("__INFO__", encodeURIComponent(diagInfo()));
}

/** ลิงก์เปิด issue ใหม่ตามเทมเพลตใน .github/ISSUE_TEMPLATE (kind: "bug" | "feature") — กรอกช่อง environment ให้ */
export function githubLink(kind = "bug") {
  const p = new URLSearchParams({ template: `${kind}.yml`, environment: diagInfo() });
  return `https://github.com/${FEEDBACK.githubRepo}/issues/new?${p}`;
}

/** กล่อง "แจ้งปัญหา / เสนอแนะ" ท้ายหน้า — ซ่อนถ้ายังไม่ได้ตั้งค่าอะไรเลย */
export function renderFeedback(el) {
  el.hidden = !hasForm() && !hasGithub();
  if (el.hidden) return;
  el.innerHTML = `
    <b>${t("fb.title")}</b>
    <p class="muted">${t("fb.text")}</p>
    <div class="row">
      ${hasForm() ? `<a class="btn primary-link" data-fb="form" href="#" target="_blank" rel="noopener">${t("fb.form")}</a>` : ""}
      ${hasGithub() ? `<a class="btn" data-fb="bug" href="#" target="_blank" rel="noopener">${t("fb.bug")}</a>
      <a class="btn" data-fb="feature" href="#" target="_blank" rel="noopener">${t("fb.idea")}</a>` : ""}
    </div>
    <p class="muted small">${t("fb.privacy")}</p>`;
  // สร้างลิงก์ตอนคลิก เพื่อให้ได้ข้อมูลเครื่องล่าสุด (เช่น error ที่เพิ่งเกิด)
  el.querySelectorAll("[data-fb]").forEach((a) =>
    a.addEventListener("click", () => {
      a.href = a.dataset.fb === "form" ? formLink() : githubLink(a.dataset.fb);
    }));
}

/** ลิงก์ "แจ้งปัญหานี้" ใต้ข้อความ error — ใช้ฟอร์มก่อน (ไม่ต้องล็อกอิน) ถ้าไม่มีค่อยใช้ GitHub */
export function errorReportLink() {
  if (hasForm()) return formLink();
  if (hasGithub()) return githubLink("bug");
  return null;
}

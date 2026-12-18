// ตรวจความพร้อมของเครื่องผู้ใช้: WebGPU, มือถือ, RAM (reason เป็น key ของ i18n)
// หมายเหตุ: เบราว์เซอร์ไม่เปิดให้อ่านอุณหภูมิ/VRAM ของการ์ดจอ (เหตุผลด้านความเป็นส่วนตัว) จึงแสดงได้แค่ชื่อ/ความสามารถ

/** โหมดทดสอบ: ?device=cpu บังคับใช้ CPU เหมือนเครื่องที่ไม่มีการ์ดจอ */
export const FORCE_CPU = new URLSearchParams(location.search).get("device") === "cpu";

export const IS_MOBILE = navigator.userAgentData?.mobile ?? /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
/** RAM โดยประมาณ (GB) — Chrome/Edge เท่านั้น, ปัดลงและสูงสุด 8; undefined = ไม่ทราบ */
export const DEVICE_MEMORY = navigator.deviceMemory;

export async function detectGpu() {
  if (FORCE_CPU) return { ok: false, reason: "gpu.forcedCpu" };
  if (!navigator.gpu) return { ok: false, reason: "gpu.noApi" };
  const adapter = await navigator.gpu.requestAdapter().catch(() => null);
  if (!adapter) return { ok: false, reason: "gpu.noAdapter" };
  const info = adapter.info || {};
  const name = [info.vendor, info.architecture, info.description].filter(Boolean).join(" ") || "GPU";
  return {
    ok: true,
    name,
    f16: adapter.features.has("shader-f16"),
    maxBufferMB: Math.round(adapter.limits.maxBufferSize / 1048576),
  };
}

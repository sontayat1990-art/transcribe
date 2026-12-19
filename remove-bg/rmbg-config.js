// ค่าตั้งของหน้า "ลบพื้นหลังรูป" — โมเดล / ขนาดรูป / พรีเซ็ต Shopee-Lazada
// ใช้เฉพาะโมเดลที่ไลเซนส์ใช้เชิงพาณิชย์ได้ (MIT / Apache) — ห้ามใช้ briaai/RMBG-1.4, 2.0 (non-commercial)

// ผลทดสอบ (RTX 3060 Ti / CPU 28 threads, Transformers.js 4.3.2) — รายละเอียดใน README
//   quality  BiRefNet_lite : WebGPU ~1.0–1.3 วิ/รูป, ขอบละเอียด ตัดสินค้าได้สะอาด / CPU: std::bad_alloc (ใช้ไม่ได้)
//   fast     ISNet general : WebGPU ~0.2 วิ/รูป, CPU (fp16) ~6.7 วิ/รูป, ดีรองลงมา (เส้นผมหยาบกว่า)
// repo ทั้งสองเป็นของบุคคล จึง pin commit ไว้ (revision) กันไฟล์ถูกแก้/สลับภายหลัง
// dtype: null = ใช้กับ device นั้นไม่ได้
export const RMBG_MODELS = {
  quality: {
    // BiRefNet_lite (MIT, ZhengPeng7) ที่แก้กราฟให้รันบน WebGPU ได้ (น้ำหนักเดิม)
    // ตัว onnx-community/BiRefNet_lite-ONNX ติด "Too many storage buffers in shader" (Chrome ให้แค่ 8–16)
    id: "wonfy/BiRefNet_lite-ONNX-webgpu",
    revision: "c40eaa22fb1af9edcf75c7b79d25ed8a8e901140",
    labelKey: "rb.model.quality",
    dtype: { webgpu: "fp16", noF16: "fp32", wasm: null },
    mb: { webgpu: 123, noF16: 245 },
  },
  fast: {
    // ISNet general-use (DIS, Apache-2.0; ONNX จาก rembg, MIT) — ใช้เป็นตัวสำรองบน CPU ด้วย
    id: "Ko033/isnet-general-use-onnx",
    revision: "5349b617911fd60c619b52f32e2b593517b78df3",
    config: { model_type: "isnet" }, // config.json ของ repo เป็น "custom" ซึ่งไลบรารีไม่รู้จัก
    labelKey: "rb.model.fast",
    dtype: { webgpu: "fp16", noF16: "q8", wasm: "fp16" }, // q8 บน CPU มีจุดเพี้ยนรอบเส้นผม จึงใช้ fp16
    mb: { webgpu: 88, noF16: 46, wasm: 88 },
  },
};
export const DEFAULT_RMBG = "quality";
export const CPU_RMBG = "fast"; // เครื่องไม่มี WebGPU / WebGPU รันไม่ผ่าน

// รูปใหญ่กว่านี้ (ด้านยาว, px) ย่อก่อนประมวลผล — กัน RAM เต็ม (มือถือใช้ค่าต่ำกว่า)
export const MAX_SIDE = { desktop: 4096, mobile: 2048 };
// เตือนเมื่อเลือกรูปเยอะ/ใหญ่ บนมือถือ
export const WARN_MOBILE = { count: 5, mp: 12 };

// พื้นขาวสี่เหลี่ยมจัตุรัสสำหรับ Shopee / Lazada
// อ้างอิง (คู่มือผู้ขาย/บทความ ไม่ใช่สเปกทางการ): 1:1, แนะนำ ≥ 800–1000px, พื้นขาว, สินค้ากิน ≥ 70–80% ของภาพ, ไฟล์ ≤ 2MB, JPG/PNG
export const SQUARE_PRESET = {
  min: 1000, // ด้านต่ำสุด (px)
  max: 2000, // ด้านสูงสุด (ใหญ่กว่านี้ไม่ช่วยอะไร แต่ไฟล์ใหญ่เกิน 2MB)
  fill: 0.84, // สินค้ากินพื้นที่ 84% ของด้านยาว (เหลือขอบ 8% ต่อด้าน)
  color: "#ffffff",
  maxBytes: 2 * 1024 * 1024,
};

// ขอบริจาคแบบเบาๆ: ครั้งแรกหลังลบพื้นหลังครบ n รูป (สะสมในเครื่อง) แล้วเว้นทุก ASK_AGAIN_EVERY รูป
// (ผู้ใช้กด "ไม่ต้องถามอีก 30 วัน" ได้)
export const ASK_AFTER_IMAGES = 5;
export const ASK_AGAIN_EVERY = 30;

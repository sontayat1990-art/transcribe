// ค่าตั้งทั้งหมดของแอป — แก้ที่นี่ที่เดียว (โมเดล, ภาษา, การบริจาค)

export const TRANSFORMERS_URL = "https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2";

// ตัดช่วงเงียบ → ส่งออกวิดีโอ (โหลดเฉพาะตอนกดส่งออก MP4): แยกไฟล์ MP4 + รวมไฟล์ MP4 หลังเข้ารหัสด้วย WebCodecs
// mp4box.js = BSD-3-Clause, mp4-muxer = MIT (ไม่ใช้ ffmpeg.wasm เพราะ @ffmpeg/core เป็น GPL)
export const VIDEO_LIBS = {
  mp4box: "https://cdn.jsdelivr.net/npm/mp4box@2.6.0/dist/mp4box.all.mjs",
  muxer: "https://cdn.jsdelivr.net/npm/mp4-muxer@5.2.2/build/mp4-muxer.mjs",
};

// dtype แยกรายโมดูล: encoder ไวต่อ quantization มาก จึงใช้ fp16, decoder ใช้ q4 ให้เล็ก
// noF16 = การ์ดที่ไม่รองรับ shader-f16 ; wasm = เครื่องที่ไม่มี WebGPU (ช้ามาก ใช้ได้แค่รุ่นเล็ก)
export const MODELS = {
  // large-v3 ตัวเต็ม: decoder 32 ชั้น ภาษาไทยแม่นกว่า turbo (decoder 4 ชั้น) ชัดเจน แต่ใหญ่/ช้ากว่า
  "large-v3": {
    id: "onnx-community/whisper-large-v3-ONNX",
    labelKey: "model.large",
    dtype: {
      webgpu: { encoder_model: "fp16", decoder_model_merged: "q4" }, // ~2.1GB
      noF16: { encoder_model: "fp32", decoder_model_merged: "q4" },
      wasm: null,
    },
  },
  "large-v3-turbo": {
    id: "onnx-community/whisper-large-v3-turbo",
    labelKey: "model.turbo", // ข้อความอยู่ใน i18n.js
    dtype: {
      // decoder fp16 (344MB) ใหญ่กว่า q4 (334MB) แค่นิดเดียว แต่ภาษาไทยแม่นกว่ามาก (q4 สะกดผิดเยอะ)
      webgpu: { encoder_model: "fp16", decoder_model_merged: "fp16" },
      noF16: { encoder_model: "fp32", decoder_model_merged: "q4" },
      wasm: null, // ไม่รองรับบน CPU (ช้าเกินใช้งาน)
    },
  },
  small: {
    id: "onnx-community/whisper-small",
    labelKey: "model.small",
    dtype: {
      webgpu: { encoder_model: "fp32", decoder_model_merged: "q4" },
      noF16: { encoder_model: "fp32", decoder_model_merged: "q4" },
      wasm: { encoder_model: "fp32", decoder_model_merged: "q8" },
    },
  },
};
// เลือกโมเดลตามภาษาในคลิป (ผู้ใช้เปลี่ยนเองได้): ไทยต้องใช้ large-v3 ตัวเต็ม — turbo สะกดไทยผิดเยอะ
// ทดสอบคลิปไทย 57 วิ บน RTX 3060 Ti: large-v3 ถอดเกือบถูกหมด (1.2x realtime) / turbo ผิดหลายจุด (2.8x)
export const MODEL_BY_LANG = { th: "large-v3", en: "large-v3-turbo" };
export const DEFAULT_MODEL = MODEL_BY_LANG.th;

export const LANGUAGES = ["th", "en"]; // ชื่อแสดงอยู่ใน i18n (lang.th / lang.en); transformers.js ตรวจภาษาอัตโนมัติไม่ได้ ต้องเลือก

// ความเร็วที่วัดจริง (เท่าของเวลาจริง: 2 = คลิป 1 นาทีใช้ 30 วิ) ใช้ประเมินเวลาก่อนเริ่ม
// วัดบน RTX 3060 Ti / CPU 28 threads (WASM ใช้ได้ thread เดียวเพราะไม่มี cross-origin isolation), คลิปไทย 57 วิ
// เครื่องอื่นจะต่างกันมาก — ระหว่างถอดจะคำนวณเวลาที่เหลือจากความเร็วจริงแทน
export const SPEED = {
  webgpu: { "large-v3": 1.2, "large-v3-turbo": 2.8, small: 6 },
  wasm: { small: [0.1, 0.21] }, // [เครื่องช้า (ประมาณ), เครื่องที่วัดได้]
};

// จำกัดการใช้การ์ดจอ: ทำงานสลับพัก ให้ภาระ "เฉลี่ย" ไม่เกิน n% (ระหว่างทำงานยังใช้เต็มที่ — เบราว์เซอร์ตั้งเพดานตรงๆ ไม่ได้)
export const GPU_LIMIT_LEVELS = [75, 50, 25];

// ช่วงเสียงต่อรอบ: Whisper รับได้สูงสุด 30 วินาที ตัดที่จุดเงียบในช่วงท้ายหน้าต่าง
export const WINDOW_SEC = 28;
export const CUT_SEARCH_SEC = 6;

// ---------- บริจาค ----------
// promptpayQr: path รูป QR ที่สร้างจากแอปธนาคาร (ใช้ PromptPay เบอร์โทร/e-Wallet อย่าใช้เลขบัตรประชาชน)
// ปล่อย null = ยังไม่ตั้งค่า (จะแสดงกล่องตัวอย่าง)
export const DONATE = {
  // ตรวจแล้ว: Thai QR แบบ static (ผู้โอนใส่จำนวนเงินเอง), PromptPay ผูกเบอร์มือถือ, CRC ถูกต้อง
  promptpayQr: "assets/promptpay.jpg",
  promptpayName: "", // ชื่อบัญชีที่จะแสดงใต้ QR
  kofi: "", // เช่น "https://ko-fi.com/yourname"
  // ข้อความในกล่องบริจาคอยู่ใน i18n.js (don.*)
};

// ---------- สถิติการใช้งาน ----------
// provider: null (ปิด) | "cloudflare" | "goatcounter" | "ga4"
// เก็บเฉพาะจำนวนการใช้งาน/ความยาวคลิป/โมเดล — ห้ามส่งชื่อไฟล์หรือข้อความที่ถอดได้
// แจ้งปัญหา / เสนอแนะ (ว่างทั้งคู่ = ซ่อนกล่อง) — ดูวิธีตั้งค่าใน README
export const FEEDBACK = {
  // ฟอร์มที่ไม่ต้องล็อกอิน (Google Forms / Tally): ใส่ลิงก์ pre-filled ที่ช่อง "ข้อมูลเครื่อง" กรอกไว้ว่า __INFO__
  // เช่น "https://docs.google.com/forms/d/e/XXXX/viewform?usp=pp_url&entry.123456789=__INFO__"
  formUrl: "https://docs.google.com/forms/d/e/1FAIpQLSdyxH1DepWFN6xQ508KQrBIH6-90_SEUAqKaFpmJ7G81u2u0g/viewform?usp=pp_url&entry.1986607164=__INFO__",
  // repo ที่มีเทมเพลตใน .github/ISSUE_TEMPLATE เช่น "sontayat1990-art/transcribe"
  githubRepo: "sontayat1990-art/transcribe",
};

export const ANALYTICS = {
  provider: null,
  cloudflareToken: "", // Cloudflare Web Analytics: token จาก dashboard
  goatcounterCode: "", // GoatCounter: ชื่อ site เช่น "mysite" -> mysite.goatcounter.com
  ga4Id: "", // Google Analytics 4: "G-XXXXXXX"
};

// ---------- โฆษณา ----------
// ปิดไว้ก่อน (enabled:false) — AdSense ต้องมีโดเมนของตัวเองและผ่านการอนุมัติ ดู README
export const ADS = {
  enabled: false,
  adsenseClient: "", // "ca-pub-xxxxxxxxxxxxxxxx"
  slot: "", // ad slot id ของหน่วยโฆษณา
};

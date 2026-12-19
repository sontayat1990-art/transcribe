# transcribe-web

ถอดเสียงวิดีโอ → ข้อความ (ไทย/อังกฤษ) **ในเบราว์เซอร์ล้วน** ด้วย Whisper + Transformers.js บน WebGPU
ไม่มี server ไม่มี build step — เป็นไฟล์ static ขึ้น GitHub Pages / Cloudflare Pages ได้ทันที
(เวอร์ชัน Docker + faster-whisper อยู่ที่ `../video-transcribe/`)

## รันทดสอบในเครื่อง
ต้องเปิดผ่าน http (ES modules + Web Worker ใช้กับ `file://` ไม่ได้)
```powershell
python -m http.server 8780 --directory ai-tools/transcribe-web
# เปิด http://127.0.0.1:8780 ด้วย Chrome / Edge
```

## โครงสร้างโค้ด (แยกให้ทำงานคู่ขนานได้)
แต่ละโมดูลมีหน้าที่เดียว คุยกันผ่าน interface ด้านล่างเท่านั้น — แก้ภายในโมดูลได้อิสระถ้าไม่เปลี่ยน interface

| ไฟล์ | หน้าที่ | Interface (export) | ขึ้นกับ |
|---|---|---|---|
| `js/config.js` | ค่าตั้งทั้งหมด: โมเดล, ภาษา, ขนาดหน้าต่างเสียง, **บริจาค** | `MODELS, DEFAULT_MODEL, LANGUAGES, WINDOW_SEC, CUT_SEARCH_SEC, DONATE, TRANSFORMERS_URL` | – |
| `js/audio.js` | ไฟล์ → PCM 16kHz mono, แบ่งช่วงที่จุดเงียบ, เล่นเสียง | `fileToPcm(file)`, `splitWindows(pcm, winSec, searchSec)`, `slice(pcm, a, b)`, `play(pcm, a, b)` | Web Audio |
| `js/asr-worker.js` | รัน Whisper ใน Web Worker (Transformers.js) | โปรโตคอลข้อความ `load / transcribe / relisten` (ดูหัวไฟล์) | config, CDN |
| `js/asr.js` | ห่อ worker เป็น Promise | `new ASR()` → `.load(key, onProgress)`, `.transcribe(pcm, {language, task, offset})`, `.relisten(pcm, {language, task})` | config, worker |
| `js/editor.js` | แสดง/แก้ผลถอดเสียง, popup เลือกข้อความ | `createEditor(el, {onPlay, onRelisten, onChange})` → `.setSegments(segs)`, `.getSegments()` | – |
| `js/export.js` | TXT / SRT / VTT (pure functions) | `toTxt, toSrt, toVtt, download(segs, fmt, name)` | – |
| `js/store.js` | เก็บงานใน IndexedDB ของผู้ใช้ | `saveProject, getProject, listProjects, deleteProject` | – |
| `js/gpu.js` | ตรวจ WebGPU / มือถือ / RAM, `?device=cpu` | `detectGpu()` → `{ok, name, f16}`, `FORCE_CPU`, `IS_MOBILE`, `DEVICE_MEMORY` | – |
| `js/donate.js` | กล่องบริจาค | `renderDonate(el)` | config, i18n |
| `js/feedback.js` | แจ้งปัญหา / เสนอแนะ + แนบข้อมูลเครื่อง | `renderFeedback(el)`, `fbContext`, `errorReportLink()` | config, i18n, gpu |
| `js/i18n.js` | **ข้อความทุกภาษา** (ไทย/อังกฤษ) + สลับภาษา | `t(key, vars)`, `setLang(l)`, `getLang()`, `applyDom()`, event `langchange` | – |
| `js/analytics.js` | สถิติการใช้งาน (ปิดเป็นค่าเริ่มต้น) | `initAnalytics()`, `track(name, params)` | config |
| `js/ads.js` | ช่องโฆษณา AdSense (ปิดเป็นค่าเริ่มต้น) | `renderAd(el)` | config |
| `js/silence.js` | ตัดช่วงเงียบ: หาช่วงพูด, คำนวณช่วงที่เก็บ, ตัดเสียง, WAV/EDL/FCPXML/คำสั่ง ffmpeg, เลื่อนเวลาซับ (pure) | `detectSpeech, energyProbs, computeRanges, stats, snapRanges, mapTime, retimeSegments, cutChannels, toWav, toEdl, toFcpxml, toFfmpegCmd, saveAs` | config (ผ่าน worker) |
| `js/vad-worker.js` | Silero VAD (ONNX) ใน Web Worker ผ่าน Transformers.js (WASM) | in `{audio}` → out `progress*`, `{type:"result", probs}` (1 ค่า/32ms) | config, CDN |
| `js/video-cut.js` | ส่งออกวิดีโอที่ตัดแล้ว (WebCodecs + mp4box.js + mp4-muxer) — โหลดเมื่อใช้เท่านั้น | `canCutVideo()`, `probeMp4(file)`, `cutVideo(file, probe, ranges, {onProgress, signal})` → `{blob, audioCodec}` | config, silence, CDN |
| `js/silence-ui.js` | กล่อง "ตัดช่วงเงียบอัตโนมัติ" (ไทม์ไลน์, ปรับค่า, ดูตัวอย่าง, ปุ่มส่งออก) | `initSilence(el, {getSegments, track})` → `{setFile(f), refresh()}` | audio, silence, video-cut, i18n, export, gpu |
| `js/app.js` | ตัวประสาน: ผูก UI กับโมดูลทั้งหมด | – | ทุกโมดูล |
| `index.html`, `css/style.css` | โครงหน้า / สไตล์ | – | – |
| `remove-bg/index.html`, `remove-bg/rmbg.css` | หน้า "ลบพื้นหลังรูป" (SEO head ของตัวเอง) | – | `../css/style.css` |
| `remove-bg/rmbg-config.js` | โมเดลลบพื้นหลัง, ขนาดสูงสุด, พรีเซ็ต Shopee/Lazada, เกณฑ์ขอบริจาค | `RMBG_MODELS, DEFAULT_RMBG, CPU_RMBG, MAX_SIDE, WARN_MOBILE, SQUARE_PRESET, ASK_AFTER_IMAGES, ASK_AGAIN_EVERY` | – |
| `remove-bg/rmbg-worker.js` | รันโมเดลใน Web Worker (pipeline `background-removal`) | โปรโตคอล `load / run` (ดูหัวไฟล์) | config, CDN |
| `remove-bg/compose.js` | รูปที่ตัดแล้ว → PNG พื้นใส / JPG พื้นสี / JPG จัตุรัสพื้นขาว | `toCanvas(w, h, rgba)` (+ `.bbox`), `alphaBBox(rgba, w, h)`, `compose(cut, {mode, color})` | rmbg-config |
| `remove-bg/i18n-rmbg.js` | ข้อความไทย/อังกฤษของหน้า remove-bg (`rb.*`) | เรียก `extendDict()` ตอน import | i18n |
| `remove-bg/app.js` | ตัวประสานหน้า remove-bg | – | ทุกโมดูลข้างบน + gpu, donate, feedback, analytics |

**รูปแบบข้อมูลกลาง**
```js
segment = { start: 3.17, end: 6.47, text: "...", edited?: true }   // วินาที
project = { id, name, created, language, task, model, segments: segment[], pcm: Float32Array }
```

**ตัวอย่างการแบ่งงาน**: คนหนึ่งทำ `editor.js` + `css` (UX), อีกคนทำ `asr-worker.js` (เพิ่มโมเดลไทย/ความเร็ว),
อีกคนทำ `donate.js` + หน้า landing — ไม่ชนกันเพราะแตะคนละไฟล์

## สองภาษา
- ข้อความทั้งหมดอยู่ใน `js/i18n.js` (`DICT.th` / `DICT.en`) — **ห้ามเขียนข้อความตายตัวในโมดูลอื่น** ให้ใช้ `t("key")`
- โมดูลที่ไม่มี UI (audio, worker, gpu) ส่ง error เป็น key เช่น `throw new Error("err.decode")` แล้ว UI แปลด้วย `t(e.message)`
- ลำดับเลือกภาษา: `?lang=en` ใน URL > ที่ผู้ใช้เคยเลือก > ภาษาเบราว์เซอร์; สลับแล้ว URL เปลี่ยนตาม (แชร์ลิงก์ได้ภาษาเดียวกัน)
- หน้าอื่น (เช่น `remove-bg/`) เก็บข้อความในไฟล์ของตัวเองแล้วเรียก `extendDict({th:{...}, en:{...}})` (ท้าย `i18n.js`) — ทับ `doc.title`/`doc.desc` ได้เฉพาะหน้านั้น

## SEO (ให้ Google หาเจอ)
มีให้แล้ว: title/description คีย์เวิร์ดไทย, `hreflang` th/en, canonical ตามภาษา, Open Graph + รูป `assets/og.png`
(ต้นฉบับ `assets/og-src.html`), JSON-LD (WebApplication + FAQPage), ส่วน "วิธีใช้ / คำถามที่พบบ่อย" เป็นข้อความจริงใน HTML, `sitemap.xml`

ตอนขึ้นเว็บจริง:
1. ถ้าไม่ได้ใช้ URL `https://sontayat1990-art.github.io/transcribe/` ให้แทนที่ทุกจุด (`index.html`, `sitemap.xml`, `robots.txt`)
2. `robots.txt` มีผลเฉพาะที่ **root ของโดเมน** — ถ้าเว็บอยู่ในโฟลเดอร์ย่อย ให้เอาบรรทัด `Sitemap:` ไปใส่ใน robots.txt ของ repo หลัก
3. สมัคร [Google Search Console](https://search.google.com/search-console) → ยืนยันความเป็นเจ้าของ → ส่ง `sitemap.xml` → ขอ index หน้าแรก
4. ทดสอบ rich result: [Rich Results Test](https://search.google.com/test/rich-results) / ทดสอบรูปตอนแชร์: Facebook Sharing Debugger
5. ที่ช่วย SEO มากที่สุดในระยะยาวคือ **ลิงก์จากที่อื่น** — โพสต์ในกลุ่ม Facebook คนทำคลิป/YouTuber, Pantip, ใส่ลิงก์ใน README GitHub

## หน้า "ลบพื้นหลังรูป" (`remove-bg/`)
https://sontayat1990-art.github.io/transcribe/remove-bg/ — ลากรูป (JPG/PNG/WebP, หลายรูป, วางจากคลิปบอร์ดได้) → ลบพื้นหลังบนการ์ดจอ (WebGPU; ไม่มีก็ใช้ CPU/WASM) → ดาวน์โหลดทีละรูปหรือ ZIP
- ผลลัพธ์: **พื้นขาวจัตุรัส Shopee/Lazada** (ค่าเริ่มต้น), PNG พื้นใส, JPG พื้นสี — เปลี่ยนแบบหลังทำเสร็จได้ทันทีโดยไม่ต้องรันโมเดลใหม่
- พื้นขาวจัตุรัส (`SQUARE_PRESET`): ตัดกรอบเฉพาะตัวสินค้า วางกลางภาพ 1:1 ให้กิน 84% ของด้าน ขนาด 1000–2000px ตามรูปเดิม, JPG ลดคุณภาพอัตโนมัติจนไม่เกิน 2MB
  (อ้างอิงคู่มือผู้ขาย/บทความภายนอก: 1:1, ≥ 800–1000px, พื้นขาว, สินค้า ≥ 70–80% ของภาพ, ≤ 2MB — ไม่ใช่สเปกทางการ ตรวจ Seller Centre อีกครั้ง)
- โมเดล (ไลเซนส์ใช้เชิงพาณิชย์ได้เท่านั้น — **ห้าม** briaai/RMBG-1.4 / 2.0 เพราะ non-commercial): ดู `RMBG_MODELS` ใน `remove-bg/rmbg-config.js`
- รูปใหญ่ถูกย่อก่อนประมวลผล (`MAX_SIDE`: คอม 4096px / มือถือ 2048px) กัน RAM เต็ม
- ZIP ใช้ [fflate](https://github.com/101arrowz/fflate) (MIT) จาก jsDelivr โหลดเมื่อกดปุ่มเท่านั้น
- ขอบริจาคเบาๆ หลังทำเสร็จ: ครั้งแรกเมื่อสะสมครบ `ASK_AFTER_IMAGES` รูป แล้วทุก `ASK_AGAIN_EVERY` รูป, ไม่เกินครั้งเดียวต่อการเปิดหน้า (กด "ไม่ต้องถามอีก 30 วัน" ได้)
- event สถิติ: `rmbg_add`, `rmbg_done` (จำนวน, โมเดล, device, แบบผลลัพธ์, ms เฉลี่ย), `rmbg_download` — ไม่ส่งชื่อไฟล์
- ทดสอบ: `?device=cpu` บังคับ CPU, `?lang=en`; รูป og ต้นฉบับ `assets/og-remove-bg-src.html`

## สถิติ / โฆษณา (ปิดไว้ทั้งคู่)
- สถิติ: ตั้ง `ANALYTICS.provider` ใน `config.js` เป็น `"cloudflare"` (นับ page view, ไม่มี cookie), `"goatcounter"` หรือ `"ga4"` (นับ event ได้)
  - event ที่ส่ง: `transcribe_done` (นาที, โมเดล, ภาษา, device, ความเร็ว), `relisten`, `export`, `gpu_check`, `lang_switch` — **ไม่ส่งชื่อไฟล์หรือข้อความ**
  - ถ้าใช้ GA4 (มี cookie) ควรเพิ่มแบนเนอร์ขอความยินยอมตาม PDPA
- โฆษณา: ตั้ง `ADS.enabled = true` + `adsenseClient` + `slot` — ต้องมีโดเมนของตัวเองและผ่านการอนุมัติ AdSense ก่อน

## แจ้งปัญหา / เสนอแนะ (ซ่อนไว้จนกว่าจะตั้ง `FEEDBACK` ใน `js/config.js`)
ทุกลิงก์แนบ "ข้อมูลเครื่อง" ให้อัตโนมัติ: เบราว์เซอร์, การ์ดจอ, รุ่นโมเดล, ความเร็ว, error key — **ไม่แนบชื่อไฟล์หรือข้อความ**
ถ้าถอดเสียงไม่สำเร็จ จะมีลิงก์ "แจ้งปัญหานี้" ใต้ข้อความ error (ใช้ฟอร์มก่อน ถ้าไม่มีฟอร์มจึงใช้ GitHub)

**1. ฟอร์มไม่ต้องล็อกอิน (Google Forms)**
1. สร้างฟอร์ม คำถามแนะนำ:
   - ประเภท (ตัวเลือก): แจ้งปัญหา / คำที่ถอดผิด / อยากได้ฟีเจอร์ / อื่นๆ
   - รายละเอียด (ย่อหน้า, บังคับ)
   - อีเมลติดต่อกลับ (ไม่บังคับ)
   - ข้อมูลเครื่อง (ย่อหน้า) — หน้าเว็บกรอกให้
2. ⋮ → "รับลิงก์ที่กรอกไว้ล่วงหน้า" → พิมพ์ `__INFO__` ในช่อง "ข้อมูลเครื่อง" → คัดลอกลิงก์
3. วางเป็น `FEEDBACK.formUrl` (ต้องมี `entry.xxxx=__INFO__` อยู่ในลิงก์)
4. ในแท็บ "คำตอบ" กดสร้าง Google Sheet / เปิดแจ้งเตือนอีเมล
- ใช้ Tally ก็ได้: สร้าง hidden field ชื่อ `info` แล้วใส่ `https://tally.so/r/xxxx?info=__INFO__`

**2. GitHub Issues**
- เทมเพลตอยู่ใน `.github/ISSUE_TEMPLATE/` (`bug.yml`, `feature.yml`, `config.yml`) — ใช้ได้เมื่อโฟลเดอร์นี้เป็น root ของ repo
- ตั้ง `FEEDBACK.githubRepo = "owner/repo"` — ลิงก์จะเปิด `issues/new?template=bug.yml&environment=...` (GitHub กรอกช่อง id `environment` ให้)
- มีฟอร์มแล้ว: เปิด `contact_links` ใน `config.yml` ให้คนไม่มีบัญชีไปที่ฟอร์ม

## ตั้งค่าบริจาค
แก้ `DONATE` ใน `js/config.js` แล้ววางรูป QR ที่ `assets/promptpay.jpg`
- สร้าง QR จากแอปธนาคาร (รับเงิน) ด้วย **PromptPay เบอร์โทร/e-Wallet** — อย่าใช้เลขบัตรประชาชน (ใครสแกนก็เห็น)

## ขอบริจาคตอนถอดเสร็จ (`donate.js` → `renderThanks`)
- แสดงกล่อง "ประหยัดเวลาไปราว X" + QR เล็ก ใต้หัวผลลัพธ์ เมื่อถอดเสร็จ — ประเมินเวลาพิมพ์เอง = ความยาวคลิป × `TYPING_FACTOR` (4)
- ไม่แสดงถ้า: คลิป < 30 วินาที, ประหยัด < 1 นาที (เช่นโหมด CPU), หรือผู้ใช้กด "ไม่ต้องถามอีก 30 วัน"
- สถิติสะสมเก็บใน localStorage `transcribe-web.saved` (เครื่องนี้เท่านั้น)

## เครื่องไม่มี GPU / จำกัดการใช้ GPU
- **ทดสอบโหมด CPU:** เปิด `?device=cpu` → บังคับใช้ WASM + รุ่น Small (วัดได้ ~0.1–0.21x realtime บน 28 คอร์ ไม่มี cross-origin isolation; ไทยผิดเยอะ)
- ก่อนเริ่มจะแสดงกล่อง `#warn`: ไม่มี GPU (พร้อมประมาณเวลาจาก `SPEED.wasm`), ประมาณเวลา GPU (`SPEED.webgpu`), มือถือ, RAM น้อย, Small+ไทย และทางเลือกอื่น
- **จำกัด GPU** (`#limit`, ระดับใน `GPU_LIMIT_LEVELS`): duty cycle — ถอดหนึ่งช่วงแล้วพัก `work × (100/n − 1)` → โหลดเฉลี่ย ≈ n% (ขณะทำงานยังเต็มแรง เบราว์เซอร์ตั้งเพดานจริงไม่ได้) จำค่าไว้ใน localStorage; ปิดอัตโนมัติในโหมด CPU
  - วัดจริงที่ 50%: ช่วงทำงาน 30–55% / ช่วงพัก ~5%, คลิป 57 วินาทีใช้ 1:36
- ระหว่างถอดแสดงเวลาที่เหลือ (คิดจากความเร็วจริงรวมเวลาพัก)

## ตัดช่วงเงียบอัตโนมัติ (สำหรับคลิปพูดหน้ากล้อง)
กล่อง `#silence` ใช้ไฟล์เดียวกับที่เลือกด้านบน: กด "หาช่วงเงียบ" → ไทม์ไลน์ (น้ำเงิน = เก็บ, แดง = ตัด) → ปรับ
"ตัดช่วงเงียบที่ยาวเกิน" (0.2–2 วิ) / "เผื่อหัว-ท้ายเสียงพูด" (0–0.5 วิ) ได้ทันทีไม่ต้องวิเคราะห์ใหม่ (จำค่าไว้ใน localStorage) →
ดูตัวอย่างด้วย `<video>` ที่กระโดดข้ามช่วงที่ตัด → ส่งออก
- **หาช่วงพูด**: Silero VAD (`onnx-community/silero-vad`, MIT, ~2MB) บน CPU ใน worker ~25x realtime (คลิป 75 วิ ≈ 3 วิ รวมโหลด)
  ถ้าโหลดโมเดลไม่ได้ใช้การวัดความดัง (RMS เทียบเสียงพื้น) แทน และบอกผู้ใช้
- **MP4**: ถอดทุกเฟรมด้วย `VideoDecoder` → เก็บเฉพาะเฟรมในช่วงที่เก็บ → `VideoEncoder` H.264 (บิตเรตใกล้ต้นฉบับ, keyframe ทุก ~2 วิ)
  + เสียง `decodeAudioData` 48kHz → ตัด (fade 6ms) → AAC (ถ้าเบราว์เซอร์ไม่มี AAC ใช้ Opus) → `mp4-muxer` (fast start)
  - วัดบน RTX 3060 Ti (Chromium 158): คลิป 75 วิ 1080p30 ใช้ ~7 วิ, 720p ~4 วิ (เร็วกว่าเวลาจริง ~10 เท่า); เก็บ rotation ของคลิปมือถือ
  - รับเฉพาะ MP4/MOV (H.264/HEVC/VP9/AV1 ที่เบราว์เซอร์ถอดได้); ไฟล์ผลลัพธ์อยู่ใน RAM ทั้งไฟล์ → คลิปยาวมากบนมือถืออาจไม่พอ (มีคำเตือน)
  - ไม่ใช้ ffmpeg.wasm เพราะ `@ffmpeg/core` เป็น GPL-2.0 (และแบบ single-thread ช้ากว่ามาก)
- **WAV** 48kHz ตัดแล้ว · **EDL** (CMX3600, `AA/V`, NDF) สำหรับ Premiere/Resolve · **FCPXML 1.9** สำหรับ Final Cut/Resolve
  (อ้างไฟล์ต้นฉบับด้วยชื่อ — โปรแกรมจะให้ relink) · **คำสั่ง ffmpeg** (`select/aselect`) · **SRT ตามเวลาใหม่** ถ้าถอดเสียงไฟล์ชื่อเดียวกันไว้แล้ว
- ทุกไฟล์ใช้ช่วงที่ปัดให้ตรงเฟรมเดียวกัน (`snapRanges`) เสียง/ภาพ/ซับจึงยาวเท่ากันพอดี
- สถิติ: `cut_analyze` (นาที, วิธี, วินาที), `cut_export` (รูปแบบ, นาที, ความเร็ว) — ไม่ส่งชื่อไฟล์

## ข้อจำกัด
- ภาษาไทยต้องใช้ **large-v3 ตัวเต็ม** (ดาวน์โหลด ~2.1GB, ~1.2x realtime บน RTX 3060 Ti) — turbo สะกดไทยผิดเยอะ แอปเลือกให้อัตโนมัติตามภาษา
- ต้องเลือกภาษาเอง (Transformers.js ยังตรวจภาษาอัตโนมัติไม่ได้)
- เบราว์เซอร์อ่านอุณหภูมิ/VRAM การ์ดจอไม่ได้ (ข้อจำกัดด้านความเป็นส่วนตัว)
- ไฟล์ใหญ่มาก (> ~1-2 ชม.) อาจใช้ RAM เยอะ เพราะ `decodeAudioData` ถอดเสียงทั้งไฟล์ในหน่วยความจำ
- ยังไม่มีโมเดล Whisper ไทย (Thonburian) แบบ ONNX — ถ้าแปลงเองแล้วอัปขึ้น Hugging Face จะเพิ่มใน `MODELS` ได้ทันที

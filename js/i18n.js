// ข้อความทุกภาษาอยู่ที่นี่ที่เดียว — เพิ่มภาษาใหม่ = เพิ่ม object ใน DICT
//   t("key", {var}) แปลข้อความ ; setLang("en") สลับภาษา (บันทึกไว้ + ยิง event "langchange")
//   ใน HTML ใช้ data-i18n="key" (innerHTML) / data-i18n-title="key" (attribute title)

export const DICT = {
  th: {
    "doc.title": "ถอดเสียงวิดีโอเป็นข้อความ ฟรี ภาษาไทย ทำซับไตเติลอัตโนมัติ | AI บนเครื่องคุณ",
    "doc.desc": "ถอดเสียงจากวิดีโอเป็นข้อความภาษาไทย/อังกฤษฟรี ด้วย AI Whisper บนการ์ดจอของคุณเอง ไม่ต้องอัปโหลดไฟล์ ไม่ต้องสมัคร ส่งออกซับไตเติล SRT, VTT, TXT",
    "switch": "English",
    "h1": "ถอดเสียงวิดีโอเป็นข้อความ",
    "sub": "ไทย / อังกฤษ · ส่งออกซับไตเติล SRT, VTT, TXT · <b>ไฟล์ไม่ถูกอัปโหลด</b> ทุกอย่างประมวลผลบนการ์ดจอของคุณ",
    "gpu.checking": "กำลังตรวจการ์ดจอ…",
    "gpu.ok": "✓ WebGPU พร้อม",
    "gpu.noF16": "ไม่รองรับ f16 (ใช้หน่วยความจำมากขึ้น)",
    "gpu.noApi": "เบราว์เซอร์นี้ไม่รองรับ WebGPU (แนะนำ Chrome/Edge รุ่นล่าสุด)",
    "gpu.noAdapter": "ไม่พบการ์ดจอที่ใช้ WebGPU ได้",
    "gpu.fallback": "ใช้ได้เฉพาะรุ่น Small แบบ CPU (ช้ามาก)",
    "gpu.forcedCpu": "โหมดทดสอบ: บังคับใช้ CPU (?device=cpu)",
    "drop": "<b>ลากไฟล์วิดีโอหรือเสียงมาวาง</b> หรือคลิกเพื่อเลือก",
    "lbl.language": "ภาษาในคลิป",
    "lbl.task": "ผลลัพธ์",
    "lbl.model": "โมเดล",
    "task.transcribe": "ข้อความภาษาเดิม",
    "task.translate": "แปลเป็นอังกฤษ",
    "lang.th": "ไทย",
    "lang.en": "อังกฤษ",
    "model.large": "Large v3 — ภาษาไทยแม่นที่สุด (~2.1GB, ต้องมี GPU)",
    "model.turbo": "Large v3 Turbo — เร็ว เหมาะกับภาษาอังกฤษ (~1.6GB)",
    "model.small": "Small — เร็ว/เบา (~250MB) ภาษาไทยแม่นน้อยกว่า",
    "btn.start": "เริ่มถอดเสียง",
    "btn.copy": "คัดลอก",
    "btn.copied": "คัดลอกแล้ว ✓",
    "btn.open": "เปิด",
    "btn.delete": "ลบ",
    "st.decoding": "กำลังแยกเสียงจากไฟล์…",
    "st.loadingModel": "กำลังโหลดโมเดล… (ครั้งแรกต้องดาวน์โหลด ครั้งต่อไปเปิดเร็ว)",
    "st.downloading": "ดาวน์โหลดโมเดล {a} / {b} MB",
    "st.transcribing": "กำลังถอดเสียง {pos} / {dur} (ช่วง {i}/{n})",
    "st.done": "เสร็จแล้ว — คลิป {dur} ใช้เวลา {sec} (เร็วกว่าเวลาจริง {x} เท่า)",
    "st.doneSlow": "เสร็จแล้ว — คลิป {dur} ใช้เวลา {sec} (ช้ากว่าเวลาจริง {x} เท่า)",
    "st.eta": " · เหลืออีกประมาณ {t}",
    "st.resting": "พักให้การ์ดจอเย็นลง {s} วินาที (จำกัดไว้ {n}%) · ถอดแล้ว {pos} / {dur}",
    "lbl.limit": "จำกัดการใช้การ์ดจอ",
    "lbl.limitLevel": "เฉลี่ยไม่เกิน {n}%",
    "lbl.limitHelp": "ทำงานสลับกับพัก เพื่อลดภาระเฉลี่ยและความร้อนของการ์ดจอ (ระหว่างทำงานยังใช้เต็มที่ เบราว์เซอร์ตั้งเพดานตรงๆ ไม่ได้) ถอดเสร็จช้าลงตามสัดส่วน",
    "time.sec": "{n} วินาที",
    "time.min": "{n} นาที",
    "time.hour": "{h} ชม. {m} นาที",
    "time.hourOnly": "{h} ชม.",
    "warn.noGpu": "<b>เครื่องนี้ใช้การ์ดจอไม่ได้</b> จะถอดด้วย CPU ซึ่งช้ามาก (ช้ากว่าความยาวคลิปประมาณ 5–10 เท่า) และภาษาไทยจะผิดค่อนข้างเยอะ",
    "warn.cpuEstimate": "คลิปนี้ ({dur}) น่าจะใช้เวลาประมาณ <b>{a} – {b}</b>",
    "warn.gpuEstimate": "ประมาณการ: คลิปนี้ ({dur}) ใช้ราว <b>{t}</b> บนการ์ดจอแยกระดับกลาง (การ์ดจอออนบอร์ดจะช้ากว่านี้) — ระหว่างถอดจะแสดงเวลาที่เหลือจริง",
    "warn.limitSlower": "จำกัดการใช้การ์ดจอไว้ {n}% → ใช้เวลานานขึ้นประมาณ {x} เท่า",
    "warn.mobile": "<b>เปิดบนมือถือ/แท็บเล็ต</b> — หน่วยความจำอาจไม่พอสำหรับโมเดลใหญ่ หน้าเว็บอาจปิดตัวกลางคัน และเครื่องจะร้อน/เปลืองแบตมาก",
    "warn.lowMem": "เครื่องนี้มี RAM ประมาณ {n}GB — โมเดล Large (~2GB) อาจทำให้เบราว์เซอร์ค้าง ถ้าเกิดปัญหาให้ลองรุ่น Small",
    "warn.smallThai": "รุ่น Small ถอดภาษาไทยผิดค่อนข้างเยอะ ถ้าเครื่องมีการ์ดจอแนะนำ Large v3",
    "warn.altsTitle": "ทางเลือกที่ดีกว่า:",
    "warn.alts": "<li>เปิดเว็บนี้บนคอมพิวเตอร์ที่มีการ์ดจอ (Chrome / Edge รุ่นล่าสุด) — โน้ตบุ๊กที่มีการ์ดจอออนบอร์ดรุ่นใหม่ส่วนใหญ่ก็ใช้ได้</li><li>อัปเดตเบราว์เซอร์และไดรเวอร์การ์ดจอ แล้วเปิดหน้านี้ใหม่</li><li>ตัดคลิปให้สั้นลง แล้วถอดทีละท่อน</li><li>คลิปภาษาอังกฤษถอดบน CPU ได้แม่นกว่าภาษาไทย</li>",
    "st.error": "ผิดพลาด: {msg}",
    "device.webgpu": "โมเดลรันบน: การ์ดจอ (WebGPU)",
    "device.wasm": "โมเดลรันบน: CPU (WASM)",
    "err.decode": "เบราว์เซอร์อ่านเสียงจากไฟล์นี้ไม่ได้ (ลองแปลงเป็น mp4/mp3/wav)",
    "err.noWebgpuModel": "เครื่องนี้ไม่มี WebGPU — ใช้โมเดลนี้ไม่ได้ ลองเลือกรุ่น Small",
    "err.busy": "กำลังถอดเสียงอยู่ รอให้เสร็จก่อน",
    "hist.title": "งานที่เก็บไว้ในเครื่องนี้",
    "hist.empty": "ยังไม่มีงาน",
    "hist.lines": "{n} บรรทัด",
    "hist.confirmDelete": "ลบงานนี้ออกจากเครื่อง?",
    "ed.empty": "ยังไม่มีข้อความ",
    "ed.edit": "แก้ไขเอง",
    "ed.hint": "ลากเลือก / ดับเบิลคลิกข้อความที่สงสัย เพื่อฟังเสียงหรือให้ whisper ฟังซ้ำ",
    "ed.save": "บันทึก",
    "ed.cancel": "ยกเลิก",
    "ed.lineRule": "ต้องคงจำนวนบรรทัดเท่าเดิม (1 บรรทัด = 1 ช่วงเวลาซับไตเติล)",
    "ed.lineCount": "จำนวนบรรทัดต้องเท่าเดิม ({n} ตอนนี้ {m})",
    "pop.selected": "ข้อความที่เลือก:",
    "pop.play": "▶ ฟัง",
    "pop.relisten": "🎧 ให้ whisper ฟังซ้ำ",
    "pop.custom": "หรือพิมพ์ข้อความแทนเอง แล้วกด Enter",
    "pop.relistening": "whisper กำลังฟังซ้ำ… (ครั้งแรกอาจช้าเพราะต้องคอมไพล์ shader)",
    "pop.clickReplace": "คลิกเพื่อแทนทั้งบรรทัด",
    "pop.same": "ถอดซ้ำได้เหมือนเดิมทุกแบบ (whisper มั่นใจ)",
    "how.normal": "ปกติ",
    "how.soft": "สุ่มแบบอ่อน",
    "how.strong": "สุ่มแบบแรง",
    "how.strong2": "สุ่มแบบแรง #2",
    "thx.title": "🎉 เสร็จแล้ว! ประหยัดเวลาคุณไปราว {saved}",
    "thx.detail": "คลิปยาว {dur} ถ้านั่งพิมพ์ถอดเทปเองมักใช้ราว {typing}",
    "thx.total": "ใช้ไปแล้ว {n} งาน รวมประหยัดไปราว {total}",
    "thx.ask": "ถ้าช่วยงานคุณได้ เลี้ยงกาแฟผู้พัฒนาสักแก้วนะ ☕ ทุกบาทช่วยให้เว็บนี้ฟรีและไม่มีโฆษณาต่อไป",
    "thx.askAds": "ถ้าช่วยงานคุณได้ เลี้ยงกาแฟผู้พัฒนาสักแก้วนะ ☕ ทุกบาทช่วยให้เว็บนี้ฟรีต่อไป",
    "thx.btnQr": "☕ เปิด QR พร้อมเพย์",
    "thx.later": "ไว้ก่อน",
    "thx.snooze": "ไม่ต้องถามอีก 30 วัน",
    "don.free": "ใช้ฟรี ไม่มีโฆษณา",
    "don.freeAds": "ใช้ฟรี ไม่ต้องสมัคร",
    "don.message": "ถ้าเครื่องมือนี้ช่วยประหยัดเวลาคุณได้ เลี้ยงกาแฟผู้พัฒนาได้ที่นี่ ☕",
    "don.scan": "สแกนด้วยแอปธนาคารใดก็ได้ ใส่จำนวนเงินได้ตามใจ",
    "don.zoom": "คลิกเพื่อดูรูปใหญ่ / บันทึกรูปไปสแกนในแอปธนาคาร",
    "don.kofi": "☕ Ko-fi (บัตรเครดิต / ต่างประเทศ)",
    "don.qrEmpty": "QR PromptPay<br><small>ตั้งค่าใน js/config.js</small>",
    "seo.howTitle": "วิธีถอดเสียงวิดีโอเป็นข้อความ",
    "seo.howSteps": "<li>ลากไฟล์วิดีโอ (MP4, MOV, MKV) หรือไฟล์เสียง (MP3, WAV, M4A) มาวาง</li><li>เลือกภาษาในคลิป ไทย หรือ อังกฤษ แล้วกด “เริ่มถอดเสียง”</li><li>ครั้งแรกเว็บจะดาวน์โหลดโมเดล AI (ครั้งเดียว) จากนั้นข้อความจะทยอยขึ้นพร้อมเวลา</li><li>ตรวจทาน ลากเลือกคำที่สงสัยเพื่อฟังเสียงจริงหรือให้ AI ฟังซ้ำ แล้วดาวน์โหลดเป็น SRT / VTT / TXT</li>",
    "seo.faqTitle": "คำถามที่พบบ่อย",
    "seo.faq": "<h3>ถอดเสียงวิดีโอเป็นข้อความฟรีจริงไหม</h3><p>ฟรีทั้งหมด ไม่ต้องสมัคร ไม่จำกัดจำนวนไฟล์ เพราะ AI ทำงานบนการ์ดจอของคุณเอง ไม่มีค่า server</p><h3>ไฟล์วิดีโอถูกอัปโหลดไปที่ไหนไหม</h3><p>ไม่ ไฟล์อยู่ในเครื่องคุณตลอด เว็บจะดาวน์โหลดเฉพาะโมเดล AI มาครั้งแรกครั้งเดียว เหมาะกับคลิปที่เป็นความลับ เช่น บันทึกการประชุม สัมภาษณ์ ถอดเทป</p><h3>ทำซับไตเติลภาษาไทยอัตโนมัติได้ไหม</h3><p>ได้ ส่งออกเป็นไฟล์ SRT หรือ VTT พร้อมเวลา นำไปใส่ใน YouTube, CapCut, Premiere หรือโปรแกรมตัดต่ออื่นได้ทันที</p><h3>ต้องใช้คอมพิวเตอร์แบบไหน</h3><p>ใช้ Chrome หรือ Edge รุ่นล่าสุดบนเครื่องที่มีการ์ดจอ (รองรับ WebGPU) ถ้าไม่มีการ์ดจอ ใช้รุ่น Small บน CPU ได้แต่จะช้า</p>",
    "fb.title": "เจอปัญหา หรืออยากให้ปรับอะไร?",
    "fb.text": "บอกได้เลย ทุกความเห็นช่วยให้เครื่องมือนี้ดีขึ้น เช่น คำที่ถอดผิดบ่อย เครื่องที่ใช้ไม่ได้ หรือฟีเจอร์ที่อยากได้",
    "fb.form": "💬 ส่งความเห็น (ไม่ต้องสมัคร)",
    "fb.bug": "🐞 แจ้งบั๊กใน GitHub",
    "fb.idea": "💡 เสนอฟีเจอร์ใน GitHub",
    "fb.privacy": "ระบบแนบข้อมูลเครื่องให้อัตโนมัติ (เบราว์เซอร์ การ์ดจอ รุ่นโมเดล ความเร็ว) เพื่อช่วยแก้ปัญหา — ไม่แนบไฟล์หรือข้อความที่ถอดได้ของคุณ",
    "fb.reportThis": "แจ้งปัญหานี้ให้ผู้พัฒนา →",
    "cut.title": "✂️ ตัดช่วงเงียบอัตโนมัติ",
    "cut.desc": "สำหรับคลิปพูดหน้ากล้อง TikTok / YouTube — AI หาช่วงที่ไม่มีเสียงพูดแล้วตัดออกให้ ปรับความละเอียดได้ ดูตัวอย่างก่อน แล้วส่งออกเป็นวิดีโอ เสียง หรือไฟล์สำหรับโปรแกรมตัดต่อ (ไฟล์ไม่ถูกอัปโหลด)",
    "cut.needFile": "เลือกไฟล์วิดีโอหรือเสียงด้านบนก่อน",
    "cut.btnAnalyze": "หาช่วงเงียบ",
    "cut.btnReanalyze": "หาใหม่อีกครั้ง",
    "cut.decoding": "กำลังแยกเสียงจากไฟล์…",
    "cut.analyzing": "AI กำลังหาช่วงที่มีเสียงพูด… {p}%",
    "cut.energy": "ใช้การวัดความดังแทน AI (โหลดโมเดลไม่ได้)",
    "cut.keep": "เก็บไว้",
    "cut.cut": "ตัดออก",
    "cut.minSilence": "ตัดช่วงเงียบที่ยาวเกิน",
    "cut.pad": "เผื่อหัว-ท้ายเสียงพูด",
    "cut.sec": "{n} วิ",
    "cut.stats": "เดิม <b>{a}</b> → เหลือ <b>{b}</b> · ตัดออก <b>{c}</b> ({p}%, {n} ช่วง)",
    "cut.noSpeech": "ไม่พบเสียงพูดในไฟล์นี้ — ลองลด \"ตัดช่วงเงียบที่ยาวเกิน\" หรือใช้ไฟล์อื่น",
    "cut.skip": "ดูตัวอย่างแบบข้ามช่วงที่ตัด (คลิกไทม์ไลน์เพื่อกระโดด)",
    "cut.export": "ส่งออก",
    "cut.btnMp4": "🎬 วิดีโอ MP4 ที่ตัดแล้ว",
    "cut.btnWav": "🔊 เสียง WAV ที่ตัดแล้ว",
    "cut.btnSrt": "ซับ SRT ตามเวลาใหม่",
    "cut.srtNeed": "ถอดเสียงไฟล์นี้ก่อน จะได้ซับที่ตรงกับคลิปที่ตัดแล้ว",
    "cut.btnEdl": "EDL (Premiere / Resolve)",
    "cut.btnFcpxml": "FCPXML (Final Cut / Resolve)",
    "cut.btnFfmpeg": "คำสั่ง ffmpeg",
    "cut.fps": "เฟรมเรต",
    "cut.hint": "<b>MP4</b> เข้ารหัสใหม่เป็น H.264 ด้วยการ์ดจอ/CPU ของเครื่องคุณ (รองรับไฟล์ MP4 / MOV) · <b>EDL / FCPXML</b>: นำเข้าในโปรแกรมตัดต่อ แล้วชี้ไปที่ไฟล์ต้นฉบับเมื่อโปรแกรมถาม — ภาพยังคมเท่าต้นฉบับและแก้จุดตัดต่อได้",
    "cut.warnBig": "ไฟล์ใหญ่ — บนมือถือหน่วยความจำอาจไม่พอ ถ้าหน้าเว็บปิดเองให้ใช้คอมพิวเตอร์ หรือส่งออกเป็น EDL / WAV แทน",
    "cut.wavWorking": "กำลังสร้างไฟล์เสียง…",
    "cut.preparing": "กำลังเตรียมไฟล์วิดีโอ…",
    "cut.exporting": "กำลังสร้างวิดีโอที่ตัดแล้ว… {p}%",
    "cut.exported": "สร้างวิดีโอเสร็จแล้ว ({size} MB) ใช้เวลา {sec}",
    "cut.exportedOpus": "สร้างวิดีโอเสร็จแล้ว ({size} MB) ใช้เวลา {sec} — เสียงเป็น Opus เพราะเบราว์เซอร์นี้ไม่มีตัวเข้ารหัส AAC (YouTube/Chrome/VLC เล่นได้ แต่ iPhone/QuickTime/โปรแกรมตัดต่อบางตัวอาจไม่รองรับ ลองใช้ Chrome/Edge บน Windows/Mac)",
    "cut.cancel": "ยกเลิก",
    "cut.error": "ผิดพลาด: {msg}",
    "cut.err.libs": "โหลดตัวแปลงวิดีโอไม่ได้ (ตรวจอินเทอร์เน็ต) — ใช้ EDL / WAV แทนได้",
    "cut.err.container": "ส่งออกวิดีโอได้เฉพาะไฟล์ MP4 / MOV — ไฟล์นี้ใช้ EDL / FCPXML / WAV แทนได้",
    "cut.err.codec": "เบราว์เซอร์นี้ถอดรหัสวิดีโอนี้ไม่ได้ (เช่น HEVC บางเครื่อง) — ใช้ EDL / FCPXML แทนได้",
    "cut.err.encode": "เข้ารหัสวิดีโอไม่สำเร็จ — ลองอัปเดต Chrome/Edge หรือใช้ EDL / FCPXML แทน",
    "cut.err.webcodecs": "เบราว์เซอร์นี้ไม่รองรับการสร้างวิดีโอ (WebCodecs) — ใช้ Chrome / Edge รุ่นล่าสุด หรือส่งออก EDL / WAV แทน",
    "cut.err.empty": "ไม่มีช่วงที่เก็บไว้",
    "cut.err.cancelled": "ยกเลิกแล้ว",
    "footer": "ใช้โมเดล OpenAI Whisper ผ่าน Transformers.js (WebGPU) · โมเดลดาวน์โหลดจาก Hugging Face ครั้งแรกครั้งเดียว แล้วเบราว์เซอร์เก็บไว้ · แนะนำ Chrome / Edge บนเครื่องที่มีการ์ดจอ",
  },
  en: {
    "doc.title": "Free Video to Text & Subtitle Generator (Thai / English) | Private, runs on your GPU",
    "doc.desc": "Free video-to-text and subtitle generator for Thai and English using Whisper AI on your own GPU. No upload, no sign-up. Export SRT, VTT, TXT.",
    "switch": "ภาษาไทย",
    "h1": "Video to Text",
    "sub": "Thai / English · export SRT, VTT, TXT subtitles · <b>nothing is uploaded</b> — everything runs on your own GPU",
    "gpu.checking": "Checking your GPU…",
    "gpu.ok": "✓ WebGPU ready",
    "gpu.noF16": "no f16 support (uses more memory)",
    "gpu.noApi": "This browser doesn't support WebGPU (use the latest Chrome/Edge)",
    "gpu.noAdapter": "No WebGPU-capable GPU found",
    "gpu.fallback": "only the Small model on CPU is available (very slow)",
    "gpu.forcedCpu": "Test mode: CPU forced (?device=cpu)",
    "drop": "<b>Drop a video or audio file here</b> or click to choose",
    "lbl.language": "Spoken language",
    "lbl.task": "Output",
    "lbl.model": "Model",
    "task.transcribe": "Same language",
    "task.translate": "Translate to English",
    "lang.th": "Thai",
    "lang.en": "English",
    "model.large": "Large v3 — best for Thai (~2.1GB, GPU required)",
    "model.turbo": "Large v3 Turbo — fast, good for English (~1.6GB)",
    "model.small": "Small — fast/light (~250MB), less accurate for Thai",
    "btn.start": "Start transcribing",
    "btn.copy": "Copy",
    "btn.copied": "Copied ✓",
    "btn.open": "Open",
    "btn.delete": "Delete",
    "st.decoding": "Extracting audio from file…",
    "st.loadingModel": "Loading model… (downloads once, then opens fast)",
    "st.downloading": "Downloading model {a} / {b} MB",
    "st.transcribing": "Transcribing {pos} / {dur} (part {i}/{n})",
    "st.done": "Done — {dur} clip in {sec} ({x}× faster than real time)",
    "st.doneSlow": "Done — {dur} clip in {sec} ({x}× slower than real time)",
    "st.eta": " · about {t} left",
    "st.resting": "Letting the GPU cool for {s}s (limited to {n}%) · done {pos} / {dur}",
    "lbl.limit": "Limit GPU usage",
    "lbl.limitLevel": "average ≤ {n}%",
    "lbl.limitHelp": "Alternates work and rest to lower the GPU's average load and heat (it still runs at full power while working — browsers can't set a hard cap). Transcription takes proportionally longer",
    "time.sec": "{n} sec",
    "time.min": "{n} min",
    "time.hour": "{h} h {m} min",
    "time.hourOnly": "{h} h",
    "warn.noGpu": "<b>This device can't use its GPU.</b> Transcription will run on the CPU, which is very slow (about 5–10× longer than the clip) and less accurate for Thai",
    "warn.cpuEstimate": "This clip ({dur}) will probably take <b>{a} – {b}</b>",
    "warn.gpuEstimate": "Estimate: this clip ({dur}) takes about <b>{t}</b> on a mid-range dedicated GPU (integrated GPUs are slower) — the real time left is shown while it runs",
    "warn.limitSlower": "GPU usage limited to {n}% → takes about {x}× longer",
    "warn.mobile": "<b>You're on a phone/tablet</b> — it may run out of memory for large models, the page may close midway, and the device will get hot and drain battery",
    "warn.lowMem": "This device has about {n}GB of RAM — the Large model (~2GB) may freeze the browser; try Small if that happens",
    "warn.smallThai": "The Small model makes quite a few mistakes in Thai; use Large v3 if you have a GPU",
    "warn.altsTitle": "Better options:",
    "warn.alts": "<li>Open this page on a computer with a GPU (latest Chrome / Edge) — most recent laptops with integrated graphics work</li><li>Update your browser and graphics driver, then reload</li><li>Cut the clip into shorter parts</li><li>English clips are more accurate than Thai on CPU</li>",
    "st.error": "Error: {msg}",
    "device.webgpu": "Model running on: GPU (WebGPU)",
    "device.wasm": "Model running on: CPU (WASM)",
    "err.decode": "The browser can't read audio from this file (try converting to mp4/mp3/wav)",
    "err.noWebgpuModel": "No WebGPU on this device — this model can't run. Try the Small model",
    "err.busy": "Still transcribing, please wait until it finishes",
    "hist.title": "Saved on this device",
    "hist.empty": "Nothing yet",
    "hist.lines": "{n} lines",
    "hist.confirmDelete": "Delete this item from your device?",
    "ed.empty": "No text yet",
    "ed.edit": "Edit",
    "ed.hint": "Select / double-click doubtful text to hear it or let whisper listen again",
    "ed.save": "Save",
    "ed.cancel": "Cancel",
    "ed.lineRule": "Keep the same number of lines (1 line = 1 subtitle time range)",
    "ed.lineCount": "Line count must stay the same ({n}, now {m})",
    "pop.selected": "Selected:",
    "pop.play": "▶ Play",
    "pop.relisten": "🎧 Let whisper listen again",
    "pop.custom": "Or type a replacement and press Enter",
    "pop.relistening": "Whisper is listening again… (first time may be slow while shaders compile)",
    "pop.clickReplace": "Click to replace the whole line",
    "pop.same": "Every retry gave the same text (whisper is confident)",
    "how.normal": "normal",
    "how.soft": "light sampling",
    "how.strong": "strong sampling",
    "how.strong2": "strong sampling #2",
    "thx.title": "🎉 Done! That saved you about {saved}",
    "thx.detail": "A {dur} clip usually takes about {typing} to transcribe by hand",
    "thx.total": "{n} jobs so far — about {total} saved in total",
    "thx.ask": "If this helped, consider buying the developer a coffee ☕ — every bit keeps this tool free and ad-free",
    "thx.askAds": "If this helped, consider buying the developer a coffee ☕ — every bit keeps this tool free",
    "thx.btnQr": "☕ Open PromptPay QR",
    "thx.later": "Maybe later",
    "thx.snooze": "Don't ask for 30 days",
    "don.free": "Free, no ads",
    "don.freeAds": "Free, no sign-up",
    "don.message": "If this tool saved you time, you can buy the developer a coffee ☕",
    "don.scan": "Scan with any Thai banking app, any amount",
    "don.zoom": "Click to enlarge / save the image to scan in your banking app",
    "don.kofi": "☕ Ko-fi (credit card / international)",
    "don.qrEmpty": "PromptPay QR<br><small>set in js/config.js</small>",
    "seo.howTitle": "How to convert video to text",
    "seo.howSteps": "<li>Drop a video (MP4, MOV, MKV) or audio file (MP3, WAV, M4A)</li><li>Choose the spoken language, Thai or English, and press “Start transcribing”</li><li>The first time, the AI model downloads once; then text appears line by line with timestamps</li><li>Review it — select doubtful words to hear the real audio or let the AI listen again — then download SRT / VTT / TXT</li>",
    "seo.faqTitle": "FAQ",
    "seo.faq": "<h3>Is it really free?</h3><p>Yes. No sign-up and no file limits, because the AI runs on your own GPU — there is no server cost.</p><h3>Is my video uploaded anywhere?</h3><p>No. Your file never leaves your device; only the AI model is downloaded once. Great for confidential recordings such as meetings and interviews.</p><h3>Can it make Thai subtitles automatically?</h3><p>Yes. Export SRT or VTT with timestamps and use them in YouTube, CapCut, Premiere or any video editor.</p><h3>What computer do I need?</h3><p>The latest Chrome or Edge on a computer with a GPU (WebGPU). Without a GPU you can use the Small model on CPU, but it is slow.</p>",
    "fb.title": "Found a problem or have an idea?",
    "fb.text": "Tell us — every comment helps, e.g. words that are often wrong, devices where it fails, or features you want",
    "fb.form": "💬 Send feedback (no sign-up)",
    "fb.bug": "🐞 Report a bug on GitHub",
    "fb.idea": "💡 Suggest a feature on GitHub",
    "fb.privacy": "Device info is attached automatically (browser, GPU, model, speed) to help fix issues — your files and transcripts are never attached",
    "fb.reportThis": "Report this problem →",
    "cut.title": "✂️ Auto-cut silences",
    "cut.desc": "For talking-head TikTok / YouTube clips — AI finds the parts with no speech and removes them. Adjust, preview, then export a video, audio or a cut list for your editor (nothing is uploaded).",
    "cut.needFile": "Choose a video or audio file above first",
    "cut.btnAnalyze": "Find silences",
    "cut.btnReanalyze": "Analyze again",
    "cut.decoding": "Extracting audio from the file…",
    "cut.analyzing": "AI is finding speech… {p}%",
    "cut.energy": "using loudness instead of AI (model could not load)",
    "cut.keep": "kept",
    "cut.cut": "removed",
    "cut.minSilence": "Cut silences longer than",
    "cut.pad": "Padding around speech",
    "cut.sec": "{n} s",
    "cut.stats": "Original <b>{a}</b> → <b>{b}</b> · removed <b>{c}</b> ({p}%, {n} cuts)",
    "cut.noSpeech": "No speech found in this file — try a lower \"cut silences longer than\" or another file",
    "cut.skip": "Preview with cuts skipped (click the timeline to jump)",
    "cut.export": "Export",
    "cut.btnMp4": "🎬 Cut MP4 video",
    "cut.btnWav": "🔊 Cut WAV audio",
    "cut.btnSrt": "SRT re-timed to the cut",
    "cut.srtNeed": "Transcribe this file first to get subtitles that match the cut",
    "cut.btnEdl": "EDL (Premiere / Resolve)",
    "cut.btnFcpxml": "FCPXML (Final Cut / Resolve)",
    "cut.btnFfmpeg": "ffmpeg command",
    "cut.fps": "Frame rate",
    "cut.hint": "<b>MP4</b> is re-encoded to H.264 on your own GPU/CPU (MP4 / MOV input) · <b>EDL / FCPXML</b>: import into your editor and point it to the original file when asked — full original quality and every cut stays editable",
    "cut.warnBig": "Large file — a phone may run out of memory. If the page reloads, use a computer or export EDL / WAV instead",
    "cut.wavWorking": "Creating the audio file…",
    "cut.preparing": "Preparing the video…",
    "cut.exporting": "Creating the cut video… {p}%",
    "cut.exported": "Video ready ({size} MB) in {sec}",
    "cut.exportedOpus": "Video ready ({size} MB) in {sec} — audio is Opus because this browser has no AAC encoder (plays on YouTube/Chrome/VLC, but iPhone/QuickTime/some editors may not support it; try Chrome/Edge on Windows/Mac)",
    "cut.cancel": "Cancel",
    "cut.error": "Error: {msg}",
    "cut.err.libs": "Could not load the video tools (check your connection) — EDL / WAV still work",
    "cut.err.container": "Video export works with MP4 / MOV files only — use EDL / FCPXML / WAV for this file",
    "cut.err.codec": "This browser cannot decode this video (e.g. HEVC on some PCs) — use EDL / FCPXML instead",
    "cut.err.encode": "Video encoding failed — update Chrome/Edge or use EDL / FCPXML instead",
    "cut.err.webcodecs": "This browser cannot create videos (no WebCodecs) — use the latest Chrome / Edge, or export EDL / WAV",
    "cut.err.empty": "Nothing left to keep",
    "cut.err.cancelled": "Cancelled",
    "footer": "Powered by OpenAI Whisper via Transformers.js (WebGPU) · the model downloads from Hugging Face once and is cached by your browser · best in Chrome / Edge on a computer with a GPU",
  },
};

const KEY = "transcribe-web.lang";
/**
 * เดาภาษาเมื่อยังไม่เคยเลือก — ค่าเริ่มต้นไทย, ให้อังกฤษเฉพาะคนที่ดูเป็นต่างชาติชัดเจน
 * - บอท (Googlebot ฯลฯ) → ไทยเสมอ: URL หลักประกาศ hreflang="th" ส่วนหน้าอังกฤษ Google เข้าทาง ?lang=en
 * - มี "th" ในรายการภาษาของเบราว์เซอร์ หรือโซนเวลาไทย (คนไทยที่ตั้ง Chrome เป็นอังกฤษ) → ไทย
 * ไม่ใช้การหาประเทศจาก IP เพราะต้องส่งข้อมูลไปบริการภายนอก (ขัดกับ "ไม่มีอะไรออกจากเครื่อง")
 */
function guessLang() {
  if (/bot|crawl|spider|slurp|lighthouse/i.test(navigator.userAgent)) return "th";
  const langs = navigator.languages?.length ? navigator.languages : [navigator.language || ""];
  if (langs.some((l) => l.toLowerCase().startsWith("th"))) return "th";
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
  if (tz === "Asia/Bangkok") return "th";
  return "en";
}

// ลำดับ: ?lang= ใน URL > ที่ผู้ใช้เคยเลือก > เดาจากเบราว์เซอร์/โซนเวลา
let lang = new URLSearchParams(location.search).get("lang")
  || localStorage.getItem(KEY)
  || guessLang();
if (!DICT[lang]) lang = "th";

export const getLang = () => lang;

export function t(key, vars = {}) {
  const s = DICT[lang][key] ?? DICT.th[key] ?? key;
  return s.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? "");
}

/** แปลทุก element ที่มี data-i18n / data-i18n-title / data-i18n-placeholder */
export function applyDom(root = document) {
  root.querySelectorAll("[data-i18n]").forEach((el) => (el.innerHTML = t(el.dataset.i18n)));
  root.querySelectorAll("[data-i18n-title]").forEach((el) => (el.title = t(el.dataset.i18nTitle)));
  root.querySelectorAll("[data-i18n-placeholder]").forEach((el) => (el.placeholder = t(el.dataset.i18nPlaceholder)));
  document.documentElement.lang = lang;
  document.title = t("doc.title");
  document.querySelector('meta[name="description"]')?.setAttribute("content", t("doc.desc"));
  // canonical ต้องชี้หน้าภาษาของตัวเอง ไม่งั้น Google ถือว่าหน้าอังกฤษเป็นหน้าซ้ำ
  const canon = document.querySelector('link[rel="canonical"]');
  if (canon) {
    const base = canon.href.split("?")[0];
    canon.href = lang === "th" ? base : `${base}?lang=${lang}`;
  }
}

export function setLang(l) {
  if (!DICT[l] || l === lang) return;
  lang = l;
  localStorage.setItem(KEY, l);
  // อัปเดต URL ให้แชร์ลิงก์แล้วได้ภาษาเดียวกัน (ไม่ reload หน้า)
  const u = new URL(location.href);
  l === "th" ? u.searchParams.delete("lang") : u.searchParams.set("lang", l);
  history.replaceState(null, "", u);
  applyDom();
  window.dispatchEvent(new CustomEvent("langchange", { detail: l }));
}

/**
 * เพิ่ม/ทับข้อความจากหน้าอื่น (เช่น remove-bg/i18n-rmbg.js) โดยไม่ต้องแก้ DICT ด้านบน
 *   extendDict({ th: {...}, en: {...} }) — มีผลเฉพาะหน้าที่เรียก (โหลดโมดูลแยกกันทุกหน้า)
 *   ทับ doc.title / doc.desc ได้ เพื่อให้ applyDom ตั้ง <title>/description ของหน้านั้นถูกต้อง
 */
export function extendDict(extra) {
  for (const [l, d] of Object.entries(extra)) DICT[l] = Object.assign(DICT[l] || {}, d);
}

// ลิงก์ "เครื่องมืออื่น" ท้ายหน้าถอดเสียง (ไปหน้า remove-bg/)
extendDict({
  th: { "nav.other": "เครื่องมือฟรีอื่นๆ:", "nav.removeBg": "ลบพื้นหลังรูป / พื้นขาว Shopee" },
  en: { "nav.other": "More free tools:", "nav.removeBg": "Remove image background / white background" },
});

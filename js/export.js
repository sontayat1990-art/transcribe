// ส่งออกผลลัพธ์เป็น TXT / SRT / VTT — ฟังก์ชันล้วน (pure) ทดสอบแยกได้ง่าย

function ts(sec, sep) {
  let ms = Math.round(sec * 1000);
  const h = Math.floor(ms / 3600000); ms %= 3600000;
  const m = Math.floor(ms / 60000); ms %= 60000;
  const s = Math.floor(ms / 1000); ms %= 1000;
  const p = (n, l = 2) => String(n).padStart(l, "0");
  return `${p(h)}:${p(m)}:${p(s)}${sep}${p(ms, 3)}`;
}

export const toTxt = (segs) => segs.map((s) => s.text).join("\n");
export const toSrt = (segs) =>
  segs.map((s, i) => `${i + 1}\n${ts(s.start, ",")} --> ${ts(s.end, ",")}\n${s.text}\n`).join("\n");
export const toVtt = (segs) =>
  "WEBVTT\n\n" + segs.map((s) => `${ts(s.start, ".")} --> ${ts(s.end, ".")}\n${s.text}\n`).join("\n");

export const FORMATS = { txt: toTxt, srt: toSrt, vtt: toVtt };

export function download(segs, fmt, baseName) {
  const blob = new Blob([FORMATS[fmt](segs)], { type: "text/plain;charset=utf-8" });
  const a = Object.assign(document.createElement("a"), {
    href: URL.createObjectURL(blob),
    download: `${baseName.replace(/\.[^.]+$/, "")}.${fmt}`,
  });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

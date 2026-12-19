// สร้างไฟล์ผลลัพธ์จากรูปที่ตัดพื้นหลังแล้ว (canvas RGBA) — ไม่มี UI
//   compose(cut, {mode, color}) -> Promise<{blob, width, height, ext}>
//   mode: "transparent" (PNG) | "color" (ขนาดเดิม, JPG) | "square" (จัตุรัสพื้นขาว Shopee/Lazada, JPG)
import { SQUARE_PRESET } from "./rmbg-config.js";

/** RGBA จาก worker -> canvas (+ .bbox กรอบตัวแบบ คิดจาก buffer เลย ไม่ต้องอ่าน canvas กลับ) */
export function toCanvas(width, height, rgbaBuffer) {
  const data = new Uint8ClampedArray(rgbaBuffer);
  const c = document.createElement("canvas");
  c.width = width; c.height = height;
  c.bbox = alphaBBox(data, width, height);
  c.getContext("2d").putImageData(new ImageData(data, width, height), 0, 0);
  return c;
}

/** กรอบของส่วนที่ไม่โปร่งใส (alpha > th) ใน RGBA d — null ถ้าโปร่งใสทั้งรูป */
export function alphaBBox(d, w, h, th = 16) {
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0, i = y * w * 4 + 3; x < w; x++, i += 4) {
      if (d[i] > th) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

const blobOf = (c, type, q) => new Promise((r) => c.toBlob(r, type, q));

/** JPG ที่ลดคุณภาพทีละขั้นจนไม่เกิน maxBytes */
async function jpegUnder(c, maxBytes) {
  let blob;
  for (const q of [0.92, 0.85, 0.78, 0.7, 0.6]) {
    blob = await blobOf(c, "image/jpeg", q);
    if (!maxBytes || blob.size <= maxBytes) break;
  }
  return blob;
}

export async function compose(cut, { mode = "transparent", color = "#ffffff" } = {}) {
  if (mode === "transparent") {
    return { blob: await blobOf(cut, "image/png"), width: cut.width, height: cut.height, ext: "png" };
  }
  if (mode === "color") {
    const c = document.createElement("canvas");
    c.width = cut.width; c.height = cut.height;
    const g = c.getContext("2d");
    g.fillStyle = color; g.fillRect(0, 0, c.width, c.height);
    g.drawImage(cut, 0, 0);
    return { blob: await jpegUnder(c), width: c.width, height: c.height, ext: "jpg" };
  }
  // square: ตัดเฉพาะตัวสินค้า วางกลางภาพจัตุรัสพื้นขาว เหลือขอบรอบด้าน
  const P = SQUARE_PRESET;
  const box = cut.bbox || { x: 0, y: 0, w: cut.width, h: cut.height };
  const long = Math.max(box.w, box.h);
  const size = Math.round(Math.min(P.max, Math.max(P.min, long / P.fill)));
  const scale = (size * P.fill) / long;
  const dw = box.w * scale, dh = box.h * scale;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d");
  g.fillStyle = P.color; g.fillRect(0, 0, size, size);
  g.imageSmoothingQuality = "high";
  g.drawImage(cut, box.x, box.y, box.w, box.h, (size - dw) / 2, (size - dh) / 2, dw, dh);
  return { blob: await jpegUnder(c, P.maxBytes), width: size, height: size, ext: "jpg" };
}

// ตัวแก้ไขผลถอดเสียง: แสดงทีละบรรทัด, ลากเลือกข้อความ -> popup (ฟัง / ฟังซ้ำ / พิมพ์แทน)
// ไม่รู้จัก ASR หรือ storage — สื่อสารผ่าน callbacks ที่ส่งเข้ามาเท่านั้น
//   createEditor(el, { onPlay(line), onRelisten(line) => Promise<[{text,how}]>, onChange(segments) })
//   -> { setSegments(segs, {live}), getSegments(), rerender() }
import { t } from "./i18n.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmtT = (s) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

// ไฮไลต์ส่วนที่ต่างจากข้อความเดิม (ตัด prefix/suffix ที่เหมือนกัน)
function diffHtml(orig, alt) {
  let p = 0; while (p < orig.length && p < alt.length && orig[p] === alt[p]) p++;
  let q = 0; while (q < orig.length - p && q < alt.length - p && orig[orig.length - 1 - q] === alt[alt.length - 1 - q]) q++;
  const mid = alt.slice(p, alt.length - q);
  return esc(alt.slice(0, p)) + (mid ? `<span class="diff">${esc(mid)}</span>` : "") + esc(alt.slice(alt.length - q));
}

export function createEditor(el, { onPlay, onRelisten, onChange }) {
  let segments = [];
  let editing = false;
  const pop = document.createElement("div");
  pop.className = "pop";
  document.body.appendChild(pop);

  function render({ live = false } = {}) {
    if (editing) return renderEdit();
    el.innerHTML = segments.length
      ? `<div class="doc">${segments.map((s, i) =>
          `<div class="ln${s.edited ? " edited" : ""}"><span class="t">${fmtT(s.start)}</span><span class="tx" data-line="${i}">${esc(s.text)}</span></div>`).join("")}</div>
        <div class="row-actions"><button data-act="edit">${t("ed.edit")}</button>
        <span class="muted small">${t("ed.hint")}</span></div>`
      : `<div class="muted">${t("ed.empty")}</div>`;
    if (live) { const d = el.querySelector(".doc"); if (d) d.scrollTop = d.scrollHeight; }
  }

  function renderEdit() {
    const draft = el.querySelector("textarea.edit")?.value; // คงข้อความที่กำลังพิมพ์ไว้ตอนสลับภาษา
    el.innerHTML = `<textarea class="edit">${esc(draft ?? segments.map((s) => s.text).join("\n"))}</textarea>
      <div class="row-actions"><button class="primary" data-act="save">${t("ed.save")}</button><button data-act="cancel">${t("ed.cancel")}</button>
      <span class="muted small">${t("ed.lineRule")}</span></div>`;
  }

  el.addEventListener("click", (e) => {
    const act = e.target.closest("[data-act]")?.dataset.act;
    if (act === "edit") { editing = true; renderEdit(); }
    if (act === "cancel") { editing = false; render(); }
    if (act === "save") {
      const texts = el.querySelector("textarea").value.split("\n");
      if (texts.length !== segments.length) return alert(t("ed.lineCount", { n: segments.length, m: texts.length }));
      texts.forEach((x, i) => { if (segments[i].text !== x.trim()) { segments[i].text = x.trim(); segments[i].edited = true; } });
      editing = false; render(); onChange?.(segments);
    }
  });

  // ---------- เลือกข้อความ ----------
  function currentSelection() {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || !sel.rangeCount) return null;
    const r = sel.getRangeAt(0);
    const tx = (r.startContainer.nodeType === 1 ? r.startContainer : r.startContainer.parentElement)?.closest(".tx");
    if (!tx || !el.contains(tx) || !tx.contains(r.endContainer)) return null;
    const pre = document.createRange();
    pre.setStart(tx, 0); pre.setEnd(r.startContainer, r.startOffset);
    const line = +tx.dataset.line, full = segments[line].text;
    let start = pre.toString().length, end = start + r.toString().length;
    while (start < end && /\s/.test(full[start])) start++;
    while (end > start && /\s/.test(full[end - 1])) end--;
    if (start >= end) return null;
    return { rect: r.getBoundingClientRect(), line, start, end, text: full.slice(start, end) };
  }

  function hide() { pop.style.display = "none"; }
  function place(rect) {
    pop.style.display = "block";
    pop.style.top = `${window.scrollY + rect.bottom + 6}px`;
    pop.style.left = `${Math.max(8, Math.min(window.scrollX + rect.left, window.scrollX + document.documentElement.clientWidth - 436))}px`;
  }

  function replace(line, start, end, text) {
    const s = segments[line];
    s.text = s.text.slice(0, start) + text + s.text.slice(end);
    s.edited = true;
    render(); onChange?.(segments);
  }

  function showPop(s) {
    pop.innerHTML = `<div>${t("pop.selected")} <span class="sel-t">${esc(s.text)}</span></div>
      <div class="btns"><button data-p="play">${t("pop.play")}</button><button class="primary" data-p="re">${t("pop.relisten")}</button></div>
      <input placeholder="${esc(t("pop.custom"))}">
      <div class="res"></div>`;
    place(s.rect);
    pop.querySelector("input").onkeydown = (e) => {
      if (e.key === "Enter" && e.target.value.trim()) { replace(s.line, s.start, s.end, e.target.value.trim()); hide(); }
    };
    pop.querySelector('[data-p="play"]').onclick = () => onPlay?.(s.line);
    pop.querySelector('[data-p="re"]').onclick = async (e) => {
      const btn = e.target, res = pop.querySelector(".res");
      btn.disabled = true;
      res.innerHTML = `<div class="muted small">${t("pop.relistening")}</div>`;
      try {
        const full = segments[s.line].text;
        const cands = (await onRelisten(s.line)).filter((c) => c.text !== full);
        res.innerHTML = cands.length
          ? `<div class="muted small">${t("pop.clickReplace")}</div><div class="cands">${cands.map((c, i) =>
              `<button class="cand" data-i="${i}">${diffHtml(full, c.text)}<span class="how">${esc(t(c.how))}</span></button>`).join("")}</div>`
          : `<div class="muted small">${t("pop.same")}</div>`;
        res.querySelectorAll(".cand").forEach((b) => (b.onclick = () => {
          replace(s.line, 0, full.length, cands[+b.dataset.i].text); hide();
        }));
      } catch (err) {
        res.innerHTML = `<div class="error small">${esc(t(err.message))}</div>`;
      } finally { btn.disabled = false; }
    };
  }

  document.addEventListener("mouseup", (e) => {
    if (pop.contains(e.target)) return;
    setTimeout(() => { const s = currentSelection(); if (s) showPop(s); }, 0);
  });
  document.addEventListener("mousedown", (e) => { if (!pop.contains(e.target)) hide(); });

  return {
    setSegments(segs, opts) { segments = segs; editing = false; hide(); render(opts); },
    getSegments: () => segments,
    rerender() { hide(); render(); },
  };
}

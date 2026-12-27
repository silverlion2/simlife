"use strict";
// Use plain anchors throughout. The text, figures and chapter links
// remain available without JavaScript, including after copying a ZIP.
(() => {
  const byId = (id) => document.getElementById(id);
  const input = byId("search"),
    toc = byId("toc"),
    matches = byId("matches");
  const normal = (s) => s.normalize("NFKC").trim().toLowerCase().replace(/\s+/g, " ");
  const entries = Array.from(toc.querySelectorAll("a"), (link) => {
    const page = byId(link.hash.slice(1));
    const title = link.querySelector("b").textContent;
    const aliases =
      title === "保存进度"
        ? "换机 换电脑 备份 迁移 导出 导入"
        : title === "在东码头选兵器"
          ? "新手 开局"
          : "";
    const text = Array.from(page.querySelectorAll("p,li,tr,.plate"))
      .map((x) => x.textContent.trim())
      .join(" ");
    return {
      page,
      link,
      title: normal(title),
      aliases: aliases.split(" "),
      summary: link.querySelector("small"),
      text,
      full: normal([title, aliases, text].join(" ")),
    };
  });
  let current,
    scheduled = false;
  function follow() {
    scheduled = false;
    const edge = window.scrollY + 95;
    let active;
    for (const entry of entries) {
      if (entry.page.offsetTop > edge) break;
      active = entry;
    }
    if (window.scrollY + innerHeight >= document.documentElement.scrollHeight - 3) active = entries.at(-1);
    if (active === current) return;
    current?.link.removeAttribute("aria-current");
    current = active;
    current?.link.setAttribute("aria-current", "location");
    if (!input.value && !toc.contains(document.activeElement)) {
      if (!current) toc.scrollTop = 0;
      else {
        const top = current.link.getBoundingClientRect().top - toc.getBoundingClientRect().top;
        if (top < 0 || top + current.link.offsetHeight > toc.clientHeight)
          toc.scrollTop += top - toc.clientHeight * 0.38;
      }
    }
  }
  function track() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(follow);
  }
  window.addEventListener("scroll", track, { passive: true });
  window.addEventListener("resize", track);
  window.addEventListener("load", track);
  new ResizeObserver(track).observe(byId("start"));
  let found = entries;
  function search() {
    const words = normal(input.value).split(" ").filter(Boolean);
    found = [];
    for (const entry of entries) {
      const show = words.every((w) => entry.full.includes(w));
      entry.link.hidden = !show;
      entry.summary.textContent = "";
      if (!show) continue;
      found.push(entry);
      entry.score = words.reduce(
        (sum, w) =>
          sum + (entry.title === w ? 7 : entry.title.includes(w) ? 4 : entry.aliases.includes(w) ? 3 : 0),
        0,
      );
      if (!words.length) continue;
      const key = words.find((w) => !entry.title.includes(w)) || words[0];
      const text = entry.text.normalize("NFKC").replace(/\s+/g, " ");
      const index = text.toLowerCase().indexOf(key);
      if (index < 0) continue;
      const start = Math.max(0, index - 11),
        end = index + key.length;
      const highlight = document.createElement("mark");
      highlight.textContent = text.slice(index, end);
      entry.summary.append(
        (start ? "…" : "") + text.slice(start, index),
        highlight,
        text.slice(end, end + 27) + (text.length > end + 27 ? "…" : ""),
      );
    }
    // Make Enter and arrow navigation agree with the visual order,
    // even when an earlier chapter also mentions the search term.
    found.sort((a, b) => b.score - a.score);
    const count = found.length;
    const end = byId("empty");
    for (const entry of found) toc.insertBefore(entry.link, end);
    matches.textContent = words.length ? "找到 " + count + " 章" : "目录 · " + entries.length + " 章";
    byId("empty").hidden = count !== 0;
    toc.scrollTop = 0;
    if (!words.length && current)
      toc.scrollTop += Math.max(
        0,
        current.link.getBoundingClientRect().top - toc.getBoundingClientRect().top - toc.clientHeight * 0.38,
      );
  }
  function reset() {
    input.value = "";
    search();
    input.focus();
  }
  input.addEventListener("input", search);
  byId("clear").addEventListener("click", reset);
  const popup = byId("viewer"),
    full = byId("full"),
    size = byId("size");
  const plates = Array.from(document.querySelectorAll(".plate"));
  const frames = Array.from(new Map(plates.map((a) => [a.href, a])).values());
  const field = full.parentElement;
  let photo = 0;
  function scale(native) {
    popup.classList.toggle("actual", native);
    size.setAttribute("aria-pressed", String(native));
    size.textContent = native ? "适应窗口" : "原始尺寸";
    field.scrollTop = native ? (field.scrollHeight - field.clientHeight) * 0.5 : 0;
    field.scrollLeft = native ? (field.scrollWidth - field.clientWidth) * 0.5 : 0;
  }
  function picture(index) {
    photo = (index + frames.length) % frames.length;
    const item = frames[photo];
    full.alt = byId("caption").textContent = item.textContent.trim();
    full.src = item.href;
    byId("number").textContent = photo + 1 + " / " + frames.length;
    scale(false);
  }
  document.querySelectorAll(".picture,.plate").forEach((a) =>
    a.addEventListener("click", (e) => {
      if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const index = frames.findIndex((s) => a.href === s.href);
      if (index < 0 || !popup.showModal) return;
      e.preventDefault();
      picture(index);
      popup.showModal();
    }),
  );
  byId("size").onclick = full.onclick = () => scale(!popup.classList.contains("actual"));
  byId("close").onclick = () => popup.close();
  byId("prev").onclick = () => picture(photo - 1);
  byId("next").onclick = () => picture(photo + 1);
  popup.addEventListener("click", (e) => {
    if (e.target === popup) popup.close();
  });
  document.addEventListener("keydown", (e) => {
    if (e.isComposing || e.altKey || e.ctrlKey || e.metaKey) return;
    if (popup.open) {
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        e.preventDefault();
        picture(photo + (e.key === "ArrowRight" ? 1 : -1));
      }
      return;
    }
    if (e.key === "/" && e.target !== input) {
      e.preventDefault();
      input.focus();
      input.select();
    }
    if (e.key === "Escape" && (input.value || e.target === input)) {
      e.preventDefault();
      if (input.value) reset();
      else input.blur();
      return;
    }
    if ((e.target !== input && !toc.contains(e.target)) || !found.length) return;
    if (e.key === "Enter" && e.target === input) {
      e.preventDefault();
      found[0].link.click();
    } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const direction = e.key === "ArrowDown" ? 1 : -1;
      const i = found.findIndex((item) => e.target === item.link);
      const j = i < 0 ? (direction > 0 ? 0 : found.length - 1) : i + direction;
      if (j < 0 || j >= found.length) input.focus();
      else found[j].link.focus();
    }
  });
  track();
})();

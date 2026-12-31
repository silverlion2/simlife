"use strict";
// Interchange file for one local campaign. Validate the same way as startup,
// then offer a preview. A failed import never replaces the active character.
function frostVault(rules, key, showcase) {
  const previous = key + ".before-restore";
  const format = "frost-harbor";
  const slot = showcase ? "showcase" : "campaign";
  // Per-lot decoration, interiors, the workshop, the journal and a full
  // locker can exceed 128 KiB together. Keep all six local copies bounded.
  const maxBytes = 576 * 1024;
  function pack(data) {
    return JSON.stringify({ format, slot, version: 1, progress: data });
  }
  function read(text, now) {
    if (typeof text !== "string" || !text.length || text.length > maxBytes) throw Error("文件大小不符");
    if (text.length > maxBytes / 3 && new TextEncoder().encode(text).length > maxBytes)
      throw Error("文件大小不符");
    const envelope = JSON.parse(text);
    if (envelope?.format !== format || envelope.version !== 1 || envelope.slot !== slot || !envelope.progress)
      throw Error("存档类型不符");
    return rules.load(JSON.stringify(envelope.progress), now);
  }
  function prior(storage, now) {
    const raw = storage.getItem(previous);
    return raw ? read(raw, now) : null;
  }
  function replace(storage, next, current, now, corrupt = false) {
    const checked = read(pack(next), now);
    const game = new rules.World(checked);
    const idle = game.advance(now, true);
    // A character imported from the pier has no local predecessor.
    // A deleted main slot can still have a valuable rollback copy.
    if (!corrupt && current === null) {
      if (storage.getItem(key) !== null) throw Error("已有角色");
      storage.setItem(key, JSON.stringify(checked));
    } else if (!corrupt) {
      const old = storage.getItem(previous);
      storage.setItem(previous, pack(current));
      try {
        storage.setItem(key, JSON.stringify(checked));
      } catch (err) {
        // Quota errors must leave the existing rollback copy undisturbed.
        if (old === null) storage.removeItem(previous);
        else storage.setItem(previous, old);
        throw err;
      }
    } else {
      // Retain unreadable bytes separately when recovering from a bad local
      // save. Do not replace an earlier working rollback slot with bad bytes.
      const raw = storage.getItem(key);
      if (raw !== null) storage.setItem(key + ".unreadable", raw);
      storage.setItem(key, JSON.stringify(checked));
    }
    return { data: checked, idle };
  }
  function download(state) {
    const blob = new Blob([pack(state)], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download =
      "FrostHarbor-" +
      slot +
      "-Lv" +
      state.level +
      "-" +
      new Date().toISOString().slice(0, 19).replaceAll(":", "-") +
      ".json";
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
  return { maxBytes, read, prior, pack, replace, download };
}
if (typeof module !== "undefined") module.exports = frostVault;

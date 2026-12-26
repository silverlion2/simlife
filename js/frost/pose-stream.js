"use strict";
// Optional field-rig accelerator. Keep the compiled kernel with the
// scripts so the file:// build never needs a fetch, worker or server.
// Source, layout and regeneration are in scripts/pose-stream.wat.
Art.poseStream = (() => {
  const binary =
    "AGFzbQEAAAABBwFgA39/fwACEAEDcmlnBm1lbW9yeQIBAWADAgEABwkBBXBsYWNlAAAKrwMBrAMCAn8Qe0EA/QoDACEJQQj9CgMAIQpBEP0KAwAhC0Eg/QoDACEMQSj9CgMAIQ1BMP0KAwAhDkHAAP0KAwAhD0HIAP0KAwAhEEHQAP0KAwAhEUHgAP0MAAAAAAAAAAAAAAAAAAAAgP1XAwAAIRJB6AD9DAAAAAAAAAAAAAAAAAAAAID9VwMAACETQfAA/QwAAAAAAAAAAAAAAAAAAACA/VcDAAAhFCAAIAJBAXRqIQMDQCADIAJqIQQgBCAD/VwCAP1WAgAB/V8hBSAEIAP9XAIE/VYCBAH9XyEGIAQgA/1cAgj9VgIIAf1fIQcgBSAJ/fIBIAYgDP3yAf3wASAHIA/98gH98AEgEv3wAf1eIQggACAI/VoCAAAgACACaiAI/VoCAAEgBSAK/fIBIAYgDf3yAf3wASAHIBD98gH98AEgE/3wAf1eIQggACAI/VoCBAAgACACaiAI/VoCBAEgBSAL/fIBIAYgDv3yAf3wASAHIBH98gH98AEgFP3wAf1eIQggACAI/VoCCAAgACACaiAI/VoCCAEgA0EMaiEDIABBDGohACAAIAFJDQALCw==";
  let kernel;
  const header = 16 * Float64Array.BYTES_PER_ELEMENT;
  function compile() {
    if (typeof WebAssembly !== "object" || typeof atob !== "function") return null;
    try {
      const bytes = Uint8Array.from(atob(binary), (c) => c.charCodeAt(0));
      return new WebAssembly.Module(bytes);
    } catch {
      // Unsupported SIMD or a host which disallows WASM compilation.
      return null;
    }
  }

  return (length, parts, face) => {
    const stride = length * Float32Array.BYTES_PER_ELEMENT;
    const pages = Math.ceil((header + 4 * stride) / 65536);
    if (!length || pages > 96) return null;
    if (kernel === undefined) kernel = compile();
    if (!kernel) return null;
    let memory, place;
    try {
      // A rig alone owns its storage. No ranges can outlive their
      // actor inside a shared pool or migrate while a replay is open.
      memory = new WebAssembly.Memory({ initial: pages, maximum: pages });
      place = new WebAssembly.Instance(kernel, { rig: { memory } }).exports.place;
    } catch {
      return null;
    }
    const { buffer } = memory;
    const matrix = new Float64Array(buffer, 0, 16);
    const position = new Float32Array(buffer, header, length);
    const normal = new Float32Array(buffer, header + stride, length);
    for (const part of parts) {
      // Eyelids, gaze, jaw and scars may retain views of pre-bound
      // arrays. Do not change the address under a live expression.
      if (part.joint === face || !part.p.length) continue;
      const offset = header + 2 * stride + 4 * part.offset;
      const p = new Float32Array(buffer, offset, part.p.length);
      const n = new Float32Array(buffer, offset + stride, part.n.length);
      p.set(part.p);
      n.set(part.n);
      part.p = p;
      part.n = n;
    }
    return {
      buffer,
      position,
      normal,
      apply(elements, offset, count) {
        matrix.set(elements);
        const start = header + 4 * offset;
        place(start, start + 4 * count, stride);
      },
    };
  };
})();

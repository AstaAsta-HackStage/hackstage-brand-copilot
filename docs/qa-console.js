// QA rapid P6 — lipește în Chrome DevTools > Console pe fiecare rută (1440×900 și 390×844).
// Nu modifică pagina. Afișează un raport PASS / FAIL.
(() => {
  const out = [];
  const ok = (name, pass, info = "") => out.push({ verificare: name, rezultat: pass ? "PASS" : "FAIL", detalii: info });
  const de = document.documentElement;
  const text = document.body.innerText;

  // 1. Scroll orizontal
  const overflow = de.scrollWidth - window.innerWidth;
  const wide = [...document.querySelectorAll("body *")]
    .filter(e => e.getBoundingClientRect().right > window.innerWidth + 1)
    .slice(0, 5).map(e => e.tagName.toLowerCase() + (e.className && typeof e.className === "string" ? "." + e.className.split(" ")[0] : ""));
  ok("Zero scroll orizontal", overflow <= 0, overflow > 0 ? `+${overflow}px; ex: ${wide.join(", ")}` : `${window.innerWidth}px`);

  // 2. Texte placeholder
  const bad = ["Lorem", "lorem ipsum", "TODO", "undefined", "NaN", "[object Object]", "null €", "FIXME"].filter(w => text.includes(w));
  ok("Fără texte placeholder", bad.length === 0, bad.join(", "));

  // 3. Eticheta AI (relevant pe Creator C2 și Pitch)
  const aiLabel = /AI-Assisted/i.test(text);
  const needsAI = /concept|voiceover|audio|pitch/i.test(location.pathname + text.slice(0, 4000));
  ok("Etichetă AI-Assisted (EU AI Act)", aiLabel || !needsAI, aiLabel ? "găsită" : needsAI ? "LIPSĂ — pagina pare să aibă conținut AI" : "nu e necesară aici");

  // 4. Graf / grafic cu înălțime
  const flow = document.querySelector(".react-flow");
  if (flow) ok("Graf @xyflow/react are înălțime", flow.getBoundingClientRect().height > 100, `${Math.round(flow.getBoundingClientRect().height)}px`);
  const chart = document.querySelector(".recharts-wrapper");
  if (chart) ok("Grafic Recharts are înălțime", chart.getBoundingClientRect().height > 100, `${Math.round(chart.getBoundingClientRect().height)}px`);

  // 5. Max 1 CTA principal (butoane cu fundal plin, vizibile)
  const solid = [...document.querySelectorAll("button, a")].filter(b => {
    const r = b.getBoundingClientRect(); if (r.width < 80 || r.height < 32 || r.bottom < 0) return false;
    const bg = getComputedStyle(b).backgroundColor;
    return bg && !bg.includes("rgba(0, 0, 0, 0)") && bg !== "transparent" && !/255, 255, 255/.test(bg);
  });
  ok("Max ~1 CTA principal vizibil", solid.length <= 2, `${solid.length} butoane pline: ${solid.slice(0, 4).map(b => b.innerText.trim().slice(0, 24)).join(" | ")}`);

  // 6. Ținte tactile pe mobil
  if (window.innerWidth <= 430) {
    const small = [...document.querySelectorAll("button, a, input, [role=button]")]
      .filter(b => { const r = b.getBoundingClientRect(); return r.width > 0 && r.height > 0 && (r.height < 40 || r.width < 40); });
    ok("Ținte tactile ≥ 40px (mobil)", small.length === 0, small.length ? `${small.length} prea mici, ex: ${small.slice(0, 3).map(b => (b.innerText || b.ariaLabel || b.tagName).trim().slice(0, 20)).join(" | ")}` : "");
  }

  // 7. Imagini rupte
  const broken = [...document.images].filter(i => i.complete && i.naturalWidth === 0).map(i => i.src.split("/").pop());
  ok("Fără imagini rupte", broken.length === 0, broken.join(", "));

  // 8. Cifre-cheie demo
  const keys = ["42%", "8%", "15.000", "00:07"].filter(k => text.includes(k));
  out.push({ verificare: "Cifre-cheie prezente (info)", rezultat: "INFO", detalii: keys.join(", ") || "niciuna pe această pagină" });

  console.log(`%cQA P6 · ${location.pathname} · ${window.innerWidth}×${window.innerHeight}`, "font-weight:bold;font-size:13px");
  console.table(out);
  console.log("Erori roșii / hydration: verifică manual filtrul 'Errors' din Console.");
  return out.filter(o => o.rezultat === "FAIL").length + " FAIL";
})();

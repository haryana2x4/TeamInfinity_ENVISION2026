/* ==========================================================================
   StrikeSense PS08 — S1 Evidence Receipts ("every number shows its work")
   Reads window.STRIKESENSE.prov; outlines all numbers in Receipt Mode;
   clicking or pressing Enter/Space on any .ev-num opens its provenance card.
   ========================================================================== */
(function (root) {
  "use strict";

  var popoverEl = null;

  function escHtml(s) {
    return String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  /* Helper to wrap any computed number with an accessible S1 Evidence Receipt */
  function num(text, provKey, denom, extraNote) {
    var dAttr = denom !== undefined && denom !== null ? ' data-denom="' + escHtml(denom) + '"' : "";
    var nAttr = extraNote ? ' data-note="' + escHtml(extraNote) + '"' : "";
    return (
      '<span class="ev-num" tabindex="0" role="button" data-prov="' +
      escHtml(provKey) +
      '"' +
      dAttr +
      nAttr +
      ' title="Click for Evidence Receipt">' +
      escHtml(text) +
      "</span>"
    );
  }

  function closePopover() {
    if (popoverEl) {
      popoverEl.remove();
      popoverEl = null;
    }
  }

  function openReceipt(targetEl) {
    var bundle = root.STRIKESENSE;
    if (!bundle || !bundle.prov) return;
    var key = targetEl.getAttribute("data-prov");
    var rec = bundle.prov[key];
    if (!rec) return;

    closePopover();
    var denom = targetEl.getAttribute("data-denom") || rec.denominator;
    var note = targetEl.getAttribute("data-note") || "";
    var valText = targetEl.textContent.trim();

    var cleanMod = String(rec.module || "").replace(/->/g, "\u2192");
    var cleanFn = String(rec.function || "").replace(/->/g, "\u2192");
    var pop = document.createElement("div");
    pop.className = "receipt-popover";
    pop.setAttribute("role", "dialog");
    pop.setAttribute("aria-label", "Evidence Receipt");
    pop.innerHTML =
      '<h4><span>Evidence Receipt: ' + escHtml(valText) + '</span>' +
      '<button type="button" class="btn btn-sm btn-ghost" id="close-receipt-btn" aria-label="Close receipt">\u2715</button></h4>' +
      '<div class="receipt-kv">' +
      '<div class="receipt-k">Formula</div><div class="receipt-v">' + escHtml(rec.formula) + "</div>" +
      '<div class="receipt-k">Denominator</div><div class="receipt-v">' + escHtml(denom) + "</div>" +
      (note ? '<div class="receipt-k">Scope</div><div class="receipt-v">' + escHtml(note) + "</div>" : "") +
      '<div class="receipt-k">Bundle Field</div><div class="receipt-v"><code>' + escHtml(rec.field) + "</code></div>" +
      '<div class="receipt-k">Source</div><div class="receipt-v"><code>' + escHtml(cleanMod) + " \u2192 " + escHtml(cleanFn) + "</code></div>" +
      "</div>";

    document.body.appendChild(pop);
    popoverEl = pop;

    // Dock cleanly in bottom-right clear of topbar, METAR, hero CTA, and KPI strip (above mobile nav on <= 640px)
    var isMob = window.innerWidth <= 640;
    pop.style.left = "auto";
    pop.style.top = "auto";
    pop.style.right = isMob ? "12px" : "20px";
    pop.style.bottom = isMob ? "74px" : "20px";

    var closeBtn = pop.querySelector("#close-receipt-btn");
    if (closeBtn) {
      closeBtn.addEventListener("click", closePopover);
      closeBtn.focus();
    }
  }

  function initReceipts() {
    document.addEventListener("click", function (ev) {
      var target = ev.target.closest ? ev.target.closest(".ev-num") : null;
      if (target) {
        ev.stopPropagation();
        openReceipt(target);
        return;
      }
      if (popoverEl && !popoverEl.contains(ev.target)) {
        closePopover();
      }
    });

    document.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape") {
        closePopover();
        return;
      }
      if ((ev.key === "Enter" || ev.key === " ") && ev.target && ev.target.classList && ev.target.classList.contains("ev-num")) {
        ev.preventDefault();
        openReceipt(ev.target);
      }
    });
  }

  function setReceiptMode(on) {
    document.body.classList.toggle("receipt-mode", Boolean(on));
  }

  root.StrikeReceipts = {
    num: num,
    escHtml: escHtml,
    openReceipt: openReceipt,
    closePopover: closePopover,
    initReceipts: initReceipts,
    setReceiptMode: setReceiptMode,
  };
})(window);

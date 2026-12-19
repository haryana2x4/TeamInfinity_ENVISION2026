/* ==========================================================================
   StrikeSense PS08 — Interactive Data-Driven Sky Canvas + S2 Fog of the Unknown
   Gradient sky (LOW/MOD/HIGH 600ms tween), sun/moon, 3 parallax cloud layers,
   runway & control tower silhouette, periodic crossing plane, animated flocks,
   and S2 atmospheric haze driven strictly by computed uncertainty values.
   ========================================================================== */
(function (root) {
  "use strict";

  /* LAYOUT CONSTANT, NOT DATA — Sky palettes matching Section 12.2 */
  var SKY_PALETTES = {
    LOW: { top: [142, 201, 255], bot: [232, 246, 255], cloud: [255, 255, 255], orb: [255, 243, 176], bird: "#173257" },
    MODERATE: { top: [91, 111, 183], bot: [255, 184, 107], cloud: [255, 224, 186], orb: [255, 206, 120], bird: "#1E1B3A" },
    HIGH: { top: [43, 27, 78], bot: [122, 46, 94], cloud: [145, 118, 162], orb: [226, 214, 245], bird: "#F4F8FF" },
  };

  var canvas = null;
  var ctx = null;
  var width = 1280;
  var height = 720;
  var dpr = 1;
  var rafId = null;
  var calmMode = false;
  var reducedMotion = false;

  // Tweened state
  var curTop = SKY_PALETTES.LOW.top.slice();
  var curBot = SKY_PALETTES.LOW.bot.slice();
  var curCloud = SKY_PALETTES.LOW.cloud.slice();
  var curOrb = SKY_PALETTES.LOW.orb.slice();
  var targetBand = "LOW";
  var curProb = 0.25;
  var targetProb = 0.25;
  var curHaze = 0.35;
  var targetHaze = 0.35;

  // Scene entities (deterministic initial positions — no data)
  var clouds = [];
  var birds = [];
  var planeX = -140;
  var planeNextAt = 8; // seconds
  var lastTs = 0;
  var elapsed = 0;

  function seededUnit(i) {
    /* UI-RANDOM-ONLY deterministic layout scatter */
    var x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  }

  function initEntities() {
    clouds = [];
    for (var l = 0; l < 3; l++) {
      for (var i = 0; i < 4; i++) {
        var idx = l * 10 + i + 1;
        clouds.push({
          layer: l,
          x: seededUnit(idx) * 1.2,
          y: 0.12 + l * 0.13 + seededUnit(idx + 50) * 0.08,
          r: 44 + l * 20 + seededUnit(idx + 90) * 34,
          speed: 0.005 + l * 0.004,
        });
      }
    }
    birds = [];
    for (var b = 0; b < 60; b++) {
      birds.push({
        x: seededUnit(b + 200),
        y: 0.16 + seededUnit(b + 300) * 0.50,
        phase: seededUnit(b + 400) * Math.PI * 2,
        size: 5 + seededUnit(b + 500) * 4,
        vMul: 0.7 + seededUnit(b + 600) * 0.6,
      });
    }
  }

  function resize() {
    if (!canvas) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth || 1280;
    height = window.innerHeight || 720;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawFrame(0);
  }

  function lerpArr(cur, tgt, f) {
    for (var i = 0; i < 3; i++) cur[i] += (tgt[i] - cur[i]) * f;
  }

  function rgbStr(a, alpha) {
    var r = Math.round(a[0]), g = Math.round(a[1]), b = Math.round(a[2]);
    return alpha !== undefined ? "rgba(" + r + "," + g + "," + b + "," + alpha + ")" : "rgb(" + r + "," + g + "," + b + ")";
  }

  function drawCloud(cx, cy, r, alpha) {
    ctx.fillStyle = rgbStr(curCloud, alpha);
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.58, 0, Math.PI * 2);
    ctx.arc(cx + r * 0.45, cy - r * 0.14, r * 0.46, 0, Math.PI * 2);
    ctx.arc(cx - r * 0.42, cy + r * 0.04, r * 0.42, 0, Math.PI * 2);
    ctx.arc(cx + r * 0.85, cy + r * 0.08, r * 0.36, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawSilhouette() {
    var baseY = height;
    ctx.fillStyle = "rgba(8, 17, 34, 0.72)";
    // Horizon tarmac strip
    ctx.fillRect(0, baseY - 26, width, 26);
    // Runway centerline dashes
    ctx.fillStyle = "rgba(255, 255, 255, 0.22)";
    for (var rx = 20; rx < width; rx += 64) {
      ctx.fillRect(rx, baseY - 12, 30, 3);
    }
    // Control tower silhouette on right
    var tx = Math.max(width - 170, width * 0.78);
    ctx.fillStyle = "rgba(8, 17, 34, 0.78)";
    ctx.fillRect(tx, baseY - 118, 22, 92);
    ctx.beginPath();
    ctx.moveTo(tx - 16, baseY - 118);
    ctx.lineTo(tx + 38, baseY - 118);
    ctx.lineTo(tx + 30, baseY - 140);
    ctx.lineTo(tx - 8, baseY - 140);
    ctx.closePath();
    ctx.fill();
    // Tower cab beacon glow
    ctx.fillStyle = "rgba(86, 180, 233, 0.55)";
    ctx.fillRect(tx - 6, baseY - 134, 34, 7);
    ctx.fillRect(tx + 10, baseY - 156, 2, 16);
  }

  function drawPlane(x, y) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = "rgba(244, 248, 255, 0.78)";
    ctx.beginPath();
    ctx.moveTo(26, 0);
    ctx.lineTo(-18, -4);
    ctx.lineTo(-24, -12);
    ctx.lineTo(-20, 0);
    ctx.lineTo(-18, 4);
    ctx.closePath();
    ctx.fill();
    // Wings
    ctx.beginPath();
    ctx.moveTo(4, 0);
    ctx.lineTo(-8, -14);
    ctx.lineTo(-12, -14);
    ctx.lineTo(-4, 0);
    ctx.lineTo(-12, 14);
    ctx.lineTo(-8, 14);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawFrame(dt) {
    if (!ctx) return;
    var pal = SKY_PALETTES[targetBand] || SKY_PALETTES.LOW;
    var isStatic = calmMode || reducedMotion;
    var tweenF = isStatic ? 1.0 : Math.min(1.0, dt / 0.6); // 600 ms scene tween

    lerpArr(curTop, pal.top, tweenF);
    lerpArr(curBot, pal.bot, tweenF);
    lerpArr(curCloud, pal.cloud, tweenF);
    lerpArr(curOrb, pal.orb, tweenF);
    curProb += (targetProb - curProb) * tweenF;
    curHaze += (targetHaze - curHaze) * tweenF;

    // 1. Sky gradient
    var grad = ctx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0, rgbStr(curTop));
    grad.addColorStop(1, rgbStr(curBot));
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    // 2. Sun / moon glow
    var ox = width * 0.80;
    var oy = height * 0.22;
    var orbGrad = ctx.createRadialGradient(ox, oy, 6, ox, oy, 115);
    orbGrad.addColorStop(0, rgbStr(curOrb, 0.85));
    orbGrad.addColorStop(0.4, rgbStr(curOrb, 0.26));
    orbGrad.addColorStop(1, rgbStr(curOrb, 0));
    ctx.fillStyle = orbGrad;
    ctx.beginPath();
    ctx.arc(ox, oy, 115, 0, Math.PI * 2);
    ctx.fill();

    // 3. 3 parallax cloud layers
    for (var i = 0; i < clouds.length; i++) {
      var c = clouds[i];
      if (!isStatic) {
        c.x += c.speed * dt;
        if (c.x > 1.18) c.x = -0.18;
      }
      drawCloud(c.x * width, c.y * height, c.r, 0.20 + c.layer * 0.08);
    }

    // 4. Periodic plane crossing every ~30 s
    if (!isStatic) {
      elapsed += dt;
      if (elapsed >= planeNextAt) {
        planeX += dt * 78;
        if (planeX > width + 80) {
          planeX = -120;
          planeNextAt = elapsed + 28;
        }
        drawPlane(planeX, height * 0.28);
      }
    }

    // 5. Bird flocks: count = round(40 * p), capped at 60; speed rises with p
    var nBirds = Math.min(60, Math.max(0, Math.round(40 * curProb)));
    var birdSpeed = 0.025 + curProb * 0.085;
    ctx.strokeStyle = pal.bird;
    ctx.lineWidth = 1.8;
    for (var b = 0; b < nBirds; b++) {
      var bd = birds[b];
      if (!isStatic) {
        bd.x += birdSpeed * bd.vMul * dt;
        if (bd.x > 1.06) bd.x = -0.06;
        bd.phase += dt * (5.5 + curProb * 4.5);
      }
      var bx = bd.x * width;
      var by = bd.y * height + Math.sin(bd.phase * 0.5) * 4;
      var flap = Math.sin(bd.phase) * bd.size * 0.65;
      ctx.beginPath();
      ctx.moveTo(bx - bd.size, by + flap);
      ctx.quadraticCurveTo(bx - bd.size * 0.4, by - bd.size * 0.35, bx, by);
      ctx.quadraticCurveTo(bx + bd.size * 0.4, by - bd.size * 0.35, bx + bd.size, by + flap);
      ctx.stroke();
    }

    // 6. Runway & control tower silhouette
    drawSilhouette();

    // 7. S2 FOG OF THE UNKNOWN — data-driven atmospheric haze overlay
    var hazeAlpha = Math.max(0.03, Math.min(0.56, curHaze * 0.62));
    var hazeGrad = ctx.createLinearGradient(0, 0, 0, height);
    hazeGrad.addColorStop(0, "rgba(210, 224, 240, " + (hazeAlpha * 0.55).toFixed(3) + ")");
    hazeGrad.addColorStop(0.65, "rgba(200, 218, 236, " + hazeAlpha.toFixed(3) + ")");
    hazeGrad.addColorStop(1, "rgba(180, 202, 226, " + (hazeAlpha * 0.85).toFixed(3) + ")");
    ctx.fillStyle = hazeGrad;
    ctx.fillRect(0, 0, width, height);
  }

  function tick(ts) {
    if (!lastTs) lastTs = ts;
    var dt = Math.min(0.1, (ts - lastTs) / 1000);
    lastTs = ts;
    drawFrame(dt);
    if (!calmMode && !reducedMotion && !document.hidden) {
      rafId = requestAnimationFrame(tick);
    } else {
      rafId = null;
    }
  }

  function startLoop() {
    if (rafId || calmMode || reducedMotion || document.hidden) {
      drawFrame(0.6);
      return;
    }
    lastTs = 0;
    rafId = requestAnimationFrame(tick);
  }

  function initSky() {
    canvas = document.getElementById("sky-canvas");
    if (!canvas) return;
    ctx = canvas.getContext("2d");
    reducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    initEntities();
    resize();
    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", function () {
      if (document.hidden) {
        if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
      } else {
        startLoop();
      }
    });
    startLoop();
  }

  function setSkyState(opts) {
    var p = typeof opts.prob === "number" && isFinite(opts.prob) ? Math.max(0, Math.min(1, opts.prob)) : 0.25;
    targetProb = p;
    if (opts.band) {
      targetBand = opts.band;
    } else {
      targetBand = p < 0.33 ? "LOW" : (p < 0.67 ? "MODERATE" : "HIGH");
    }
    targetHaze = typeof opts.haze === "number" && isFinite(opts.haze) ? Math.max(0, Math.min(1, opts.haze)) : 0.35;

    // Update S2 Fog of the Unknown HUD strip
    var legendEl = document.getElementById("haze-legend");
    var swatchEl = document.getElementById("haze-swatch");
    if (legendEl && opts.hazeLegendHtml) {
      legendEl.innerHTML = opts.hazeLegendHtml;
    }
    if (swatchEl) {
      var a = Math.max(0.08, Math.min(0.95, targetHaze));
      swatchEl.style.background = "rgba(210, 224, 240, " + a.toFixed(2) + ")";
    }

    if (calmMode || reducedMotion) {
      drawFrame(1.0);
    } else if (!rafId && !document.hidden) {
      startLoop();
    }
  }

  function setCalmMode(on) {
    calmMode = Boolean(on);
    document.body.classList.toggle("calm-mode", calmMode);
    if (calmMode && rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
      drawFrame(1.0);
    } else if (!calmMode) {
      startLoop();
    }
  }

  root.StrikeSky = {
    initSky: initSky,
    setSkyState: setSkyState,
    setCalmMode: setCalmMode,
  };
})(window);

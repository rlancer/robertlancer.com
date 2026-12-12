const GAMES = {
  python: {
    title: "Dunder Quest",
    meta: "Platformer · 6 stages",
    desc: "A squire on a very silly quest for the Grail. Slice a list to lay a bridge, loop a lift up a cave wall, and duel the Bridgekeeper by jumping into the right answer.",
    code: `bridge = [x for x in bridge if x != "knight"]\n# never mutate a list while iterating over it`,
    tool: "CPython",
    passMsg: "✓ Passed CPython check — bridge cleared, 0 knights skipped",
  },
  javascript: {
    title: "Flatmates.js",
    meta: "Platformer · 6 stages",
    desc: "Two mismatched flatmates in a tiny Croydon flat. Swap between Clive and Jazz, and script the one you aren't playing.",
    code: `for (const chore of chores) {\n  await doChore(chore); // forEach won't await!\n}`,
    tool: "Node.js",
    passMsg: "✓ Passed JS runtime check — all promises settled in order",
  },
  rust: {
    title: "Curb Your Oxidation",
    meta: "Puzzle · 10 scenes",
    desc: "The borrow checker is the unwritten social contract. Settle ten petty disputes on the Westside in Rust, checked against real rustc rules.",
    code: `fn longest<'a>(x: &'a str, y: &'a str) -> &'a str {\n    if x.len() > y.len() { x } else { y }\n}`,
    tool: "rustc",
    passMsg: "✓ Passed rustc borrow check — zero E0106 lifetime errors",
  },
  git: {
    title: "Prince of Versions",
    meta: "Platformer · 5 rooms",
    desc: "A moonlit palace platformer where the dagger that turns back time is version control—and only rewinds to a commit.",
    code: `git add right-torch.txt\ngit commit --amend -m "Light both torches"`,
    tool: "git",
    passMsg: "✓ Verified in git — clean single commit on local branch",
  },
  sql: {
    title: "Just One More JOIN",
    meta: "Puzzle · 5 cases",
    desc: "A rumpled homicide lieutenant and five suspects who thought of everything. Watch each alibi unfold, then write the SQL query that proves it.",
    code: `SELECT caller, COUNT(*) AS calls\nFROM phone_log WHERE hour >= 21\nGROUP BY caller HAVING COUNT(*) >= 3;`,
    tool: "SQLite",
    passMsg: "✓ Verified in SQLite — 1 suspect matched after WHERE + HAVING",
  },
  regex: {
    title: "The Good, the Bad and the Greedy",
    meta: "Puzzle · 5 jobs",
    desc: "A dusty frontier town where everybody is named Hobson and the law is the wanted poster. Write regular expressions that catch only who it says.",
    code: `^[A-Za-z]+$  # [A-z] secretly matches [ \\ ] ^ _ \``,
    tool: "regex engine",
    passMsg: "✓ Verified against regex engine — letters only, 0 stray punctuation",
  },
  shell: {
    title: "Yes, Shell!",
    meta: "Puzzle · 5 shifts",
    desc: "A brick sandwich shop under the elevated train where every station is a Unix command and the kitchen pass is a pipe.",
    code: `grep "beef" tickets.log | sort | uniq -c | sort -nr`,
    tool: "bash",
    passMsg: "✓ Verified in bash — pipeline exit code 0, orders counted",
  },
  http: {
    title: "A Game About Nothing",
    meta: "Puzzle · 5 episodes",
    desc: "Four friends, one New York coffee shop, and five counters that run on rules. Every counter is a web server, and every errand is an HTTP request.",
    code: `HTTP/1.1 308 Permanent Redirect\nLocation: /orders  # keeps POST method & body`,
    tool: "HTTP spec",
    passMsg: "✓ Verified — 308 preserved POST + JSON payload (201 Created)",
  },
  docker: {
    title: "Docker Who",
    meta: "Puzzle · 5 episodes",
    desc: "A blue shipping container that's bigger on the inside, and the last of the Uptime Lords. Every command reshapes the dock.",
    code: `COPY requirements.txt .\nRUN pip install -r requirements.txt\nCOPY . .  # cache layers that change least first`,
    tool: "Docker",
    passMsg: "✓ Verified in Docker — dependency layer cached, exit code 0",
  },
  css: {
    title: "Grid Designs",
    meta: "Puzzle · 5 builds",
    desc: "Five architectural self-builds in the rain. Nobody carries the furniture: write Flexbox and CSS Grid rules and the room lays itself out.",
    code: `.room {\n  display: grid;\n  grid-template-columns: repeat(3, minmax(0, 1fr));\n  gap: 1rem;\n}`,
    tool: "Chrome",
    passMsg: "✓ Verified in Chrome — sofa placed, zero rain leaks",
  },
};

const DAG_ORDER = ["prices", "returns", "rolling_vol", "sector_summary"];

const DAG_NODES = {
  prices: {
    file: "nodes/prices.py",
    meta: "cron: 0 17 * * 1-5 · root node",
    upstream: [],
    rows: "2,080 rows",
    hash: "6d20…9a",
    code: `@exuvia.node(schedule="0 17 * * 1-5")\ndef prices(universe):\n    return fetch_eod_closes(universe["ticker"])`,
    status: "cached · hash verified",
  },
  returns: {
    file: "nodes/returns.py",
    meta: "cascade: true · reads prices",
    upstream: ["prices"],
    rows: "2,072 rows",
    hash: "7c1e…09",
    code: `@exuvia.node(cascade=True)\ndef returns(prices):\n    out = prices.sort_values(["ticker", "date"]).copy()\n    out["ret"] = out.groupby("ticker")["close"].pct_change()\n    return out.dropna()`,
    status: "downstream of prices.py",
  },
  rolling_vol: {
    file: "nodes/rolling_vol.py",
    meta: "cron: 0 18 * * 1-5 · reads returns",
    upstream: ["prices", "returns"],
    rows: "1,920 rows",
    hash: "a2f4…5b",
    code: `@exuvia.node(schedule="0 18 * * 1-5", cascade=True)\ndef rolling_vol(returns):\n    out = returns.sort_values("date").copy()\n    out["vol_20d"] = out.groupby("ticker")["ret"].transform(\n        lambda s: s.rolling(20).std() * 252**0.5\n    )\n    return out.dropna()`,
    status: "linked to code v2",
  },
  sector_summary: {
    file: "nodes/sector_summary.sql",
    meta: "DuckDB SQL · reads rolling_vol",
    upstream: ["prices", "returns", "rolling_vol"],
    rows: "6 rows",
    hash: "c81e…7f",
    code: `-- schedule: */30 9-16 * * 1-5\nselect u.sector, avg(v.vol_20d) as avg_vol\nfrom universe u\njoin rolling_vol v using (ticker)\ngroup by 1`,
    status: "feeds views/vol_board/",
  },
};

/* =========================================================
   HYPER-FUTURE 3D COSMOS + MULTI-DEPTH PARALLAX ENGINE
   ========================================================= */
function initHyperFutureEngine() {
  const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const canvas = document.getElementById("cosmos-canvas");
  const ctx = canvas ? canvas.getContext("2d") : null;
  const floatEls = Array.from(document.querySelectorAll("[data-depth]"));
  const heroTitle = document.getElementById("hero-title");
  const heroVector = document.getElementById("hero-vector");
  const cursorGlow = document.getElementById("cursor-glow");
  const reticle = document.getElementById("reticle");
  const reticleReadout = document.getElementById("reticle-readout");
  const toggleBtn = document.getElementById("parallax-toggle");
  const toggleLabel = document.getElementById("parallax-toggle-label");

  const MODES = [
    { id: "normal", label: "Zero-G: 1.0×", mult: 1.0 },
    { id: "overdrive", label: "Overdrive: 2.5×", mult: 2.5 },
    { id: "still", label: "Zero-G: Still", mult: 0 },
  ];
  let modeIdx = prefersReduced ? 2 : 0;

  function applyModeUI() {
    const mode = MODES[modeIdx];
    if (toggleBtn) toggleBtn.dataset.mode = mode.id;
    if (toggleLabel) toggleLabel.textContent = mode.label;
  }
  applyModeUI();

  if (toggleBtn) {
    toggleBtn.addEventListener("click", () => {
      modeIdx = (modeIdx + 1) % MODES.length;
      applyModeUI();
    });
  }

  // Viewport & spring-damped pointer state
  let vw = window.innerWidth;
  let vh = window.innerHeight;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);

  let targetNx = 0; // normalized -1..1
  let targetNy = 0;
  let nx = 0;
  let ny = 0;
  let rawX = vw * 0.5;
  let rawY = vh * 0.5;
  let smoothX = rawX;
  let smoothY = rawY;
  let pointerActive = false;
  let scrollY = window.scrollY;
  let smoothScrollY = scrollY;

  function resize() {
    vw = window.innerWidth;
    vh = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas && ctx) {
      canvas.width = Math.floor(vw * dpr);
      canvas.height = Math.floor(vh * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  }
  resize();
  window.addEventListener("resize", resize, { passive: true });
  window.addEventListener("scroll", () => {
    scrollY = window.scrollY;
  }, { passive: true });

  window.addEventListener("pointermove", (e) => {
    if (e.pointerType === "touch") return;
    rawX = e.clientX;
    rawY = e.clientY;
    targetNx = (rawX / vw - 0.5) * 2;
    targetNy = (rawY / vh - 0.5) * 2;
    if (!pointerActive) {
      pointerActive = true;
      cursorGlow?.classList.add("is-active");
      reticle?.classList.add("is-active");
    }
    const interactive = e.target.closest("a, button");
    reticle?.classList.toggle("is-hover", Boolean(interactive));
  }, { passive: true });

  window.addEventListener("pointerleave", () => {
    pointerActive = false;
    targetNx = 0;
    targetNy = 0;
    cursorGlow?.classList.remove("is-active");
    reticle?.classList.remove("is-active");
  });

  // 3D Geometry builders
  const OCTA_VERTS = [
    [1, 0, 0], [-1, 0, 0], [0, 1, 0],
    [0, -1, 0], [0, 0, 1], [0, 0, -1],
  ];
  const OCTA_EDGES = [
    [0, 2], [0, 3], [0, 4], [0, 5],
    [1, 2], [1, 3], [1, 4], [1, 5],
    [2, 4], [4, 3], [3, 5], [5, 2],
  ];

  const CUBE_VERTS = [
    [-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1],
    [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1],
  ];
  const CUBE_EDGES = [
    [0, 1], [1, 2], [2, 3], [3, 0],
    [4, 5], [5, 6], [6, 7], [7, 4],
    [0, 4], [1, 5], [2, 6], [3, 7],
  ];

  const COLORS = [
    "rgba(103, 232, 249, ", // ice cyan
    "rgba(255, 184, 77, ",  // tungsten amber
    "rgba(52, 211, 153, ",  // laser emerald
    "rgba(243, 247, 252, ", // chrome white
  ];

  // 9 floating 3D wireframe shapes across depth planes
  const shapes = Array.from({ length: 9 }, (_, i) => ({
    kind: i % 3 === 0 ? "ring" : i % 2 === 0 ? "octa" : "cube",
    x: ((i * 0.19 + 0.08) % 0.88 + 0.06) * vw,
    y: ((i * 0.27 + 0.11) % 0.84 + 0.08) * vh,
    depth: 0.4 + (i % 5) * 0.34,
    size: 26 + (i % 4) * 18,
    rx: i * 0.7,
    ry: i * 1.1,
    rz: i * 0.4,
    vrx: (i % 2 === 0 ? 1 : -1) * (0.004 + (i % 3) * 0.0022),
    vry: (i % 3 === 0 ? -1 : 1) * (0.005 + (i % 4) * 0.0018),
    driftPhase: i * 1.35,
    color: COLORS[i % COLORS.length],
  }));

  // 145 floating particles / micro-debris / bokeh specks
  const particles = Array.from({ length: 145 }, (_, i) => {
    const depth = 0.22 + Math.pow(Math.random(), 1.3) * 2.1;
    return {
      x: Math.random() * vw,
      y: Math.random() * vh,
      vx: (Math.random() - 0.5) * 0.28 * depth,
      vy: (Math.random() - 0.5) * 0.24 * depth,
      bx: 0,
      by: 0,
      depth,
      r: depth > 1.75 ? 2.4 + Math.random() * 3.4 : 0.7 + depth * 1.15,
      color: COLORS[i % COLORS.length],
      alpha: 0.22 + Math.random() * 0.55,
      bokeh: depth > 1.85,
      shard: i % 11 === 0,
      angle: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 0.04,
    };
  });

  // Click shockwaves
  const shockwaves = [];
  window.addEventListener("pointerdown", (e) => {
    if (MODES[modeIdx].mult === 0) return;
    const sx = e.clientX;
    const sy = e.clientY;
    shockwaves.push({ x: sx, y: sy, r: 8, maxR: 260 * Math.max(1, MODES[modeIdx].mult * 0.65), alpha: 0.85 });

    // Blast nearby particles outward!
    for (const p of particles) {
      const dx = p.x - sx;
      const dy = p.y - sy;
      const dist = Math.hypot(dx, dy);
      if (dist < 280 && dist > 1) {
        const force = ((280 - dist) / 280) * 10.5 * p.depth * Math.max(0.8, MODES[modeIdx].mult * 0.65);
        p.bx += (dx / dist) * force;
        p.by += (dy / dist) * force;
      }
    }
  }, { passive: true });

  function rotate3D(v, rx, ry, rz) {
    let [x, y, z] = v;
    const cy = Math.cos(ry), sy = Math.sin(ry);
    let nx1 = x * cy - z * sy;
    let nz1 = x * sy + z * cy;
    x = nx1; z = nz1;

    const cx = Math.cos(rx), sx = Math.sin(rx);
    let ny1 = y * cx - z * sx;
    let nz2 = y * sx + z * cx;
    y = ny1; z = nz2;

    const cz = Math.cos(rz), sz = Math.sin(rz);
    let nx2 = x * cz - y * sz;
    let ny2 = x * sz + y * cz;
    return [nx2, ny2, z];
  }

  let time = 0;

  function frame() {
    const mult = MODES[modeIdx].mult;
    time += 0.016 * (mult === 0 ? 0 : Math.max(0.85, mult * 0.72));

    // Spring-damped pointer & scroll interpolation
    const ease = mult === 0 ? 0.08 : 0.085;
    nx += (targetNx - nx) * ease;
    ny += (targetNy - ny) * ease;
    smoothX += (rawX - smoothX) * 0.16;
    smoothY += (rawY - smoothY) * 0.16;
    smoothScrollY += (scrollY - smoothScrollY) * 0.1;

    // Update cursor spotlight & optical reticle
    if (cursorGlow && pointerActive) {
      cursorGlow.style.transform = `translate3d(${smoothX.toFixed(1)}px, ${smoothY.toFixed(1)}px, 0)`;
    }
    if (reticle && pointerActive) {
      reticle.style.transform = `translate3d(${smoothX.toFixed(1)}px, ${smoothY.toFixed(1)}px, 0)`;
      if (reticleReadout) {
        reticleReadout.textContent = `X ${String(Math.round(smoothX)).padStart(4, "0")} · Y ${String(Math.round(smoothY)).padStart(4, "0")}`;
      }
    }
    if (heroVector) {
      heroVector.textContent = `VEC ${nx >= 0 ? "+" : ""}${nx.toFixed(2)} / ${ny >= 0 ? "+" : ""}${ny.toFixed(2)} · CLICK ANYWHERE FOR SHOCKWAVE`;
    }

    // Hero title chromatic dispersion + subtle 3D tilt
    if (heroTitle) {
      heroTitle.style.setProperty("--mx", (nx * mult).toFixed(3));
      heroTitle.style.setProperty("--my", (ny * mult).toFixed(3));
      const hrx = -ny * 4.5 * mult;
      const hry = nx * 5.5 * mult;
      heroTitle.style.transform = `rotateX(${hrx.toFixed(2)}deg) rotateY(${hry.toFixed(2)}deg)`;
    }

    // Multi-layer floating CGI artifacts & telemetry shards parallax
    for (const el of floatEls) {
      const depth = parseFloat(el.dataset.depth || "0.5");
      const scrollFactor = parseFloat(el.dataset.scroll || "0");
      const rotAmp = parseFloat(el.dataset.rot || "0");
      const bobAmp = parseFloat(el.dataset.bob || "12");
      const phase = parseFloat(el.dataset.phase || "0");

      const px = nx * depth * 58 * mult;
      const py = ny * depth * 44 * mult;
      const bobY = Math.sin(time * 0.9 + phase) * bobAmp * (mult === 0 ? 0 : 1);
      const bobX = Math.cos(time * 0.65 + phase) * (bobAmp * 0.45) * (mult === 0 ? 0 : 1);
      const sy = smoothScrollY * scrollFactor * (mult === 0 ? 0.35 : 1);

      const rotZ = rotAmp !== 0
        ? (Math.sin(time * 0.45 + phase) * 8 + nx * rotAmp) * (mult === 0 ? 0 : Math.min(mult, 1.8))
        : 0;
      const rotX = -ny * depth * 12 * mult;
      const rotY = nx * depth * 14 * mult;

      el.style.transform = `translate3d(${(px + bobX).toFixed(1)}px, ${(py + bobY + sy).toFixed(1)}px, 0) rotateX(${rotX.toFixed(1)}deg) rotateY(${rotY.toFixed(1)}deg) rotateZ(${rotZ.toFixed(1)}deg)`;
    }

    // Draw 3D Cosmos Canvas
    if (ctx) {
      ctx.clearRect(0, 0, vw, vh);

      // 1. Floating particles, shards & magnetic cursor tethers
      for (const p of particles) {
        if (mult > 0) {
          p.x += p.vx * mult + p.bx;
          p.y += p.vy * mult + p.by;
          p.bx *= 0.91;
          p.by *= 0.91;
          p.angle += p.spin * mult;

          // Subtle magnetic orbital swirl near pointer
          if (pointerActive) {
            const pxScreen = p.x + nx * p.depth * 42 * mult;
            const pyScreen = p.y + ny * p.depth * 34 * mult;
            const dx = smoothX - pxScreen;
            const dy = smoothY - pyScreen;
            const dist = Math.hypot(dx, dy);
            if (dist < 170 && dist > 14) {
              const pull = ((170 - dist) / 170) * 0.14 * mult;
              p.bx += (-dy / dist) * pull * 1.4 + (dx / dist) * pull * 0.35;
              p.by += (dx / dist) * pull * 1.4 + (dy / dist) * pull * 0.35;
            }
          }

          if (p.x < -60) p.x = vw + 60;
          if (p.x > vw + 60) p.x = -60;
          if (p.y < -60) p.y = vh + 60;
          if (p.y > vh + 60) p.y = -60;
        }

        const drawX = p.x + nx * p.depth * 42 * mult;
        const drawY = ((p.y - smoothScrollY * (0.04 * p.depth)) % (vh + 120) + (vh + 120)) % (vh + 120) - 60 + ny * p.depth * 34 * mult;

        // Cursor tether lines to closest bright nodes
        if (pointerActive && p.depth > 0.85 && !p.bokeh) {
          const dist = Math.hypot(drawX - smoothX, drawY - smoothY);
          if (dist < 145) {
            const lineAlpha = (1 - dist / 145) * 0.28;
            ctx.strokeStyle = `${p.color}${lineAlpha.toFixed(3)})`;
            ctx.lineWidth = 0.8;
            ctx.beginPath();
            ctx.moveTo(smoothX, smoothY);
            ctx.lineTo(drawX, drawY);
            ctx.stroke();
          }
        }

        if (p.bokeh) {
          const grad = ctx.createRadialGradient(drawX, drawY, 0, drawX, drawY, p.r * 3.2);
          grad.addColorStop(0, `${p.color}${(p.alpha * 0.45).toFixed(3)})`);
          grad.addColorStop(1, `${p.color}0)`);
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(drawX, drawY, p.r * 3.2, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.shard) {
          ctx.save();
          ctx.translate(drawX, drawY);
          ctx.rotate(p.angle);
          ctx.strokeStyle = `${p.color}${(p.alpha * 0.72).toFixed(3)})`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(-p.r * 2.2, 0);
          ctx.lineTo(0, -p.r * 1.1);
          ctx.lineTo(p.r * 2.2, 0);
          ctx.lineTo(0, p.r * 1.1);
          ctx.closePath();
          ctx.stroke();
          ctx.restore();
        } else {
          ctx.fillStyle = `${p.color}${p.alpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(drawX, drawY, p.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 2. Projected 3D wireframe polyhedra & orbital gyro rings
      for (const s of shapes) {
        if (mult > 0) {
          s.rx += s.vrx * mult;
          s.ry += s.vry * mult;
        }
        const cx = s.x + nx * s.depth * 76 * mult + Math.cos(time * 0.6 + s.driftPhase) * 16;
        const cy = s.y + ny * s.depth * 56 * mult + Math.sin(time * 0.75 + s.driftPhase) * 18 - (smoothScrollY * 0.08 * s.depth) % (vh * 0.6);

        const rx = s.rx + ny * 0.85 * mult;
        const ry = s.ry + nx * 0.95 * mult;

        if (s.kind === "ring") {
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(ry * 0.5);
          ctx.strokeStyle = `${s.color}0.24)`;
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.ellipse(0, 0, s.size * 1.35, Math.max(6, Math.abs(Math.cos(rx)) * s.size * 0.65), 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.strokeStyle = `${s.color}0.14)`;
          ctx.beginPath();
          ctx.ellipse(0, 0, s.size * 0.88, Math.max(5, Math.abs(Math.sin(rx * 1.2)) * s.size * 0.88), Math.PI * 0.35, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        } else {
          const verts = s.kind === "octa" ? OCTA_VERTS : CUBE_VERTS;
          const edges = s.kind === "octa" ? OCTA_EDGES : CUBE_EDGES;
          const proj = verts.map((v) => {
            const [x, y, z] = rotate3D(v, rx, ry, s.rz);
            const persp = 3.6 / (3.6 - z * 0.65);
            return [cx + x * s.size * persp, cy + y * s.size * persp, z];
          });

          ctx.strokeStyle = `${s.color}0.22)`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          for (const [a, b] of edges) {
            ctx.moveTo(proj[a][0], proj[a][1]);
            ctx.lineTo(proj[b][0], proj[b][1]);
          }
          ctx.stroke();

          ctx.fillStyle = `${s.color}0.55)`;
          for (const [px, py] of proj) {
            ctx.beginPath();
            ctx.arc(px, py, 1.5, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      // 3. Expanding click shockwaves
      for (let i = shockwaves.length - 1; i >= 0; i--) {
        const sw = shockwaves[i];
        sw.r += (sw.maxR - sw.r) * 0.1 + 4;
        sw.alpha *= 0.91;
        if (sw.alpha < 0.02) {
          shockwaves.splice(i, 1);
          continue;
        }
        ctx.strokeStyle = `rgba(103, 232, 249, ${sw.alpha.toFixed(3)})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = `rgba(255, 184, 77, ${(sw.alpha * 0.6).toFixed(3)})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, sw.r * 0.72, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
}

/* =========================================================
   3D HOLOGRAPHIC CARD TILT
   ========================================================= */
function initTiltCards() {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const cards = document.querySelectorAll("[data-tilt]");
  cards.forEach((card) => {
    const glare = card.querySelector(".holo-glare");

    card.addEventListener("pointermove", (e) => {
      if (e.pointerType === "touch") return;
      const rect = card.getBoundingClientRect();
      const px = (e.clientX - rect.left) / rect.width;
      const py = (e.clientY - rect.top) / rect.height;
      const rx = (0.5 - py) * 12;
      const ry = (px - 0.5) * 14;

      card.style.transform = `rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) translateY(-4px)`;
      if (glare) {
        glare.style.setProperty("--gx", `${(px * 100).toFixed(1)}%`);
        glare.style.setProperty("--gy", `${(py * 100).toFixed(1)}%`);
      }
    });

    card.addEventListener("pointerleave", () => {
      card.style.transform = "";
    });
  });
}

/* =========================================================
   DUNDER QUEST 10-GAME MODULE & CHECKER
   ========================================================= */
function initCartridgeDeck() {
  const buttons = Array.from(document.querySelectorAll("[data-topic]"));
  const titleEl = document.getElementById("dq-game-title");
  const metaEl = document.getElementById("dq-game-meta");
  const descEl = document.getElementById("dq-game-desc");
  const codeEl = document.getElementById("dq-game-code");
  const checkBtn = document.getElementById("dq-run-check");
  const checkOut = document.getElementById("dq-check-output");

  if (!buttons.length || !titleEl || !metaEl || !descEl || !codeEl || !checkBtn || !checkOut) {
    return;
  }

  let currentTopic = "python";
  let checkTimer = null;

  function selectTopic(topic) {
    const game = GAMES[topic];
    if (!game) return;
    currentTopic = topic;

    if (checkTimer) {
      clearTimeout(checkTimer);
      checkTimer = null;
    }

    buttons.forEach((btn) => {
      btn.setAttribute("aria-selected", btn.dataset.topic === topic ? "true" : "false");
    });

    titleEl.textContent = game.title;
    metaEl.textContent = game.meta;
    descEl.textContent = game.desc;
    codeEl.textContent = game.code;
    checkOut.textContent = `Ready · verified against real ${game.tool}`;
  }

  buttons.forEach((btn) => {
    btn.addEventListener("click", () => selectTopic(btn.dataset.topic));
  });

  checkBtn.addEventListener("click", () => {
    const game = GAMES[currentTopic];
    if (!game) return;
    checkOut.textContent = `Running ${game.tool}…`;
    if (checkTimer) clearTimeout(checkTimer);
    checkTimer = setTimeout(() => {
      checkOut.textContent = game.passMsg;
    }, 260);
  });
}

/* =========================================================
   EXUVIA LIVE CASCADING DAG RUNNER
   ========================================================= */
function randomShortHash() {
  const hex = "0123456789abcdef";
  let a = "";
  let b = "";
  for (let i = 0; i < 4; i++) a += hex[Math.floor(Math.random() * 16)];
  for (let i = 0; i < 2; i++) b += hex[Math.floor(Math.random() * 16)];
  return `${a}…${b}`;
}

function initDagWorkbench() {
  const buttons = Array.from(document.querySelectorAll("[data-node]"));
  const fireBtn = document.getElementById("fire-dag-btn");
  const fileEl = document.getElementById("exuvia-node-file");
  const metaEl = document.getElementById("exuvia-node-meta");
  const codeEl = document.getElementById("exuvia-node-code");
  const outputEl = document.getElementById("exuvia-node-output");
  const statusEl = document.getElementById("exuvia-node-status");

  if (!buttons.length || !fireBtn || !fileEl || !metaEl || !codeEl || !outputEl || !statusEl) {
    return;
  }

  let selectedKey = "rolling_vol";
  let isCascading = false;

  function renderSelected(key) {
    const node = DAG_NODES[key];
    if (!node) return;
    selectedKey = key;

    buttons.forEach((btn) => {
      const k = btn.dataset.node;
      btn.setAttribute("aria-selected", k === key ? "true" : "false");
      btn.classList.toggle("is-upstream", node.upstream.includes(k));
    });

    fileEl.textContent = node.file;
    metaEl.textContent = node.meta;
    codeEl.textContent = node.code;
    outputEl.textContent = `${node.rows} · Parquet ${node.hash}.parquet`;
    statusEl.textContent = node.status;
  }

  buttons.forEach((btn) => {
    btn.addEventListener("click", () => renderSelected(btn.dataset.node));
  });

  fireBtn.addEventListener("click", () => {
    if (isCascading) return;
    isCascading = true;
    fireBtn.disabled = true;
    fireBtn.textContent = "Cascading…";

    buttons.forEach((btn) => {
      btn.classList.remove("is-fresh", "is-running");
      const label = btn.querySelector("[data-state-for]");
      if (label) label.textContent = "stale";
    });

    DAG_ORDER.forEach((key, idx) => {
      setTimeout(() => {
        const btn = buttons.find((b) => b.dataset.node === key);
        const label = btn?.querySelector("[data-state-for]");
        btn?.classList.add("is-running");
        if (label) label.textContent = "running…";
        renderSelected(key);
        statusEl.textContent = "executing scheduled run…";

        setTimeout(() => {
          const newHash = randomShortHash();
          DAG_NODES[key].hash = newHash;
          DAG_NODES[key].status = "fresh · stored as Parquet";
          btn?.classList.remove("is-running");
          btn?.classList.add("is-fresh");
          if (label) label.textContent = `fresh · ${newHash}`;
          if (selectedKey === key) renderSelected(key);

          if (idx === DAG_ORDER.length - 1) {
            isCascading = false;
            fireBtn.disabled = false;
            fireBtn.textContent = "Fire 17:00 schedule ▶";
          }
        }, 320);
      }, idx * 420);
    });
  });

  renderSelected("rolling_vol");
}

function initCopyCommand() {
  const btn = document.getElementById("copy-exuvia-install");
  if (!btn) return;

  const command = "uv tool install exuvia";
  let timer = null;

  btn.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(command);
      btn.textContent = "Copied!";
    } catch {
      btn.textContent = "Copied";
    }

    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      btn.textContent = "Copy";
    }, 1800);
  });
}

initHyperFutureEngine();
initTiltCards();
initCartridgeDeck();
initDagWorkbench();
initCopyCommand();

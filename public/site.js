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

function initTiltCards() {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const cards = document.querySelectorAll("[data-tilt]");
  cards.forEach((card) => {
    const glare = card.querySelector(".poster-glare");

    card.addEventListener("pointermove", (e) => {
      if (e.pointerType === "touch") return;
      const rect = card.getBoundingClientRect();
      const px = (e.clientX - rect.left) / rect.width;
      const py = (e.clientY - rect.top) / rect.height;
      const rx = (0.5 - py) * 11;
      const ry = (px - 0.5) * 12;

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

initTiltCards();
initCartridgeDeck();
initDagWorkbench();
initCopyCommand();

const GAMES = {
  python: {
    title: "Dunder Quest",
    meta: "Platformer · 6 stages",
    desc: "A squire on a very silly quest for the Grail. Slice a list to lay a bridge, loop a lift up a cave wall, and duel the Bridgekeeper by jumping into the right answer.",
    url: "https://dunderquest.com/play/",
  },
  javascript: {
    title: "Flatmates.js",
    meta: "Platformer · 6 stages",
    desc: "Two mismatched flatmates in a tiny Croydon flat. Swap between Clive and Jazz, and script the one you aren't playing.",
    url: "https://dunderquest.com/",
  },
  rust: {
    title: "Curb Your Oxidation",
    meta: "Puzzle · 10 scenes",
    desc: "The borrow checker is the unwritten social contract. Settle ten petty disputes on the Westside in Rust, checked against real rustc rules.",
    url: "https://dunderquest.com/",
  },
  git: {
    title: "Prince of Versions",
    meta: "Platformer · 5 rooms",
    desc: "A moonlit palace platformer where the dagger that turns back time is version control—and only rewinds to a commit.",
    url: "https://dunderquest.com/",
  },
  sql: {
    title: "Just One More JOIN",
    meta: "Puzzle · 5 cases",
    desc: "A rumpled homicide lieutenant and five suspects who thought of everything. Watch each alibi unfold, then write the SQL query that proves it.",
    url: "https://dunderquest.com/",
  },
  regex: {
    title: "The Good, the Bad and the Greedy",
    meta: "Puzzle · 5 jobs",
    desc: "A dusty frontier town where everybody is named Hobson and the law is the wanted poster. Write regular expressions that catch only who it says.",
    url: "https://dunderquest.com/",
  },
  shell: {
    title: "Yes, Shell!",
    meta: "Puzzle · 5 shifts",
    desc: "A brick sandwich shop under the elevated train where every station is a Unix command and the kitchen pass is a pipe.",
    url: "https://dunderquest.com/",
  },
  http: {
    title: "A Game About Nothing",
    meta: "Puzzle · 5 episodes",
    desc: "Four friends, one New York coffee shop, and five counters that run on rules. Every counter is a web server, and every errand is an HTTP request.",
    url: "https://dunderquest.com/",
  },
  docker: {
    title: "Docker Who",
    meta: "Puzzle · 5 episodes",
    desc: "A blue shipping container that's bigger on the inside, and the last of the Uptime Lords. Every command reshapes the dock.",
    url: "https://dunderquest.com/",
  },
  css: {
    title: "Grid Designs",
    meta: "Puzzle · 5 builds",
    desc: "Five architectural self-builds in the rain. Nobody carries the furniture: write Flexbox and CSS Grid rules and the room lays itself out.",
    url: "https://dunderquest.com/",
  },
};

const DAG_NODES = {
  prices: {
    file: "nodes/prices.py",
    meta: "cron: 0 17 * * 1-5 · root node",
    upstream: [],
    code: `@exuvia.node(schedule="0 17 * * 1-5")
def prices(universe):
    return fetch_eod_closes(universe["ticker"])`,
    output: "2,080 rows · Parquet 6d20…9a.parquet",
    status: "cached · hash verified",
  },
  returns: {
    file: "nodes/returns.py",
    meta: "cascade: true · reads prices",
    upstream: ["prices"],
    code: `@exuvia.node(cascade=True)
def returns(prices):
    out = prices.sort_values(["ticker", "date"]).copy()
    out["ret"] = out.groupby("ticker")["close"].pct_change()
    return out.dropna()`,
    output: "2,072 rows · Parquet 7c1e…09.parquet",
    status: "downstream of prices.py",
  },
  rolling_vol: {
    file: "nodes/rolling_vol.py",
    meta: "cron: 0 18 * * 1-5 · reads returns",
    upstream: ["prices", "returns"],
    code: `@exuvia.node(schedule="0 18 * * 1-5", cascade=True)
def rolling_vol(returns):
    out = returns.sort_values("date").copy()
    out["vol_20d"] = out.groupby("ticker")["ret"].transform(
        lambda s: s.rolling(20).std() * 252**0.5
    )
    return out.dropna()`,
    output: "1,920 rows · Parquet a2f4…5b.parquet",
    status: "linked to code v2",
  },
  sector_summary: {
    file: "nodes/sector_summary.sql",
    meta: "DuckDB SQL · reads rolling_vol",
    upstream: ["prices", "returns", "rolling_vol"],
    code: `-- schedule: */30 9-16 * * 1-5
select u.sector, avg(v.vol_20d) as avg_vol
from universe u
join rolling_vol v using (ticker)
group by 1`,
    output: "6 rows · queryable via DuckDB & React views",
    status: "feeds views/vol_board/",
  },
};

function initTopicCatalog() {
  const buttons = Array.from(document.querySelectorAll("[data-topic]"));
  const titleEl = document.getElementById("dq-game-title");
  const metaEl = document.getElementById("dq-game-meta");
  const descEl = document.getElementById("dq-game-desc");

  if (!buttons.length || !titleEl || !metaEl || !descEl) return;

  function selectTopic(topic) {
    const game = GAMES[topic];
    if (!game) return;

    buttons.forEach((btn) => {
      const active = btn.dataset.topic === topic;
      btn.setAttribute("aria-selected", active ? "true" : "false");
    });

    titleEl.textContent = game.title;
    metaEl.textContent = game.meta;
    descEl.textContent = game.desc;
  }

  buttons.forEach((btn) => {
    btn.addEventListener("click", () => selectTopic(btn.dataset.topic));
  });
}

function initDagSpecimen() {
  const buttons = Array.from(document.querySelectorAll("[data-node]"));
  const fileEl = document.getElementById("exuvia-node-file");
  const metaEl = document.getElementById("exuvia-node-meta");
  const codeEl = document.getElementById("exuvia-node-code");
  const outputEl = document.getElementById("exuvia-node-output");
  const statusEl = document.getElementById("exuvia-node-status");

  if (!buttons.length || !fileEl || !metaEl || !codeEl || !outputEl || !statusEl) {
    return;
  }

  function selectNode(nodeKey) {
    const node = DAG_NODES[nodeKey];
    if (!node) return;

    buttons.forEach((btn) => {
      const key = btn.dataset.node;
      const isActive = key === nodeKey;
      const isUpstream = node.upstream.includes(key);
      btn.setAttribute("aria-selected", isActive ? "true" : "false");
      btn.classList.toggle("is-upstream", isUpstream);
    });

    fileEl.textContent = node.file;
    metaEl.textContent = node.meta;
    codeEl.textContent = node.code;
    outputEl.textContent = node.output;
    statusEl.textContent = node.status;
  }

  buttons.forEach((btn) => {
    btn.addEventListener("click", () => selectNode(btn.dataset.node));
  });

  selectNode("rolling_vol");
}

function initCopyCommand() {
  const btn = document.getElementById("copy-exuvia-install");
  if (!btn) return;

  const command = "uv tool install exuvia";
  let timer = null;

  btn.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(command);
      btn.textContent = "Copied";
    } catch {
      btn.textContent = "uv tool install exuvia";
    }

    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      btn.textContent = "Copy";
    }, 1800);
  });
}

initTopicCatalog();
initDagSpecimen();
initCopyCommand();

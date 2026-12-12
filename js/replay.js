(() => {
  const $ = (id) => document.getElementById(id);
  const STIMULI_BY_ID = new Map([PRACTICE, ...STIMULI].map((s) => [s.id, s]));
  const W = 800, H = 600;           // size the recording is drawn at
  const COLS = 200, ROWS = 150;     // heatmap resolution
  const HEAT = [214, 74, 18], PATH = "#257de0";
  const sessions = new Map();
  const canvas = $("overlay");
  const ctx = canvas.getContext("2d");
  let heat = null;                  // cached heatmap canvas
  let time = 0, playing = false, lastFrame = 0, highlighted = null;

  canvas.width = W * devicePixelRatio;
  canvas.height = H * devicePixelRatio;
  ctx.scale(devicePixelRatio, devicePixelRatio);

  // ---------- loading ----------
  const isNum = Number.isFinite;
  function check(s) {
    const bad = (why) => { throw new Error(why); };
    if (!s || s.schema !== 1 || !Array.isArray(s.trials)) bad("not a recording from this study");
    if (!/^[a-z0-9-]+$/.test(s.session_id || "")) bad("invalid session ID");
    if (![s.stage?.width, s.stage?.height, s.spotlight?.radius].every((v) => isNum(v) && v > 0)) bad("missing display settings");
    for (const t of s.trials) {
      if (!STIMULI_BY_ID.has(t.stimulus)) bad(`unknown image "${t.stimulus}"`);
      if (!isNum(t.duration) || !Array.isArray(t.events) || !Array.isArray(t.samples)
        || !t.samples.every((p) => Array.isArray(p) && p.length === 3 && p.every(isNum))) bad(`damaged trial "${t.stimulus}"`);
    }
    if (!s.trials.length) bad("no finished trials");
  }
  function add(list) {
    const problems = [];
    let added = 0;
    for (const { name, session } of list) {
      try { check(session); sessions.set(session.session_id, session); added++; }
      catch (err) { problems.push(`${name}: ${err.message}.`); }
    }
    $("message").textContent = [
      added ? `Loaded ${added} session${added === 1 ? "" : "s"}.` : "No sessions loaded.", ...problems].join(" ");
    if (sessions.size) { fillSessions(); $("viewer").hidden = false; }
  }
  $("files").addEventListener("change", async (e) => {
    const list = await Promise.all([...e.target.files].map(async (f) => {
      try { return { name: f.name, session: JSON.parse(await f.text()) }; }
      catch { return { name: f.name, session: null }; }
    }));
    e.target.value = "";
    add(list);
  });
  $("local").addEventListener("click", () =>
    add(Store.list().map((session) => ({ name: session?.session_id || "backup", session }))));

  // ---------- selection ----------
  const session = () => sessions.get($("session").value);
  const trial = () => session().trials[$("trial").value];
  const stimulus = () => STIMULI_BY_ID.get(trial().stimulus);
  const mode = () => document.querySelector("input[name=mode]:checked").value;
  // Map recorded pixels to the replay size, in case the study's stage size changes later.
  const point = (p) => [p[1] / session().stage.width * W, p[2] / session().stage.height * H];

  function fillSessions() {
    const keep = $("session").value;
    $("session").replaceChildren(...[...sessions.values()].map((s) =>
      new Option(`${s.consent_at ? new Date(s.consent_at).toLocaleString() : "Unknown time"} · ${s.session_id.slice(-6)}${s.completed_at ? "" : " (unfinished)"}`, s.session_id)));
    if (sessions.has(keep)) $("session").value = keep;
    fillTrials();
  }
  function fillTrials() {
    $("trial").replaceChildren(...session().trials.map((t, i) =>
      new Option(`${t.order === 0 ? "Practice" : t.order}: ${t.stimulus}`, i)));
    select();
  }
  function select() {
    playing = false;
    highlighted = null;
    const t = trial();
    time = t.duration;
    $("photo").src = stimulus().src;
    $("scrub").max = t.duration;
    heat = null;
    showFacts();
    render();
  }
  $("session").addEventListener("change", fillTrials);
  $("trial").addEventListener("change", select);
  document.querySelectorAll("input[name=mode]").forEach((el) => el.addEventListener("change", () => { playing = false; heat = null; render(); }));
  $("boxes").addEventListener("change", render);

  // ---------- drawing ----------
  function heatSources() {
    const pick = mode() === "all" ? [...sessions.values()] : [session()];
    return pick.flatMap((s) => s.trials
      .filter((t) => (mode() === "all" ? t.stimulus === trial().stimulus : t === trial()))
      .map((t) => ({ trial: t, stage: s.stage, radius: s.spotlight.radius })));
  }
  function buildHeat() {
    const values = Analysis.heatmap(heatSources(), COLS, ROWS);
    const c = Object.assign(document.createElement("canvas"), { width: COLS, height: ROWS });
    const pixels = new ImageData(COLS, ROWS);
    values.forEach((v, i) => pixels.data.set([...HEAT, v * 220], i * 4));
    c.getContext("2d").putImageData(pixels, 0, 0);
    return c;
  }
  function drawPath() {
    const t = trial();
    const breaks = new Set(t.events.filter((e) => e.type === "leave").map((e) => e.n));
    ctx.lineWidth = 2;
    ctx.lineJoin = "round";
    ctx.strokeStyle = PATH;
    ctx.beginPath();
    let current = -1;
    t.samples.forEach((p, i) => {
      if (p[0] > time) return;
      current = i;
      if (i === 0 || breaks.has(i)) ctx.moveTo(...point(p)); else ctx.lineTo(...point(p));
    });
    ctx.stroke();
    if (current < 0) return;
    const gone = t.events.some((e) => e.type === "leave" && e.n === current + 1 && e.t <= time);
    const [x, y] = point(t.samples[current]);
    const scale = W / session().stage.width;
    ctx.globalAlpha = gone ? 0.35 : 1;
    ctx.beginPath(); ctx.arc(x, y, session().spotlight.radius * scale, 0, 7); ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y, 6, 0, 7); ctx.fillStyle = PATH; ctx.fill();
    ctx.strokeStyle = "#fff"; ctx.stroke();
    ctx.globalAlpha = 1;
  }
  function drawBoxes() {
    ctx.font = "600 13px Arial, sans-serif";
    for (const [name, [x, y, w, h]] of Object.entries(stimulus().regions || {})) {
      const on = name === highlighted;
      if (!on && !$("boxes").checked) continue;
      ctx.lineWidth = on ? 4 : 2;
      ctx.strokeStyle = "#191919";
      ctx.strokeRect(x * W, y * H, w * W, h * H);
      const tag = ctx.measureText(name).width + 12;
      ctx.fillStyle = "#191919"; ctx.fillRect(x * W, y * H, tag, 20);
      ctx.fillStyle = "#fff"; ctx.fillText(name, x * W + 6, y * H + 14);
    }
  }
  function render() {
    const path = mode() === "path";
    ctx.clearRect(0, 0, W, H);
    $("photo").classList.toggle("muted", !path);
    $("player").hidden = !path;
    $("legend").hidden = path;
    if (path) drawPath();
    else {
      heat ||= buildHeat();
      ctx.drawImage(heat, 0, 0, W, H);
      const n = heatSources().length;
      $("count").textContent = `${n} viewing${n === 1 ? "" : "s"} combined`;
    }
    drawBoxes();
    $("scrub").value = time;
    $("clock").textContent = `${(time / 1000).toFixed(1)} / ${(trial().duration / 1000).toFixed(1)} s`;
    $("play").textContent = playing ? "Pause" : "Play";
  }

  // ---------- playback ----------
  function frame(now) {
    if (!playing) return;
    time = Math.min(trial().duration, time + (now - lastFrame) * Number($("speed").value));
    lastFrame = now;
    if (time >= trial().duration) playing = false;
    render();
    requestAnimationFrame(frame);
  }
  $("play").addEventListener("click", () => {
    playing = !playing;
    if (playing) {
      if (time >= trial().duration) time = 0;
      lastFrame = performance.now();
      requestAnimationFrame(frame);
    }
    render();
  });
  $("scrub").addEventListener("input", () => { playing = false; time = Number($("scrub").value); render(); });

  // ---------- table and export ----------
  function showFacts() {
    const t = trial();
    const times = Analysis.regionTimes(t, stimulus().regions, session().stage);
    const inside = Object.values(times).reduce((a, b) => a + b, 0);
    $("rows").replaceChildren(...Object.entries(times).map(([name, ms]) => {
      const tr = document.createElement("tr");
      const share = inside ? (ms / inside) * 100 : 0;
      for (const text of [name, `${(ms / 1000).toFixed(2)} s`, `${share.toFixed(0)}%`]) {
        tr.append(Object.assign(document.createElement("td"), { textContent: text }));
      }
      tr.addEventListener("mouseenter", () => { highlighted = name; render(); });
      tr.addEventListener("mouseleave", () => { highlighted = null; render(); });
      return tr;
    }));
    const facts = [
      ["Viewing time", `${(t.duration / 1000).toFixed(2)} s (${t.end_reason === "timeout" ? "time ran out" : "pressed SPACE"})`],
      ["Mouse off image", `${(Math.max(0, t.duration - inside) / 1000).toFixed(2)} s`],
      ["Samples", String(t.samples.length)],
      ["Question", t.question],
      ["Answer", t.response === null ? "none" : String(t.response)],
    ];
    $("facts").replaceChildren(...facts.flatMap(([k, v]) => [
      Object.assign(document.createElement("dt"), { textContent: k }),
      Object.assign(document.createElement("dd"), { textContent: v })]));
  }
  $("csv").addEventListener("click", () => {
    const lines = ["session_id,stimulus,order,t_ms,x,y,x_norm,y_norm,dwell_ms,region"];
    for (const s of sessions.values()) {
      for (const t of s.trials) {
        const ms = Analysis.dwells(t);
        const regions = STIMULI_BY_ID.get(t.stimulus).regions;
        t.samples.forEach(([at, x, y], i) => {
          const u = x / s.stage.width, v = y / s.stage.height;
          lines.push([s.session_id, t.stimulus, t.order, at, x, y, u.toFixed(4), v.toFixed(4),
            ms[i].toFixed(1), Analysis.regionAt(regions, u, v)].join(","));
        });
      }
    }
    Store.download("trajectories.csv", lines.join("\n"), "text/csv");
  });
})();

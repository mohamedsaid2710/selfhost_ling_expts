// Developer mode: open experiment.html?dev for a "Sequence" panel listing
// every page of the experiment, similar to PCIbex's debugger.  Click a page to
// restart there, or jump to the end.
//
// - The random seed (and the Latin-square list) stay in the URL, so the same
//   order comes back after a jump.  URL options: seed, list, start.
// - Nothing is sent to the server: no /get_list (the list rotation is not
//   counted) and no /store (the data are shown on screen at the end).
// - Without ?dev nothing here does anything.
//
// The same file is in every demo folder; keep the copies identical.
//
// Use in experiment.js:
//   const DEV = devMode(jsPsych);              // right after initJsPsych
//   if (DEV) return devFinish(jsPsych);        // first line of on_finish
//   jsPsych.run(DEV ? devSequence(pages, DEV) : pages);
// and in the list assignment: if (DEV) index = devPickList(DEV, n) - 1.

// Returns null without ?dev.  Seeds jsPsych's randomization (Math.random).
function devMode(jsPsych) {
  const params = new URLSearchParams(window.location.search);
  if (!params.has("dev")) return null;
  const seed = params.get("seed") || jsPsych.randomization.randomID(6);
  jsPsych.randomization.setSeed(seed);
  return {
    seed: seed,
    list: parseInt(params.get("list"), 10) || null,
    n_lists: 0,
    start: parseInt(params.get("start"), 10) || 0,
  };
}

// Latin-square list (1..n) for a developer run: ?list=N, otherwise drawn
// from the seed.
function devPickList(dev, n) {
  dev.n_lists = n;
  if (!(dev.list >= 1 && dev.list <= n)) {
    dev.list = 1 + Math.floor(Math.random() * n);
  }
  return dev.list;
}

// End of a developer run: show the data instead of sending them.
function devFinish(jsPsych) {
  jsPsych.data.displayData("csv");
}

// ---- Panel labels ------------------------------------------------------------

function devPlainText(html) {
  return String(html)
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function devIsFixation(page) {
  if (page.record_data === false) return true;
  const no_keys =
    page.choices === "NO_KEYS" ||
    (Array.isArray(page.choices) && page.choices.length === 0);
  return Boolean(page.trial_duration) && no_keys;
}

// Short description of one page.
function devLabel(page) {
  if (page.timeline) {
    const reps = (page.timeline_variables || [null]).length * (page.repetitions || 1);
    return `block: ${reps} runs of ${page.timeline.length} pages`;
  }
  if (devIsFixation(page)) return "fixation";

  const d = page.data || {};
  let text = "";
  if (typeof page.sentence === "string") text = page.sentence; // SPR plugin
  else if (typeof page.text === "string") text = page.text.replace(/%[^%]*%/g, "___"); // cloze
  else if (page.survey_json) {
    const els = page.survey_json.elements;
    const first = els.find((e) => e.title) || els.find((e) => e.html);
    text = "survey" + (first ? ": " + (first.title || first.html) : "");
  } else if (Array.isArray(page.questions) && page.questions[0]) {
    text = page.questions[0].prompt || "";
  } else if (typeof page.stimulus === "string") text = page.stimulus;
  text = devPlainText(text);

  if (d.is_practice) {
    return (d.is_question ? "practice question: " : "practice: ") + text;
  }
  if (d.item_id !== undefined) {
    const kind = d.is_question
      ? "question"
      : d.is_filler || d.list === 0
        ? "filler"
        : "item";
    const list =
      kind === "filler" ? "" : d.condition ?? (d.list !== undefined ? "list " + d.list : "");
    const cond = d.condition_label && d.condition_label !== "NA" ? d.condition_label : "";
    const where = list || cond ? ` (${[list, cond].filter(Boolean).join(", ")})` : "";
    return `${kind} ${d.item_id}${where}: ${text}`;
  }
  if (typeof page.stimulus === "function") {
    return page.type.info.name + " (built at run time)";
  }
  return text || page.type.info.name;
}

// ---- The panel -----------------------------------------------------------------

// Builds the panel; returns the pages to run (from ?start on).
function devSequence(pages, dev) {
  // Keeps seed and list unless given; list null = drawn from the seed.
  const go = (start, seed = dev.seed, list = dev.list) => {
    const params = new URLSearchParams({ dev: "", seed: seed, start: start });
    if (list && dev.n_lists) params.set("list", list);
    window.location.search = params.toString().replace("dev=&", "dev&");
  };

  const style = document.createElement("style");
  style.textContent = `
    #dev-sequence { position: fixed; top: 56px; right: 16px; width: 400px;
      max-height: calc(100vh - 80px); display: flex; flex-direction: column;
      background: #fff; border: 1px solid #e3e3e8; border-radius: 12px;
      box-shadow: 0 8px 30px rgba(0,0,0,.12); z-index: 1000; text-align: left;
      font: 14px/1.4 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
      color: #1d1d1f; overflow: hidden; }
    #dev-sequence .dev-head { padding: 12px 14px; background: #f6f6f8;
      border-bottom: 1px solid #e3e3e8; }
    #dev-sequence .dev-title { display: flex; align-items: center; gap: 10px;
      font-weight: 600; font-size: 15px; cursor: pointer; user-select: none; }
    #dev-sequence .dev-meta { margin-left: auto; font-weight: 400; font-size: 13px;
      color: #6e6e73; display: flex; align-items: center; gap: 8px; }
    #dev-sequence select { font: inherit; padding: 3px 6px; border-radius: 6px;
      border: 1px solid #d2d2d7; background: #fff; cursor: pointer; }
    #dev-sequence .dev-buttons { display: flex; gap: 8px; margin-top: 10px; }
    #dev-sequence button { flex: 1; font: 500 13px system-ui, sans-serif;
      padding: 7px 0; border-radius: 8px; border: 1px solid #d2d2d7;
      background: #fff; color: #1d1d1f; cursor: pointer; }
    #dev-sequence button:hover { background: #f0f0f3; }
    #dev-sequence button.primary { background: #0a84ff; border-color: #0a84ff; color: #fff; }
    #dev-sequence button.primary:hover { background: #0071e3; }
    #dev-sequence ul { list-style: none; margin: 0; padding: 6px; overflow-y: auto; }
    #dev-sequence li { display: flex; gap: 10px; padding: 6px 8px; border-radius: 6px;
      cursor: pointer; white-space: nowrap; }
    #dev-sequence li:hover { background: #f0f0f3; }
    #dev-sequence li.current { background: #e8f1ff; color: #0a5cc2; font-weight: 600; }
    #dev-sequence li.minor { color: #aeaeb2; font-size: 12px; padding: 2px 8px; }
    #dev-sequence .dev-n { min-width: 24px; text-align: right; color: #aeaeb2;
      font-variant-numeric: tabular-nums; }
    #dev-sequence .dev-label { overflow: hidden; text-overflow: ellipsis; }
  `;
  document.head.appendChild(style);

  const list_options = Array.from(
    { length: dev.n_lists },
    (_, k) =>
      `<option value="${k + 1}"${k + 1 === dev.list ? " selected" : ""}>list ${k + 1}</option>`,
  ).join("");

  const panel = document.createElement("div");
  panel.id = "dev-sequence";
  const header = document.createElement("div");
  header.className = "dev-head";
  header.innerHTML = `
    <div class="dev-title" id="dev-toggle">
      <span>&#9776; Sequence</span>
      <span class="dev-meta">seed ${dev.seed}
        ${dev.n_lists ? `<select id="dev-list" title="Latin-square list">${list_options}</select>` : ""}
      </span>
    </div>
    <div class="dev-buttons">
      <button id="dev-jump"></button>
      <button id="dev-reseed" class="primary">New seed</button>
    </div>`;
  const list = document.createElement("ul");

  // One button: "Jump to end", or "Jump to start" on the last page.
  const jump = header.querySelector("#dev-jump");
  function setJump(at_end) {
    jump.innerHTML = at_end ? "&#8676; Jump to start" : "Jump to end &#8677;";
    jump.onclick = () => go(at_end ? 0 : pages.length - 1);
  }
  setJump(false);

  pages.forEach((page, i) => {
    const li = document.createElement("li");
    li.innerHTML = '<span class="dev-n"></span><span class="dev-label"></span>';
    li.firstChild.textContent = i;
    li.lastChild.textContent = devLabel(page);
    li.title = "Start here: " + devLabel(page);
    if (devIsFixation(page)) li.className = "minor";
    li.addEventListener("click", () => go(i));
    list.appendChild(li);

    // Highlight the page that is running (a block: when it starts).
    const hook = page.timeline ? "on_timeline_start" : "on_start";
    const original = page[hook];
    page[hook] = function (...args) {
      list.querySelectorAll("li.current").forEach((el) => el.classList.remove("current"));
      li.classList.add("current");
      li.scrollIntoView({ block: "nearest" });
      setJump(i === pages.length - 1);
      if (original) return original.apply(this, args);
    };
  });
  panel.append(header, list);
  if (document.body) document.body.appendChild(panel);
  else document.addEventListener("DOMContentLoaded", () => document.body.appendChild(panel));

  header.querySelector("#dev-toggle").onclick = () => {
    list.style.display = list.style.display === "none" ? "" : "none";
  };
  const select = header.querySelector("#dev-list");
  if (select) {
    select.onclick = (e) => e.stopPropagation();
    select.onchange = (e) => go(0, dev.seed, e.target.value);
  }
  // New order and new list (Math.random is seeded, so use crypto).
  header.querySelector("#dev-reseed").onclick = () =>
    go(0, crypto.getRandomValues(new Uint32Array(1))[0].toString(36), null);

  const start = Math.min(Math.max(dev.start, 0), pages.length - 1);
  return pages.slice(start);
}

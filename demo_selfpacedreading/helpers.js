// =========================================================================
// helpers.js -- used by experiment.js.  No need to edit this file.
//
//   1. Loading stimulus files     4. Device and reading display
//   2. Latin square               5. Saving the results
//   3. Comprehension questions    6. Small utilities
// =========================================================================

// ---- 1. Loading stimulus files -------------------------------------------
// Extension (.tsv/.csv), delimiter and column order are all detected; a header
// row is matched by name, a file without one is read by position.

function fetchURLContentSync(url, opts) {
  opts = opts || {};
  var request = new XMLHttpRequest();
  request.open("GET", url, false); // Set the third parameter to false for a synchronous request
  try {
    request.send(null); // Sending the request
  } catch (e) {
    if (opts.optional) return null;
    throw e;
  }

  if (request.status === 200) {
    return request.responseText;
  } else if (opts.optional) {
    return null; // caller is probing for a file that may not exist
  } else {
    throw new Error("Request failed: " + request.statusText);
  }
}

// Tried in order when no extension is given.
const STIMULUS_EXTENSIONS = [".tsv", ".csv"];

/**
 * Split delimited text into rows of cells (RFC 4180 quoting).  Unquoted
 * cells are trimmed; quoted cells are kept verbatim.
 */
function parseDelimitedRows(content, delimiter) {
  // Strip a BOM; normalise line endings to LF.
  content = String(content).replace(/^﻿/, "").replace(/\r\n?/g, "\n");

  const rows = [];
  let row = [];
  let field = "";
  let quoted = false; // this cell was given in quotes
  let in_quotes = false; // currently inside them
  let seen_content = false; // anything other than leading space in this cell

  const endField = () => {
    row.push(quoted ? field : field.trim());
    field = "";
    quoted = false;
    seen_content = false;
  };
  const endRow = () => {
    endField();
    rows.push(row);
    row = [];
  };

  for (let i = 0; i < content.length; i++) {
    const ch = content[i];

    if (in_quotes) {
      if (ch === '"') {
        if (content[i + 1] === '"') {
          field += '"';
          i++;
        } // escaped quote
        else in_quotes = false;
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"' && !seen_content) {
      in_quotes = true;
      quoted = true;
      field = "";
      continue;
    }
    if (ch === delimiter) {
      endField();
      continue;
    }
    if (ch === "\n") {
      endRow();
      continue;
    }

    field += ch;
    if (!/\s/.test(ch)) seen_content = true;
  }
  endRow();

  // Drop empty rows.
  return rows.filter((cells) => cells.some((c) => c !== ""));
}

/** Tab in the first non-empty row = tab-separated, otherwise comma. */
function sniffDelimiter(content) {
  const first = String(content)
    .replace(/^﻿/, "")
    .split(/\r\n?|\n/)
    .find((l) => l.trim() !== "");
  if (first === undefined) return "\t";
  if (first.indexOf("\t") !== -1) return "\t";
  if (first.indexOf(",") !== -1) return ",";
  return "\t"; // single-column file; either works
}

/**
 * Header names recognised per field, compared case- and separator-insensitively
 * ("Item ID" = "item_id" = "ItemID").  No single-letter aliases.
 */
const STIMULUS_COLUMN_ALIASES = {
  item_id: [
    "itemid",
    "item",
    "itemno",
    "itemnumber",
    "items",
    "id",
    // German / Arabic
    "nr",
    "nummer",
    "itemnr",
    "itemnummer",
    "رقم",
    "رقمالجملة",
    "المعرف",
  ],
  // The Latin square column (a/b/c/d or 1/2/3/4); "List" is the older name.
  condition: [
    "condition",
    "cond",
    "conditions",
    "bedingung",
    "bedingungen",
    "kondition",
    "شرط",
    "الشرط",
    "الحالة",
    "list",
    "lists",
    "liste",
    "listen",
    "قائمة",
    "القائمة",
  ],
  // Optional descriptive name ("garden-path"); not used for the Latin square.
  condition_label: [
    "conditionlabel",
    "conditionname",
    "bedingungslabel",
    "bedingungsname",
    "اسمالشرط",
    "وصفالشرط",
  ],
  // "SentenceText" kept for older files.
  sentence: [
    "sentence",
    "sentencetext",
    "sentences",
    "text",
    "stimulus",
    "stim",
    "satz",
    "satztext",
    "stimulustext",
    "جملة",
    "الجملة",
    "النص",
  ],
  question: [
    "questiontext",
    "question",
    "comprehensionquestion",
    "questions",
    "frage",
    "fragetext",
    "verstaendnisfrage",
    "سؤال",
    "السؤال",
  ],
  answer: [
    "correctanswer",
    "answer",
    "correct",
    "expectedanswer",
    "answers",
    "antwort",
    "richtigeantwort",
    "loesung",
    "جواب",
    "الجواب",
    "الإجابة",
    "الاجابة",
  ],
};

function normalizeColumnName(name) {
  // Remove separators/punctuation only, so non-Latin letters survive.
  return String(name)
    .toLowerCase()
    .replace(/[\s_\-.()\[\]{}:;,#"']/g, "");
}

/**
 * If the first row names ItemID, Condition and Sentence (fillers: no Condition), return
 * each field's column index; otherwise null (columns are positional).
 */
function detectHeader(cells, filler) {
  const found = {};
  cells.forEach((cell, i) => {
    const name = normalizeColumnName(cell);
    if (name === "") return;
    Object.keys(STIMULUS_COLUMN_ALIASES).forEach((field) => {
      if (
        found[field] === undefined &&
        STIMULUS_COLUMN_ALIASES[field].includes(name)
      ) {
        found[field] = i;
      }
    });
  });

  if (
    found.item_id === undefined ||
    found.sentence === undefined ||
    (!filler && found.condition === undefined)
  ) {
    return null;
  }
  return found;
}

/** Headerless filler file in the older layout (same short word in column 2). */
function hasFillerListColumn(rows) {
  return (
    rows.length > 0 &&
    rows.every(
      (r) =>
        r.length >= 3 &&
        r[1] === rows[0][1] &&
        !/\s/.test(r[1]) &&
        r[1].length <= 20 &&
        String(r[2] === undefined ? "" : r[2]).trim() !== "",
    )
  );
}

/** Numeric-looking IDs become numbers ("01" -> 1); others stay strings. */
function parseItemId(raw) {
  const s = String(raw === undefined || raw === null ? "" : raw).trim();
  if (s === "") return "";
  return /^-?\d+$/.test(s) ? parseInt(s, 10) : s;
}

/**
 * Parse stimulus text into rows of [item_id, condition, sentence, question,
 * answer].  Missing optional columns are `undefined`.
 */
function parseDelimited(content, delimiter, opts) {
  opts = opts || {};
  const label = opts.label || "stimulus file";
  const rows = parseDelimitedRows(content, delimiter);
  if (rows.length === 0) return [];

  const filler = opts.filler === true;
  const header = opts.header === false ? null : detectHeader(rows[0], filler);
  const body = header ? rows.slice(1) : rows;
  // No header: ItemID, Condition, Sentence, QuestionText, CorrectAnswer (fillers: no Condition).
  const positions =
    header ||
    (filler && !hasFillerListColumn(body)
      ? { item_id: 0, sentence: 1, question: 2, answer: 3 }
      : { item_id: 0, condition: 1, sentence: 2, question: 3, answer: 4 });
  const at = (cells, field) => {
    const i = positions[field];
    return i === undefined || i < 0 ? undefined : cells[i];
  };

  // Unrecognised columns (header files only) are carried into the results.
  // Names are sanitised because the CSV header is written unquoted.
  const recognised = header ? new Set(Object.values(header)) : new Set();
  const extra_columns = [];
  if (header) {
    rows[0].forEach((cell, i) => {
      if (recognised.has(i)) return;
      const name = String(cell)
        .trim()
        .toLowerCase()
        .replace(/[\s,"';]+/g, "_");
      if (name !== "") extra_columns.push({ index: i, name: name });
    });
  }

  if (header) {
    const named = Object.keys(header)
      .map((f) => `${f}=col ${header[f] + 1}`)
      .join(", ");
    console.info(
      `${label}: header row detected (${named}); columns read by name.`,
    );
    if (extra_columns.length > 0) {
      console.info(
        `${label}: ${extra_columns.length} extra column(s) carried through as ` +
          extra_columns.map((c) => "stim_" + c.name).join(", ") +
          ".",
      );
    }
  } else if (rows[0].length > 5) {
    console.info(
      `${label}: rows have more than 5 columns but no header row was ` +
        `recognised, so columns 6+ are ignored. Add a header to carry them ` +
        `through as stim_* columns.`,
    );
  }

  const skipped = [];
  const out = [];
  body.forEach((cells, n) => {
    const id = parseItemId(at(cells, "item_id"));
    // Fillers are always Condition 0.
    const list_label = filler ? "0" : at(cells, "condition");
    const sentence = at(cells, "sentence");
    // Header files only.
    const condition_label = header ? at(cells, "condition_label") : undefined;

    // Rows missing a required field are reported, not used.
    if (
      id === "" ||
      !list_label ||
      String(list_label).trim() === "" ||
      !sentence ||
      String(sentence).trim() === ""
    ) {
      skipped.push(
        `  row ${n + (header ? 2 : 1)}: ${JSON.stringify(cells.slice(0, 3))}`,
      );
      return;
    }

    const row = [
      id,
      String(list_label).trim(),
      sentence,
      at(cells, "question"),
      at(cells, "answer"),
    ];
    // A property, so the row keeps its five-element shape.
    if (condition_label !== undefined && String(condition_label).trim() !== "") {
      row.condition_label = String(condition_label).trim();
    }
    // A property, so the row keeps its five-element shape; file order.
    if (extra_columns.length > 0) {
      row.extra = {};
      extra_columns.forEach((c) => {
        const v = cells[c.index];
        row.extra[c.name] =
          v === undefined || String(v).trim() === "" ? "NA" : v;
      });
    }
    out.push(row);
  });

  if (skipped.length > 0) {
    console.warn(
      `${label}: ${skipped.length} row(s) skipped — ` +
        (filler
          ? `ItemID and Sentence are`
          : `ItemID, Condition and Sentence are all`) +
        ` required:\n` +
        skipped.join("\n"),
    );
  }

  // Column names in file order (including columns empty on every row).
  out.extra_columns = extra_columns.map((c) => c.name);
  return out;
}

/**
 * Load a stimulus file; without an extension, .tsv then .csv is tried.
 * Options: optional (return [] if missing), filler, delimiter, header: false.
 * Returns the rows, with `.source` = the file used.
 */
function loadStimuli(url, opts) {
  opts = opts || {};
  const has_extension = STIMULUS_EXTENSIONS.some((ext) =>
    url.toLowerCase().endsWith(ext),
  );
  const candidates = has_extension
    ? [url]
    : STIMULUS_EXTENSIONS.map((ext) => url + ext);

  let content = null;
  let source = null;
  for (const candidate of candidates) {
    // A missing file logs a harmless 404 in the console.
    content = fetchURLContentSync(candidate, { optional: true });
    if (content !== null) {
      source = candidate;
      break;
    }
  }

  if (content === null) {
    if (opts.optional) return [];
    throw new Error(`Could not load ${url} — tried ${candidates.join(", ")}.`);
  }

  const delimiter = opts.delimiter || sniffDelimiter(content);
  const parsed = parseDelimited(content, delimiter, {
    label: source,
    header: opts.header,
    filler: opts.filler,
  });
  console.info(
    `${source}: ${parsed.length} rows, ${delimiter === "\t" ? "tab" : "comma"}-separated.`,
  );
  parsed.source = source;
  return parsed;
}

// ---- 2. Latin square: which list a participant gets ----------------------

/** Sort numbers numerically (2 < 10), letters alphabetically. */
function compareLabels(a, b) {
  return a.toString().localeCompare(b.toString(), undefined, {
    numeric: true,
    sensitivity: "base",
  });
}

/** Appended to every checkLatinSquare() error (an unrecognised header is a common cause). */
function headerHint() {
  return (
    "\n\nIf the first row of the stimulus file is a header, its column names " +
    "were not recognised, so it was read as a stimulus. Recognised names for the " +
    "three required columns are:\n" +
    "  ItemID:   " +
    STIMULUS_COLUMN_ALIASES.item_id.join(", ") +
    "\n" +
    "  Condition: " +
    STIMULUS_COLUMN_ALIASES.condition.join(", ") +
    "\n" +
    "  Sentence: " +
    STIMULUS_COLUMN_ALIASES.sentence.join(", ") +
    "\n" +
    "Rename the header, remove it, or add the name to STIMULUS_COLUMN_ALIASES " +
    "in helpers.js."
  );
}

function checkLatinSquare(target_sentences) {
  // Same number of sentences per item:
  const countMap = new Map();
  target_sentences.forEach((sentence) => {
    countMap.set(sentence[0], (countMap.get(sentence[0]) || 0) + 1);
  });
  const counts = [...countMap.values()];
  if (new Set(counts).size > 1) {
    throw new Error(
      "All items need to have the same number of sentences." + headerHint(),
    );
  }

  // Same Condition labels per item:
  const labelsByItem = new Map();
  target_sentences.forEach((sentence) => {
    if (!labelsByItem.has(sentence[0])) {
      labelsByItem.set(sentence[0], []);
    }
    labelsByItem.get(sentence[0]).push(sentence[1]);
  });
  const labelSets = [...labelsByItem.values()];

  const firstLabelSet = labelSets[0].sort(compareLabels).join(",");
  if (
    !labelSets.every(
      (labels) => labels.sort(compareLabels).join(",") === firstLabelSet,
    )
  ) {
    throw new Error(
      "Latin square design looks unbalanced: every ItemID must carry the same " +
        "set of Condition labels." +
        headerHint(),
    );
  }

  // Each Condition label once per item:
  const firstEntry = labelsByItem.values().next().value;
  if (new Set(firstEntry).size < firstEntry.length) {
    throw new Error(
      "At least one Condition label appears multiple times per item." + headerHint(),
    );
  }

  // Lists are only balanced if the item count is a multiple of the label count.
  const n_items = labelsByItem.size;
  const n_labels = firstEntry.length;
  if (n_items % n_labels !== 0) {
    console.warn(
      `${n_items} items over ${n_labels} Condition labels: the labels cannot be ` +
        `balanced within a list. Use a multiple of ${n_labels} items.`,
    );
  }

  return [Array.from(labelsByItem.keys()), labelSets[0].sort(compareLabels)];
}

function latinSquareLists(target_sentences) {
  const [items, labels] = checkLatinSquare(target_sentences);

  // Sort by ItemID, then Condition label (compareLabels: IDs may be strings).
  target_sentences.sort((a, b) => {
    if (a[0] !== b[0]) return compareLabels(a[0], b[0]);
    return compareLabels(a[1], b[1]);
  });

  const d = {};
  target_sentences.forEach((sentence) => {
    if (!d[sentence[0]]) d[sentence[0]] = [];
    d[sentence[0]].push(sentence);
  });

  const lists = Array.from({ length: labels.length }, () => []);
  let offset = 0;

  // Sorted items, so the lists are deterministic.
  const sortedItemKeys = Object.keys(d).sort(compareLabels);

  sortedItemKeys.forEach((key) => {
    const itemRows = d[key];
    itemRows.forEach((_, index) => {
      lists[index].push(itemRows[(index + offset) % itemRows.length]);
    });
    offset += 1;
  });

  const result = {};
  labels.forEach((label, index) => {
    result[label] = lists[index];
  });

  return result;
}

/**
 * Get the next list in rotation from the server (random list if unavailable).
 * Returns { list_name, list_index, n_lists, assignment, stimuli }.
 */
// Developer mode (devmode.js): no server call, so the rotation is not counted.
function assignedLatinSquareList(target_sentences, dev = null) {
  const lists = latinSquareLists(target_sentences);
  // Sort explicitly; Object.keys() order is unreliable for numeric labels.
  const keys = Object.keys(lists).sort(compareLabels);

  let index = dev ? devPickList(dev, keys.length) - 1 : null;
  if (!dev) try {
    const request = new XMLHttpRequest();
    // hb=1: this page can send a heartbeat (see startHeartbeat).
    request.open("GET", "/get_list?n=" + keys.length + "&hb=1", false);
    request.send(null);
    if (request.status === 200) {
      const parsed = parseInt(request.responseText, 10);
      if (Number.isInteger(parsed) && parsed >= 0 && parsed < keys.length) {
        index = parsed;
        startHeartbeat(request.getResponseHeader("X-List-Token"));
      }
    }
  } catch (e) {
    // Handled below.
  }

  const assignment = dev
    ? "dev"
    : index === null
      ? "random_fallback"
      : "server_rotation";
  if (index === null) {
    console.warn(
      "List assignment endpoint unavailable; assigning a list at random.",
    );
    index = Math.floor(Math.random() * keys.length);
  }

  return {
    // Name lists by position (L1, L2, ...) so they cannot be confused with Condition labels.
    list_name: "L" + (index + 1),
    list_key: keys[index],
    list_index: index,
    n_lists: keys.length,
    assignment: assignment,
    stimuli: lists[keys[index]],
  };
}

// Heartbeat (hosting servers that send X-List-Token, e.g. exphost): while the
// page is open it tells the server every 30 s that the participant is still
// there, so a participant who closed the page is noticed within minutes and
// their list is given to the next participant.  Without the header nothing
// is sent.  Stopped once the results are saved.
let LIST_TOKEN = null;
let HEARTBEAT = null;

function startHeartbeat(token) {
  if (!token) return;
  LIST_TOKEN = token;
  const ping = () =>
    fetch("/alive?t=" + encodeURIComponent(token), {
      method: "POST",
      cache: "no-store",
      keepalive: true,
    }).catch(() => {});
  ping();
  HEARTBEAT = setInterval(ping, 30000);
}

function stopHeartbeat() {
  if (HEARTBEAT) clearInterval(HEARTBEAT);
  HEARTBEAT = null;
}

// Browser fingerprint (FingerprintJS, loaded in experiment.html), to flag
// participants who take part more than once.  Started at the beginning so it
// never runs during timed trials.  monitoring: false = no request to
// FingerprintJS's servers.  NA (no header) if the script is blocked or slow.
let FINGERPRINT = null;

function startFingerprint() {
  if (typeof FingerprintJS === "undefined") return;
  FINGERPRINT = FingerprintJS.load({ monitoring: false })
    .then((agent) => agent.get())
    .then((result) => result.visitorId)
    .catch(() => null);
}

/** The visitorId, or null (not started, failed, or slower than `ms`). */
function browserFingerprint(ms = 2000) {
  if (!FINGERPRINT) return Promise.resolve(null);
  return Promise.race([
    FINGERPRINT,
    new Promise((resolve) => setTimeout(() => resolve(null), ms)),
  ]);
}

// ---- 3. Comprehension questions ------------------------------------------

/** CorrectAnswer values accepted (case-insensitive). */
const YES_NO_TOKENS = {
  Yes: ["yes", "y", "1", "true", "t", "ja", "j", "نعم"],
  No: ["no", "n", "0", "false", "f", "nein", "لا"],
};

/** CorrectAnswer cell -> "Yes"/"No"; null if empty or unreadable. */
function normalizeYesNo(value) {
  if (value === undefined || value === null) return null;
  const token = String(value).trim().toLowerCase();
  if (token === "") return null;
  if (YES_NO_TOKENS.Yes.includes(token)) return "Yes";
  if (YES_NO_TOKENS.No.includes(token)) return "No";
  return null;
}

/** Report filled-in but unreadable CorrectAnswer cells; returns those rows. */
function validateCorrectAnswers(stim_list) {
  const unreadable = [];
  const orphaned = [];

  stim_list.forEach((stim) => {
    const raw = stim[4];
    const filled =
      raw !== undefined && raw !== null && String(raw).trim() !== "";
    if (!filled) return; // no answer defined: nothing to check

    if (normalizeYesNo(raw) === null) {
      unreadable.push({ item_id: stim[0], condition: stim[1], value: raw });
    }
    // Answer without a question: ignored, but reported.
    if (!stim[3] || String(stim[3]).trim() === "") {
      orphaned.push({ item_id: stim[0], condition: stim[1], value: raw });
    }
  });

  const describe = (rows) =>
    rows
      .map((r) => `  item ${r.item_id} (${r.condition}): "${r.value}"`)
      .join("\n");

  if (unreadable.length > 0) {
    console.warn(
      `Unreadable CorrectAnswer values in the stimulus file — these questions ` +
        `will be recorded as unscored (correct = NA) rather than wrong:\n` +
        describe(unreadable) +
        `\nAccepted: ${YES_NO_TOKENS.Yes.join(", ")} / ${YES_NO_TOKENS.No.join(", ")}.`,
    );
  }

  if (orphaned.length > 0) {
    console.warn(
      `CorrectAnswer given but QuestionText empty — these rows get the generic ` +
        `question, which has no right answer, so the answer is ignored and the ` +
        `trial is left unscored:\n` +
        describe(orphaned),
    );
  }

  return { unreadable: unreadable, orphaned: orphaned };
}

/**
 * Which trials get a comprehension question: the same number per condition,
 * random items.  The achieved rate is rounded per condition and logged.
 * Returns one boolean per row of stim_list.
 */
function assignQuestionTrials(stim_list, probability, options) {
  const opts = options || {};
  const condition_index = opts.condition_index ?? 1;

  const requested = Number(probability);
  if (!Number.isFinite(requested)) {
    throw new Error(
      `Question probability must be a number, got: ${probability}`,
    );
  }
  const p = Math.min(1, Math.max(0, requested));

  const flags = new Array(stim_list.length).fill(false);
  if (stim_list.length === 0 || p === 0) return flags;
  if (p === 1) return flags.fill(true);

  const by_condition = new Map();
  stim_list.forEach((stim, index) => {
    const key = String(stim[condition_index]);
    if (!by_condition.has(key)) by_condition.set(key, []);
    by_condition.get(key).push(index);
  });

  by_condition.forEach((indices) => {
    const k = Math.round(p * indices.length);
    // Fisher-Yates shuffle on a copy.
    const shuffled = indices.slice();
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    shuffled.slice(0, k).forEach((index) => {
      flags[index] = true;
    });
  });

  const n_asked = flags.filter(Boolean).length;
  const realised = n_asked / flags.length;
  if (Math.abs(realised - p) > 0.005) {
    console.info(
      `Comprehension questions: requested ${p}, realised ${realised.toFixed(3)} ` +
        `(${n_asked}/${flags.length}). The count per condition has to be a whole ` +
        `number, so the rate is quantised by the number of items per condition.`,
    );
  }

  return flags;
}

// ---- 4. Device and reading display ---------------------------------------

/**
 * "mobile" if the primary pointer is a finger (`pointer: coarse`), else
 * "desktop".  Touchscreen laptops count as desktop; the touch-point test
 * catches iPads that report themselves as Macs.
 */
function detectDevice() {
  const coarse =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(pointer: coarse)").matches;
  const ipad_as_mac =
    /Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1;
  return coarse || ipad_as_mac ? "mobile" : "desktop";
}

// Regions: "the man who {I saw} left" -> the · man · who · I saw · left.
// A region is shown and timed as one unit and never split across lines.

/** Split a sentence into reading units; punctuation touching a region joins it. */
function splitRegions(sentence) {
  const text = String(sentence).trim();
  const words = (part) => part.split(/\s+/).filter(Boolean);
  if (!/\{[^{}]*\}/.test(text)) return words(text);

  // Alternates: outside, inside, outside, ...
  const parts = text.split(/\{([^{}]*)\}/);
  const units = [];
  let attach_next = "";
  parts.forEach((part, index) => {
    if (index % 2 === 1) {
      const inner = part.trim().replace(/\s+/g, " ");
      if (inner) units.push(attach_next + inner);
      attach_next = "";
      return;
    }
    let outside = part;
    // Text glued to the end of the previous region (no space after "}").
    if (index > 0 && units.length && outside && !/^\s/.test(outside)) {
      const glued = outside.match(/^\S+/)[0];
      units[units.length - 1] += glued;
      outside = outside.slice(glued.length);
    }
    // Text glued to the start of the next region (no space before "{").
    if (index < parts.length - 1 && outside && !/\s$/.test(outside)) {
      const glued = outside.match(/\S+$/)[0];
      attach_next = glued;
      outside = outside.slice(0, -glued.length);
    }
    units.push(...words(outside));
  });
  return units;
}

/** Warn about unpaired or nested braces. */
function validateRegions(stim_rows) {
  const bad = stim_rows.filter((stim) => {
    const text = String(stim[2]);
    const left_over = text.replace(/\{[^{}]*\}/g, "");
    return /[{}]/.test(left_over);
  });
  if (bad.length > 0) {
    console.warn(
      `Regions: unmatched { or } in ${bad.length} sentence(s); the brace will ` +
        `be shown on screen. Items: ` +
        bad.map((stim) => `${stim[0]}/${stim[1]}`).join(", "),
    );
  }
}

/** Stop the response keys from scrolling the page (not inside form fields). */
function preventScrollKeys(keys) {
  const blocked = (
    keys || [" ", "PageUp", "PageDown", "ArrowUp", "ArrowDown", "Home", "End"]
  ).map((key) => key.toLowerCase());

  document.addEventListener(
    "keydown",
    (event) => {
      const target = event.target;
      const tag = (target && target.tagName) || "";
      if (
        tag === "INPUT" ||
        tag === "TEXTAREA" ||
        tag === "SELECT" ||
        (target && target.isContentEditable)
      ) {
        return;
      }
      if (blocked.includes(event.key.toLowerCase())) {
        event.preventDefault();
      }
    },
    { capture: true },
  );
}

// Markdown to HTML (showdown):
function md(markdown) {
  var converter = new showdown.Converter();
  return converter.makeHtml(markdown);
}

// plugin-survey answers in a fixed order: one entry per question name
// (skipped ones as null), info boxes (type "html") left out.  Keeps the
// columns of survey.csv the same for every participant.
function surveyAnswers(survey_json, response) {
  const answers = {};
  for (const element of survey_json.elements) {
    if (element.type === "html") continue;
    answers[element.name] = response[element.name] ?? null;
  }
  return answers;
}

// ---- 5. Saving the results -----------------------------------------------

/**
 * POST the trials, then the survey (if any), and show the closing screen only
 * after the server confirms.  On failure: keep the window open, offer a retry
 * that re-sends only what failed.
 * Options: { title, message, error_title, error_message, survey }
 */
async function saveData(data, options) {
  const opts = options || {};
  const target = document.getElementById("jspsych-content");

  const render = (html) => {
    if (target) target.innerHTML = html;
  };

  const showSuccess = () =>
    render(`
    <div class="end-screen">
      <h1>${opts.title || "Thank you for taking part!"}</h1>
      ${opts.message || "<p>Your responses have been saved. You may now close this browser window.</p>"}
    </div>
  `);

  const showFailure = (detail, retry) => {
    render(`
      <div class="end-screen end-screen-error">
        <h1>${opts.error_title || "Your data has not been saved yet"}</h1>
        ${
          opts.error_message ||
          `<p><strong>Please do not close this window.</strong> The connection to the
           server failed, so your responses have not been recorded. Press the button
           below to try again.</p>`
        }
        <p class="end-screen-detail">${detail}</p>
        <button type="button" id="retry-save" class="jspsych-btn">Try again</button>
      </div>
    `);
    const button = document.getElementById("retry-save");
    if (button) {
      button.addEventListener("click", () => {
        button.disabled = true;
        button.textContent = "Sending…";
        retry();
      });
    }
  };

  // One POST.  Returns null on success, or a human-readable reason.
  const post = async (body, kind) => {
    try {
      // t: which list assignment these results complete (heartbeat servers).
      const token = LIST_TOKEN ? "&t=" + encodeURIComponent(LIST_TOKEN) : "";
      // UTF-8 on both ends keeps non-Latin answers intact.
      const headers = { "Content-Type": "text/csv; charset=utf-8" };
      // Survey only: the browser fingerprint, as a header (never in the data
      // or the URL); the server stores only a keyed hash of it.
      if (kind === "survey") {
        const fingerprint = await browserFingerprint();
        if (fingerprint) headers["X-Fingerprint"] = fingerprint;
      }
      const response = await fetch("/store?kind=" + encodeURIComponent(kind) + token, {
        method: "POST",
        cache: "no-cache",
        headers: headers,
        body: body,
      });
      // fetch does not reject on HTTP errors; check the status.
      if (!response.ok) {
        return `Server responded ${response.status} ${response.statusText}.`;
      }
      await response.text();
      return null;
    } catch (error) {
      return String(error && error.message ? error.message : error);
    }
  };

  // So a retry does not send the trials twice.
  let trials_done = false;

  const attempt = async () => {
    if (!trials_done) {
      const failed = await post(data, "results");
      if (failed) {
        showFailure(failed, attempt);
        return false;
      }
      trials_done = true;
    }

    if (opts.survey) {
      const failed = await post(opts.survey, "survey");
      if (failed) {
        showFailure(failed, attempt);
        return false;
      }
    }

    stopHeartbeat();
    showSuccess();
    return true;
  };

  return attempt();
}

// ---- 6. Small utilities: timestamps, time zone, CSV ----------------------

// Times are stored in UTC and also as local time with offset
// (2026-09-09T14:48:57.850+02:00) plus the IANA zone name.  Both come from
// the participant's own device settings.
function localTimestamp(d) {
  const offset_min = -d.getTimezoneOffset(); // minutes east of UTC
  const sign = offset_min >= 0 ? "+" : "-";
  const pad = (n) => String(Math.floor(Math.abs(n))).padStart(2, "0");
  return (
    d.getFullYear() +
    "-" +
    pad(d.getMonth() + 1) +
    "-" +
    pad(d.getDate()) +
    "T" +
    pad(d.getHours()) +
    ":" +
    pad(d.getMinutes()) +
    ":" +
    pad(d.getSeconds()) +
    "." +
    String(d.getMilliseconds()).padStart(3, "0") +
    sign +
    pad(offset_min / 60) +
    ":" +
    pad(offset_min % 60)
  );
}

// e.g. "Europe/Berlin"; guarded in case Intl is missing.
function participantTimeZone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "NA";
  } catch (e) {
    return "NA";
  }
}

// Header + one CSV row from an object (strings quoted, numbers bare).
/**
 * Renumber trial_index 1, 2, 3, ... over the saved trials only (jsPsych counts
 * every screen, so the raw numbers have gaps).  Rows of the same trial (e.g.
 * the words of one sentence) keep one shared number.
 */
function renumberTrials(rows) {
  const number = new Map();
  rows.forEach((row) => {
    if (!number.has(row.trial_index)) number.set(row.trial_index, number.size + 1);
    row.trial_index = number.get(row.trial_index);
  });
  return rows;
}

function csvFrom(rows) {
  const headers = Object.keys(rows[0]);
  const line = (row) =>
    headers
      .map((h) => {
        const val = row[h];
        return typeof val === "string" ? `"${val.replace(/"/g, '""')}"` : val;
      })
      .join(",");
  return [headers.join(","), ...rows.map(line)].join("\n");
}

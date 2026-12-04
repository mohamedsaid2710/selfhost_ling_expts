// Functions for loading and parsing stimulus files (.tsv or .csv):

function fetchURLContentSync(url, optional = false) {
  var request = new XMLHttpRequest();
  request.open("GET", url, false); // Set the third parameter to false for a synchronous request
  request.send(null); // Sending the request

  if (request.status === 200) {
    return request.responseText;
  } else if (optional && request.status === 404) {
    return null;
  } else {
    throw new Error("Request failed: " + request.statusText);
  }
}

// Extensions tried, in order, when a stimulus file is named without one.
const STIMULUS_EXTENSIONS = [".tsv", ".csv"];

// Split delimited text into rows of cells (RFC 4180 quoting).  Unquoted
// cells are trimmed.
function parseDelimitedRows(content, delimiter) {
  // Strip a BOM (Excel writes one) and normalise line endings to \n.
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

  // Drop empty rows (trailing newline, blank lines).
  return rows.filter((cells) => cells.some((c) => c !== ""));
}

// Tab in the first non-empty line = tab-separated, otherwise comma.
function sniffDelimiter(content) {
  const first = String(content)
    .replace(/^﻿/, "")
    .split(/\r\n?|\n/)
    .find((line) => line.trim() !== "");
  return first !== undefined &&
    first.indexOf("\t") === -1 &&
    first.indexOf(",") !== -1
    ? ","
    : "\t";
}

// Columns: ItemID, List, Sentence (required); QuestionText, Condition
// (optional, Condition needs a header).  Header names are matched loosely
// ("Item ID" = "item_id").  Without a header: ItemID, List, Sentence,
// QuestionText.  Fillers (List 0 or the filler file) need no List column.
const STIMULUS_COLUMN_ALIASES = {
  item_id: [
    "itemid",
    "item",
    "itemno",
    "itemnumber",
    "items",
    "id",
    "nr",
    "nummer",
    "itemnr",
    "itemnummer",
    "رقم",
    "رقمالجملة",
    "المعرف",
  ],
  list: [
    "list",
    "lists",
    "liste",
    "listen",
    "version",
    "versions",
    "قائمة",
    "القائمة",
    "نسخة",
  ],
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
  ],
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
};

// Remove separators/punctuation only, so non-Latin letters survive.
function normalizeColumnName(name) {
  return String(name)
    .toLowerCase()
    .replace(/[\s_\-.()\[\]{}:;,#"']/g, "");
}

// The first row is a header only if it names all required columns:
// ItemID, List and Sentence, or for a filler file ItemID and Sentence.
// Returns {field: column index} or null.
function detectHeader(cells, filler = false) {
  const found = {};
  cells.forEach((cell, i) => {
    const name = normalizeColumnName(cell);
    for (const [field, aliases] of Object.entries(STIMULUS_COLUMN_ALIASES)) {
      if (found[field] === undefined && aliases.includes(name))
        found[field] = i;
    }
  });
  if (
    found.item_id === undefined ||
    found.sentence === undefined ||
    (!filler && found.list === undefined)
  ) {
    return null;
  }
  return found;
}

// Headerless filler file in the older layout (same short word in column 2).
function hasFillerListColumn(rows) {
  return (
    rows.length > 0 &&
    rows.every(
      (r) =>
        r.length >= 3 &&
        r[1] === rows[0][1] &&
        !/\s/.test(r[1]) &&
        r[1].length <= 20 &&
        String(r[2] ?? "").trim() !== "",
    )
  );
}

// Numeric item IDs ("01") become numbers; others stay strings.
function parseItemId(raw) {
  const s = String(raw ?? "").trim();
  return /^-?\d+$/.test(s) ? parseInt(s, 10) : s;
}

// Load name.tsv or name.csv.  Returns rows of [item, list, sentence,
// question, condition].  Options: optional (missing file -> []), filler.
function loadStimuli(name, { optional = false, filler = false } = {}) {
  const has_extension = STIMULUS_EXTENSIONS.some((ext) =>
    name.toLowerCase().endsWith(ext),
  );
  const candidates = has_extension
    ? [name]
    : STIMULUS_EXTENSIONS.map((ext) => name + ext);

  let content = null;
  let source = null;
  for (const candidate of candidates) {
    content = fetchURLContentSync(candidate, true);
    if (content !== null) {
      source = candidate;
      break;
    }
  }
  if (content === null) {
    if (optional) return [];
    throw new Error(`Could not load ${name}: tried ${candidates.join(", ")}.`);
  }

  const delimiter = sniffDelimiter(content);
  const rows = parseDelimitedRows(content, delimiter);
  const header = rows.length > 0 ? detectHeader(rows[0], filler) : null;
  const body = header ? rows.slice(1) : rows;
  const positions =
    header ||
    (filler && !hasFillerListColumn(body)
      ? { item_id: 0, sentence: 1, question: 2 }
      : { item_id: 0, list: 1, sentence: 2, question: 3 });
  const cell = (cells, field) => {
    const i = positions[field];
    const value = i === undefined ? undefined : cells[i];
    return value === undefined || String(value).trim() === ""
      ? undefined
      : String(value).trim();
  };

  // Rows missing a required value are reported, not used.
  const bad = [];
  const stimuli = [];
  body.forEach((cells, n) => {
    const item = cell(cells, "item_id");
    const list = filler ? "0" : cell(cells, "list");
    const sentence = cell(cells, "sentence");
    if (item === undefined || list === undefined || sentence === undefined) {
      bad.push(
        `row ${n + (header ? 2 : 1)}: ${JSON.stringify(cells.slice(0, 3))}`,
      );
      return;
    }
    stimuli.push([
      parseItemId(item),
      list,
      sentence,
      cell(cells, "question"),
      cell(cells, "condition"),
    ]);
  });
  if (bad.length > 0) {
    throw new Error(
      `${source}: ${bad.length} row(s) without ` +
        (filler ? "ItemID or Sentence" : "ItemID, List or Sentence") +
        ":\n" +
        bad.join("\n"),
    );
  }

  const layout = header
    ? "header row read by name"
    : "no header row (" + Object.keys(positions).join(", ") + ")";
  console.info(
    `${source}: ${stimuli.length} rows, ` +
      `${delimiter === "\t" ? "tab" : "comma"}-separated, ${layout}.`,
  );
  return stimuli;
}

// Functions for preparing Latin square design:

function checkLatinSquare(target_sentences) {
  // Checks that all items have the same number of sentences:
  const countMap = new Map();
  target_sentences.forEach((sentence) => {
    countMap.set(sentence[0], (countMap.get(sentence[0]) || 0) + 1);
  });
  const counts = [...countMap.values()];
  if (new Set(counts).size > 1) {
    throw new Error("All items need to have the same number of sentences.");
  }

  // Checks that all items have the same conditions:
  const conditionsMap = new Map();
  target_sentences.forEach((sentence) => {
    if (!conditionsMap.has(sentence[0])) {
      conditionsMap.set(sentence[0], []);
    }
    conditionsMap.get(sentence[0]).push(sentence[1]);
  });
  const allConditions = [...conditionsMap.values()];
  const firstConditionSet = allConditions[0].sort().join(",");
  if (
    !allConditions.every(
      (conditions) => conditions.sort().join(",") === firstConditionSet,
    )
  ) {
    throw new Error(
      "Latin square design looks unbalanced: every ItemID must have the same set of List labels.",
    );
  }

  // Checks that each List label is present only once per item:
  const [item, conditions] = conditionsMap.entries().next().value;
  if (new Set(conditions).size < conditions.length) {
    throw new Error("At least one List label appears multiple times per item.");
  }

  return [Array.from(conditionsMap.keys()), conditions];
}

function latinSquareLists(target_sentences) {
  const [items, conditions] = checkLatinSquare(target_sentences);
  target_sentences.sort((a, b) => a[1].localeCompare(b[1]));
  target_sentences.sort((a, b) => a[0] - b[0]);

  const d = {};
  target_sentences.forEach((sentence) => {
    if (!d[sentence[0]]) d[sentence[0]] = [];
    d[sentence[0]].push(sentence);
  });

  const lists = Array.from({ length: conditions.length }, () => []);
  let offset = 0;

  Object.keys(d).forEach((key) => {
    const itemConditions = d[key];
    itemConditions.forEach((_, index) => {
      lists[index].push(
        itemConditions[(index + offset) % itemConditions.length],
      );
    });
    offset += 1;
  });

  const result = {};
  conditions.forEach((condition, index) => {
    result[condition] = lists[index];
  });

  return result;
}

// Get the next list in rotation from the server (random if unavailable).
// Returns { list, list_assignment, stimuli }; `list` counts from 1.
function assignedLatinSquareList(target_sentences) {
  const lists = latinSquareLists(target_sentences);
  const keys = Object.keys(lists).sort();

  let index = null;
  try {
    const request = new XMLHttpRequest();
    request.open("GET", "/get_list?n=" + keys.length, false);
    request.send(null);
    const parsed = parseInt(request.responseText, 10);
    if (request.status === 200 && parsed >= 0 && parsed < keys.length) {
      index = parsed;
    }
  } catch (e) {
    // Server unreachable; handled below.
  }

  let list_assignment = "server_rotation";
  if (index === null) {
    console.warn(
      "List assignment route unavailable; assigning a list at random.",
    );
    list_assignment = "random_fallback";
    index = Math.floor(Math.random() * keys.length);
  }

  return { list: index + 1, list_assignment, stimuli: lists[keys[index]] };
}

// Markdown to HTML converter (third-party package showdown):
function md(markdown) {
  var converter = new showdown.Converter();
  return converter.makeHtml(markdown);
}

// Functions for defining the experiment:

// Factory function for comprehensibility judgements with a 5-point
// Likert scale:
function likertPage(s) {
  return {
    type: jsPsychSurveyLikert,
    questions: [
      {
        prompt: s,
        labels: ["Easy", "Somewhat easy", "Neutral", "Somewhat hard", "Hard"],
      },
    ],
    data: { stimulus: s },
  };
}

// Functions for storing the results on the server:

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

// Survey answers as one CSV row: `row` fields, then one column per question
// (pages marked trial_part: "survey").
function surveyRow(jsPsych, row) {
  row = { ...row };
  jsPsych.data
    .get()
    .filter({ trial_part: "survey" })
    .values()
    .forEach((trial) => {
      for (const [question, answer] of Object.entries(trial.response)) {
        row[question] =
          answer === null || answer === undefined ? "" : String(answer);
      }
    });
  const quote = (v) => '"' + String(v).replace(/"/g, '""') + '"';
  return [
    Object.keys(row).map(quote).join(","),
    Object.values(row).map(quote).join(","),
  ].join("\n");
}

// Send the ratings, then the survey.  On failure: retry screen; a retry
// does not send the ratings twice.
async function saveData(trials, survey) {
  const target = document.getElementById("jspsych-content");

  const post = async (body, kind) => {
    try {
      const response = await fetch("/store?kind=" + kind, {
        method: "POST",
        cache: "no-cache",
        headers: { "Content-Type": "text/csv; charset=utf-8" },
        body: body,
      });
      if (!response.ok)
        return `Server responded ${response.status} ${response.statusText}.`;
      return null;
    } catch (error) {
      return String(error && error.message ? error.message : error);
    }
  };

  let trials_done = false;
  const attempt = async () => {
    let failed = null;
    if (!trials_done) {
      failed = await post(trials, "results");
      if (!failed) trials_done = true;
    }
    if (!failed) {
      failed = await post(survey, "survey");
    }
    if (failed) {
      target.innerHTML = `<p><strong>Your data has not been saved yet.  Please do not
        close this window</strong> and press the button to try again.</p>
        <p style="font-size: 0.8em">${failed}</p>
        <button type="button" id="retry-save" class="jspsych-btn">Try again</button>`;
      document.getElementById("retry-save").addEventListener("click", attempt);
      return;
    }
    target.innerHTML =
      "Your data has been recorded.<br>You may now close the browser window.";
  };
  await attempt();
}

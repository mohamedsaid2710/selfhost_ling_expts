// Cloze task: complete a sentence by typing into a box.
// Same structure as the self-paced reading and judgment demos; only the trial
// screen (a text box in the sentence) and the result rows differ.

// =========================================================================
// YOUR STUDY -- everything in this part can be changed.
// =========================================================================

// ---- Settings ------------------------------------------------------------

// Stimulus files, without extension (.tsv or .csv).  Fillers are optional.
const STIMULUS_FILE = "target_sentences";
const FILLER_FILE = "fillers";

// The box goes where the sentence has %%; without %% it goes at the end.
// Shown when Continue is pressed with an empty box.
const BLANK_MESSAGE = "Please type a word into the box.";

// Comprehension questions (yes/no) after some sentences.
// Share of sentences followed by a question (0 = none, 1 = all).
const QUESTION_PROBABILITY = 0;
// The same for the practice sentences.
const PRACTICE_QUESTION_PROBABILITY = 1;
// Question for sentences without their own (false = only QuestionText).
const ALLOW_GLOBAL_QUESTIONS = false;
const GLOBAL_QUESTION_TEXT = "Was this sentence comprehensible?";
// "yesno" = KEY_YES/KEY_NO, scored against CorrectAnswer; "text" = typed, unscored.
const QUESTION_RESPONSE_TYPE = "yesno";
const KEY_YES = "j";
const KEY_NO = "f";

// Devices allowed: "desktop" (keyboard) and/or "mobile" (touch).
const ALLOWED_DEVICES = ["desktop", "mobile"];

// Flag repeat participants with a browser fingerprint (survey.csv: columns
// fingerprint, repeat_participant).  false when the recruiting platform
// (Prolific, MTurk) already prevents repeats; both columns are then NA.
const FINGERPRINT_ENABLED = true;

// ---- Practice sentences --------------------------------------------------
// Shown in this order.  In the results: is_practice = true.
const PRACTICE_ITEMS = [
  { sentence: "The sky is %%. "} ,
  { sentence: "Every morning I brush my %% before breakfast." },
];

// ---- Texts shown on screen -----------------------------------------------

// First page: study information and consent (HTML), with a checkbox.
const CONSENT_HTML = `
  <h2>Welcome to this experiment!</h2>
  <p>This experiment is conducted by XYZ as part of a project at the
  Institute of Linguistics of the University of Stuttgart. The study's
  purpose is to advance our understanding of human language.</p>
  <ul>
    <li><strong>Anonymity:</strong> All data is collected anonymously and
    strictly for academic research purposes.</li>
    <li><strong>Eligibility:</strong> Participation is open to individuals who are
    18 years of age or older.</li>
    <li><strong>Termination:</strong> You can end the experiment at any time.</li>
    <li><strong>Inquiries:</strong> You can contact us at address@e-mail.com.
    We value your feedback and are happy to assist.</li>
  </ul>`;
const CONSENT_CHECKBOX = "I agree to take part in this study.";
const CONSENT_BUTTON = "Start Experiment";

// Filled in from the settings above; nothing to change here.
const HOW_TO_ANSWER_DESKTOP =
  QUESTION_RESPONSE_TYPE === "text"
    ? `Type your answer and press Enter, or click Continue.`
    : `Press **${KEY_YES.toUpperCase()}** for "Yes" and **${KEY_NO.toUpperCase()}** for "No".`;
const HOW_TO_ANSWER_MOBILE =
  QUESTION_RESPONSE_TYPE === "text"
    ? `Type your answer, then tap **Continue**.`
    : `Tap **Yes** or **No**.`;

// Markdown.  Computers (space bar) and phones/tablets (button): change both.
// Shown only if there are questions.
const QUESTIONS_ON =
  QUESTION_PROBABILITY > 0 || PRACTICE_QUESTION_PROBABILITY > 0;

const DESKTOP_TEXTS = {
  instructions: `**Instructions:** You will see incomplete sentences, one at a time.  Type the ONE word that you think fits best into the box, then press Enter or click "Continue".

${QUESTIONS_ON ? "After some sentences you will be asked a question about it. " + HOW_TO_ANSWER_DESKTOP : ""}

We start with a few practice sentences.  Press the space bar to proceed.`,
  break: `The practice is over. We will now start the main experiment.

Press the space bar to begin.`,
  finish: `You're done.  Thank you!

Press the space bar to send us the results.`,
};

const MOBILE_TEXTS = {
  instructions: `**Instructions:** You will see incomplete sentences, one at a time.  Type the ONE word that you think fits best into the box, then tap "Continue".

${QUESTIONS_ON ? "After some sentences you will be asked a question about it. " + HOW_TO_ANSWER_MOBILE : ""}

We start with a few practice sentences.`,
  instructions_button: "Start the practice",
  break: `The practice is over. We will now start the main experiment.`,
  break_button: "Begin",
  finish: `You're done.  Thank you!`,
  finish_button: "Send my results",
};

// Shown after the results are saved.  HTML.
const END_TITLE = "Thank you for taking part!";
const END_MESSAGE = `<p>Your data has been recorded. You may now close the browser window.</p>`;

// Shown on a device not in ALLOWED_DEVICES.  HTML.
const WRONG_DEVICE_TEXT = `
  <h1>Please use a different device</h1>
  <p>This study cannot be done on this device.</p>`;

// ---- Questionnaire (step "survey") ---------------------------------------
// Each question's `name` becomes a column survey_<name> of survey.csv.
const SURVEY_INTRO = `**Almost done:** some quick questions about your language background.`;

// SurveyJS format (plugin-survey): https://surveyjs.io/form-library/documentation
const SURVEY_QUESTIONS = [
  {
    type: "radiogroup",
    name: "fluent",
    title: "Are you fluent in English?",
    choices: ["not fluent", "somewhat fluent", "highly fluent"],
    isRequired: true,
  },
  {
    type: "radiogroup",
    name: "spoken",
    title: "Do you speak English on a daily basis?",
    choices: ["no", "yes"],
    isRequired: true,
  },
  {
    type: "radiogroup",
    name: "reading",
    title: "Do you read English on a daily basis?",
    choices: ["no", "yes"],
    isRequired: true,
  },
  {
    type: "radiogroup",
    name: "writing",
    title: "Do you write English on a daily basis?",
    choices: ["no", "yes"],
    isRequired: true,
  },
  {
    type: "text",
    name: "native",
    title: "What are your native languages?",
    isRequired: true,
  },
  {
    type: "text",
    name: "otherlang",
    title: "What other languages do you speak?",
  },
];

// ---- Order of the experiment ---------------------------------------------
// The steps, in order: move, remove or repeat them (e.g. "survey" first).
// Steps: "consent", "instructions", "practice", "break", "trials", "survey", "finish".
const TIMELINE = [
  "consent",
  "instructions",
  "practice",
  "break",
  "trials",
  "survey",
  "finish",
];

// =========================================================================
// PROGRAM CODE -- no need to edit anything below this line.
// =========================================================================

async function runExperiment() {
  const session = startSession();
  if (FINGERPRINT_ENABLED) startFingerprint(); // runs during the consent screen
  try {
    if (!ALLOWED_DEVICES.includes(session.device)) {
      document.body.innerHTML = `<div class="end-screen">${WRONG_DEVICE_TEXT}</div>`;
      return;
    }

    let study = null;
    const jsPsych = initJsPsych({
      show_progress_bar: true,
      // Developer mode (?dev, devmode.js): show the data, send nothing.
      on_finish: () =>
        DEV ? devFinish(jsPsych) : finishSession(jsPsych, session, study),
    });
    // experiment.html?dev: Sequence panel to jump between pages (devmode.js).
    const DEV = devMode(jsPsych);

    // Stop the space bar from scrolling the page.
    preventScrollKeys([" "]);

    const files = loadStimulusFiles();
    const list = drawParticipantList(
      jsPsych,
      files.target_sentences,
      files.fillers,
      DEV,
    );
    study = {
      ...files,
      ...list,
      practice_stimuli: practiceStimuli(),
      device: session.device,
    };

    const pages = buildTimeline(study);
    jsPsych.run(DEV ? devSequence(pages, DEV) : pages);
  } catch (e) {
    console.error(e);
    document.body.innerHTML = `<div class="load-error">
      <h1>Error loading experiment</h1>
      <p>${e.message}</p>
      <p>Please check the console for more details.</p>
    </div>`;
  }
}

// ---- 1. Session ------------------------------------------------------------

function startSession() {
  const join_date = new Date();
  return {
    participant_id: "P" + Math.random().toString(36).substr(2, 8).toUpperCase(),
    participant_local_start_time: localTimestamp(join_date),
    timezone: participantTimeZone(),
    start_perf: performance.now(),
    device: detectDevice(),
  };
}

// ---- 2. Stimulus files -------------------------------------------------------

function loadStimulusFiles() {
  const all_rows = loadStimuli(STIMULUS_FILE);
  if (!all_rows || all_rows.length === 0) {
    throw new Error(
      `Could not load ${STIMULUS_FILE}(.tsv|.csv) or it is empty.`,
    );
  }

  // Fillers (optional): FILLER_FILE and/or rows with Condition 0.  Not part of the
  // Latin square; everyone sees all of them; list = 0 in the results.
  const target_sentences = all_rows.filter((row) => row[1] !== "0");
  if (target_sentences.length === 0) {
    throw new Error(
      `${STIMULUS_FILE}: no target sentences (every row has Condition 0).`,
    );
  }
  const filler_file = loadStimuli(FILLER_FILE, {
    optional: true,
    filler: true,
  });
  const fillers = [...all_rows.filter((row) => row[1] === "0"), ...filler_file];
  const filler_rows = new Set(fillers);

  // Extra stimulus columns become stim_<name> columns in the results.
  const extra_columns = [
    ...new Set([
      ...(all_rows.extra_columns || []),
      ...(filler_file.extra_columns || []),
    ]),
  ];
  const stimExtras = (trial) => {
    const out = {};
    extra_columns.forEach((name) => {
      out["stim_" + name] =
        (trial.stim_extra && trial.stim_extra[name]) ?? "NA";
    });
    return out;
  };
  return { target_sentences, fillers, filler_rows, stimExtras };
}

// ---- 3. This participant's list ----------------------------------------------

function drawParticipantList(jsPsych, target_sentences, fillers, dev) {
  // The server rotates lists; random list if it is unavailable.
  const assignment = assignedLatinSquareList(target_sentences, dev);
  // Shuffle fillers in with the targets.
  const stimuli = jsPsych.randomization.shuffle([
    ...assignment.stimuli,
    ...fillers,
  ]);
  return { assignment, stimuli };
}

function practiceStimuli() {
  // As stimulus rows: [ItemID, Condition, Sentence, QuestionText, CorrectAnswer].
  return PRACTICE_ITEMS.map((item) => [
    0,
    "practice",
    item.sentence,
    item.question,
    item.answer,
  ]);
}

// ---- 4. The timeline -----------------------------------------------------------

function buildTimeline(study) {
  const device = study.device;
  // A text screen: space bar on computers, a button on phones/tablets.
  const textScreen = (name) =>
    device === "mobile"
      ? {
          type: jsPsychHtmlButtonResponse,
          stimulus: md(MOBILE_TEXTS[name]),
          choices: [MOBILE_TEXTS[name + "_button"]],
        }
      : {
          type: jsPsychHtmlKeyboardResponse,
          stimulus: md(DESKTOP_TEXTS[name]),
          choices: [" "],
        };

  // Consent: the checkbox must be ticked to start.
  const consent = {
    type: jsPsychSurvey,
    survey_json: {
      showQuestionNumbers: "off",
      completeText: CONSENT_BUTTON,
      elements: [
        { type: "html", name: "consent_text", html: CONSENT_HTML },
        {
          type: "checkbox",
          name: "consent",
          titleLocation: "hidden",
          choices: [{ value: "yes", text: CONSENT_CHECKBOX }],
          isRequired: true,
        },
      ],
    },
  };

  // Questionnaire: one page; on_finish finds it by is_survey.
  const survey_json = {
    showQuestionNumbers: "off",
    completeText: "Continue",
    elements: [
      { type: "html", name: "survey_intro", html: md(SURVEY_INTRO) },
      ...SURVEY_QUESTIONS,
    ],
  };
  const survey = {
    type: jsPsychSurvey,
    survey_json: survey_json,
    data: { is_survey: true },
    on_finish: (data) => {
      data.response = surveyAnswers(survey_json, data.response);
    },
  };

  const sentences = (stim_list, is_practice, probability) => {
    const out = [];
    addSentenceTrials(out, stim_list, is_practice, probability, study, device);
    return out;
  };

  // The pages of each step in TIMELINE.
  const steps = {
    consent: () => [consent],
    instructions: () => [textScreen("instructions")],
    practice: () =>
      sentences(study.practice_stimuli, true, PRACTICE_QUESTION_PROBABILITY),
    break: () => [textScreen("break")],
    trials: () => sentences(study.stimuli, false, QUESTION_PROBABILITY),
    survey: () => [survey],
    finish: () => [textScreen("finish")],
  };
  return timelineFromSteps(steps);
}

// TIMELINE (names) -> pages; an unknown name stops with an error.
function timelineFromSteps(steps) {
  const unknown = TIMELINE.filter((name) => !(name in steps));
  if (unknown.length > 0) {
    throw new Error(
      `TIMELINE: unknown step(s) ${unknown.join(", ")}. ` +
        `Steps: ${Object.keys(steps).join(", ")}.`,
    );
  }
  return TIMELINE.flatMap((name) => steps[name]());
}

// Adds fixation + cloze (+ question) per stimulus row to `pages`.
function addSentenceTrials(
  pages,
  stim_list,
  is_practice,
  question_probability,
  study,
  device,
) {
  // Which sentences get a question: drawn once per block, balanced over conditions.
  const ask = assignQuestionTrials(stim_list, question_probability);
  validateCorrectAnswers(stim_list);
  let previous_had_question = null;

  stim_list.forEach((stim, index) => {
    const sentence = stim[2];
    const specific_question = stim[3];
    const correct_answer = normalizeYesNo(stim[4]);

    let question_text = null;
    let question_is_item_specific = false;
    if (specific_question) {
      if (ask[index]) {
        question_text = specific_question;
        question_is_item_specific = true;
      }
    } else if (ALLOW_GLOBAL_QUESTIONS && ask[index]) {
      question_text = GLOBAL_QUESTION_TEXT;
    }

    // Logged on the sentence row and on the question row.
    const item_data = {
      item_id: stim[0],
      condition: stim[1],
      condition_label: stim.condition_label ?? "NA",
      sentence: sentence,
      is_practice: is_practice,
      is_filler: study.filler_rows.has(stim),
      stim_extra: stim.extra,
      question_shown: question_text !== null,
      prev_question_shown: previous_had_question,
    };

    // Fixation (not saved).
    pages.push({
      type: jsPsychHtmlKeyboardResponse,
      stimulus: "<p style='text-align: center'>*</p>",
      choices: "NO_KEYS",
      trial_duration: 500,
      record_data: false,
    });

    // Cloze: the sentence with a text box at %% (or at the end).
    let start = 0;
    let first_key = null;
    pages.push({
      type: jsPsychCloze,
      text: sentence.includes("%%") ? sentence : sentence + " %%",
      allow_blanks: false,
      button_text: "Continue",
      mistake_fn: () => {
        const note = document.getElementById("cloze-blank-note");
        if (note) note.textContent = BLANK_MESSAGE;
      },
      data: { ...item_data, is_cloze: true },
      on_load: () => {
        start = performance.now();
        first_key = null;
        const button = document.getElementById("finish_cloze_button");
        if (!button) return; // simulation without a screen
        button.classList.add("jspsych-btn"); // same look as other buttons
        button.insertAdjacentHTML(
          "afterend",
          '<p id="cloze-blank-note" style="color:#b00"></p>',
        );
        document.querySelectorAll("#jspsych-content input").forEach((input) => {
          input.addEventListener("keydown", (e) => {
            if (first_key === null) first_key = performance.now() - start;
            if (e.key === "Enter") button.click(); // Enter = Continue
          });
        });
      },
      on_finish: (data) => {
        // The plugin records no time: from the screen onset to Continue.
        data.rt = Math.round(performance.now() - start);
        data.first_key_rt = first_key === null ? "NA" : Math.round(first_key);
        data.completion = data.response.join(" | "); // several boxes: joined
      },
    });

    if (question_text) {
      pages.push(
        questionPage(question_text, device, {
          ...item_data,
          correct_response: question_is_item_specific ? correct_answer : null,
        }),
      );
    }
    previous_had_question = question_text !== null;
  });
}

// One comprehension question: typed, buttons (phone) or keys (computer).
function questionPage(question_text, device, item_data) {
  const data = { ...item_data, is_question: true };
  const scored_answer = item_data.correct_response;
  const score = (data, response_text) => {
    data.response = response_text;
    if (scored_answer && response_text !== "NA")
      data.correct = response_text === scored_answer;
  };

  if (QUESTION_RESPONSE_TYPE === "text") {
    return {
      type: jsPsychSurveyText,
      questions: [
        { prompt: `<p>${question_text}</p>`, name: "answer", required: true },
      ],
      button_label: "Continue",
      data: data,
      on_finish: (data) => {
        const typed = (data.response && data.response.answer) ?? "";
        data.response = String(typed).trim() === "" ? "NA" : String(typed);
        data.correct = null; // text answers are not scored
      },
    };
  }
  if (device === "mobile") {
    const answers = ["No", "Yes"];
    return {
      type: jsPsychHtmlButtonResponse,
      stimulus: `<p>${question_text}</p>`,
      choices: answers,
      data: data,
      on_finish: (data) => score(data, answers[data.response] ?? "NA"),
    };
  }
  return {
    type: jsPsychHtmlKeyboardResponse,
    stimulus: `<p>${question_text}</p>
      <p><strong>${KEY_NO.toUpperCase()}</strong> = No &nbsp;&nbsp;&nbsp;
         <strong>${KEY_YES.toUpperCase()}</strong> = Yes</p>`,
    choices: [KEY_NO, KEY_YES],
    data: data,
    on_finish: (data) =>
      score(
        data,
        data.response === KEY_YES
          ? "Yes"
          : data.response === KEY_NO
            ? "No"
            : "NA",
      ),
  };
}

// ---- 5. At the end: results ----------------------------------------------------

async function finishSession(jsPsych, session, study) {
  const end_date = new Date();
  const ended = {
    participant_local_end_time: localTimestamp(end_date),
    total_duration_sec: Math.round(
      (performance.now() - session.start_perf) / 1000,
    ),
  };
  const raw_data = jsPsych.data.get().values();
  const rows = buildResultRows(raw_data, session, study, ended);
  const survey_columns = surveyColumns(raw_data);

  // Questionnaire: one row, linked to the trials by participant_id.
  const survey_row = Object.keys(survey_columns).length
    ? csvFrom([
        {
          participant_id: session.participant_id,
          participant_local_start_time: session.participant_local_start_time,
          timezone: session.timezone,
          device: session.device,
          viewport_width_px: window.innerWidth,
          ...survey_columns,
        },
      ])
    : null;

  await saveData(
    rows.length ? csvFrom(rows) : "No experimental data collected.",
    {
      title: END_TITLE,
      message: END_MESSAGE,
      survey: survey_row,
    },
  );
}

// Session-level comprehension scores (non-practice questions), on every row.
function scoreComprehension(raw_data) {
  const questions = raw_data.filter(
    (t) => t.is_question === true && !t.is_practice,
  );
  const answered = questions.filter((t) => t.response !== "NA");
  const scored = answered.filter(
    (t) => t.correct === true || t.correct === false,
  );
  const n_correct = scored.filter((t) => t.correct === true).length;
  return {
    n_questions_asked: questions.length,
    n_questions_scored: scored.length,
    n_questions_correct: n_correct,
    n_questions_unanswered: questions.length - answered.length,
    // NA, not 0: no scorable question is not the same as none correct.
    accuracy: scored.length
      ? Math.round((1000 * n_correct) / scored.length) / 1000
      : "NA",
  };
}

// The questionnaire answers, one survey_<name> column per question.
function surveyColumns(raw_data) {
  const survey_trial = raw_data.find((trial) => trial.is_survey === true);
  const columns = {};
  if (survey_trial && survey_trial.response) {
    for (const [field, value] of Object.entries(survey_trial.response)) {
      columns["survey_" + field] =
        value === null || value === undefined || String(value).trim() === ""
          ? "NA"
          : value;
    }
  }
  return columns;
}

// One row per cloze sentence and one per question.
function buildResultRows(raw_data, session, study, ended) {
  const { assignment, stimExtras } = study;
  const scores = scoreComprehension(raw_data);
  const rows = [];

  const shared = (trial) => ({
    participant_id: session.participant_id,
    participant_local_start_time: session.participant_local_start_time,
    participant_local_end_time: ended.participant_local_end_time,
    timezone: session.timezone,
    total_duration_sec: ended.total_duration_sec,
    ...scores,
    list: assignment.list_name,
    list_assignment: assignment.assignment,
    trial_index: trial.trial_index,
    item_id: trial.item_id,
    condition: trial.condition,
    condition_label: trial.condition_label,
    is_practice: trial.is_practice,
    is_filler: trial.is_filler,
    question_shown: trial.question_shown,
    prev_question_shown: trial.prev_question_shown ?? "NA",
    sentence: trial.sentence,
  });

  raw_data.forEach((trial) => {
    if (trial.is_cloze) {
      rows.push({
        ...shared(trial),
        type: "CLOZE",
        completion: trial.completion,
        rt: trial.rt,
        first_key_rt: trial.first_key_rt,
        response: "",
        correct: "",
        ...stimExtras(trial),
      });
    } else if (trial.is_question) {
      rows.push({
        ...shared(trial),
        type: "QUESTION",
        completion: "",
        rt: Number.isFinite(trial.rt) ? Math.round(trial.rt) : "NA",
        first_key_rt: "",
        response: trial.response ?? "NA",
        correct:
          trial.correct === true
            ? "true"
            : trial.correct === false
              ? "false"
              : "NA",
        ...stimExtras(trial),
      });
    }
  });
  return rows;
}

// Start once the page is built (the scripts load in <head>).
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", runExperiment);
} else {
  runExperiment();
}

// This experiment loosely replicates Gibson & Thomas (1999).

// =========================================================================
// YOUR STUDY -- everything in this part can be changed.
//
// Computers answer with the keyboard, phones/tablets by tapping (always
// mode 3).  Sentences: stimulus files.  Look (font, size, colours): style.css.
// =========================================================================

// ---- Settings (explained in README.md) -----------------------------------

// Stimulus files, without extension (.tsv or .csv).  Fillers are optional.
const STIMULUS_FILE = "target_sentences";
const FILLER_FILE = "fillers";

// Reading
const SPR_PRESENTATION_MODE = 2; // 1 = moving window, 2 = cumulative,
// 3 = one word at a time, centred.  Phones/tablets always use 3.
const ADVANCE_KEY = " "; // key that shows the next word (" " = space bar)

// Comprehension questions
// Share of sentences followed by a question (0 = none, 1 = all).
const QUESTION_PROBABILITY = 0.33;
// The same for the practice sentences.
const PRACTICE_QUESTION_PROBABILITY = 1;
// Question for sentences without their own (false = none).
const ALLOW_GLOBAL_QUESTIONS = true;
const GLOBAL_QUESTION_TEXT = "Was this sentence comprehensible?";
// "yesno" = KEY_YES/KEY_NO, scored against CorrectAnswer; "text" = typed, unscored.
const QUESTION_RESPONSE_TYPE = "yesno";
const KEY_YES = "j"; // the instructions and on-screen labels
const KEY_NO = "f"; // are generated from these two

// Devices allowed: "desktop" (keyboard) and/or "mobile" (touch).
const ALLOWED_DEVICES = ["desktop", "mobile"];

// Flag repeat participants with a browser fingerprint (survey.csv: columns
// fingerprint, repeat_participant).  false when the recruiting platform
// (Prolific, MTurk) already prevents repeats; both columns are then NA.
const FINGERPRINT_ENABLED = true;

// ---- Practice sentences --------------------------------------------------
// Shown in this order.  In the results: item_id 0, condition "practice".
const PRACTICE_ITEMS = [
  { sentence: "The cat sat on the mat.", question: "Was the cat on the mat?" },
  {
    sentence: "The weather is very nice today.",
    question: "Is it raining today?",
  },
  { sentence: "Apples grow on trees." },
];

// ---- Texts shown on screen -----------------------------------------------
// Markdown.  Keep the ${...} placeholders.  Each screen exists for computers
// (DESKTOP_TEXTS) and phones/tablets (MOBILE_TEXTS): change both.

// Filled in from the settings above; nothing to change here.
const HOW_TO_ANSWER_DESKTOP =
  QUESTION_RESPONSE_TYPE === "text"
    ? `- Type your answer into the box and press Enter, or use the Continue button.`
    : `- To answer "Yes", press **${KEY_YES.toUpperCase()}**.\n- To answer "No", press **${KEY_NO.toUpperCase()}**.`;
const HOW_TO_ANSWER_MOBILE =
  QUESTION_RESPONSE_TYPE === "text"
    ? `- Type your answer into the box, then tap **Continue**.`
    : `- To answer, tap **Yes** or **No**.`;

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

// ---- Computer (keyboard) ----
const DESKTOP_TEXTS = {
  // Task instructions.
  instructions: `**Instructions:**
You will be presented with a text on your screen, one word at a time.
- To move to the next word, press the **space bar**.
- After **some** of the sentences, you will be asked a question about the sentence.
- There is no way to tell in advance which sentences are followed by a question, so please read every one carefully.
${HOW_TO_ANSWER_DESKTOP}
- Try to maintain a steady reading pace that reflects your natural reading speed.

We will start with a few **practice trials**, where a question follows every sentence.

Press the space bar to proceed.`,

  // Between the practice and the main experiment.
  break: `The practice is over. We will now start the main experiment.

Press the space bar to begin.`,

  // Last screen before the results are sent.
  finish: `You're done. Thank you!

Press the space bar to send us the results. Please wait for the confirmation before closing the window.`,
};

// ---- Phone/tablet (tapping); `button` is the button label ----
const MOBILE_TEXTS = {
  instructions: `**Instructions:**
You will be presented with a text on your screen, one word at a time.
- Please hold your phone upright and keep it that way until the end.
- To move to the next word, **tap anywhere on the screen**.
- After **some** of the sentences, you will be asked a question about the sentence.
- There is no way to tell in advance which sentences are followed by a question, so please read every one carefully.
${HOW_TO_ANSWER_MOBILE}
- Try to maintain a steady reading pace that reflects your natural reading speed.

We will start with a few **practice trials**, where a question follows every sentence.`,
  instructions_button: "Start the practice",

  break: `The practice is over. We will now start the main experiment.`,
  break_button: "Begin",

  finish: `You're done. Thank you!

Tap the button below to send us the results. Please wait for the confirmation before closing the window.`,
  finish_button: "Send my results",
};

// Shown after the results are saved.  HTML, not Markdown.
const END_TITLE = "Thank you for taking part!";
const END_MESSAGE = `
  <p>Your responses have been saved. You may now close this browser window.</p>
  <p>If you have any questions about the study, contact us at
     <a href="mailto:address@e-mail.com">address@e-mail.com</a>.</p>`;

// Shown on a device not in ALLOWED_DEVICES.  HTML.
const WRONG_DEVICE_TEXT = `
  <h1>Please use a different device</h1>
  <p>This study cannot be done on this device. Please open the same link on
     a computer with a keyboard.</p>`;

// ---- Questionnaire (step "survey") ---------------------------------------
// Each question's `name` becomes a column survey_<name>.
const SURVEY_INTRO = `**Almost done.** Before we save your responses, please tell us a little about yourself. This helps us describe who took part; it cannot be linked back to you.`;

// Questions in SurveyJS format (plugin-survey): https://surveyjs.io/form-library/documentation
const SURVEY_QUESTIONS = [
  { type: "text", name: "age", title: "Age", inputType: "number", min: 18, max: 120, step: 1, isRequired: true },
  {
    type: "dropdown",
    name: "gender",
    title: "Gender",
    isRequired: true,
    choices: [
      { value: "female", text: "Female" },
      { value: "male", text: "Male" },
      { value: "non-binary", text: "Non-binary" },
      { value: "prefer_not_to_say", text: "Prefer not to say" },
    ],
  },
  { type: "text", name: "native_language", title: "Native language(s)", isRequired: true },
  { type: "text", name: "other_languages", title: "Other languages you speak" },
  {
    type: "dropdown",
    name: "handedness",
    title: "Handedness",
    choices: [
      { value: "right", text: "Right-handed" },
      { value: "left", text: "Left-handed" },
      { value: "ambidextrous", text: "Ambidextrous" },
      { value: "prefer_not_to_say", text: "Prefer not to say" },
    ],
  },
  { type: "comment", name: "comments", title: "Anything you would like to tell us? (optional)", rows: 3 },
];

// ---- Order of the experiment ---------------------------------------------
// The steps, in order: move, remove or repeat them (e.g. "survey" first).
// Steps: "consent", "instructions", "practice", "break", "trials", "survey", "finish".
const TIMELINE = ["consent", "instructions", "practice", "break", "trials", "survey", "finish"];

// =========================================================================
// PROGRAM CODE -- no need to edit anything below this line.
// =========================================================================

async function runExperiment() {
  // Steps: startSession -> loadStimulusFiles -> drawParticipantList ->
  // buildTimeline -> (at the end) finishSession.
  const session = startSession();
  if (FINGERPRINT_ENABLED) startFingerprint(); // runs during the consent screen
  // For style.css: .device-desktop / .device-mobile.
  document.documentElement.classList.add("device-" + session.device);

  try {
    // Checked before drawing a list, so rejected devices use no list slot.
    if (!ALLOWED_DEVICES.includes(session.device)) {
      document.body.innerHTML = `<div class="end-screen">${WRONG_DEVICE_TEXT}</div>`;
      return;
    }

    // Filled in below; only read by on_finish.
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
    preventScrollKeys([ADVANCE_KEY]);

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

    await loadExperimentFont();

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
    // "desktop" or "mobile" (helpers.js).
    device: detectDevice(),
  };
}

// Phones/tablets always use mode 3; computers use SPR_PRESENTATION_MODE.
const MOBILE_PRESENTATION_MODE = 3;

function presentationMode(device) {
  return device === "mobile" ? MOBILE_PRESENTATION_MODE : SPR_PRESENTATION_MODE;
}

// ---- 2. Stimulus files -------------------------------------------------------

function loadStimulusFiles() {
  // loadStimuli() tries .tsv then .csv and detects the delimiter.
  const all_rows = loadStimuli(STIMULUS_FILE);
  if (!all_rows || all_rows.length === 0) {
    throw new Error(
      `Could not load ${STIMULUS_FILE}(.tsv|.csv) or it is empty.`,
    );
  }

  // Fillers (optional): FILLER_FILE and/or rows with Condition 0.  Not part of the
  // Latin square; everyone sees all of them; `list = 0` in the results.
  const target_sentences = all_rows.filter((row) => row[1] !== "0");
  target_sentences.extra_columns = all_rows.extra_columns;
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
  fillers.extra_columns = filler_file.extra_columns;
  // A Set, so fillers stay identifiable after the shuffle.
  const filler_rows = new Set(fillers);
  // Checks {region} braces (e.g. a missing closing brace).
  validateRegions([...target_sentences, ...fillers]);
  // Extra stimulus columns (targets first, then filler-only), in file order.
  const stim_extra_columns = [
    ...(target_sentences.extra_columns || []),
    ...(fillers.extra_columns || []).filter(
      (n) => !(target_sentences.extra_columns || []).includes(n),
    ),
  ];
  // Every extra column on every row; missing values become NA.
  const stimExtras = (trial) => {
    const out = {};
    stim_extra_columns.forEach((name) => {
      out["stim_" + name] =
        (trial.stim_extra && trial.stim_extra[name]) ?? "NA";
    });
    return out;
  };
  if (fillers.length > 0) {
    console.info(
      `${fillers.length} filler sentences loaded (Condition 0); shown to every participant.`,
    );
  }

  return { target_sentences, fillers, filler_rows, stimExtras };
}

// ---- 3. This participant's list ----------------------------------------------

function drawParticipantList(jsPsych, target_sentences, fillers, dev) {
  // The server rotates lists; random list if it is unavailable.
  const assignment = assignedLatinSquareList(target_sentences, dev);
  if (!assignment || !assignment.stimuli) {
    throw new Error("Latin square randomization failed to produce a list.");
  }
  // Shuffle fillers in with the targets.
  const stimuli = jsPsych.randomization.shuffle([
    ...assignment.stimuli,
    ...fillers,
  ]);

  return { assignment, stimuli };
}

function practiceStimuli() {
  // PRACTICE_ITEMS as stimulus rows: [ItemID, Condition, Sentence, QuestionText].
  return PRACTICE_ITEMS.map((item) =>
    item.question === undefined
      ? [0, "practice", item.sentence]
      : [0, "practice", item.sentence, item.question],
  );
}

async function loadExperimentFont() {
  // Load the embedded font before the first trial, so no sentence is laid
  // out in a fallback font.
  if (document.fonts) {
    const family = getComputedStyle(document.documentElement)
      .getPropertyValue("--spr-font-family")
      .trim();
    try {
      await Promise.all(
        ["400", "700", "italic 400"].map((face) =>
          document.fonts.load(`${face} 16px ${family}`),
        ),
      );
    } catch (err) {
      console.warn("Experiment font failed to load:", err);
    }
    if (!document.fonts.check(`16px ${family}`)) {
      console.warn(
        `Experiment font (${family}) is not available; ` +
          `the browser is using a fallback font.`,
      );
    }
  }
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

  // Questionnaire: one page; each question `name` becomes a survey_* column.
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
    // on_finish finds this trial by the flag.
    data: { is_survey: true },
    on_finish: (data) => {
      data.response = surveyAnswers(survey_json, data.response);
    },
  };

  const sentences = (stim_list, is_practice, probability) => {
    const out = [];
    addSentenceTrials(out, stim_list, is_practice, probability, study.filler_rows, device);
    return out;
  };

  // The pages of each step in TIMELINE.
  const steps = {
    consent: () => [consent],
    instructions: () => [textScreen("instructions")],
    practice: () => sentences(study.practice_stimuli, true, PRACTICE_QUESTION_PROBABILITY),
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

// Adds fixation + sentence (+ question) per stimulus row to `pages`.
function addSentenceTrials(
  pages,
  stim_list,
  is_practice,
  question_probability,
  filler_rows,
  device,
) {
  // Which sentences get a question: drawn once per block, balanced over conditions.
  const ask = assignQuestionTrials(stim_list, question_probability);
  // Warn about unreadable CorrectAnswer values.
  validateCorrectAnswers(stim_list);
  // Logged as prev_question_shown.
  let previous_had_question = null;

  stim_list.forEach((stim, index) => {
    const id = stim[0];
    // Column 2: Latin square condition.
    const list_label = stim[1];
    // Optional ConditionLabel column.
    const cond = stim.condition_label ?? "NA";
    const sent = stim[2];
    const specific_question = stim[3]; // Column 4 (optional)
    // Column 5 (optional): expected answer, normalised to "Yes"/"No"; null = unscored.
    const correct_answer = normalizeYesNo(stim[4]);
    // Fillers get list = 0.
    const is_filler = filler_rows.has(stim);

    if (!sent) return;

    // Question text: the item's own question, or the general one if sampled.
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
    const question_shown = question_text !== null;

    // Score only the item's own question, never the general one.
    const scored_answer = question_is_item_specific ? correct_answer : null;

    // Fixation
    pages.push({
      type: jsPsychHtmlKeyboardResponse,
      // Same box as a sentence, so the asterisk is on the sentence's line.
      stimulus:
        '<div class="spr-container"><span class="spr-fixation"></span></div>',
      choices: [],
      trial_duration: 500,
    });

    // Reading
    pages.push({
      type: jsPsychDomSelfPacedReading,
      sentence: sent,
      regions: splitRegions(sent),
      presentation_mode: presentationMode(device),
      // Keys on computers, taps on phones/tablets.
      input: device === "mobile" ? "touch" : "keyboard",
      choices: [ADVANCE_KEY],
      data: {
        item_id: id,
        condition: list_label,
        condition_label: cond,
        is_practice: is_practice,
        is_filler: is_filler,
        stim_extra: stim.extra,
        question_shown: question_shown,
        prev_question_shown: previous_had_question,
      },
    });

    // Question (only if text exists)
    if (question_text) {
      // on_finish finds questions by `is_question`: set it on every question trial.
      const question_data = {
        item_id: id,
        condition: list_label,
        condition_label: cond,
        is_practice: is_practice,
        is_filler: is_filler,
        stim_extra: stim.extra,
        is_question: true,
        question_shown: true,
        prev_question_shown: previous_had_question,
        correct_response: scored_answer,
      };

      if (QUESTION_RESPONSE_TYPE === "text") {
        pages.push({
          type: jsPsychSurveyText,
          questions: [
            {
              prompt: `<p class="spr-question-text">${question_text}</p>`,
              name: "answer",
              // Computer: one-line box, Enter submits.  Phone: growing box.
              rows: device === "mobile" ? 2 : 1,
              columns: device === "mobile" ? 20 : 50,
              required: true,
            },
          ],
          button_label: "Continue",
          data: question_data,
          on_load: () => {
            // Fallback for browsers without CSS `field-sizing`.
            if (device !== "mobile" || CSS.supports("field-sizing", "content"))
              return;
            const box = document.querySelector("#jspsych-content textarea");
            if (!box) return;
            box.addEventListener("input", () => {
              box.style.height = "auto";
              box.style.height = box.scrollHeight + "px";
            });
          },
          on_finish: function (data) {
            // Flatten survey-text's object to the answer string.
            const typed = (data.response && data.response.answer) ?? "";
            // Stored verbatim; trimmed only to test for empty.
            data.response = String(typed).trim() === "" ? "NA" : String(typed);
            // Text answers are never scored.
            data.correct = null;
          },
        });
      } else if (device === "mobile") {
        // Phone/tablet: No left, Yes right (like F and J).
        const answers = ["No", "Yes"];
        pages.push({
          type: jsPsychHtmlButtonResponse,
          stimulus: `
            <div class="comp-question">
              <p class="spr-question-text">${question_text}</p>
            </div>
          `,
          choices: answers,
          button_html: (answer) => `
            <button class="comp-btn comp-btn-${answer.toLowerCase()}">
              <span class="comp-btn-box">${answer}</span>
            </button>`,
          // "flex": layout comes from style.css.
          button_layout: "flex",
          data: question_data,
          on_finish: function (data) {
            // Button index; null (no response) is not "No".
            const response_text = answers[data.response] ?? "NA";
            data.response = response_text;
            if (scored_answer && response_text !== "NA") {
              data.correct = response_text === scored_answer;
            }
          },
        });
      } else {
        pages.push({
          type: jsPsychHtmlKeyboardResponse,
          stimulus: `
            <div class="comp-question">
              <p class="spr-question-text">${question_text}</p>
              <div class="comp-btn-container">
                <div id="btn-no" class="comp-btn comp-btn-no">
                  <div class="comp-btn-box">${KEY_NO.toUpperCase()}</div>
                  <div class="comp-btn-label">No</div>
                </div>
                <div id="btn-yes" class="comp-btn comp-btn-yes">
                  <div class="comp-btn-box">${KEY_YES.toUpperCase()}</div>
                  <div class="comp-btn-label">Yes</div>
                </div>
              </div>
            </div>
          `,
          choices: [KEY_NO, KEY_YES],
          data: question_data,
          on_finish: function (data) {
            // null (no keypress) is not "No".
            let response_text = "NA";
            if (data.response === KEY_YES) response_text = "Yes";
            else if (data.response === KEY_NO) response_text = "No";
            data.response = response_text;

            // Score only if this question has an expected answer.
            if (scored_answer && response_text !== "NA") {
              data.correct = response_text === scored_answer;
            }
          },
        });
      }
    }

    previous_had_question = question_shown;
  });
}

// ---- 5. At the end: results ----------------------------------------------------

// Called by jsPsych once the last screen is done.
async function finishSession(jsPsych, session, study) {
  const end_date = new Date();
  const participant_local_end_time = localTimestamp(end_date);
  const total_duration_sec = Math.round(
    (performance.now() - session.start_perf) / 1000,
  );
  const raw_data = jsPsych.data.get().values();
  const clean_rows = buildResultRows(raw_data, session, study, {
    participant_local_end_time,
    total_duration_sec,
  });
  const survey_columns = surveyColumns(raw_data);
  const { participant_id, participant_local_start_time, timezone } = session;
  // Font size as measured on the page by the plugin.
  const first_reading = raw_data.find(
    (trial) => trial.words && trial.words.length > 0,
  );
  const font_size_px = first_reading ? first_reading.font_size_px : "NA";

  if (clean_rows.length === 0) {
    await saveData("No experimental data collected.", {
      title: END_TITLE,
      message: END_MESSAGE,
    });
    return;
  }

  const csv_content = csvFrom(clean_rows);

  // Questionnaire: one row, linked to the trials by participant_id.
  const survey_row = Object.keys(survey_columns).length
    ? csvFrom([
        {
          participant_id: participant_id,
          participant_local_start_time: participant_local_start_time,
          timezone: timezone,
          // Display context (once per participant).
          device: session.device,
          viewport_width_px: window.innerWidth,
          font_size_px: font_size_px,
          device_pixel_ratio: window.devicePixelRatio,
          ...survey_columns,
        },
      ])
    : null;

  // Trials first: a failed survey POST must not cost the reading times.
  await saveData(csv_content, {
    title: END_TITLE,
    message: END_MESSAGE,
    survey: survey_row,
  });
}

// Session-level comprehension scores, written onto every row.
function scoreComprehension(raw_data) {
  // Accuracy over scorable, non-practice questions; unanswered ones are
  // counted separately, not as errors.
  const is_question_trial = (trial) => trial.is_question === true;

  let n_questions_asked = 0;
  let n_questions_scored = 0;
  let n_questions_correct = 0;
  let n_questions_unanswered = 0;

  raw_data.forEach((trial) => {
    if (!is_question_trial(trial) || trial.is_practice) return;
    n_questions_asked++;
    if (trial.response === "NA") {
      n_questions_unanswered++;
      return;
    }
    if (trial.correct === undefined || trial.correct === null) return;
    n_questions_scored++;
    if (trial.correct) n_questions_correct++;
  });

  // NA, not 0: no scorable question is not the same as none correct.
  const accuracy =
    n_questions_scored > 0
      ? Math.round((1000 * n_questions_correct) / n_questions_scored) / 1000
      : "NA";

  console.info(
    `Comprehension accuracy: ${n_questions_correct}/${n_questions_scored} ` +
      `scored (${accuracy}); ${n_questions_asked} questions asked, ` +
      `${n_questions_unanswered} unanswered.`,
  );

  return {
    n_questions_asked,
    n_questions_scored,
    n_questions_correct,
    n_questions_unanswered,
    accuracy,
  };
}

// The questionnaire answers, one survey_<name> entry per form field.
function surveyColumns(raw_data) {
  // One survey_<name> column per form field, taken from the response itself.
  const survey_trial = raw_data.find((trial) => trial.is_survey === true);
  const survey_columns = {};
  if (survey_trial && survey_trial.response) {
    Object.keys(survey_trial.response).forEach((field) => {
      const value = survey_trial.response[field];
      // Blank optional answers are missing data, not empty strings.
      survey_columns["survey_" + field] =
        value === null || value === undefined || String(value).trim() === ""
          ? "NA"
          : value;
    });
  }
  return survey_columns;
}

// Long format: one row per word and one per comprehension question.
function buildResultRows(raw_data, session, study, ended) {
  const { participant_id, participant_local_start_time, timezone } = session;
  const { participant_local_end_time, total_duration_sec } = ended;
  const { assignment, stimExtras } = study;
  const {
    n_questions_asked,
    n_questions_scored,
    n_questions_correct,
    n_questions_unanswered,
    accuracy,
  } = scoreComprehension(raw_data);

  const clean_rows = [];

  // `??`, not `||`: 0 is a valid value.
  const shared = (trial) => ({
    participant_id: participant_id,
    // Participant's clock, with UTC offset.  server.py adds server_start_time
    // and server_end_time (the server's clock) to every row.
    participant_local_start_time: participant_local_start_time,
    participant_local_end_time: participant_local_end_time,
    timezone: timezone,
    total_duration_sec: total_duration_sec,
    // Session-level accuracy, repeated on every row.
    n_questions_asked: n_questions_asked,
    n_questions_scored: n_questions_scored,
    n_questions_correct: n_questions_correct,
    n_questions_unanswered: n_questions_unanswered,
    accuracy: accuracy,
    // 0 = filler.
    list: assignment.list_name,
    list_assignment: assignment.assignment,
    presentation_mode: presentationMode(session.device),
    trial_index: trial.trial_index,
    item_id: trial.item_id ?? "",
    // Latin square condition (column 2).
    condition: trial.condition ?? "NA",
    // Optional ConditionLabel column; NA if absent.
    condition_label: trial.condition_label ?? "NA",
    is_practice: trial.is_practice ?? false,
    // Probed trials differ per participant; prev_question_shown is NA on a
    // block's first sentence.
    question_probability: trial.is_practice
      ? PRACTICE_QUESTION_PROBABILITY
      : QUESTION_PROBABILITY,
    question_shown: trial.question_shown ?? "NA",
    prev_question_shown: trial.prev_question_shown ?? "NA",
    // 1 = sentence wrapped; check against condition.  NA on question rows.
    line_break: trial.line_break ?? "NA",
  });

  raw_data.forEach((trial) => {
    // Reading trials
    if (trial.words && trial.words.length > 0) {
      const words = trial.words;
      const rts = trial.rt || [];

      words.forEach((word, i) => {
        clean_rows.push({
          ...shared(trial),
          type: "WORD",
          word_pos: i + 1,
          word: word,
          // Screen line of this word (1, 2, ...); see line_break.
          line: trial.lines ? trial.lines[i] : "NA",
          // NA, not 0, for a missing reading time.
          rt: rts[i] ?? "NA",
          response: "",
          correct: "",
          premature_responses: trial.premature_responses ?? 0,
          // Extra stimulus columns last.
          ...stimExtras(trial),
        });
      });
    }
    // Comprehension questions (found by is_question).
    else if (trial.is_question === true) {
      // NA = unscored.
      let is_correct = "NA";
      if (trial.correct !== undefined && trial.correct !== null) {
        is_correct = trial.correct ? "true" : "false";
      }

      clean_rows.push({
        ...shared(trial),
        type: "QUESTION",
        word_pos: "",
        word: "",
        line: "",
        rt: Number.isFinite(trial.rt) ? Math.round(trial.rt) : "NA",
        response: trial.response ?? "NA",
        correct: is_correct,
        premature_responses: "",
        ...stimExtras(trial),
      });
    }
  });

  return clean_rows;
}

// Start once the page is built: the scripts load in <head>, so <body> does
// not exist yet, and an early error could not be shown to the participant.
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", runExperiment);
} else {
  runExperiment();
}

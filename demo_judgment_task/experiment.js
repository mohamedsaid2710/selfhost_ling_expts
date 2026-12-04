// This experiment loosely replicates Gibson & Thomas (1999).

// Stimulus files, without extension (.tsv or .csv).  Fillers are optional.
const STIMULUS_FILE = "target_sentences";
const FILLER_FILE = "fillers";

// Set up jsPsych session:

// At the end: ratings -> data/results_<uuid>.csv, survey -> data/survey.csv,
// linked by participant_id.
const jsPsych = initJsPsych({
  show_progress_bar: true,
  on_finish: async function () {
    const trials = jsPsych.data
      .get()
      .filter({ trial_type: "survey-likert" })
      .csv();
    const survey = surveyRow(jsPsych, {
      participant_id: PARTICIPANT_ID,
      list: ASSIGNMENT.list,
      list_assignment: ASSIGNMENT.list_assignment,
    });
    await saveData(trials, survey);
  },
});

const PARTICIPANT_ID =
  "P" + Math.random().toString(36).substr(2, 8).toUpperCase();
jsPsych.data.addProperties({ participant_id: PARTICIPANT_ID });

// Load stimuli:

// Fillers (optional): the filler file and/or rows with List 0.  Not part of
// the Latin square; list 0 in the results.
const ALL_ROWS = loadStimuli(STIMULUS_FILE);
const TARGET_SENTENCES = ALL_ROWS.filter((row) => row[1] !== "0");
const FILLERS = [
  ...ALL_ROWS.filter((row) => row[1] === "0"),
  ...loadStimuli(FILLER_FILE, { optional: true, filler: true }),
];
if (TARGET_SENTENCES.length === 0) {
  throw new Error(
    `${STIMULUS_FILE}: no target sentences (every row has List 0).`,
  );
}

// The server rotates lists; fillers are shuffled in.

const ASSIGNMENT = assignedLatinSquareList(TARGET_SENTENCES);
// `list` is set per trial below (0 for fillers).
jsPsych.data.addProperties({ list_assignment: ASSIGNMENT.list_assignment });
const STIMULI = jsPsych.randomization.shuffle([
  ...ASSIGNMENT.stimuli,
  ...FILLERS,
]);

// Structure of experiment:

const PAGES = [];

// Welcome and consent:
PAGES.push({
  type: jsPsychExternalHtml,
  url: "consent.html",
  cont_btn: "start_button",
  force_refresh: true,
  execute_script: true,
});

// Brief survey on English exposure:
PAGES.push({
  type: jsPsychHtmlKeyboardResponse,
  choices: [" "],
  stimulus:
    md(`Before we start, some quick questions about your language background.

Press space bar to proceed.`),
});

const LANGUAGE_SURVEY = {
  showQuestionNumbers: "off",
  completeText: "Continue",
  elements: [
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
  ],
};

PAGES.push({
  type: jsPsychSurvey,
  survey_json: LANGUAGE_SURVEY,
  data: { trial_part: "survey" },
  on_finish: (data) => {
    data.response = surveyAnswers(LANGUAGE_SURVEY, data.response);
  },
});

// Ask native languages:
const NATIVE_SURVEY = {
  showQuestionNumbers: "off",
  completeText: "Continue",
  elements: [
    {
      type: "text",
      name: "native",
      title: "What are your native languages?",
      isRequired: true,
    },
    { type: "text", name: "otherlang", title: "What other languages do you speak?" },
  ],
};

PAGES.push({
  type: jsPsychSurvey,
  survey_json: NATIVE_SURVEY,
  data: { trial_part: "survey" },
  on_finish: (data) => {
    data.response = surveyAnswers(NATIVE_SURVEY, data.response);
  },
});

// Instructions for judgment task:
PAGES.push({
  type: jsPsychHtmlKeyboardResponse,
  choices: [" "],
  stimulus:
    md(`**Instructions:** You will see a number of sentences, one at a time, and rate on a 5-point scale how easy or difficult each sentence is to comprehend.  Indicate your choice and then press the "Continue" button to proceed.

Press space bar to proceed.`),
});

// Experimental trials.  Row: [item, list, sentence, question, condition].
for (const [item, list_label, sentence, question, condition] of STIMULI) {
  PAGES.push({
    type: jsPsychSurveyLikert,
    questions: [
      {
        prompt: sentence,
        labels: ["Easy", "Somewhat easy", "Neutral", "Somewhat hard", "Hard"],
      },
    ],
    data: {
      stimulus: sentence,
      condition: condition ?? "NA",
      list: list_label === "0" ? 0 : ASSIGNMENT.list,
    },
  });
}

// Thank-you screen:
PAGES.push({
  type: jsPsychHtmlKeyboardResponse,
  choices: [" "],
  stimulus: md(`You're done.  Thank you!

Press space bar to send us the results.`),
});

// Run experiment:
jsPsych.run(PAGES);

// (setq js-indent-level 2)

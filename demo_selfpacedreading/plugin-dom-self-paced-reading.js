var jsPsychDomSelfPacedReading = (function (jspsych) {
  "use strict";

  const info = {
    name: "dom-self-paced-reading",
    version: "3.1.0",
    parameters: {
      sentence: {
        type: jspsych.ParameterType.STRING,
        default: undefined,
      },
      // Optional units (e.g. multi-word regions), each timed as one word.
      // null = split the sentence at whitespace.
      regions: {
        type: jspsych.ParameterType.STRING,
        array: true,
        default: null,
      },
      presentation_mode: {
        type: jspsych.ParameterType.INT,
        default: 2, // 1: masked, 2: cumulative, 3: centered
      },
      // "keyboard" (keys in `choices`) or "touch" (tap anywhere); never both.
      input: {
        type: jspsych.ParameterType.STRING,
        default: "keyboard",
      },
      // Keys that advance (keyboard only).
      choices: {
        type: jspsych.ParameterType.KEYS,
        default: [" "],
      },
    },
    data: {
      rt: {
        type: jspsych.ParameterType.INT,
        array: true,
      },
      words: {
        type: jspsych.ParameterType.STRING,
        array: true,
      },
      sentence: {
        type: jspsych.ParameterType.STRING,
      },
      presentation_mode: {
        type: jspsych.ParameterType.INT,
      },
      input: {
        type: jspsych.ParameterType.STRING,
      },
      // Rendered font size, read from the page (set in style.css).
      font_size_px: {
        type: jspsych.ParameterType.FLOAT,
      },
      // 1 if the sentence wrapped onto several lines; always 0 in mode 3.
      line_break: {
        type: jspsych.ParameterType.INT,
      },
      // Line of each word on screen (1 = first line); all 1 in mode 3.
      lines: {
        type: jspsych.ParameterType.INT,
        array: true,
      },
      // Presses before the next word was painted (not timed, only counted).
      premature_responses: {
        type: jspsych.ParameterType.INT,
      },
    },
  };

  class DomSelfPacedReadingPlugin {
    constructor(jsPsych) {
      this.jsPsych = jsPsych;
    }

    trial(display_element, trial) {
      if (!trial.sentence) {
        console.error("No sentence provided to SPR plugin.");
        this.jsPsych.finishTrial();
        return;
      }

      const words =
        Array.isArray(trial.regions) && trial.regions.length > 0
          ? trial.regions
          : trial.sentence.trim().split(/\s+/);
      let current_word_index = -1;
      const rts = [];
      let start_time = null;
      let accepting_input = false;
      let premature_responses = 0;
      let keyboard_listener = null;
      let touch_area = null;
      const use_touch = trial.input === "touch";

      // All styling is in style.css; the plugin only sets classes.
      const container = document.createElement("div");
      container.id = "spr-container";
      container.className = `spr-container spr-mode-${trial.presentation_mode}`;
      display_element.appendChild(container);

      // Outer span = underline, inner span = text.  Masking hides only the
      // inner span, so words keep their width and line breaks never move.
      const word_elements = [];
      words.forEach((word, index) => {
        const word_span = document.createElement("span");
        word_span.id = `spr-word-${index}`;
        word_span.className = "spr-word text-after-current-region";
        const text_span = document.createElement("span");
        text_span.className = "spr-word-text";
        text_span.textContent = word;
        word_span.appendChild(text_span);
        container.appendChild(word_span);
        word_elements.push(word_span);

        if (index < words.length - 1) {
          container.appendChild(document.createTextNode(" "));
        }
      });

      // Measure the rendered layout (masking does not change it).
      const font_size = parseFloat(getComputedStyle(container).fontSize);
      // Mode 3 shows one word, so it never wraps.
      const line_break =
        trial.presentation_mode === 3
          ? 0
          : new Set(word_elements.map((span) => span.offsetTop)).size > 1
            ? 1
            : 0;

      // Line of each word: rank of its vertical position.
      const tops = [...new Set(word_elements.map((span) => span.offsetTop))].sort((a, b) => a - b);
      const lines =
        trial.presentation_mode === 3
          ? word_elements.map(() => 1)
          : word_elements.map((span) => tops.indexOf(span.offsetTop) + 1);

      const update_display = () => {
        word_elements.forEach((word_span, index) => {
          if (index < current_word_index) {
            word_span.className = "spr-word text-before-current-region";
          } else if (index === current_word_index) {
            word_span.className = "spr-word text-current-region";
          } else {
            word_span.className = "spr-word text-after-current-region";
          }
        });
      };

      // Start timing (and accept input) after the frame showing the new word
      // is painted: the second requestAnimationFrame callback.
      const arm_input = () => {
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            start_time = performance.now();
            accepting_input = true;
          }),
        );
      };

      const end_trial = () => {
        if (keyboard_listener) {
          this.jsPsych.pluginAPI.cancelKeyboardResponse(keyboard_listener);
        }
        if (touch_area) {
          touch_events.forEach((type) =>
            touch_area.removeEventListener(type, on_touch),
          );
        }
        document.removeEventListener("keydown", suppress_key_defaults, true);

        const trial_data = {
          rt: rts,
          words: words,
          sentence: trial.sentence,
          presentation_mode: trial.presentation_mode,
          input: use_touch ? "touch" : "keyboard",
          font_size_px: font_size,
          line_break: line_break,
          lines: lines,
          premature_responses: premature_responses,
        };
        display_element.innerHTML = "";
        this.jsPsych.finishTrial(trial_data);
      };

      const advance = () => {
        if (!accepting_input) {
          premature_responses++;
          return;
        }
        accepting_input = false;

        // The first press only reveals word 0; later presses time the word shown.
        if (current_word_index >= 0) {
          rts.push(Math.round(performance.now() - start_time));
        }

        current_word_index++;

        if (current_word_index < words.length) {
          update_display();
          arm_input();
        } else {
          end_trial();
        }
      };

      // Stop the response keys from scrolling the page.
      const suppress_key_defaults = (event) => {
        if (!Array.isArray(trial.choices)) return;
        const key = event.key.toLowerCase();
        if (trial.choices.some((choice) => choice.toLowerCase() === key)) {
          event.preventDefault();
        }
      };
      document.addEventListener("keydown", suppress_key_defaults, true);

      // Touch: an invisible full-screen layer takes the taps.  pointerdown,
      // or touchstart/mousedown on old iOS without pointer events.
      const touch_events = window.PointerEvent
        ? ["pointerdown"]
        : ["touchstart", "mousedown"];
      const on_touch = (event) => {
        event.preventDefault(); // no zoom, scroll or text selection
        advance();
      };

      // Initial state: all masked
      update_display();
      arm_input();

      if (use_touch) {
        touch_area = document.createElement("div");
        touch_area.className = "spr-touch-area";
        display_element.appendChild(touch_area);
        touch_events.forEach((type) =>
          touch_area.addEventListener(type, on_touch, { passive: false }),
        );
      } else {
        keyboard_listener = this.jsPsych.pluginAPI.getKeyboardResponse({
          callback_function: advance,
          valid_responses: trial.choices,
          persist: true,
          allow_held_key: false,
        });
      }
    }
  }
  DomSelfPacedReadingPlugin.info = info;

  return DomSelfPacedReadingPlugin;
})(window.jsPsychModule || window.jsPsych);

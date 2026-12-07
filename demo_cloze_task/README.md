## A cloze task in jsPsych

Participants type the word that completes a sentence.  The box goes where the sentence has `%%` (several `%%` = several boxes); without `%%` it goes at the end.  Test with `make start`; for data collection on the server use `make install`.  Stimuli, lists, settings and results work as in the judgment demo (one row per sentence: `completion`, `rt` = onset to Continue, `first_key_rt`).  The items in `target_sentences.tsv` are placeholders.

Developer mode: open `experiment.html?dev` to jump to any page (see `devmode.js`).  Nothing is saved.

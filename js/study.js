(() => {
  const C = window.STUDY_CONFIG;
  const session = {
    schema: 1,
    study_version: C.version,
    session_id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    consent_at: null,
    completed_at: null,
    environment: {
      user_agent: navigator.userAgent,
      screen: [screen.width, screen.height],
      window: [innerWidth, innerHeight],
      pixel_ratio: devicePixelRatio,
    },
    stage: C.stage,
    spotlight: C.spotlight,
    viewing: C.viewing,
    trials: [],
  };
  let backedUp = true;
  const save = () => { backedUp = Store.save(session); };
  const download = () => Store.download(
    `session_${session.session_id}.json`, JSON.stringify(session), "application/json");
  const warnBeforeLeaving = (e) => e.preventDefault();

  // Phones and tablets stop here, before consent. A touchscreen laptop passes because it also has a trackpad.
  // The name check is needed too: some Android phones claim to have a mouse.
  const hasMouse = matchMedia("(any-hover: hover) and (any-pointer: fine)").matches;
  if (!hasMouse || /Android|iPhone|iPod|Mobi/i.test(navigator.userAgent)) {
    const root = document.getElementById("study");
    root.innerHTML = `<div class="page"><h1>Please use a computer</h1>
      <p>This study needs a laptop or desktop computer with a mouse or trackpad. It does not work on phones or tablets.</p>
      <p>To take part, open this address on a computer:</p>
      <p class="address"></p>
      <p>Nothing has been recorded.</p></div>`;
    root.querySelector(".address").textContent = location.host + location.pathname;
    return;
  }

  const jsPsych = initJsPsych({
    display_element: "study",
    on_finish: () => { if (session.completed_at) finish(); },
  });

  // Shown after the last image. Leaving the page stays guarded until the data is safe.
  async function finish() {
    const root = jsPsych.getDisplayElement();
    const show = (html) => { root.innerHTML = `<div class="page">${html}</div>`; };
    if (!C.uploadUrl) {
      show(`<h1>Thank you</h1>
        <p>You have finished. Your data file should have downloaded. Please send it to the researcher.</p>
        ${backedUp ? "" : "<p><strong>The backup copy could not be saved, so please keep the downloaded file.</strong></p>"}
        <button type="button" class="jspsych-btn" id="download">Download again</button>`);
      root.querySelector("#download").addEventListener("click", download);
      download();
      removeEventListener("beforeunload", warnBeforeLeaving);
      return;
    }
    show("<h1>Saving your answers</h1><p>Please keep this page open. This usually takes a few seconds.</p>");
    try {
      await Store.send(session, C.uploadUrl);
      Store.remove(session);
      removeEventListener("beforeunload", warnBeforeLeaving);
      show("<h1>Thank you</h1><p>Your answers have been sent. You can close this page now.</p>");
    } catch {
      show(`<h1>Your answers were not sent</h1>
        <p>Please check your internet connection and try again. If it still fails, download the file and send it to the researcher.</p>
        <button type="button" class="jspsych-btn" id="retry">Try again</button>
        <button type="button" class="jspsych-btn" id="download">Download file</button>`);
      root.querySelector("#retry").addEventListener("click", finish);
      root.querySelector("#download").addEventListener("click", download);
    }
  }

  const page = (html, choices, extra = {}) => ({
    type: jsPsychHtmlButtonResponse, stimulus: `<div class="page">${html}</div>`, choices, ...extra,
  });

  const spotlightTrial = (stimulus, order, label) => {
    const q = stimulus.question;
    let record;
    return [
      {
        type: jsPsychSpotlight, image: stimulus.src, label,
        stage: C.stage, spotlight: C.spotlight, viewing: C.viewing,
        on_finish: (d) => {
          record = {
            stimulus: stimulus.id, type: stimulus.type, order,
            onset: d.onset, duration: d.duration, end_reason: d.end_reason,
            samples: d.samples, events: d.events,
            question: q.text, response: null, response_rt: null,
          };
          session.trials.push(record);
          save();
        },
      },
      {
        type: jsPsychHtmlButtonResponse,
        stimulus: `<h2>${q.text}</h2>`,
        choices: Array.from({ length: C.scale }, (_, i) => String(i + 1)),
        prompt: `<div class="scale-ends"><span>1 = ${q.low}</span><span>${C.scale} = ${q.high}</span></div>`,
        on_finish: (d) => {
          record.response = d.response + 1;
          record.response_rt = Math.round(d.rt);
          save();
        },
      },
    ];
  };

  const order = jsPsych.randomization.shuffle(window.STIMULI);
  const seconds = C.viewing.max / 1000;

  jsPsych.run([
    { type: jsPsychPreload, images: [PRACTICE, ...STIMULI].map((s) => s.src),
      error_message: "Some images could not be loaded. Please tell the researcher." },
    page(`<h1>Image viewing study</h1>
      <p class="draft">Draft text. Replace it with your approved information sheet and consent form before recruiting anyone.</p>
      <p>You will look at a few images and answer one question about each. It takes about five minutes.</p>
      <p>While you look at each image we record your mouse position, your answer, and basic details about your browser and screen. We do not ask for your name or email.</p>
      <p>When you finish, this is sent over the internet to the researcher and stored in their Google Drive.</p>
      <p>Taking part is voluntary. You can stop at any time by closing this page.</p>`,
      ["I agree to take part", "I do not agree"],
      { on_finish: (d) => {
        if (d.response === 1) jsPsych.abortExperiment("<div class='page'><h1>No problem</h1><p>Nothing was recorded. You can close this page.</p></div>");
        else {
          session.consent_at = new Date().toISOString();
          addEventListener("beforeunload", warnBeforeLeaving);
        }
      } }),
    page(`<h2>How it works</h2>
      <p>Each image starts out blurred. The area around your mouse becomes clear, so <strong>move the mouse to look around</strong>.</p>
      <p>The images are news items. For each one, you will judge <strong>how credible</strong> it is.</p>
      <p>Press <kbd>SPACE</kbd> when you have finished looking. Each image closes by itself after ${seconds} seconds.</p>
      <p>Please use a mouse or trackpad, not a touchscreen. First, a practice image.</p>`, ["Continue"]),
    ...spotlightTrial(PRACTICE, 0, "Practice."),
    page("<h2>Practice finished</h2><p>The real images come next.</p>", ["Continue"]),
    ...order.flatMap((s, i) => spotlightTrial(s, i + 1, `Image ${i + 1} of ${order.length}.`)),
    { type: jsPsychHtmlButtonResponse, stimulus: "<h2>That was the last image</h2>", choices: ["Finish"],
      on_finish: () => { session.completed_at = new Date().toISOString(); save(); } },
  ]);
})();

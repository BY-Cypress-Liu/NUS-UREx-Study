// jsPsych plugin: blurred image with a sharp spotlight that follows the mouse.
// Coordinates are stage pixels from the image's top-left corner; times are ms from image onset.
window.jsPsychSpotlight = ((jspsych) => {
  const T = jspsych.ParameterType;
  const info = {
    name: "spotlight",
    version: "0.1.0",
    parameters: {
      image: { type: T.IMAGE, default: undefined },
      stage: { type: T.OBJECT, default: undefined },
      spotlight: { type: T.OBJECT, default: undefined },
      viewing: { type: T.OBJECT, default: undefined },
      label: { type: T.STRING, default: "" },
    },
    data: {
      onset: { type: T.STRING },
      duration: { type: T.FLOAT },
      end_reason: { type: T.STRING },
      samples: { type: T.COMPLEX, array: true },
      events: { type: T.COMPLEX, array: true },
    },
  };

  class SpotlightPlugin {
    constructor(jsPsych) { this.jsPsych = jsPsych; }

    trial(display, trial) {
      const { width, height } = trial.stage;
      const { radius, core, blur } = trial.spotlight;
      display.innerHTML = `
        <div class="spot-trial" style="width:${width}px">
          <div class="spot-stage" style="width:${width}px;height:${height}px;--r:${radius}px;--core:${radius * core}px;--blur:${blur}px">
            <div class="spot-images" hidden>
              <img class="spot-under" alt=""><img class="spot-blur" alt=""><img class="spot-sharp" alt="">
            </div>
            <button type="button" class="jspsych-btn spot-start">Start</button>
          </div>
          <p class="spot-hint"></p>
        </div>`;
      const stage = display.querySelector(".spot-stage");
      const images = display.querySelector(".spot-images");
      const sharp = display.querySelector(".spot-sharp");
      const start = display.querySelector(".spot-start");
      const hint = display.querySelector(".spot-hint");
      const cleanup = new AbortController();
      const on = (target, type, fn) => target.addEventListener(type, fn, { signal: cleanup.signal });

      const samples = [];
      const events = [];
      let onset = null;   // performance.now() when the image appeared
      let onsetIso = null;
      let started = false;
      let last = null;    // latest position, or null while the mouse is outside the image
      let timer = null;

      const since = (stamp) => Math.round(Math.max(0, stamp - onset) * 10) / 10;
      const position = (e) => {
        const box = stage.getBoundingClientRect();
        return [e.clientX - box.left, e.clientY - box.top].map((v) => Math.round(v * 10) / 10);
      };
      const draw = () => {
        sharp.style.opacity = last ? 1 : 0;
        if (last) {
          sharp.style.setProperty("--x", `${last[0]}px`);
          sharp.style.setProperty("--y", `${last[1]}px`);
        }
      };
      // `n` is how many samples came before the event, so order is never ambiguous.
      const log = (type) => {
        if (onset !== null) events.push({ t: since(performance.now()), type, n: samples.length });
      };
      const move = (e) => {
        if (!started || e.pointerType !== "mouse") return;
        last = position(e);
        draw();
        if (onset !== null) samples.push([since(e.timeStamp), ...last]);
      };
      const end = (reason) => {
        const duration = since(performance.now());
        clearTimeout(timer);
        cleanup.abort();
        this.jsPsych.finishTrial({ onset: onsetIso, duration, end_reason: reason, samples, events });
      };

      const checkWindow = () => {
        if (started) return log("resize");
        const fits = window.innerWidth >= width + 20 && window.innerHeight >= height + 60;
        start.disabled = !fits;
        hint.textContent = fits
          ? `${trial.label} Click Start when you are ready.`
          : "Your browser window is too small. Please maximise it, or press F11 for full screen.";
      };
      checkWindow();
      on(window, "resize", checkWindow);

      on(stage, "pointermove", move);
      on(stage, "pointerenter", (e) => {
        if (started && e.pointerType === "mouse") { log("enter"); move(e); }
      });
      on(stage, "pointerleave", (e) => {
        if (started && e.pointerType === "mouse") { log("leave"); last = null; draw(); }
      });
      on(window, "blur", () => log("blur"));
      on(window, "focus", () => log("focus"));
      on(document, "visibilitychange", () => log(document.hidden ? "hidden" : "visible"));
      on(document, "keydown", (e) => {
        if (e.code !== "Space" || !started) return;
        e.preventDefault();
        if (e.repeat || onset === null) return;
        if (performance.now() - onset >= trial.viewing.min) end("space");
        else hint.textContent = "Please look a little longer, then press SPACE again.";
      });

      on(start, "click", async (e) => {
        if (e.detail === 0) return; // needs a real mouse click, so the starting position is known
        started = true;
        last = position(e);
        start.remove();
        hint.textContent = "Move the mouse to explore. Press SPACE when you have finished looking.";
        const all = [...images.querySelectorAll("img")];
        all.forEach((img) => { img.src = trial.image; });
        try {
          await Promise.all(all.map((img) => img.decode()));
        } catch (err) {
          hint.textContent = "This image could not be loaded. Please tell the researcher.";
          console.error("Image failed to load:", trial.image, err);
          return;
        }
        requestAnimationFrame((now) => {
          images.hidden = false;
          stage.classList.add("is-viewing");
          draw();
          onset = now;
          onsetIso = new Date().toISOString();
          if (last) samples.push([0, ...last]);
          timer = setTimeout(() => end("timeout"), trial.viewing.max);
        });
      });
    }
  }
  SpotlightPlugin.info = info;
  return SpotlightPlugin;
})(jsPsychModule);

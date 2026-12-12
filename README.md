# Spotlight study

Open `index.html` in Chrome or Edge to take the study. Open `replay.html` to check recordings.
Nothing needs installing. Taking the study needs a computer with a mouse or trackpad; phones and tablets see a message instead.

## Where things are

| File | Purpose |
|---|---|
| `js/config.js` | Spotlight size, blur, viewing time, upload address |
| `js/stimuli.js` | Image list, region boundaries, questions |
| `images/` | The images (4:3). The four news items are invented placeholders |
| `js/study.js` | Order of pages, consent and instruction text |
| `js/plugin-spotlight.js` | Spotlight and mouse recording |
| `js/store.js` | Local backup, sending and downloading |
| `js/analysis.js` | Dwell time, region shares, heatmap |
| `receiver/` | Google script that receives results, with setup steps |
| `vendor/` | jsPsych 8.5.0 and two official plugins (MIT licence) |

## Data

When a participant finishes, the session is sent to your Google Drive as one JSON file and you get an email.
This needs a one-time setup: see `receiver/SETUP.md`. Until then, the file downloads to the participant's computer.

A backup is kept in the browser's local storage after every image, and deleted once the session is sent.
Only finished sessions are sent. Sessions have a random ID and no participant code.

- `samples`: `[time in ms, x, y]` from the image's top-left corner, in stage pixels (800 x 600)
- `events`: `enter`, `leave`, `blur`, `focus`, `hidden`, `visible`, `resize`.
  `n` is the number of samples recorded before the event.
- `order` 0 is the practice image.

Browsers send nothing while the mouse is still, so a sample lasts until the next sample, until the mouse
leaves the image or the window loses focus, or until the trial ends. The CSV export includes this as `dwell_ms`.

Heatmaps smooth dwell time with a Gaussian whose standard deviation is half the spotlight radius.
Combined heatmaps give every viewing equal weight.

## Adding an image

Put a 4:3 image in `images/`, then add an entry to `js/stimuli.js`. Regions are
`[x, y, width, height]` as fractions of the image.

## Before recruiting anyone

- Get ethics approval, and replace the draft consent text in `js/study.js`.
- Replace the placeholder news items.
- Clear unfinished sessions from shared computers: they stay in the browser's local storage.

// Every setting you are likely to tune during piloting is here.
window.STUDY_CONFIG = {
  version: "0.2.1",
  // Display size in CSS pixels. Keep it fixed for everyone. Stimuli should be 4:3.
  stage: { width: 800, height: 600 },
  // Spotlight: fully sharp out to `core` (0-1) of the radius, then fades to blurred.
  spotlight: { radius: 100, core: 0.4, blur: 18 },
  // Viewing time in milliseconds. SPACE is ignored before `min`; the trial ends itself at `max`.
  viewing: { min: 2000, max: 30000 },
  scale: 7,
  // Where finished sessions are sent. Paste the web app URL from receiver/SETUP.md between the quotes.
  // While this is empty, the data file downloads to the participant's computer instead.
  uploadUrl: "https://script.google.com/macros/s/AKfycbwC8ubMDLsDHio1xtlexPry7rdsHKUmuORyr9PzgGFEVNzTAbw82m1X1Jrq6gXaaIkPZg/exec",
};

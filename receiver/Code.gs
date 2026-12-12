// Google Apps Script that receives finished study sessions.
// It saves each one as a JSON file in your Google Drive and emails you. See SETUP.md.

const FOLDER_NAME = "Spotlight study data";
const EMAIL_ME = true;
const MAX_CHARACTERS = 5000000;

// Run this once from the editor. It asks for permission and creates the folder.
function setup() {
  Logger.log("Sessions will be saved in: " + getFolder().getUrl());
  Logger.log("Alerts will go to: " + Session.getEffectiveUser().getEmail());
}

// Opening the web app URL in a browser shows this, which is a quick way to check it is live.
function doGet() {
  return ContentService.createTextOutput("The study receiver is running.");
}

function doPost(e) {
  try {
    const text = e.postData.contents;
    const session = check(text);
    const name = "session_" + session.session_id + ".json";

    // One at a time, so a retry cannot save the same session twice.
    const lock = LockService.getScriptLock();
    lock.waitLock(20000);
    let file = null;
    try {
      const folder = getFolder();
      if (!folder.getFilesByName(name).hasNext()) {
        file = folder.createFile(name, text, "application/json");
      }
    } finally {
      lock.releaseLock();
    }
    if (file && EMAIL_ME) notify(session, file);
    return reply({ ok: true });
  } catch (err) {
    console.error(err);
    return reply({ ok: false, error: String(err.message || err) });
  }
}

// The web app URL is visible to anyone who reads the page's code, so reject anything unexpected.
function check(text) {
  if (text.length > MAX_CHARACTERS) throw new Error("Session is too large");
  const s = JSON.parse(text);
  if (!s || s.schema !== 1 || !/^[a-z0-9-]{8,40}$/.test(s.session_id)
    || !s.completed_at || !Array.isArray(s.trials) || !s.trials.length) {
    throw new Error("Not a finished session");
  }
  return s;
}

// A failed email must not make the participant's page report a failure: the data is already saved.
function notify(session, file) {
  try {
    MailApp.sendEmail(
      Session.getEffectiveUser().getEmail(),
      "Study session received: " + session.session_id,
      "A participant finished the study (" + session.trials.length + " images, including practice).\n\n"
        + "File: " + file.getUrl() + "\nAll sessions: " + getFolder().getUrl()
    );
  } catch (err) {
    console.error("Email failed: " + err);
  }
}

function getFolder() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty("FOLDER_ID");
  if (id) return DriveApp.getFolderById(id);
  const folder = DriveApp.createFolder(FOLDER_NAME);
  props.setProperty("FOLDER_ID", folder.getId());
  return folder;
}

function reply(result) {
  return ContentService.createTextOutput(JSON.stringify(result)).setMimeType(ContentService.MimeType.JSON);
}

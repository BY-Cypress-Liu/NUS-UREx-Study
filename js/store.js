// Backs up trials in this browser, sends finished sessions to the researcher, and downloads files.
window.Store = (() => {
  const PREFIX = "spotlight-study:";
  return {
    // Returns false if the browser refused to store the backup.
    save(session) {
      try {
        localStorage.setItem(PREFIX + session.session_id, JSON.stringify(session));
        return true;
      } catch (err) {
        console.error("Local backup failed:", err);
        return false;
      }
    },
    remove(session) { localStorage.removeItem(PREFIX + session.session_id); },
    // Resolves only when the receiver confirms the session is stored. Retrying is safe:
    // the receiver ignores a session it already has.
    async send(session, url, attempts = 3) {
      for (let i = 1; ; i++) {
        try {
          // text/plain avoids a CORS preflight request, which Apps Script cannot answer.
          const reply = await fetch(url, {
            method: "POST",
            headers: { "Content-Type": "text/plain;charset=utf-8" },
            body: JSON.stringify(session),
            signal: AbortSignal.timeout(30000),
          });
          const result = await reply.json();
          if (result.ok !== true) throw new Error(result.error || "The receiver refused the session");
          return;
        } catch (err) {
          console.error(`Sending failed (attempt ${i}):`, err);
          if (i >= attempts) throw err;
          await new Promise((done) => setTimeout(done, 2000 * i));
        }
      }
    },
    list() {
      const found = [];
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (!key.startsWith(PREFIX)) continue;
        try { found.push(JSON.parse(localStorage.getItem(key))); } catch (err) { console.error("Unreadable backup:", key, err); }
      }
      return found;
    },
    download(name, text, type) {
      const url = URL.createObjectURL(new Blob([text], { type }));
      const a = Object.assign(document.createElement("a"), { href: url, download: name });
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    },
  };
})();

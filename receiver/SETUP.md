# Receive results automatically

This takes about five minutes and needs a Google account. The names of buttons may differ slightly.

1. Go to https://script.google.com and choose **New project**.
2. Delete what is in the editor, paste in everything from `Code.gs`, and save.
3. Choose `setup` in the function menu at the top and click **Run**. Google asks for permission to use your
   Drive and send email as you. It may warn that the app is unverified, because you wrote it yourself:
   choose **Advanced**, then continue to your project.
4. Click **Deploy > New deployment**, and pick **Web app** as the type. Set:
   - **Execute as:** Me
   - **Who has access:** Anyone (not "Anyone with a Google account")
5. Click **Deploy** and copy the web app URL. It ends in `/exec`.
6. Open that URL in a private window. It should say "The study receiver is running."
7. Paste the URL into `uploadUrl` in `js/config.js`:

   ```js
   uploadUrl: "https://script.google.com/macros/s/.../exec",
   ```

8. Take the study once. You should get an email, and a file in the Drive folder "Spotlight study data".

To view results, download the files from Drive and open them all together in `replay.html`.

## Good to know

- If you change `Code.gs` later, use **Deploy > Manage deployments > Edit > New version**. This keeps the same URL.
- A personal Google account can send a limited number of emails a day. If the limit is reached, sessions are
  still saved to Drive. Set `EMAIL_ME` to `false` to turn emails off.
- If "Anyone" is missing, your organisation has blocked it. Use another account, if your ethics approval allows it.
- Anyone who reads the page's code can find the URL. They can send files to the folder but cannot read it.

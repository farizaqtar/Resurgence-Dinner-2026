# Batch Dinner Camera

A mobile-first camera for events and batch dinners. On the first visit from a browser, guests enter their name and the app creates a Google Drive folder for them. After taking a photo with either camera, guests can review it, retake it, or upload it to their folder. Guests can retry a failed upload from the photo screen.

## Files

- `index.html`, `styles.css`, `app.js` — Mobile camera UI with live viewfinder, front/rear camera flip, native phone camera fallback, first-visit name prompt, and automatic uploads.
- `config.js` — Put your Google Apps Script URL and event title here.
- `google-apps-script/Code.gs` — Free serverless uploader that creates guest folders in Google Drive and saves each guest’s photos there.
- `qr-poster.html` — Printable QR code poster for your dinner tables.

---

## Update the existing deployment

1. Replace the code in your existing Google Apps Script project with the contents of `google-apps-script/Code.gs` and keep your current parent folder setting.
2. In Apps Script, open **Deploy → Manage deployments**, edit the existing web app deployment, select **New version**, and deploy. This keeps the existing `/exec` URL.
3. Redeploy the updated website to its existing Vercel project. The existing QR code will continue to open the same site.
4. On a phone, open the QR link, enter a name, and take a photo. Confirm that the photo appears in that guest’s folder in Google Drive.

Guests who share a name receive separate folders. A returning guest’s name is remembered in the same browser as long as its site data is retained.

## First-time setup

### Step 1: Set up the Google Drive uploader (Google Apps Script)

1. Go to [script.google.com](https://script.google.com) and click **New project**.
2. Replace the default code in `Code.gs` with the contents of `google-apps-script/Code.gs`.
3. *(Optional)* Create a folder in your Google Drive, copy its folder ID from the URL (`https://drive.google.com/drive/folders/<FOLDER_ID>`), and paste it into `FOLDER_ID` in `Code.gs`.
   - If you leave `FOLDER_ID` blank, it automatically creates a folder called **Batch Dinner Photos** in your Drive.
4. Click **Deploy → New deployment**:
   - Click the gear icon → select **Web app**
   - **Execute as:** `Me`
   - **Who has access:** `Anyone`
5. Click **Deploy**, authorize Drive access when prompted, and copy the **Web app URL** (it ends in `/exec`).

### Step 2: Connect the frontend

1. Open `config.js`.
2. Paste your Web app URL into `APPS_SCRIPT_URL`:
   ```js
   APPS_SCRIPT_URL: "https://script.google.com/macros/s/YOUR_SCRIPT_ID/exec",
   ```
3. Customize `EVENT_TITLE` / `EVENT_SUBTITLE` if you'd like.

### Step 3: Host it on HTTPS (required for phone cameras)

Mobile browsers block camera access on plain `http://` links. Host this folder free on any static HTTPS host:

- **Easiest (30 seconds):** Open [app.netlify.com/drop](https://app.netlify.com/drop) and drag-and-drop the `batch-dinner-camera` folder. You'll immediately get an `https://...netlify.app` link.
- **Or:** Deploy to Vercel, Cloudflare Pages, or GitHub Pages.

### Step 4: Print your QR code

1. Open `qr-poster.html` in your browser (or visit `https://your-site.netlify.app/qr-poster.html`).
2. Paste your live `https://` camera link.
3. Click **Print / Save PDF** and place the QR poster on the dinner tables!

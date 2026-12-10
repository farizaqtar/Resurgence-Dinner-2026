# Batch Dinner Camera

A mobile-first disposable camera web app for events and batch dinners. Guests scan a QR code or open a link, snap a photo, preview it (**Retake** or **Upload Photo**), and upload up to **10 photos per person** directly to your Google Drive.

## Files

- `index.html`, `styles.css`, `app.js` — Mobile camera UI with live viewfinder, front/rear camera flip, native phone camera fallback, preview/retake flow, and 10-photo limit tracking.
- `config.js` — Put your Google Apps Script URL and event title here.
- `google-apps-script/Code.gs` — Free serverless uploader that saves photos to your Google Drive and enforces the 10-photo limit per guest ID.
- `qr-poster.html` — Printable QR code poster for your dinner tables.

---

## 5-Minute Setup Guide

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

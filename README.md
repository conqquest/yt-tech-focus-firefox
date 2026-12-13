# TechTube Focus — Firefox & Chromium Extension (Coding & Engineering Only)

A lightweight, 100% local browser extension (supports **Mozilla Firefox / Zen** and **Chromium browsers like Chrome, Brave, Edge, Vivaldi**) that turns YouTube into a **distraction-free tech, coding, computer science, and engineering** platform.

## What It Does

- **Tech & Engineering Feed Filter**: Automatically keeps videos related to programming, software engineering, CS, systems, AI/ML, DevOps, Linux, cybersecurity, and hardware/electrical/mechanical engineering, while hiding gaming, vlogs, drama, music, and off-topic clickbait.
- **No Distractions**:
  - Hides **YouTube Shorts** shelves, sidebar links, and redirects `/shorts/...` URLs to the regular player.
  - Hides **Comments**, **End-Screen Video Walls**, **Playables**, **Breaking News**, **Promos**, and **Notification Badges**.
  - **Zen Mode** option hides the entire Home feed & Watch sidebar (Search + Watch only).
  - **Watch Guard** (optional toggle) pauses off-topic videos and prompts you to return to engineering content.
- **Tech Topic Jump Bar**: Adds quick topic chips at the top of YouTube Home (`Systems & C/C++/Rust`, `Web & JS/TS`, `Python & AI/ML`, `DevOps & Cloud`, `System Design`, `CS & Algorithms`, `Cybersecurity`, `Hardware & Embedded`).
- **Custom Rules**: Add your own allowlisted keywords, allowlisted channels, and blocked keywords from the extension popup.

---

## Project Layout (Single Shared Codebase)

- `src/` & `icons/` — Shared extension code and icons used by both Firefox and Chromium.
- `manifest.json` — Firefox Manifest V2 (with `data_collection_permissions`).
- `manifest.chromium.json` — Chromium Manifest V3 (service worker + `action`).
- `build.sh` — Builds both Firefox and Chromium packages inside `dist/`.

---

## How to Run in Mozilla Firefox (or Zen Browser)

### Option 1: Instant Load via `about:debugging`
1. Open **Firefox** (or **Zen Browser**).
2. Go to `about:debugging#/runtime/this-firefox`.
3. Click **Load Temporary Add-on...**.
4. Select `/home/kalu/Coding/yt-tech-focus-firefox/manifest.json`.
5. Open `https://www.youtube.com` and pin **TechTube Focus** from the Extensions button.

### Option 2: Permanent Install via `.xpi` (Firefox Dev / Nightly / Zen / LibreWolf)
1. Run `./build.sh` (or use the prebuilt file in `dist/techtube-focus.xpi`).
2. In `about:config`, set `xpinstall.signatures.required` to `false`.
3. In `about:addons` -> gear icon -> **Install Add-on From File...** -> select `/home/kalu/Coding/yt-tech-focus-firefox/dist/techtube-focus.xpi`.

### Option 3: Submit to Mozilla Add-ons (AMO)
Upload `/home/kalu/Coding/yt-tech-focus-firefox/dist/techtube-focus.zip`.

---

## How to Run in Chromium Browsers (Chrome / Brave / Edge / Vivaldi / Ecosia)

1. Run `./build.sh` if you edited files in `src/` (already prebuilt in `dist/chromium/`).
2. Open your Chromium browser and go to:
   - Chrome: `chrome://extensions`
   - Brave: `brave://extensions`
   - Edge: `edge://extensions`
3. Enable **Developer mode** (toggle in the top-right corner).
4. Click **Load unpacked**.
5. Select the folder:
   `/home/kalu/Coding/yt-tech-focus-firefox/dist/chromium`
6. Open `https://www.youtube.com` and pin **TechTube Focus** from the puzzle-piece Extensions icon.

> For Chrome Web Store submission, upload `/home/kalu/Coding/yt-tech-focus-firefox/dist/techtube-focus-chromium.zip`.

---

## Rebuild & Run Tests

```bash
cd /home/kalu/Coding/yt-tech-focus-firefox
./build.sh
node --test tests/classifier.test.mjs
npx -y addons-linter@latest dist/techtube-focus.zip
```

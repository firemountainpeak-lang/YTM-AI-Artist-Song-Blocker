New in V1.7

* **New AI database:** Soul Over AI has been retired (it moved to Zoundhub, which has no open data file). The extension now uses the [Spotify AI Blocker community list](https://github.com/CennoxX/spotify-ai-blocker) by CennoxX, about 11,000 AI artists, updated daily. It already includes the Soul Over AI / Zoundhub and loved.music entries.
* **No more extra skips:** each blocked song gets one action. The extension dislikes it, waits for YouTube Music to move on by itself, and only clicks Next if it didn't. The next song is never skipped by accident.
* **Artist blocks work across albums:** the 🚫 Artist button now saves just the artist name, not the whole "Artist • Album • Year" line. Older entries are cleaned up automatically when you update.
* **Allow list:** a new **Allow** tab for real artists who share a name with an AI act.
* **Exact artist matching** for the AI list, including collaborations ("Real Band & AI Artist").
* The AI list is cached locally and refreshed twice a day in the background.
* **Old backups still work:** backups from every earlier version (v1.0 to v1.4) import cleanly. Old "Artist • Album • Year" entries are tidied up, and v1.0's built-in copy of the old AI database is dropped.
* **Japanese, Chinese and Thai keywords** now match inside titles (these languages have no spaces between words).
* **Works with the new YouTube Music player bar** (late 2026 redesign) as well as the old one. The 🚫 buttons now sit next to like/dislike.

New in V1.3

Automated down voting (thumbs down) when an AI song is detected

UI Overhaul

Alphabetical sorting of block lists



# YTM-AI-Artist-Song-Blocker
A chrome extension that automatically blocks AI artists in YouTube Music and allows you to manually block artists, songs and keywords.

# YTM Artist & Song Blocker

[![Manifest V3](https://img.shields.io/badge/Manifest-V3-blue)](https://developer.chrome.com/docs/extensions/mv3/intro/)
[![Privacy First](https://img.shields.io/badge/Privacy-Local%20Storage%20Only-green)](#-privacy-policy)
[![AI list](https://img.shields.io/badge/AI%20list-CennoxX%2Fspotify--ai--blocker-ff4e45)](https://github.com/CennoxX/spotify-ai-blocker)

**The missing "Block" button for YouTube Music.**

**YTM Artist & Song Blocker** restores your sovereignty over your audio environment. It acts as a ruthless digital gatekeeper, monitoring your playback and instantly incinerating any content that matches your personal blacklist. 

Whether you need to silence a specific artist, remove low-effort AI tracks, or filter out annoying "Sped Up" versions, this extension handles it automatically.

---

## 🚫 Key Features

### 1. Integrated Control
Adds discreet **🚫 Artist** and **🚫 Song** buttons directly into the YouTube Music player bar. One click adds the current track to your blacklist without opening any menus.

### 2. Community AI-Artist List
The algorithm is increasingly polluted with "AI slop"—mass-produced, soulless noise designed to game the system. 
* **Automated Shield:** The extension uses the [Spotify AI Blocker](https://github.com/CennoxX/spotify-ai-blocker) community list, which combines community submissions with the Zoundhub (formerly Soul Over AI) and loved.music lists.
* **Auto-Sync:** A background service worker downloads the list on install and refreshes it twice a day. It keeps the last good copy if a download fails.
* **Result:** About 11,000 known AI artists are skipped automatically.
* **False positive?** Some real artists share a name with an AI act. Add them to the **Allow** tab and they will never be skipped as AI.

### 3. Precision Blocking
* **Smart Artist Matching:** Artists are matched by exact name, also inside collaborations. Blocking "Prince" will **not** accidentally block "Princess Nokia."
* **Specific Songs:** Blocks specific tracks by checking both the **Title** and the **Artist**. Covers of the same song by other artists will still play.

### 4. Keyword Filtering
Create custom rules to skip tracks based on title keywords.
* *Examples:* Automatically skip anything containing "Sped Up", "Nightcore", "Commentary", or "Live at".

### 5. Privacy First Architecture
* **Local Storage Only:** Your data belongs to you. All blocklists are stored locally on your device using `chrome.storage.local`.
* **No Tracking:** No external servers, no analytics, no accounts required.

---

## 📦 Installation

### Option A: Chrome Web Store
[YTM AI Artist & Song Blocker](https://chromewebstore.google.com/detail/ytm-ai-artist-song-blocke/agmkdlmiklcgmdkkjccfpdlhcmncfkmo)

### Option B: Developer Mode (Load Unpacked)
1. Download or clone this repository to your local machine.
2. Open Chrome and navigate to `chrome://extensions`.
3. Toggle **Developer mode** in the top right corner.
4. Click **Load unpacked**.
5. Select the folder containing the extension files.

---

## 🛠️ Usage

### Blocking Content
* **From the Player:** Click the `🚫 Artist` or `🚫 Song` buttons injected into the player bar.
* **From the Popup:** Click the extension icon to manually add Keywords, Artists, or specific Songs.

### Managing the AI Blocklist
1. Open the extension popup.
2. Click the **AI DB** tab to see how many AI artists are blocked and when the list was last synced.
3. Click **↻ Reload DB** to force a sync.
4. Use the **Allow** tab for real artists that are wrongly on the AI list.

### Backup & Restore
Use **⬇ Export JSON** and **⬆ Import JSON** to back up or move your keywords, songs, artists and allow list to another computer. The AI list is not included; it downloads automatically.

---

## 🔒 Privacy Policy

**1. Data Collection**
This extension does NOT collect, transmit, store, or sell any user data to external servers.

**2. Data Storage**
All data (blocked artists, songs, and keywords) is stored locally on your device.

**3. Permissions**
* `storage`: Used to save your blocklist and a local copy of the AI-artist list.
* `alarms`: Used to refresh the AI-artist list twice a day.
* `music.youtube.com`: Used to read the current song title/artist.
* `raw.githubusercontent.com/CennoxX/spotify-ai-blocker`: Used strictly to download the public `SpotifyAiArtists.csv` file.

---

## 🤝 Credits
* **AI-artist list:** [Spotify AI Blocker](https://github.com/CennoxX/spotify-ai-blocker) by [CennoxX](https://github.com/CennoxX) (MIT), which includes:
  * [Zoundhub](https://github.com/xoundbyte/zoundhub), formerly [Soul Over AI](https://github.com/xoundbyte/soul-over-ai), by xoundbyte (CC BY 4.0)
  * [loved.music AI Artists](https://github.com/gounetmusic/loved-music-ai-artists) (CC BY 4.0), https://loved.music
  * [Spotify AI Blocklist](https://github.com/eye-wave/spotify-ai-blocklist) (GPL-3.0)
* Earlier versions used Soul Over AI by xoundbyte directly.

/*
 * YTM Ward - Production Engine v1.7
 * - One block action per song: dislike, wait for YouTube Music to move on, click Next only if it didn't
 * - AI artists come from a daily-synced community list (see background.js)
 * - Artists are matched by exact name, keywords as whole words
 */

const LOG = '[YTM Ward]';

let rules = {
    artists: new Set(),   // your blocked artists
    allowed: new Set(),   // artists that are never blocked by the AI list
    ai: new Set(),        // community AI-artist list
    keywords: [],         // [{ term, re }]
    tracks: []            // [{ title, artist, re }]
};

let currentKey = null;   // song currently in the player bar
let keySince = 0;        // when that song first appeared
let handledKey = null;   // song we already acted on
let busy = false;        // a dislike/skip is in progress

// Only act once the player has shown the same song for this long, so a half-updated
// player bar (new title, old artist) can never trigger a block. Measured on the new
// player bar (Dec 2026): title and artist update within 1 ms of each other.
const SETTLE_MS = 300;

console.log(`${LOG} Engine Started. Created by Spirit Flame (spiritflame@tutamail.com)`);

// ---------- page layout ----------
// YouTube Music has two player layouts: the newer "miniplayer" bar (late 2026) and the older player bar.
const SEL = {
    bar: 'ytmusic-miniplayer, ytmusic-player-bar',
    title: ['ytmusic-miniplayer .ytmusicTrackInfoTitle', 'ytmusic-player-bar .title'],
    byline: ['ytmusic-miniplayer .ytmusicTrackInfoBylineItem', 'ytmusic-player-bar .byline'],
    dislike: ['ytmusic-miniplayer dislike-button-view-model button',
              'ytmusic-player-bar #button-shape-dislike button', 'ytmusic-player-bar .dislike button',
              'ytmusic-player-bar .dislike', 'ytmusic-player-bar button[aria-label="Dislike"]'],
    next: ['ytmusic-miniplayer .ytmusicPlayerControlsNextButton button',
           'ytmusic-player-bar .next-button button', 'ytmusic-player-bar .next-button']
};
const first = selectors => {
    for (const s of selectors) { const el = document.querySelector(s); if (el) return el; }
    return null;
};
const all = selectors => {
    for (const s of selectors) { const els = [...document.querySelectorAll(s)]; if (els.length) return els; }
    return [];
};

// ---------- helpers ----------

const norm = s => (s || '').normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim();
const escapeRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const isText = v => typeof v === 'string' && v.trim().length > 0;
const sleep = ms => new Promise(r => setTimeout(r, ms));

// Whole-word match that also works for terms like "(sped up)" and non-Latin text.
// Chinese, Japanese and Thai don't put spaces between words, so there a term matches anywhere.
const NO_SPACES_SCRIPT = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}]/u;
function wordRegex(term) {
    const safe = escapeRe(term.trim());
    if (NO_SPACES_SCRIPT.test(term)) return new RegExp(safe, 'iu');
    return new RegExp(`(?<![\\p{L}\\p{N}])${safe}(?![\\p{L}\\p{N}])`, 'iu');
}

// "Artist • Album • 2024" -> "Artist"
const artistPart = byline => (byline || '').split('•')[0].trim();

function splitArtists(line) {
    return line.split(/\s*,\s*|\s+&\s+|\s+(?:x|×|vs\.?|feat\.?|ft\.?|featuring)\s+/i)
        .map(s => s.trim())
        .filter(Boolean);
}

function waitForElement(selector) {
    return new Promise(resolve => {
        if (document.querySelector(selector)) return resolve(document.querySelector(selector));
        const observer = new MutationObserver(() => {
            if (document.querySelector(selector)) {
                observer.disconnect();
                resolve(document.querySelector(selector));
            }
        });
        observer.observe(document.body, { childList: true, subtree: true });
    });
}

async function waitUntil(condition, timeoutMs) {
    const end = Date.now() + timeoutMs;
    while (Date.now() < end) {
        if (condition()) return true;
        await sleep(100);
    }
    return condition();
}

function simulateClick(element) {
    ['mousedown', 'mouseup', 'click'].forEach(eventType => {
        element.dispatchEvent(new MouseEvent(eventType, { bubbles: true, cancelable: true, view: window }));
    });
}

// ---------- rules ----------

async function loadRules() {
    const d = await chrome.storage.local.get(['blockedArtists', 'blockedKeywords', 'blockedTracks', 'allowedArtists', 'aiArtists']);

    rules.artists = new Set((d.blockedArtists || []).filter(isText).map(a => norm(artistPart(a))).filter(Boolean));
    rules.allowed = new Set((d.allowedArtists || []).filter(isText).map(norm));
    rules.ai = new Set((d.aiArtists || []).filter(isText).map(norm));
    rules.keywords = (d.blockedKeywords || []).filter(isText).map(k => ({ term: k.trim(), re: wordRegex(norm(k)) }));
    rules.tracks = (d.blockedTracks || []).map(t => {
        const title = typeof t === 'string' ? t : (t && t.title);
        if (!isText(title)) return null;
        const artist = (t && typeof t === 'object' && isText(t.artist) && t.artist !== 'Manual Entry') ? norm(artistPart(t.artist)) : null;
        // Songs typed in by hand match as whole words in the title; songs blocked from the player match exactly
        return { title: norm(title), artist, re: artist ? null : wordRegex(norm(title)) };
    }).filter(Boolean);

    console.log(`${LOG} Rules loaded: ${rules.artists.size} artists, ${rules.keywords.length} keywords, ${rules.tracks.length} songs, ${rules.ai.size} AI artists, ${rules.allowed.size} allowed.`);
}

// ---------- player ----------

function getSongInfo() {
    const titleEl = first(SEL.title);
    const bylineEls = all(SEL.byline);
    if (!titleEl || !bylineEls.length) return null;

    const title = titleEl.textContent.trim();
    const bylineText = bylineEls.map(e => e.textContent.trim()).filter(Boolean).join(' • ');
    const artistLine = artistPart(bylineText);
    if (!title || !artistLine) return null;

    // Artist links in the byline give exact names; fall back to splitting the text
    const linked = bylineEls.flatMap(e => [...e.querySelectorAll('a')])
        .map(a => a.textContent.trim())
        .filter(name => name && artistLine.includes(name)); // skip album/view-count links
    const individual = linked.length ? linked : splitArtists(artistLine);
    const artists = [...new Set([artistLine, ...individual])].filter(Boolean);

    return { title, artistLine, artists, mainArtist: individual[0] || artistLine };
}

const songKey = song => song ? `${norm(song.title)}|${norm(song.artistLine)}` : null;
const currentSongKey = () => songKey(getSongInfo());

function findMatch(song) {
    const names = song.artists.map(norm);
    const title = norm(song.title);
    const text = norm(`${song.artistLine} ${song.title}`);

    const artist = names.find(n => rules.artists.has(n));
    if (artist) return `blocked artist "${artist}"`;

    const track = rules.tracks.find(t =>
        t.re ? t.re.test(title) : (t.title === title && names.includes(t.artist)));
    if (track) return `blocked song "${track.title}"`;

    const keyword = rules.keywords.find(k => k.re.test(text));
    if (keyword) return `keyword "${keyword.term}"`;

    if (!names.some(n => rules.allowed.has(n))) {
        const ai = names.find(n => rules.ai.has(n));
        if (ai) return `AI artist "${ai}"`;
    }
    return null;
}

function findDislikeButton() {
    return first(SEL.dislike);
}

function isDisliked(btn) {
    const renderer = document.querySelector('ytmusic-player-bar ytmusic-like-button-renderer');
    return btn.getAttribute('aria-pressed') === 'true' ||
        !!btn.closest('.dislike[aria-pressed="true"]') ||
        !!(renderer && renderer.getAttribute('like-status') === 'DISLIKE');
}

function clickNext() {
    const next = first(SEL.next);
    if (next) simulateClick(next);
    return !!next;
}

// Dislike the song, then make sure we move on exactly once.
async function dislikeAndSkip(key) {
    const moved = () => currentSongKey() !== key;

    const dislike = findDislikeButton();
    if (dislike && !isDisliked(dislike)) simulateClick(dislike);

    // YouTube Music usually skips a disliked song by itself
    if (await waitUntil(moved, 2500)) return;

    clickNext();
    if (await waitUntil(moved, 3000)) return;

    // Last resort, and only while the blocked song is still the one playing
    const video = document.querySelector('video');
    if (video && !moved() && isFinite(video.duration)) video.currentTime = video.duration;
}

async function checkCurrentSong() {
    if (busy) return;
    const song = getSongInfo();
    if (!song) return;

    const key = songKey(song);
    if (key !== currentKey) {
        currentKey = key;
        keySince = Date.now();
        handledKey = null; // a new song starts with a clean slate
    }
    if (handledKey === key) return;
    const waited = Date.now() - keySince;
    if (waited < SETTLE_MS) {
        clearTimeout(checkTimer);
        checkTimer = setTimeout(checkCurrentSong, SETTLE_MS - waited + 20);
        return;
    }

    const reason = findMatch(song);
    if (!reason) return;

    handledKey = key;
    busy = true;
    console.log(`${LOG} 🛑 BLOCKED "${song.artistLine} - ${song.title}" (${reason})`);
    try {
        await dislikeAndSkip(key);
    } finally {
        busy = false;
    }
    scheduleCheck(); // the next song might be blocked too
}

let checkTimer = null;
function scheduleCheck() {
    clearTimeout(checkTimer);
    checkTimer = setTimeout(checkCurrentSong, 150);
}

// ---------- buttons ----------

function createButton(text, onClick) {
    const btn = document.createElement('button');
    btn.innerText = text;
    btn.style.cssText = `
        background: rgba(255, 0, 0, 0.2); border: 1px solid #ff4444; color: #ffcccc;
        border-radius: 4px; margin: 0 5px; padding: 6px 12px; cursor: pointer;
        font-size: 11px; font-weight: 800; text-transform: uppercase; z-index: 9999;
    `;
    btn.onmouseenter = () => { btn.style.background = '#ff4444'; btn.style.color = 'black'; };
    btn.onmouseleave = () => { btn.style.background = 'rgba(255, 0, 0, 0.2)'; btn.style.color = '#ffcccc'; };
    btn.onclick = (e) => { e.stopPropagation(); onClick(); };
    return btn;
}

function injectButtons() {
    if (document.getElementById('ytm-ward-controls')) return;

    // New layout: just before the "more" (3 dots) button on the right. Old layout: next to the 3 dots menu.
    const newMenu = document.querySelector('ytmusic-miniplayer .ytMusicMiniPlayerMenuButton');
    const oldMenu = document.querySelector('ytmusic-player-bar .middle-controls-buttons ytmusic-menu-renderer') ||
        document.querySelector('ytmusic-player-bar ytmusic-menu-renderer');
    const targetParent = newMenu ? newMenu.parentNode
        : oldMenu ? oldMenu.parentNode
        : document.querySelector('ytmusic-player-bar .middle-controls-buttons');
    if (!targetParent) return;

    const container = document.createElement('div');
    container.id = 'ytm-ward-controls';
    container.style.display = 'inline-flex';
    container.style.alignItems = 'center';

    container.appendChild(createButton('🚫 ARTIST', () => {
        const song = getSongInfo();
        if (song) addToBlockList(song.mainArtist, 'blockedArtists');
    }));

    container.appendChild(createButton('🚫 SONG', () => {
        const song = getSongInfo();
        if (song) addToBlockList({ title: song.title, artist: song.artistLine }, 'blockedTracks');
    }));

    if (newMenu) targetParent.insertBefore(container, newMenu);
    else if (oldMenu && oldMenu.nextSibling) targetParent.insertBefore(container, oldMenu.nextSibling);
    else targetParent.appendChild(container);
}

async function addToBlockList(term, listName) {
    if (!term) return;
    const data = await chrome.storage.local.get([listName]);
    const list = data[listName] || [];

    const exists = list.some(item => typeof term === 'string'
        ? norm(item) === norm(term)
        : (item && norm(item.title) === norm(term.title) && norm(artistPart(item.artist)) === norm(term.artist)));

    if (!exists) {
        list.push(term);
        await chrome.storage.local.set({ [listName]: list });
    }
    await loadRules();
    checkCurrentSong(); // blocks and skips the current song once
}

// ---------- start ----------

async function init() {
    await loadRules();
    if (rules.ai.size === 0) {
        try { chrome.runtime.sendMessage({ type: 'sync-ai' }); } catch (e) { }
    }

    const playerBar = await waitForElement(SEL.bar);
    injectButtons();
    checkCurrentSong();

    new MutationObserver(() => {
        if (!document.getElementById('ytm-ward-controls')) injectButtons();
        scheduleCheck();
    }).observe(playerBar, { subtree: true, childList: true, characterData: true });
}

chrome.storage.onChanged.addListener((changes, namespace) => {
    if (namespace === 'local') loadRules().then(scheduleCheck);
});

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();

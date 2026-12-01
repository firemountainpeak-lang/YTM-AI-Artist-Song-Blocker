/*
 * YTM Ward - Background worker
 * Keeps a local copy of the community AI-artist list and refreshes it twice a day.
 * Created by Spirit Flame
 */

const AI_SOURCE = {
    name: 'Spotify AI Blocker community list (CennoxX)',
    url: 'https://raw.githubusercontent.com/CennoxX/spotify-ai-blocker/main/SpotifyAiArtists.csv'
};
const SYNC_INTERVAL_MINUTES = 12 * 60;
const MIN_EXPECTED_ARTISTS = 100; // refuse to replace a good list with a broken download

// Returns the first column ("artist") of a CSV file, handling quoted fields.
function parseArtistNames(csvText) {
    const names = [];
    const lines = csvText.replace(/^﻿/, '').split(/\r?\n/);
    for (let i = 1; i < lines.length; i++) { // line 0 is the header
        const line = lines[i];
        if (!line.trim()) continue;
        let name;
        if (line.startsWith('"')) {
            let value = '';
            let j = 1;
            while (j < line.length) {
                if (line[j] === '"' && line[j + 1] === '"') { value += '"'; j += 2; continue; }
                if (line[j] === '"') break;
                value += line[j++];
            }
            name = value;
        } else {
            const comma = line.lastIndexOf(',');
            name = comma === -1 ? line : line.slice(0, comma);
        }
        name = name.trim();
        if (name) names.push(name);
    }
    return [...new Set(names)];
}

async function syncAiList(force = false) {
    const stored = await chrome.storage.local.get(['aiArtists', 'aiSyncedAt']);
    const count = (stored.aiArtists || []).length;
    const fresh = stored.aiSyncedAt && (Date.now() - stored.aiSyncedAt) < SYNC_INTERVAL_MINUTES * 60 * 1000;
    if (!force && fresh && count > 0) return { ok: true, count, syncedAt: stored.aiSyncedAt, skipped: true };

    try {
        const response = await fetch(`${AI_SOURCE.url}?t=${Date.now()}`, { cache: 'no-store' });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const names = parseArtistNames(await response.text());
        if (names.length < MIN_EXPECTED_ARTISTS) throw new Error(`Only ${names.length} artists in download`);

        const syncedAt = Date.now();
        await chrome.storage.local.set({ aiArtists: names, aiSyncedAt: syncedAt, aiSource: AI_SOURCE.name, aiSyncError: null });
        console.log(`[YTM Ward] AI list synced: ${names.length} artists.`);
        return { ok: true, count: names.length, syncedAt };
    } catch (e) {
        await chrome.storage.local.set({ aiSyncError: e.message });
        console.warn('[YTM Ward] AI list sync failed:', e.message);
        return { ok: false, error: e.message, count, syncedAt: stored.aiSyncedAt || null };
    }
}

// Before v1.6 the "Block artist" button saved the whole byline ("Artist • Album • 2024").
// Keep only the artist part so the block applies to every song by that artist.
async function migrateBlockedArtists() {
    const { blockedArtists } = await chrome.storage.local.get(['blockedArtists']);
    if (!Array.isArray(blockedArtists)) return;
    const cleaned = [...new Set(blockedArtists
        .filter(a => typeof a === 'string')
        .map(a => a.split('•')[0].trim())
        .filter(Boolean))];
    await chrome.storage.local.set({ blockedArtists: cleaned });
}

async function ensureAlarm() {
    const alarm = await chrome.alarms.get('ai-sync');
    if (!alarm) chrome.alarms.create('ai-sync', { periodInMinutes: SYNC_INTERVAL_MINUTES });
}

chrome.runtime.onInstalled.addListener(async () => {
    await migrateBlockedArtists();
    await ensureAlarm();
    await syncAiList(true);
});

chrome.runtime.onStartup.addListener(async () => {
    await ensureAlarm();
    await syncAiList();
});

chrome.alarms.onAlarm.addListener(alarm => {
    if (alarm.name === 'ai-sync') syncAiList(true);
});

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (msg && msg.type === 'sync-ai') {
        syncAiList(!!msg.force).then(sendResponse);
        return true; // keep the channel open for the async answer
    }
});

if (typeof module !== 'undefined') module.exports = { parseArtistNames, syncAiList, migrateBlockedArtists };

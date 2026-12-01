/*
 * YTM Ward - shared list helpers (used by the popup and the background worker)
 * Cleans block lists from any earlier version so old backups and old installs keep working.
 *
 * Formats seen in earlier versions:
 *   v1.0      blockedArtists: ["Artist"], blockedTracks: [{ title, artist: "Artist" | "" }], aiBlocklist: [...]
 *   v1.3-1.4  blockedArtists: ["Artist • Album • 2024"], blockedTracks: [{ title, artist: "Artist • Album • 2024" | "Manual Entry" }]
 */

const WARD_LISTS = ['blockedKeywords', 'blockedTracks', 'blockedArtists', 'allowedArtists'];
const WARD_LEGACY_KEYS = ['aiBlocklist']; // v1.0 kept its own copy of the AI database

const wardArtistPart = value => (typeof value === 'string' ? value : '').split('•')[0].trim();

function wardCleanStrings(items, transform) {
    const seen = new Set();
    const out = [];
    for (const item of items) {
        if (typeof item !== 'string') continue;
        const value = transform(item);
        const key = value.toLowerCase();
        if (!value || seen.has(key)) continue;
        seen.add(key);
        out.push(value);
    }
    return out;
}

function wardCleanTracks(items) {
    const seen = new Set();
    const out = [];
    for (const item of items) {
        let title, artist;
        if (typeof item === 'string') {
            title = item.trim();
            artist = 'Manual Entry';
        } else if (item && typeof item === 'object' && typeof item.title === 'string') {
            title = item.title.trim();
            artist = wardArtistPart(item.artist) || 'Manual Entry';
        } else {
            continue;
        }
        const key = `${title.toLowerCase()}|${artist.toLowerCase()}`;
        if (!title || seen.has(key)) continue;
        seen.add(key);
        out.push({ title, artist });
    }
    return out;
}

// Returns only the lists that are present (as arrays) in `data`, cleaned up.
function wardNormalizeLists(data) {
    const out = {};
    if (!data || typeof data !== 'object') return out;
    if (Array.isArray(data.blockedKeywords)) out.blockedKeywords = wardCleanStrings(data.blockedKeywords, s => s.trim());
    if (Array.isArray(data.blockedTracks)) out.blockedTracks = wardCleanTracks(data.blockedTracks);
    if (Array.isArray(data.blockedArtists)) out.blockedArtists = wardCleanStrings(data.blockedArtists, wardArtistPart);
    if (Array.isArray(data.allowedArtists)) out.allowedArtists = wardCleanStrings(data.allowedArtists, wardArtistPart);
    return out;
}

if (typeof module !== 'undefined') module.exports = { WARD_LISTS, WARD_LEGACY_KEYS, wardNormalizeLists, wardArtistPart };

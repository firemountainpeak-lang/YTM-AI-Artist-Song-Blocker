/*
 * YTM Ward - Popup Script v1.6
 * Created by Spirit Flame
 */

// DOM Elements
const tabs = document.querySelectorAll('.tab-btn');
const list = document.getElementById('list');
const input = document.getElementById('input');
const addBtn = document.getElementById('add');
const inputArea = document.getElementById('input-area');
const statusLabel = document.getElementById('status');
const btnRefresh = document.getElementById('btn-refresh');
const btnExport = document.getElementById('btn-export');
const btnImport = document.getElementById('btn-import');
const fileInput = document.getElementById('file-input');

let currentTab = 'keywords';

const KEYS = {
    keywords: 'blockedKeywords',
    songs: 'blockedTracks',
    artists: 'blockedArtists',
    allowed: 'allowedArtists'
};

// Your own lists; the AI list is a cache and is not exported (WARD_LISTS comes from lists.js)
const USER_KEYS = WARD_LISTS;

// --- UTILS ---

function showStatus(msg, color = '#666') {
    if (!statusLabel) return;
    statusLabel.style.color = color;
    statusLabel.textContent = msg;
    setTimeout(() => { statusLabel.textContent = 'Ready.'; statusLabel.style.color = '#666'; }, 3000);
}

function getDisplayText(item) {
    if (typeof item === 'string') return item;
    if (item && item.title) return `${item.artist || 'Unknown'} - ${item.title}`;
    return JSON.stringify(item);
}

function safeSort(items) {
    if (!Array.isArray(items)) return [];
    return items.sort((a, b) => getDisplayText(a).toLowerCase().localeCompare(getDisplayText(b).toLowerCase()));
}

function emptyRow(text, color = '#555') {
    const li = document.createElement('li');
    li.style.justifyContent = 'center';
    li.style.color = color;
    li.textContent = text;
    return li;
}

// --- RENDERING ---

function render() {
    list.innerHTML = '';

    if (currentTab === 'ai') {
        inputArea.style.display = 'none';
        showAIList();
        return;
    }

    inputArea.style.display = 'flex';
    const key = KEYS[currentTab];

    chrome.storage.local.get([key], (res) => {
        const items = safeSort(res[key] || []);
        list.innerHTML = '';

        if (items.length === 0) {
            list.appendChild(emptyRow(currentTab === 'allowed'
                ? 'Add real artists that share a name with an AI act.'
                : 'List is empty.'));
            return;
        }

        items.forEach(item => {
            const li = document.createElement('li');
            const label = document.createElement('span');
            label.textContent = getDisplayText(item);
            const del = document.createElement('span');
            del.className = 'delete-btn';
            del.textContent = '✖';
            del.onclick = () => removeItem(key, item);
            li.append(label, del);
            list.appendChild(li);
        });
    });
}

// --- AI LIST ---

function showAIList() {
    chrome.storage.local.get(['aiArtists', 'aiSyncedAt', 'aiSource', 'aiSyncError'], (res) => {
        const count = (res.aiArtists || []).length;
        const synced = res.aiSyncedAt ? new Date(res.aiSyncedAt).toLocaleString() : 'never';
        const error = res.aiSyncError ? `Last sync failed: ${res.aiSyncError}` : '';

        list.innerHTML = '';
        const li = document.createElement('li');
        li.style.cssText = 'display:block; text-align:center; padding-top:50px; border-bottom:none; pointer-events:none;';
        li.innerHTML = `
            <div style="font-size:48px; font-weight:800; color:#ff4444; line-height:1;"></div>
            <div style="font-size:12px; font-weight:bold; color:#aaa; margin-top:5px; text-transform:uppercase; letter-spacing:1px;">AI Artists Blocked</div>
            <div style="font-size:10px; color:#555; margin-top:20px;"></div>
            <div style="font-size:10px; color:#555; margin-top:4px;"></div>
            <div style="font-size:10px; color:#ff4444; margin-top:4px;"></div>`;
        const [num, , source, when, err] = li.children;
        num.textContent = count;
        source.textContent = `Source: ${res.aiSource || 'Spotify AI Blocker community list (CennoxX)'}`;
        when.textContent = `Last synced: ${synced}`;
        err.textContent = error;
        list.appendChild(li);
    });
}

function syncAIList() {
    list.innerHTML = '';
    list.appendChild(emptyRow('Downloading AI list...', '#888'));
    chrome.runtime.sendMessage({ type: 'sync-ai', force: true }, (result) => {
        if (result && result.ok) showStatus(`AI list updated: ${result.count} artists.`, '#4caf50');
        else showStatus(`Update failed: ${(result && result.error) || 'no response'}`, '#ff4444');
        showAIList();
    });
}

// --- LOGIC ---

function addItem() {
    const val = input.value.trim();
    if (!val) return;

    const key = KEYS[currentTab];
    chrome.storage.local.get([key], (res) => {
        const items = res[key] || [];
        const newItem = (currentTab === 'songs') ? { title: val, artist: 'Manual Entry' } : val;
        const exists = items.some(i => getDisplayText(i).toLowerCase() === getDisplayText(newItem).toLowerCase());

        if (!exists) {
            items.push(newItem);
            chrome.storage.local.set({ [key]: items }, () => {
                input.value = '';
                render();
                showStatus('Added.');
            });
        } else {
            showStatus('Duplicate entry.', '#ff4444');
        }
    });
}

function removeItem(key, val) {
    chrome.storage.local.get([key], (res) => {
        const items = (res[key] || []).filter(i => getDisplayText(i) !== getDisplayText(val));
        chrome.storage.local.set({ [key]: items }, render);
    });
}

// --- EVENTS ---

tabs.forEach(tab => {
    tab.onclick = () => {
        tabs.forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        currentTab = tab.dataset.tab;
        input.value = '';
        input.placeholder = currentTab === 'allowed' ? 'Artist to never block as AI...' : `Add to ${currentTab}...`;
        render();
    };
});

addBtn.onclick = addItem;
input.addEventListener('keypress', e => { if (e.key === 'Enter') addItem(); });

btnRefresh.onclick = () => {
    if (currentTab === 'ai') syncAIList();
    else render();
};

btnExport.onclick = () => {
    chrome.storage.local.get(USER_KEYS, (data) => {
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'ytm-ward-backup.json';
        a.click();
        showStatus('Exported.');
    });
};

btnImport.onclick = () => fileInput.click();
fileInput.onchange = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
        let data;
        try {
            data = JSON.parse(String(event.target.result).replace(/^\uFEFF/, ''));
        } catch (err) {
            showStatus('Invalid JSON File.', '#ff4444');
            fileInput.value = '';
            return;
        }
        // Works with backups from every version: old formats are cleaned up (see lists.js)
        const lists = wardNormalizeLists(data);
        const found = Object.keys(lists);
        if (!found.length) {
            showStatus('No block lists found in this file.', '#ff4444');
            fileInput.value = '';
            return;
        }
        chrome.storage.local.set(lists, () => {
            const total = found.reduce((n, k) => n + lists[k].length, 0);
            render();
            showStatus(`Imported ${total} entries.`, '#4caf50');
            fileInput.value = ''; // allow importing the same file again
        });
    };
    reader.readAsText(file);
};

// Start
render();

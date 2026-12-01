/* ============================================================
   Quizzy — Test bookmarks (Infinite Folder Tree + Notes)
   Matches Question Cafe's recursive folder-tree store
   ({ __tree__: 1, folders: {}, bookmarks: [] }) while staying
   isolated in `quizzy-test-bookmarks` and migrating legacy 2-level
   test bookmark data automatically.

   Loaded by BOTH test-cafe.html (save panel + analysis notes)
   and test-bookmarks.html / test-bookmarks/index.html (manager +
   inline bookmark quiz runner).
   ============================================================ */

const TEST_BOOKMARK_STORE = 'quizzy-test-bookmarks';
const TB_DIRECT = '__direct__';

function tbEsc(text) {
    if (text === null || text === undefined) return '';
    const div = document.createElement('div');
    div.textContent = String(text);
    return div.innerHTML;
}

/* Escapes a value for use inside a single-quoted inline handler. */
function tbAttr(str) {
    return String(str === null || str === undefined ? '' : str)
        .replace(/\\/g, '\\\\')
        .replace(/'/g, "\\'")
        .replace(/"/g, '&quot;')
        .replace(/\n/g, ' ');
}

function createEmptyTbNode() {
    return { folders: {}, bookmarks: [] };
}

function normalizeTbNode(node) {
    const out = createEmptyTbNode();
    if (!node || typeof node !== 'object') return out;
    if (Array.isArray(node.bookmarks)) {
        out.bookmarks = node.bookmarks.filter(Boolean);
    }
    if (node.folders && typeof node.folders === 'object') {
        Object.keys(node.folders).forEach(name => {
            if (!name) return;
            out.folders[name] = normalizeTbNode(node.folders[name]);
        });
    }
    return out;
}

function normalizeTestBookmarkStore(raw) {
    const root = { __tree__: 1, folders: {}, bookmarks: [] };
    if (!raw || typeof raw !== 'object') return root;

    const keys = Object.keys(raw);
    const hasTreeShape = raw.__tree__ === 1 || (
        keys.length > 0 &&
        ((raw.folders && typeof raw.folders === 'object' && !Array.isArray(raw.folders)) || Array.isArray(raw.bookmarks)) &&
        keys.every(k => k === '__tree__' || k === 'folders' || k === 'bookmarks')
    );
    if (hasTreeShape) {
        const norm = normalizeTbNode(raw);
        root.folders = norm.folders;
        root.bookmarks = norm.bookmarks;
        return root;
    }

    // Migrate legacy 2-level { Section: { Sub: [...], __direct__: [...] } } or { Section: [...] }
    Object.keys(raw).forEach(sec => {
        if (sec === '__tree__') return;
        const val = raw[sec];
        if (!val) return;
        const secNode = createEmptyTbNode();
        if (Array.isArray(val)) {
            secNode.bookmarks = val.filter(Boolean);
        } else if (typeof val === 'object') {
            Object.keys(val).forEach(sub => {
                const subVal = val[sub];
                if (sub === TB_DIRECT) {
                    if (Array.isArray(subVal)) {
                        secNode.bookmarks = secNode.bookmarks.concat(subVal.filter(Boolean));
                    } else if (subVal && typeof subVal === 'object') {
                        secNode.bookmarks.push(subVal);
                    }
                } else {
                    const subNode = createEmptyTbNode();
                    if (Array.isArray(subVal)) {
                        subNode.bookmarks = subVal.filter(Boolean);
                    } else if (subVal && typeof subVal === 'object') {
                        subNode.bookmarks = [subVal];
                    }
                    secNode.folders[sub] = subNode;
                }
            });
        }
        root.folders[sec] = secNode;
    });

    return root;
}

function getTestBookmarks() {
    if (typeof window !== 'undefined' && window._quizzyVaultTestBookmarksCache) {
        return normalizeTestBookmarkStore(window._quizzyVaultTestBookmarksCache);
    }
    try {
        const parsed = JSON.parse(localStorage.getItem(TEST_BOOKMARK_STORE) || '{}');
        return normalizeTestBookmarkStore(parsed);
    } catch (e) {
        return { __tree__: 1, folders: {}, bookmarks: [] };
    }
}

function saveTestBookmarks(tree) {
    const norm = normalizeTestBookmarkStore(tree);
    let quotaHit = false;
    try {
        localStorage.setItem(TEST_BOOKMARK_STORE, JSON.stringify(norm));
    } catch (e) {
        quotaHit = true;
    }
    if (typeof window !== 'undefined') {
        if (quotaHit || window._quizzyVaultTestBookmarksCache) {
            window._quizzyVaultTestBookmarksCache = norm;
        }
        if (typeof window.syncLocalToVault === 'function') {
            window.syncLocalToVault({
                replaceTestBookmarksFromLocal: true,
                authoritativeTestBookmarkEdit: Boolean(window._quizzyVaultTestBookmarksCache || window._quizzyTestBookmarksAuthoritative)
            });
        }
    }
}

function hydrateTestBookmarksFromVaultIfLarger(onUpdated) {
    if (typeof window === 'undefined' || typeof window.loadTestBookmarksTreeFromVault !== 'function') return;
    window.loadTestBookmarksTreeFromVault().then(vaultTree => {
        if (!vaultTree) {
            window._quizzyTestBookmarksAuthoritative = true;
            return;
        }
        const localCount = countTbNodeBookmarks(getTestBookmarks());
        const vaultCount = countTbNodeBookmarks(vaultTree);
        if (vaultCount > localCount) {
            window._quizzyVaultTestBookmarksCache = vaultTree;
            try { localStorage.setItem(TEST_BOOKMARK_STORE, JSON.stringify(vaultTree)); } catch (e) {}
            if (typeof onUpdated === 'function') onUpdated();
        }
        window._quizzyTestBookmarksAuthoritative = true;
    }).catch(() => {
        window._quizzyTestBookmarksAuthoritative = true;
    });
}

function getTbNodeAtPath(tree, pathArr) {
    let curr = tree;
    if (!Array.isArray(pathArr)) return curr;
    for (let i = 0; i < pathArr.length; i++) {
        const seg = pathArr[i];
        if (!curr || !curr.folders || !curr.folders[seg]) return null;
        curr = curr.folders[seg];
    }
    return curr;
}

function ensureTbNodeAtPath(tree, pathArr) {
    let curr = tree;
    if (!Array.isArray(pathArr)) return curr;
    for (let i = 0; i < pathArr.length; i++) {
        const seg = pathArr[i];
        if (!curr.folders) curr.folders = {};
        if (!curr.folders[seg]) curr.folders[seg] = createEmptyTbNode();
        curr = curr.folders[seg];
    }
    return curr;
}

function countTbNodeBookmarks(node) {
    if (!node || typeof node !== 'object') return 0;
    let total = Array.isArray(node.bookmarks) ? node.bookmarks.length : 0;
    if (node.folders && typeof node.folders === 'object') {
        Object.keys(node.folders).forEach(k => {
            total += countTbNodeBookmarks(node.folders[k]);
        });
    }
    return total;
}

function tbKeyOf(entry) {
    if (typeof entry === 'string') return entry;
    return entry && entry.key ? entry.key : null;
}

/* Built from the question's ORIGIN (see srcTestId in test-engine.js), so the
   same question bookmarked from a custom test and from its own paper is one
   bookmark, not two. */
function testBookmarkKeyFor(q) {
    if (!q) return null;
    if (q.bookmarkKey) return q.bookmarkKey;
    const testId = q.srcTestId || 'unknown';
    const sec = q.srcSectionIndex === undefined ? 0 : q.srcSectionIndex;
    const idx = q.srcQIndex === undefined ? 0 : q.srcQIndex;
    return `${testId}__s${sec}__q${idx}`;
}

function findTestBookmarkEntryInNode(node, key, path = []) {
    if (!node || !key) return null;
    if (Array.isArray(node.bookmarks)) {
        const entry = node.bookmarks.find(b => tbKeyOf(b) === key);
        if (entry) return { node, entry, path };
    }
    if (node.folders && typeof node.folders === 'object') {
        for (const name of Object.keys(node.folders)) {
            const found = findTestBookmarkEntryInNode(node.folders[name], key, path.concat(name));
            if (found) return found;
        }
    }
    return null;
}

function findTestBookmarkLocation(key) {
    return findTestBookmarkEntryInNode(getTestBookmarks(), key, []);
}

function isTestQuestionBookmarked(q) {
    const key = testBookmarkKeyFor(q);
    if (!key) return false;
    return Boolean(findTestBookmarkLocation(key));
}

function removeTbKeyFromSubtree(node, key) {
    if (!node || typeof node !== 'object') return false;
    let removed = false;
    if (Array.isArray(node.bookmarks)) {
        const before = node.bookmarks.length;
        node.bookmarks = node.bookmarks.filter(b => tbKeyOf(b) !== key);
        if (node.bookmarks.length !== before) removed = true;
    }
    if (node.folders && typeof node.folders === 'object') {
        Object.keys(node.folders).forEach(name => {
            if (removeTbKeyFromSubtree(node.folders[name], key)) removed = true;
        });
    }
    return removed;
}

function removeTestBookmarkByKey(key, preferredPath) {
    if (!key) return false;
    const tree = getTestBookmarks();
    let removed = false;
    if (Array.isArray(preferredPath) && preferredPath.length > 0) {
        const node = getTbNodeAtPath(tree, preferredPath);
        if (node && Array.isArray(node.bookmarks)) {
            const before = node.bookmarks.length;
            node.bookmarks = node.bookmarks.filter(b => tbKeyOf(b) !== key);
            if (node.bookmarks.length !== before) removed = true;
        }
    }
    if (!removed) {
        removed = removeTbKeyFromSubtree(tree, key);
    }
    if (removed) saveTestBookmarks(tree);
    return removed;
}

function getTestBookmarkNote(q) {
    if (!q) return '';
    if (typeof q.bookmarkNote === 'string' && q.bookmarkNote) return q.bookmarkNote;
    const key = testBookmarkKeyFor(q);
    if (!key) return '';
    const found = findTestBookmarkLocation(key);
    if (found && found.entry && typeof found.entry === 'object' && found.entry.note) {
        return String(found.entry.note);
    }
    return '';
}

function updateTestBookmarkNoteDirect(key, noteText, preferredPath) {
    if (!key) return false;
    const tree = getTestBookmarks();
    let updated = false;
    if (Array.isArray(preferredPath) && preferredPath.length > 0) {
        const node = getTbNodeAtPath(tree, preferredPath);
        if (node && Array.isArray(node.bookmarks)) {
            const item = node.bookmarks.find(b => tbKeyOf(b) === key);
            if (item && typeof item === 'object') {
                item.note = noteText;
                updated = true;
            }
        }
    }
    if (!updated) {
        const found = findTestBookmarkEntryInNode(tree, key, []);
        if (found && found.entry && typeof found.entry === 'object') {
            found.entry.note = noteText;
            updated = true;
        }
    }
    if (updated) saveTestBookmarks(tree);
    return updated;
}

/* Full snapshot so test bookmarks render standalone without needing the
   source paper JSON to still be present. */
function buildTestBookmarkSnapshot(q, testName, note) {
    return {
        id: q.id || null,
        key: testBookmarkKeyFor(q),
        testId: q.srcTestId || null,
        testName: q.srcTestName || testName || '',
        testFile: q.srcTestFile || null,
        sectionName: q.srcSectionName || q.sectionName || '',
        number: (q.srcQIndex === undefined ? 0 : q.srcQIndex) + 1,
        type: q.type || 'mcq',
        question: q.question || '',
        image_url: q.image_url || null,
        images: Array.isArray(q.images) ? q.images : null,
        options: q.options || null,
        optionImages: q.optionImages || null,
        correct: q.correct === undefined ? null : q.correct,
        answer: q.answer === undefined ? null : q.answer,
        explanation: q.explanation || '',
        explanation_image: q.explanation_image || null,
        explanation_images: Array.isArray(q.explanation_images) ? q.explanation_images : null,
        matchLists: q.matchLists || null,
        passage: q.passage || null,
        video: q.video || null,
        is_bonus: Boolean(q.is_bonus || q.bonus),
        note: note || '',
        savedAt: new Date().toISOString()
    };
}

// ==================== SAVE PANEL (test-cafe.html, RECURSIVE TREE) ====================
let tbPendingQuestion = null;
let tbPendingTestName = '';
let tbPendingNote = '';
let tbPanelPath = [];

function openTestBookmarkPanel(q, testName, presetNote) {
    const panel = document.getElementById('tbPanel');
    const overlay = document.getElementById('tbOverlay');
    if (!panel) return;

    const key = testBookmarkKeyFor(q);
    const existing = findTestBookmarkLocation(key);

    // Clicking the bookmark icon on an already-bookmarked question offers removal
    if (existing && presetNote === undefined) {
        const where = existing.path.length > 0 ? existing.path.join(' › ') : 'Test Bookmarks';
        if (confirm(`Already bookmarked in "${where}".\n\nRemove it from that folder?`)) {
            removeTestBookmarkByKey(key, existing.path);
            if (typeof onTestBookmarkChanged === 'function') onTestBookmarkChanged();
        }
        return;
    }

    tbPendingQuestion = q;
    tbPendingTestName = testName || '';
    tbPendingNote = presetNote !== undefined ? String(presetNote) : '';

    const tree = getTestBookmarks();
    if (existing && existing.path && existing.path.length > 0) {
        tbPanelPath = [...existing.path];
    } else if (!getTbNodeAtPath(tree, tbPanelPath)) {
        tbPanelPath = [];
    }

    renderTestBookmarkPanel();
    panel.classList.add('active');
    if (overlay) overlay.classList.add('active');
}

function closeTestBookmarkPanel() {
    const panel = document.getElementById('tbPanel');
    const overlay = document.getElementById('tbOverlay');
    if (panel) panel.classList.remove('active');
    if (overlay) overlay.classList.remove('active');
    tbPendingQuestion = null;
    tbPendingNote = '';
}

function renderTestBookmarkPanel() {
    const body = document.getElementById('tbPanelBody');
    const panel = document.getElementById('tbPanel');
    if (!body) return;

    const tree = getTestBookmarks();
    let currentNode = getTbNodeAtPath(tree, tbPanelPath);
    if (!currentNode) {
        tbPanelPath = [];
        currentNode = tree;
    }

    const folderNames = Object.keys(currentNode.folders || {});
    const directCount = Array.isArray(currentNode.bookmarks) ? currentNode.bookmarks.length : 0;

    if (panel) {
        const saveBtn = document.getElementById('tbPanelSaveBtn') || panel.querySelector('.tb-panel-foot .btn-primary');
        if (saveBtn) {
            if (tbPanelPath.length > 0) {
                const targetName = tbPanelPath[tbPanelPath.length - 1];
                saveBtn.disabled = false;
                saveBtn.textContent = `Save in "${targetName.length > 18 ? targetName.slice(0, 17) + '…' : targetName}"`;
            } else {
                saveBtn.disabled = true;
                saveBtn.textContent = 'Select or Create Folder';
            }
        }
    }

    const notePreviewHtml = tbPendingNote ? `
        <div class="bm-note-preview">
            <span class="bm-note-preview-label">📝 Note attached:</span>
            <span class="bm-note-preview-text">${tbEsc(tbPendingNote)}</span>
        </div>
    ` : '';

    const breadcrumbHtml = `
        <div class="bm-panel-crumb">
            <span class="bm-crumb-item ${tbPanelPath.length === 0 ? 'active' : ''}" onclick="tbPanelGoTo(-1)">🏠 Folders</span>
            ${tbPanelPath.map((seg, i) => `
                <span class="bm-crumb-sep">›</span>
                <span class="bm-crumb-item ${i === tbPanelPath.length - 1 ? 'active' : ''}" onclick="tbPanelGoTo(${i})">${tbEsc(seg)}</span>
            `).join('')}
        </div>
    `;

    const destinationHtml = tbPanelPath.length > 0 ? `
        <div class="bm-panel-dest">
            <span>📌 Saving to: <strong>${tbEsc(tbPanelPath.join(' › '))}</strong></span>
            ${directCount > 0 ? `<span class="bm-dest-count">${directCount} saved</span>` : ''}
        </div>
    ` : `
        <div class="bm-panel-hint">
            Choose a folder or create a new one below. You can nest folders as deep as you like.
        </div>
    `;

    const listHtml = folderNames.length > 0 ? `
        <div class="bm-panel-list">
            ${folderNames.map((name, idx) => {
                const child = currentNode.folders[name];
                const subCount = Object.keys(child.folders || {}).length;
                const qCount = countTbNodeBookmarks(child);
                const metaParts = [];
                if (subCount > 0) metaParts.push(`${subCount} folder${subCount !== 1 ? 's' : ''}`);
                if (qCount > 0) metaParts.push(`${qCount} Q${qCount !== 1 ? 's' : ''}`);
                const metaText = metaParts.length > 0 ? metaParts.join(' · ') : 'Empty';
                return `
                    <div class="bm-panel-folder-row" onclick="tbPanelEnterFolder(${idx})">
                        <span class="bm-panel-folder-ico">📁</span>
                        <div class="bm-panel-folder-info">
                            <div class="bm-panel-folder-name">${tbEsc(name)}</div>
                            <div class="bm-panel-folder-meta">${metaText}</div>
                        </div>
                        <span class="bm-panel-folder-arrow">›</span>
                    </div>
                `;
            }).join('')}
        </div>
    ` : `
        <div class="tb-empty-note">
            ${tbPanelPath.length === 0 ? 'No folders yet. Create one below to get started.' : 'No subfolders inside this folder yet.'}
        </div>
    `;

    const createLabel = tbPanelPath.length === 0
        ? 'New folder name...'
        : `New subfolder in "${tbPanelPath[tbPanelPath.length - 1]}"...`;

    body.innerHTML = `
        ${notePreviewHtml}
        ${breadcrumbHtml}
        ${destinationHtml}
        ${listHtml}
        <div style="border-top:1px solid var(--border);padding-top:0.85rem;margin-top:0.75rem;">
            <input type="text" class="tb-input" id="tbNewFolderInput" placeholder="${tbEsc(createLabel)}"
                   style="width:100%;margin-bottom:0.6rem;"
                   onkeydown="if(event.key==='Enter'){event.preventDefault();tbCreateFolderInPanel();}">
            <button type="button" class="btn btn-ghost" style="width:100%;" onclick="tbCreateFolderInPanel()">+ Create Folder</button>
        </div>
    `;
}

function tbPanelGoTo(levelIndex) {
    if (levelIndex < 0) tbPanelPath = [];
    else tbPanelPath = tbPanelPath.slice(0, levelIndex + 1);
    renderTestBookmarkPanel();
}

function tbPanelEnterFolder(idx) {
    const tree = getTestBookmarks();
    const currentNode = getTbNodeAtPath(tree, tbPanelPath);
    if (!currentNode || !currentNode.folders) return;
    const names = Object.keys(currentNode.folders);
    const name = names[idx];
    if (!name) return;
    tbPanelPath.push(name);
    renderTestBookmarkPanel();
}

function tbCreateFolderInPanel() {
    const input = document.getElementById('tbNewFolderInput');
    if (!input) return;
    const name = input.value.trim();
    if (!name) return;

    const tree = getTestBookmarks();
    const currentNode = ensureTbNodeAtPath(tree, tbPanelPath);
    if (!currentNode.folders[name]) {
        currentNode.folders[name] = createEmptyTbNode();
        saveTestBookmarks(tree);
    }
    tbPanelPath.push(name);
    renderTestBookmarkPanel();
}

function saveTestBookmark() {
    if (tbPanelPath.length === 0 || !tbPendingQuestion) {
        alert('Please select or create a folder first.');
        return;
    }

    const tree = getTestBookmarks();
    const targetNode = ensureTbNodeAtPath(tree, tbPanelPath);
    const snapshot = buildTestBookmarkSnapshot(tbPendingQuestion, tbPendingTestName, tbPendingNote);

    if (!Array.isArray(targetNode.bookmarks)) targetNode.bookmarks = [];
    const existingIdx = targetNode.bookmarks.findIndex(b => tbKeyOf(b) === snapshot.key);
    if (existingIdx === -1) {
        targetNode.bookmarks.push(snapshot);
        saveTestBookmarks(tree);
    } else if (tbPendingNote) {
        if (typeof targetNode.bookmarks[existingIdx] === 'string') {
            targetNode.bookmarks[existingIdx] = snapshot;
        } else {
            targetNode.bookmarks[existingIdx].note = tbPendingNote;
        }
        saveTestBookmarks(tree);
    }

    closeTestBookmarkPanel();
    if (typeof onTestBookmarkChanged === 'function') onTestBookmarkChanged();
}

// ==================== ANALYSIS NOTES (test-cafe.html post-submit only) ====================
function renderTcQuestionCardFooter(q, idx) {
    const savedNote = getTestBookmarkNote(q);
    if (savedNote) {
        return `
            <div class="question-card-footer">
                <div class="q-note-saved-box">
                    <div class="q-note-saved-head">
                        <span>📝 Note</span>
                        <button type="button" class="q-note-edit-btn" onclick="openTestQuestionNoteEditor(${idx})">✏️ Edit</button>
                    </div>
                    <div class="q-note-saved-text">${tbEsc(savedNote)}</div>
                </div>
            </div>
        `;
    }
    return `
        <div class="question-card-footer">
            <button type="button" class="q-note-add-btn" onclick="openTestQuestionNoteEditor(${idx})">📝 Add Note</button>
        </div>
    `;
}

function _syncTcCardNoteFooter(idx) {
    const card = document.getElementById(`tcQCard-${idx}`) || document.querySelector('#trMain .q-card');
    if (!card || typeof TS === 'undefined' || !TS.flat || !TS.flat[idx]) return;
    const footer = card.querySelector('.question-card-footer');
    if (footer) {
        footer.outerHTML = renderTcQuestionCardFooter(TS.flat[idx], idx);
    }
}

function openTestQuestionNoteEditor(idx) {
    if (typeof TS === 'undefined' || TS.mode === 'test') return;
    const q = TS.flat && TS.flat[idx];
    if (!q) return;
    const card = document.getElementById(`tcQCard-${idx}`) || document.querySelector('#trMain .q-card');
    if (!card) return;
    const footer = card.querySelector('.question-card-footer');
    if (!footer) return;

    const existingNote = getTestBookmarkNote(q);
    footer.innerHTML = `
        <div class="q-note-editor">
            <div class="q-note-editor-label">📝 Your Note</div>
            <textarea class="q-note-textarea" id="tcQNoteInput-${idx}" rows="2" placeholder="Write your note for this question...">${tbEsc(existingNote)}</textarea>
            <div class="q-note-editor-actions">
                <button type="button" class="btn btn-ghost btn-sm" onclick="cancelTestQuestionNoteEditor(${idx})">Cancel</button>
                <button type="button" class="btn btn-primary btn-sm" onclick="submitTestQuestionNote(${idx})">📝 Add Notes</button>
            </div>
        </div>
    `;
    const ta = footer.querySelector(`#tcQNoteInput-${idx}`);
    if (ta) {
        const autoResize = () => {
            ta.style.height = 'auto';
            ta.style.height = Math.min(260, Math.max(64, ta.scrollHeight)) + 'px';
        };
        ta.addEventListener('input', autoResize);
        autoResize();
        ta.focus();
        ta.setSelectionRange(ta.value.length, ta.value.length);
    }
}

function cancelTestQuestionNoteEditor(idx) {
    _syncTcCardNoteFooter(idx);
}

function submitTestQuestionNote(idx) {
    if (typeof TS === 'undefined' || TS.mode === 'test') return;
    const q = TS.flat && TS.flat[idx];
    if (!q) return;
    const card = document.getElementById(`tcQCard-${idx}`) || document.querySelector('#trMain .q-card');
    const ta = card ? card.querySelector(`#tcQNoteInput-${idx}`) : document.getElementById(`tcQNoteInput-${idx}`);
    const noteText = ta ? ta.value.trim() : '';
    if (!noteText) {
        alert('Please write a note first.');
        if (ta) ta.focus();
        return;
    }

    const key = testBookmarkKeyFor(q);
    const existing = findTestBookmarkLocation(key);
    if (existing) {
        updateTestBookmarkNoteDirect(key, noteText, existing.path);
        q.bookmarkNote = noteText;
        _syncTcCardNoteFooter(idx);
        return;
    }

    openTestBookmarkPanel(q, TS.test ? TS.test.name : '', noteText);
}

// ==================== TEST BOOKMARKS PAGE (test-bookmarks.html) ====================
if (typeof window !== 'undefined' && window.QUIZZY_TEST_BOOKMARKS_PAGE) {
    window.currentTbPath = [];

    function countTbSubfolders(node) {
        return node && node.folders ? Object.keys(node.folders).length : 0;
    }

    window.isQuestionBookmarked = function (chapterId) {
        if (!chapterId) return false;
        return Boolean(findTestBookmarkLocation(chapterId));
    };

    window.getQuestionBookmarkNote = function (q) {
        return getTestBookmarkNote(q);
    };

    window.updateBookmarkNoteDirect = function (key, noteText, preferredPath) {
        return updateTestBookmarkNoteDirect(key, noteText, preferredPath);
    };

    window.removeFromBookmarkFolder = function (idx) {
        const q = typeof questions !== 'undefined' ? questions[idx] : null;
        if (!q || !q.bookmarkKey) return;
        if (!confirm('Remove this question from your test bookmarks?')) return;

        removeTestBookmarkByKey(q.bookmarkKey, q.bookmarkPath);

        const activeScreen = document.querySelector('.screen.active');
        if (activeScreen) {
            if (activeScreen.id === 'screenQuiz' && typeof renderQuestion === 'function') renderQuestion();
            else if (activeScreen.id === 'screenFullQuiz' && typeof renderFullQuiz === 'function') renderFullQuiz();
        }
        if (typeof renderQuestionGrid === 'function') renderQuestionGrid();
    };

    window.openQuestionNoteEditor = function (idx) {
        const card = typeof getQuestionCardElement === 'function'
            ? getQuestionCardElement(idx)
            : (document.getElementById(`qCard-${idx}`) || document.getElementById(`fullQ-${idx}`));
        if (!card) return;
        const footer = card.querySelector('.question-card-footer');
        if (!footer) return;
        const q = questions[idx];
        const existingNote = getTestBookmarkNote(q);
        footer.innerHTML = `
            <div class="q-note-editor">
                <div class="q-note-editor-label">📝 Your Note</div>
                <textarea class="q-note-textarea" id="qNoteInput-${idx}" rows="2" placeholder="Write your note for this question...">${tbEsc(existingNote)}</textarea>
                <div class="q-note-editor-actions">
                    <button type="button" class="btn btn-ghost btn-sm" onclick="cancelQuestionNoteEditor(${idx})">Cancel</button>
                    <button type="button" class="btn btn-primary btn-sm" onclick="submitQuestionNote(${idx})">📝 Add Notes</button>
                </div>
            </div>
        `;
        const ta = footer.querySelector(`#qNoteInput-${idx}`);
        if (ta) {
            const autoResize = () => {
                ta.style.height = 'auto';
                ta.style.height = Math.min(260, Math.max(64, ta.scrollHeight)) + 'px';
            };
            ta.addEventListener('input', autoResize);
            autoResize();
            ta.focus();
            ta.setSelectionRange(ta.value.length, ta.value.length);
        }
    };

    window.cancelQuestionNoteEditor = function (idx) {
        const card = typeof getQuestionCardElement === 'function'
            ? getQuestionCardElement(idx)
            : (document.getElementById(`qCard-${idx}`) || document.getElementById(`fullQ-${idx}`));
        if (!card || typeof renderQuestionCardFooter !== 'function') return;
        const footer = card.querySelector('.question-card-footer');
        if (footer) footer.outerHTML = renderQuestionCardFooter(questions[idx], idx);
    };

    window.submitQuestionNote = function (idx) {
        const card = typeof getQuestionCardElement === 'function'
            ? getQuestionCardElement(idx)
            : (document.getElementById(`qCard-${idx}`) || document.getElementById(`fullQ-${idx}`));
        const ta = card ? card.querySelector(`#qNoteInput-${idx}`) : document.getElementById(`qNoteInput-${idx}`);
        const noteText = ta ? ta.value.trim() : '';
        if (!noteText) {
            alert('Please write a note first.');
            if (ta) ta.focus();
            return;
        }
        const q = questions[idx];
        if (q && q.bookmarkKey && updateTestBookmarkNoteDirect(q.bookmarkKey, noteText, q.bookmarkPath)) {
            q.bookmarkNote = noteText;
            window.cancelQuestionNoteEditor(idx);
        }
    };

    window.renderTestBookmarkManager = function () {
        const container = document.getElementById('bookmarkTreeContainer');
        if (!container) return;

        const tree = getTestBookmarks();
        let currentNode = getTbNodeAtPath(tree, window.currentTbPath);
        if (!currentNode) {
            window.currentTbPath = [];
            currentNode = tree;
        }

        const shareCurBtn = document.getElementById('btnShareCurrentFolder');
        if (shareCurBtn) {
            shareCurBtn.style.display = (window.currentTbPath.length > 0 && countTbNodeBookmarks(currentNode) > 0) ? '' : 'none';
        }

        const folderNames = Object.keys(currentNode.folders || {});
        const directItems = Array.isArray(currentNode.bookmarks) ? currentNode.bookmarks : [];
        const totalInTree = countTbNodeBookmarks(tree);
        const totalFoldersInTree = countTbSubfolders(tree);

        if (window.currentTbPath.length === 0 && totalInTree === 0 && totalFoldersInTree === 0) {
            let questNotice = '';
            try {
                const rawQ = JSON.parse(localStorage.getItem('studycafe-bookmarks') || '{}');
                let qCount = 0;
                const countQ = (n) => {
                    if (!n || typeof n !== 'object') return 0;
                    let c = Array.isArray(n.bookmarks) ? n.bookmarks.length : 0;
                    if (n.folders) Object.keys(n.folders).forEach(k => { c += countQ(n.folders[k]); });
                    return c;
                };
                if (rawQ && (rawQ.__tree__ === 1 || rawQ.folders)) qCount = countQ(rawQ);
                if (qCount > 0) {
                    questNotice = `
                        <div style="margin-top:1.25rem;padding:1rem;background:var(--bg-secondary);border:1px solid var(--border);border-radius:var(--radius-md);">
                            <p style="font-size:0.9rem;margin-bottom:0.5rem;color:var(--text-primary);">
                                You have <strong>${qCount}</strong> question bookmark${qCount > 1 ? 's' : ''} saved in Question Cafe.
                            </p>
                            <a href="bookmarks/" class="btn btn-primary" style="display:inline-block;font-size:0.85rem;">View Question Bookmarks →</a>
                        </div>
                    `;
                }
            } catch (e) {}

            container.innerHTML = `
                <div class="empty-bookmarks">
                    <div class="empty-bookmarks-icon">🧷</div>
                    <h3>No Test Bookmarks Yet</h3>
                    <p>Finish a test in Test Cafe, open <strong>Detailed Analysis</strong>, and tap 🔖 or <strong>Add Note</strong> on any question to save it into folders &amp; subfolders here.</p>
                    <a class="btn btn-primary" href="test-cafe/" style="margin-top:1rem;display:inline-flex;">🧪 Go to Test Cafe</a>
                    ${questNotice}
                </div>
            `;
            return;
        }

        let html = '';

        if (window.currentTbPath.length > 0) {
            html += `
                <div class="breadcrumb-bar">
                    <button class="breadcrumb-back" onclick="goBackTbFolder()">← Back</button>
                    <div class="breadcrumb-path">
                        <span class="breadcrumb-item" onclick="goToTbRoot()">🏠 Home</span>
                        ${window.currentTbPath.map((seg, i) => `
                            <span class="breadcrumb-sep">›</span>
                            <span class="breadcrumb-item ${i === window.currentTbPath.length - 1 ? 'active' : ''}"
                                  onclick="goToTbLevel(${i})">${tbEsc(seg)}</span>
                        `).join('')}
                    </div>
                </div>
            `;
        }

        html += '<div class="bm-grid">';

        if (directItems.length > 0 && window.currentTbPath.length > 0) {
            const folderName = window.currentTbPath[window.currentTbPath.length - 1];
            html += `
                <div class="chapter-row file-card" onclick="launchTestBookmarkPath(window.currentTbPath)">
                    <div class="chapter-icon">🧷</div>
                    <div class="chapter-info" style="flex:1;">
                        <div class="chapter-title">${tbEsc(folderName)} — Saved Questions</div>
                        <div class="chapter-meta">${directItems.length} question${directItems.length !== 1 ? 's' : ''} · Click to solve</div>
                    </div>
                    <div class="chapter-arrow">→</div>
                </div>
            `;
        }

        if (folderNames.length > 0) {
            folderNames.forEach((name, idx) => {
                const childNode = currentNode.folders[name];
                const subCount = countTbSubfolders(childNode);
                const totalQs = countTbNodeBookmarks(childNode);
                const directQs = Array.isArray(childNode.bookmarks) ? childNode.bookmarks.length : 0;
                const isDirectExercise = (subCount === 0 && directQs > 0);

                const metaParts = [];
                if (subCount > 0) metaParts.push(`${subCount} folder${subCount !== 1 ? 's' : ''}`);
                metaParts.push(`${totalQs} question${totalQs !== 1 ? 's' : ''}`);
                const metaHtml = metaParts.join(' <span class="dot"></span> ');
                const icon = isDirectExercise ? '📘' : '📁';

                html += `
                    <div class="subject-rect folder-card" onclick="onTbFolderCardClick(${idx})">
                        <div class="rect-glow"></div>
                        <div class="rect-emoji">${icon}</div>
                        <div class="rect-info">
                            <div class="rect-name">${tbEsc(name)}</div>
                            <div class="rect-meta">${metaHtml}</div>
                        </div>
                        <div class="bm-folder-actions" onclick="event.stopPropagation()">
                            <button type="button" class="bm-more-btn" id="bmMoreBtn-${idx}" onclick="toggleTbFolderMenu(event, ${idx})" aria-label="Folder options" title="Options">⋮</button>
                            <div class="bm-popover-menu" id="bmMenu-${idx}">
                                <button type="button" class="bm-popover-item" onclick="closeTbFolderMenus(); shareTbFolderAtIndex(${idx})"><span>🔗</span><span>Share Link</span></button>
                                <button type="button" class="bm-popover-item" onclick="closeTbFolderMenus(); createTbSubfolderOnCard(${idx})"><span>📁+</span><span>Add Subfolder</span></button>
                                <button type="button" class="bm-popover-item" onclick="closeTbFolderMenus(); renameTbFolderAtIndex(${idx})"><span>✏️</span><span>Rename</span></button>
                                <button type="button" class="bm-popover-item danger" onclick="closeTbFolderMenus(); deleteTbFolderAtIndex(${idx})"><span>🗑️</span><span>Delete</span></button>
                            </div>
                        </div>
                    </div>
                `;
            });
        } else if (directItems.length === 0) {
            html += `
                <div class="empty-bookmarks">
                    <div class="empty-bookmarks-icon">📂</div>
                    <h3>This folder is empty</h3>
                    <p>Create a subfolder with <strong>➕ New Folder</strong> above, or bookmark questions into this folder from Test Cafe analysis.</p>
                </div>
            `;
        }

        html += '</div>';
        container.innerHTML = html;
    };

    window.closeTbFolderMenus = function () {
        document.querySelectorAll('.bm-popover-menu.open').forEach(m => m.classList.remove('open'));
        document.querySelectorAll('.bm-more-btn.active').forEach(b => b.classList.remove('active'));
        document.querySelectorAll('.subject-rect.folder-card.menu-open').forEach(c => c.classList.remove('menu-open'));
    };

    window.toggleTbFolderMenu = function (event, idx) {
        if (event) event.stopPropagation();
        const menu = document.getElementById(`bmMenu-${idx}`);
        const btn = document.getElementById(`bmMoreBtn-${idx}`);
        const wasOpen = menu && menu.classList.contains('open');
        closeTbFolderMenus();
        if (!wasOpen && menu) {
            menu.classList.add('open');
            if (btn) btn.classList.add('active');
            const card = menu.closest('.subject-rect.folder-card');
            if (card) card.classList.add('menu-open');
        }
    };

    document.addEventListener('click', function (e) {
        if (!e.target.closest('.bm-folder-actions')) {
            closeTbFolderMenus();
        }
    });

    window.onTbFolderCardClick = function (idx) {
        const tree = getTestBookmarks();
        const currentNode = getTbNodeAtPath(tree, window.currentTbPath);
        if (!currentNode || !currentNode.folders) return;
        const name = Object.keys(currentNode.folders)[idx];
        if (!name) return;

        const childNode = currentNode.folders[name];
        const subCount = countTbSubfolders(childNode);
        const directQs = Array.isArray(childNode.bookmarks) ? childNode.bookmarks.length : 0;

        if (subCount === 0 && directQs > 0) {
            launchTestBookmarkPath([...window.currentTbPath, name]);
            return;
        }

        window.currentTbPath.push(name);
        try { history.pushState({ bmPath: [...window.currentTbPath] }, ''); } catch (e) {}
        renderTestBookmarkManager();
    };

    window.goBackTbFolder = function () {
        if (window.currentTbPath.length === 0) return;
        window.currentTbPath.pop();
        try { history.pushState({ bmPath: [...window.currentTbPath] }, ''); } catch (e) {}
        renderTestBookmarkManager();
    };

    window.goToTbRoot = function () {
        window.currentTbPath = [];
        try { history.pushState({ bmPath: [] }, ''); } catch (e) {}
        renderTestBookmarkManager();
    };

    window.goToTbLevel = function (levelIndex) {
        window.currentTbPath = window.currentTbPath.slice(0, levelIndex + 1);
        try { history.pushState({ bmPath: [...window.currentTbPath] }, ''); } catch (e) {}
        renderTestBookmarkManager();
    };

    window.exitBookmarkPracticeScreen = function () {
        if (typeof isBookmarkSession !== 'undefined') isBookmarkSession = false;
        if (typeof closeGrid === 'function') closeGrid();
        if (typeof showScreen === 'function') showScreen('screenBookmarkFolders');
        renderTestBookmarkManager();
        try { history.pushState({ bmPath: [...window.currentTbPath] }, ''); } catch (e) {}
    };

    window.handleBookmarkPopstate = function (state) {
        if (typeof closeGrid === 'function') closeGrid();
        if (state && state.bmQuiz && Array.isArray(state.path)) {
            launchTestBookmarkPath(state.path, true);
            return;
        }
        if (typeof isBookmarkSession !== 'undefined') isBookmarkSession = false;
        if (state && Array.isArray(state.bmPath)) {
            window.currentTbPath = state.bmPath;
        }
        if (typeof showScreen === 'function') showScreen('screenBookmarkFolders');
        renderTestBookmarkManager();
    };

    window.createTbFolderHere = function () {
        const name = prompt('Enter new folder name:');
        if (!name || !name.trim()) return;
        const trimmed = name.trim();
        const tree = getTestBookmarks();
        const currentNode = getTbNodeAtPath(tree, window.currentTbPath);
        if (!currentNode) return;
        if (currentNode.folders[trimmed]) {
            alert('A folder with that name already exists here.');
            return;
        }
        currentNode.folders[trimmed] = createEmptyTbNode();
        saveTestBookmarks(tree);
        renderTestBookmarkManager();
    };

    window.createTbSubfolderOnCard = function (idx) {
        const tree = getTestBookmarks();
        const currentNode = getTbNodeAtPath(tree, window.currentTbPath);
        if (!currentNode || !currentNode.folders) return;
        const parentName = Object.keys(currentNode.folders)[idx];
        if (!parentName) return;

        const subName = prompt(`Create subfolder inside "${parentName}":`);
        if (!subName || !subName.trim()) return;
        const trimmed = subName.trim();
        const target = currentNode.folders[parentName];
        if (!target.folders) target.folders = {};
        if (target.folders[trimmed]) {
            alert('A subfolder with that name already exists inside "' + parentName + '".');
            return;
        }
        target.folders[trimmed] = createEmptyTbNode();
        saveTestBookmarks(tree);
        window.currentTbPath.push(parentName);
        try { history.pushState({ bmPath: [...window.currentTbPath] }, ''); } catch (e) {}
        renderTestBookmarkManager();
    };

    window.renameTbFolderAtIndex = function (idx) {
        const tree = getTestBookmarks();
        const currentNode = getTbNodeAtPath(tree, window.currentTbPath);
        if (!currentNode || !currentNode.folders) return;
        const names = Object.keys(currentNode.folders);
        const oldName = names[idx];
        if (!oldName) return;

        const newName = prompt('Enter new folder name:', oldName);
        if (!newName || !newName.trim() || newName.trim() === oldName) return;
        const trimmed = newName.trim();
        if (currentNode.folders[trimmed]) {
            alert('A folder with that name already exists here.');
            return;
        }

        const rebuilt = {};
        names.forEach(k => {
            if (k === oldName) rebuilt[trimmed] = currentNode.folders[oldName];
            else rebuilt[k] = currentNode.folders[k];
        });
        currentNode.folders = rebuilt;
        saveTestBookmarks(tree);
        renderTestBookmarkManager();
    };

    window.deleteTbFolderAtIndex = function (idx) {
        const tree = getTestBookmarks();
        const currentNode = getTbNodeAtPath(tree, window.currentTbPath);
        if (!currentNode || !currentNode.folders) return;
        const name = Object.keys(currentNode.folders)[idx];
        if (!name) return;

        const count = countTbNodeBookmarks(currentNode.folders[name]);
        const msg = count > 0
            ? `Delete folder "${name}" and all ${count} bookmarked question${count !== 1 ? 's' : ''} inside it?`
            : `Delete empty folder "${name}"?`;
        if (!confirm(msg)) return;

        delete currentNode.folders[name];
        saveTestBookmarks(tree);
        renderTestBookmarkManager();
    };

    function buildScopedTbTreeAtPath(tree, pathArr) {
        const targetNode = getTbNodeAtPath(tree, pathArr);
        if (!targetNode) return null;
        let root = JSON.parse(JSON.stringify(targetNode));
        for (let i = pathArr.length - 1; i >= 0; i--) {
            root = { __tree__: 1, folders: { [pathArr[i]]: root }, bookmarks: [] };
        }
        return normalizeTestBookmarkStore(root);
    }

    window.shareTbBookmarkPath = function (pathArr) {
        if (!Array.isArray(pathArr) || pathArr.length === 0) return;
        const tree = getTestBookmarks();
        const targetNode = getTbNodeAtPath(tree, pathArr);
        if (!targetNode || countTbNodeBookmarks(targetNode) === 0) {
            alert('This folder has no bookmarked questions to share yet.');
            return;
        }
        const scopedTree = buildScopedTbTreeAtPath(tree, pathArr);
        const folderName = pathArr[pathArr.length - 1];
        const payload = {
            app: 'quizzy',
            type: 'quizzy-folder-share',
            version: 1,
            exportedAt: new Date().toISOString(),
            data: { testBookmarks: scopedTree }
        };
        if (typeof window.shareQuizzyBackupPayload === 'function') {
            window.shareQuizzyBackupPayload(payload, {
                scope: 'folder',
                folderName: folderName,
                folderPath: pathArr.slice(),
                label: '"' + folderName + '"'
            });
        }
    };

    window.shareTbFolderAtIndex = function (idx) {
        const tree = getTestBookmarks();
        const currentNode = getTbNodeAtPath(tree, window.currentTbPath);
        if (!currentNode || !currentNode.folders) return;
        const name = Object.keys(currentNode.folders)[idx];
        if (!name) return;
        shareTbBookmarkPath([...window.currentTbPath, name]);
    };

    window.shareCurrentTbFolder = function () {
        if (window.currentTbPath.length === 0) return;
        shareTbBookmarkPath([...window.currentTbPath]);
    };

    /* Launches the selected test bookmark folder directly inside test-bookmarks/
       using Question Cafe's quiz UI (same experience as Question Bookmarks). */
    window.launchTestBookmarkPath = function (pathArr, fromPopstate) {
        const tree = getTestBookmarks();
        const targetNode = getTbNodeAtPath(tree, pathArr);
        if (!targetNode || !Array.isArray(targetNode.bookmarks) || targetNode.bookmarks.length === 0) return;

        const sortedItems = [...targetNode.bookmarks].sort((a, b) => {
            const ta = (a.testName || '').toLowerCase();
            const tb = (b.testName || '').toLowerCase();
            if (ta !== tb) return ta.localeCompare(tb);
            const sa = (a.sectionName || '').toLowerCase();
            const sb = (b.sectionName || '').toLowerCase();
            if (sa !== sb) return sa.localeCompare(sb);
            return (a.number || 0) - (b.number || 0);
        });

        const items = sortedItems.map(item => {
            let qType = item.type || 'mcq';
            if (qType === 'integer' && (!item.answer && item.answer !== 0)) qType = 'fill_blank';
            return {
                id: item.id || item.key || null,
                question: item.question || '',
                type: qType,
                options: item.options,
                optionImages: item.optionImages,
                images: item.images,
                correct: item.correct,
                answer: item.answer,
                explanation: item.explanation || '',
                explanation_image: item.explanation_image || null,
                explanation_images: item.explanation_images || null,
                image_url: item.image_url || null,
                matchLists: item.matchLists || null,
                passage: item.passage || null,
                video: item.video || null,
                topicName: item.sectionName || item.testName || 'Test Questions',
                origSource: item.testName || '',
                origFile: item.testFile || '',
                origChapter: item.sectionName || '',
                originalNumber: item.number || 1,
                origChapterId: item.key,
                origIndex: (item.number || 1) - 1,
                bookmarkKey: item.key,
                bookmarkPath: [...pathArr],
                bookmarkNote: item.note || ''
            };
        });

        const label = pathArr[pathArr.length - 1] || 'Test Bookmarks';

        isBookmarkSession = true;
        questions = items;
        const topicMap = new Map();
        items.forEach(item => {
            const tName = item.topicName || label;
            if (!topicMap.has(tName)) topicMap.set(tName, []);
            topicMap.get(tName).push(item);
        });
        topics = Array.from(topicMap.entries()).map(([topic, qs]) => ({ topic, questions: qs }));

        currentChapter = { id: 'bookmark', name: label };
        currentFileName = null;
        subjectData = null;
        selectedTopics = [];
        userAnswers = {};
        currentPracticeOrder = 'topic';

        if (!fromPopstate) {
            try { history.pushState({ bmPath: [...window.currentTbPath], bmQuiz: true, path: [...pathArr] }, ''); } catch (e) {}
        }

        isQuizHistoryNavigating = true;
        try {
            showQuiz(0);
        } finally {
            isQuizHistoryNavigating = false;
        }
    };

    window.exportTestBookmarks = function () {
        const tree = getTestBookmarks();
        const blob = new Blob([JSON.stringify(tree, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'quizzy-test-bookmarks.json';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    };

    function mergeTbTrees(targetNode, incomingNode) {
        if (!targetNode.folders) targetNode.folders = {};
        if (!Array.isArray(targetNode.bookmarks)) targetNode.bookmarks = [];

        const seen = new Set(targetNode.bookmarks.map(b => tbKeyOf(b)));
        let added = 0;

        (incomingNode.bookmarks || []).forEach(item => {
            const k = tbKeyOf(item);
            if (item && (!k || !seen.has(k))) {
                targetNode.bookmarks.push(item);
                if (k) seen.add(k);
                added++;
            }
        });

        Object.keys(incomingNode.folders || {}).forEach(folderName => {
            if (!targetNode.folders[folderName]) {
                targetNode.folders[folderName] = createEmptyTbNode();
            }
            added += mergeTbTrees(targetNode.folders[folderName], incomingNode.folders[folderName]);
        });

        return added;
    }

    window.importTestBookmarks = function () {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = '.json,application/json';
        input.onchange = () => {
            const file = input.files && input.files[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = () => {
                try {
                    const parsed = JSON.parse(reader.result);
                    const rawBm = (parsed && parsed.data && parsed.data.testBookmarks) ? parsed.data.testBookmarks : parsed;
                    const incomingTree = normalizeTestBookmarkStore(rawBm);
                    const currentTree = getTestBookmarks();
                    const addedCount = mergeTbTrees(currentTree, incomingTree);
                    saveTestBookmarks(currentTree);
                    renderTestBookmarkManager();
                    alert(`Test bookmarks merged successfully! Added ${addedCount} new bookmark(s).`);
                } catch (err) {
                    alert('Could not import test bookmarks: ' + (err && err.message ? err.message : 'Invalid file format'));
                }
            };
            reader.readAsText(file);
        };
        input.click();
    };

    window.clearAllTestBookmarks = function () {
        if (!confirm('Delete ALL test bookmarks and folders? This cannot be undone.')) return;
        window._quizzyVaultTestBookmarksCache = { __tree__: 1, folders: {}, bookmarks: [] };
        localStorage.removeItem(TEST_BOOKMARK_STORE);
        if (typeof window.syncLocalToVault === 'function') {
            window.syncLocalToVault({ replaceTestBookmarksFromLocal: true, authoritativeTestBookmarkEdit: true });
        }
        window.currentTbPath = [];
        renderTestBookmarkManager();
    };
}

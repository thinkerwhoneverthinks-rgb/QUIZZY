// ==================== OFFLINE STORAGE (IndexedDB) ====================
const QUIZZY_DB = 'QuizzyOfflineDB';
const QUIZZY_DB_VER = 3;
const QUIZZY_REQUIRED_STORES = ['quizData', 'images', 'metadata', 'customTests', 'testResults'];

const MATHJAX_OFFLINE_URLS = [
    'https://cdn.jsdelivr.net/npm/mathjax@3/es5/tex-mml-chtml.js',
    'https://cdn.jsdelivr.net/npm/mathjax@3/es5/output/chtml/fonts/woff-v2/MathJax_Main-Regular.woff',
    'https://cdn.jsdelivr.net/npm/mathjax@3/es5/output/chtml/fonts/woff-v2/MathJax_Main-Bold.woff',
    'https://cdn.jsdelivr.net/npm/mathjax@3/es5/output/chtml/fonts/woff-v2/MathJax_Main-Italic.woff',
    'https://cdn.jsdelivr.net/npm/mathjax@3/es5/output/chtml/fonts/woff-v2/MathJax_Math-Italic.woff',
    'https://cdn.jsdelivr.net/npm/mathjax@3/es5/output/chtml/fonts/woff-v2/MathJax_Math-BoldItalic.woff',
    'https://cdn.jsdelivr.net/npm/mathjax@3/es5/output/chtml/fonts/woff-v2/MathJax_Size1-Regular.woff',
    'https://cdn.jsdelivr.net/npm/mathjax@3/es5/output/chtml/fonts/woff-v2/MathJax_Size2-Regular.woff',
    'https://cdn.jsdelivr.net/npm/mathjax@3/es5/output/chtml/fonts/woff-v2/MathJax_AMS-Regular.woff',
    'https://cdn.jsdelivr.net/npm/mathjax@3/es5/input/tex/extensions/noerrors.js',
    'https://cdn.jsdelivr.net/npm/mathjax@3/es5/input/tex/extensions/mhchem.js',
    'https://cdn.jsdelivr.net/npm/mathjax@3/es5/input/tex/extensions/cancel.js',
    'https://cdn.jsdelivr.net/npm/mathjax@3/es5/input/tex/extensions/enclose.js',
    'https://cdn.jsdelivr.net/npm/smiles-drawer@2.4.1/dist/smiles-drawer.min.js'
];

class QuizOfflineStorage {
    constructor() {
        this.db = null;
        this._openPromise = null;
        this._blobUrlCache = new Map();
        this._pendingBlobResolves = new Map();
    }

    _ensureStores(db) {
        if (!db.objectStoreNames.contains('quizData')) {
            db.createObjectStore('quizData', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('images')) {
            db.createObjectStore('images', { keyPath: 'url' });
        }
        if (!db.objectStoreNames.contains('metadata')) {
            db.createObjectStore('metadata', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('customTests')) {
            db.createObjectStore('customTests', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('testResults')) {
            db.createObjectStore('testResults', { keyPath: 'id' });
        }
    }

    _hasAllStores(db) {
        return db && QUIZZY_REQUIRED_STORES.every(s => db.objectStoreNames.contains(s));
    }

    _openAtVersion(version) {
        return new Promise((resolve, reject) => {
            if (typeof indexedDB === 'undefined') {
                reject(new Error('IndexedDB is unavailable on this browser.'));
                return;
            }
            const req = version ? indexedDB.open(QUIZZY_DB, version) : indexedDB.open(QUIZZY_DB);
            req.onupgradeneeded = (e) => {
                this._ensureStores(e.target.result);
            };
            req.onsuccess = (e) => {
                const db = e.target.result;
                db.onversionchange = () => {
                    try { db.close(); } catch (err) {}
                    if (this.db === db) this.db = null;
                    this._openPromise = null;
                };
                resolve(db);
            };
            req.onblocked = () => reject(new Error('Offline database upgrade was blocked by another open tab.'));
            req.onerror = (e) => reject(e.target.error || new Error('Failed to open offline database.'));
        });
    }

    async open() {
        if (this.db && this._hasAllStores(this.db)) return this.db;
        if (this._openPromise) return this._openPromise;

        this._openPromise = (async () => {
            let db = await this._openAtVersion(QUIZZY_DB_VER);
            if (!this._hasAllStores(db)) {
                const nextVer = Math.max(QUIZZY_DB_VER + 1, (db.version || QUIZZY_DB_VER) + 1);
                try { db.close(); } catch (err) {}
                db = await this._openAtVersion(nextVer);
            }
            this.db = db;
            return db;
        })();

        try {
            return await this._openPromise;
        } finally {
            this._openPromise = null;
        }
    }

    // ==================== QUIZ DATA ====================
    async saveQuizData(fileId, normalizedData) {
        const db = await this.open();
        return new Promise((resolve, reject) => {
            const tx = db.transaction('quizData', 'readwrite');
            tx.objectStore('quizData').put({
                id: fileId,
                data: normalizedData,
                savedAt: Date.now()
            });
            tx.oncomplete = () => resolve();
            tx.onerror = (e) => reject(e.target.error);
        });
    }

    async getQuizData(fileId) {
        const db = await this.open();
        return new Promise((resolve, reject) => {
            const tx = db.transaction('quizData', 'readonly');
            const req = tx.objectStore('quizData').get(fileId);
            req.onsuccess = () => resolve(req.result ? req.result.data : null);
            req.onerror = (e) => reject(e.target.error);
        });
    }

    async deleteQuizData(fileId) {
        const db = await this.open();
        return new Promise((resolve, reject) => {
            const tx = db.transaction('quizData', 'readwrite');
            tx.objectStore('quizData').delete(fileId);
            tx.oncomplete = () => resolve();
            tx.onerror = (e) => reject(e.target.error);
        });
    }

    async getAllQuizDataKeys() {
        const db = await this.open();
        return new Promise((resolve, reject) => {
            const tx = db.transaction('quizData', 'readonly');
            const req = tx.objectStore('quizData').getAllKeys();
            req.onsuccess = () => resolve(req.result || []);
            req.onerror = (e) => reject(e.target.error);
        });
    }

    // ==================== IMAGE CACHING ====================
    async saveImage(url, blob) {
        const db = await this.open();
        return new Promise((resolve, reject) => {
            const tx = db.transaction('images', 'readwrite');
            tx.objectStore('images').put({ url, blob, savedAt: Date.now() });
            tx.oncomplete = () => resolve();
            tx.onerror = (e) => reject(e.target.error);
        });
    }

    async getImage(url) {
        const db = await this.open();
        return new Promise((resolve, reject) => {
            const tx = db.transaction('images', 'readonly');
            const req = tx.objectStore('images').get(url);
            req.onsuccess = () => resolve(req.result ? req.result.blob : null);
            req.onerror = (e) => reject(e.target.error);
        });
    }

    async getActiveCdnCache() {
        if (!('caches' in window)) return null;
        try {
            const keys = await caches.keys();
            const cdnKey = keys.find(k => k.endsWith('-cdn')) || 'quizzy-v57-cdn';
            return await caches.open(cdnKey);
        } catch (e) {
            return null;
        }
    }

    async isImageCached(url) {
        if (!url) return false;
        try {
            const blob = await this.getImage(url);
            if (blob) return true;
        } catch (e) {}

        if ('caches' in window) {
            try {
                const keys = await caches.keys();
                const cdnKey = keys.find(k => k.endsWith('-cdn')) || 'quizzy-v57-cdn';
                const cache = await caches.open(cdnKey);
                const match = await cache.match(url, { ignoreSearch: true });
                if (match && match.type !== 'opaque') return true;
            } catch (e) {}
        }
        return false;
    }

    _revokeCachedBlobUrl(url) {
        if (!url || !this._blobUrlCache) return;
        const blobUrl = this._blobUrlCache.get(url);
        if (blobUrl) {
            try { URL.revokeObjectURL(blobUrl); } catch (e) {}
            this._blobUrlCache.delete(url);
        }
        if (this._pendingBlobResolves) {
            this._pendingBlobResolves.delete(url);
        }
    }

    async cacheSingleImage(url, cdnCache) {
        if (!url || typeof url !== 'string' || url.startsWith('data:') || url.startsWith('blob:')) return false;

        // Check if already in IndexedDB
        try {
            const blob = await this.getImage(url);
            if (blob) return true;
        } catch (e) {}

        // Check if already cleanly cached (non-opaque) in CDN CacheStorage
        if (cdnCache) {
            try {
                const match = await cdnCache.match(url, { ignoreSearch: true });
                if (match && match.type !== 'opaque') {
                    const blob = await match.clone().blob();
                    if (blob && blob.size > 0) {
                        await this.saveImage(url, blob);
                        return true;
                    }
                }
            } catch (e) {}
        }

        if (!navigator.onLine) return false;

        // 1. Try direct CORS fetch first (saves real bytes directly to IndexedDB)
        try {
            const resp = await fetch(url, { mode: 'cors' });
            if (resp.ok) {
                const blob = await resp.blob();
                if (blob && blob.size > 0) {
                    await this.saveImage(url, blob);
                    return true;
                }
            }
        } catch (corsErr) {
            // CORS blocked (common for AWS CloudFront, S3 without CORS headers)
        }

        // 2. High-speed CORS gateway via images.weserv.nl
        // Fetches real image bytes into IndexedDB without Chrome's ~7-14 MB opaque padding.
        try {
            const cleanUrl = url.replace(/^https?:\/\//i, '');
            const proxyUrl = `https://images.weserv.nl/?url=${encodeURIComponent(cleanUrl)}`;
            const proxyResp = await fetch(proxyUrl, { mode: 'cors' });
            if (proxyResp.ok) {
                const blob = await proxyResp.blob();
                if (blob && blob.size > 0) {
                    await this.saveImage(url, blob);
                    return true;
                }
            }
        } catch (proxyErr) {
            // Proxy unavailable or network issue
        }

        // Do NOT write 'no-cors' opaque responses to CacheStorage: Chrome inflates quota by ~7-14 MB per image.
        return false;
    }

    async deleteImagesForFile(fileId) {
        // Get the quiz data to find all image URLs
        const data = await this.getQuizData(fileId);
        if (!data) return;

        const allQuestions = [];
        (data.chapters || []).forEach(ch => {
            (ch.topics || []).forEach(t => {
                (t.questions || []).forEach(q => allQuestions.push(q));
            });
            if (Array.isArray(ch.questions)) ch.questions.forEach(q => allQuestions.push(q));
        });
        if (Array.isArray(data.questions)) data.questions.forEach(q => allQuestions.push(q));
        if (Array.isArray(data.sections)) data.sections.forEach(s => (s.questions || []).forEach(q => allQuestions.push(q)));

        const allImages = this.extractAllImagesFromQuestions(allQuestions);
        const db = await this.open();
        const tx = db.transaction('images', 'readwrite');
        const store = tx.objectStore('images');
        allImages.forEach(u => {
            if (u) {
                store.delete(u);
                this._revokeCachedBlobUrl(u);
            }
        });

        // Also clean up from CacheStorage to purge any old opaque responses
        try {
            const cdnCache = await this.getActiveCdnCache();
            if (cdnCache) {
                for (const u of allImages) {
                    if (u) cdnCache.delete(u).catch(() => {});
                }
            }
        } catch (e) {}

        return new Promise((resolve, reject) => {
            tx.oncomplete = () => resolve();
            tx.onerror = (e) => reject(e.target.error);
        });
    }

    // ==================== METADATA ====================
    async saveMetadata(id, meta) {
        const db = await this.open();
        return new Promise((resolve, reject) => {
            const tx = db.transaction('metadata', 'readwrite');
            tx.objectStore('metadata').put({ id, ...meta, updatedAt: Date.now() });
            tx.oncomplete = () => resolve();
            tx.onerror = (e) => reject(e.target.error);
        });
    }

    async getMetadata(id) {
        const db = await this.open();
        return new Promise((resolve, reject) => {
            const tx = db.transaction('metadata', 'readonly');
            const req = tx.objectStore('metadata').get(id);
            req.onsuccess = () => resolve(req.result || null);
            req.onerror = (e) => reject(e.target.error);
        });
    }

    async getAllMetadata() {
        const db = await this.open();
        return new Promise((resolve, reject) => {
            const tx = db.transaction('metadata', 'readonly');
            const req = tx.objectStore('metadata').getAll();
            req.onsuccess = () => resolve(req.result || []);
            req.onerror = (e) => reject(e.target.error);
        });
    }

    // ==================== CUSTOM TESTS ====================
    async saveCustomTest(testConfig) {
        const db = await this.open();
        const id = testConfig.id || `test_${Date.now()}`;
        return new Promise((resolve, reject) => {
            const tx = db.transaction('customTests', 'readwrite');
            tx.objectStore('customTests').put({ ...testConfig, id, savedAt: Date.now() });
            tx.oncomplete = () => resolve(id);
            tx.onerror = (e) => reject(e.target.error);
        });
    }

    async getCustomTest(id) {
        const db = await this.open();
        return new Promise((resolve, reject) => {
            const tx = db.transaction('customTests', 'readonly');
            const req = tx.objectStore('customTests').get(id);
            req.onsuccess = () => resolve(req.result || null);
            req.onerror = (e) => reject(e.target.error);
        });
    }

    async getAllCustomTests() {
        const db = await this.open();
        return new Promise((resolve, reject) => {
            const tx = db.transaction('customTests', 'readonly');
            const req = tx.objectStore('customTests').getAll();
            req.onsuccess = () => resolve(req.result || []);
            req.onerror = (e) => reject(e.target.error);
        });
    }

    async deleteCustomTest(id) {
        const db = await this.open();
        return new Promise((resolve, reject) => {
            const tx = db.transaction('customTests', 'readwrite');
            tx.objectStore('customTests').delete(id);
            tx.oncomplete = () => resolve();
            tx.onerror = (e) => reject(e.target.error);
        });
    }

    // ==================== TEST RESULTS ====================
    async saveTestResult(result) {
        const db = await this.open();
        const id = result.id || `result_${Date.now()}`;
        return new Promise((resolve, reject) => {
            const tx = db.transaction('testResults', 'readwrite');
            tx.objectStore('testResults').put({ ...result, id, savedAt: Date.now() });
            tx.oncomplete = () => resolve(id);
            tx.onerror = (e) => reject(e.target.error);
        });
    }

    async getAllTestResults() {
        const db = await this.open();
        return new Promise((resolve, reject) => {
            const tx = db.transaction('testResults', 'readonly');
            const req = tx.objectStore('testResults').getAll();
            req.onsuccess = () => resolve(req.result || []);
            req.onerror = (e) => reject(e.target.error);
        });
    }

    // Helper: Collect all possible image URLs from an array of questions (including inline HTML)
    extractAllImagesFromQuestions(questionsArray) {
        const urls = new Set();
        const normalize = (u) => {
            if (!u || typeof u !== 'string') return null;
            let str = u.trim();
            if (str.startsWith('//')) str = 'https:' + str;
            return str.length > 0 ? str : null;
        };
        const addUrl = (u) => {
            const clean = normalize(u);
            if (clean && !clean.startsWith('data:')) urls.add(clean);
        };
        const scanHtml = (html) => {
            if (!html || typeof html !== 'string') return;
            const imgRegex = /<img[^>]+src\s*=\s*["']([^"']+)["']/gi;
            let m;
            while ((m = imgRegex.exec(html)) !== null) {
                if (m[1]) addUrl(m[1]);
            }
        };

        (questionsArray || []).forEach(q => {
            if (!q) return;
            // Explicit image fields
            if (q.image_url) addUrl(q.image_url);
            if (Array.isArray(q.images)) q.images.forEach(addUrl);
            if (q.explanation_image) addUrl(q.explanation_image);
            if (Array.isArray(q.explanation_images)) q.explanation_images.forEach(addUrl);
            if (Array.isArray(q.optionImages)) q.optionImages.forEach(addUrl);

            // Inline images within text fields
            scanHtml(q.question);
            scanHtml(q.explanation);
            scanHtml(q.solution);
            scanHtml(q.solution_text);
            scanHtml(q.hint);

            if (Array.isArray(q.options)) {
                q.options.forEach(opt => {
                    if (typeof opt === 'string') {
                        scanHtml(opt);
                    } else if (opt && typeof opt === 'object') {
                        if (opt.image || opt.imageUrl || opt.img) addUrl(opt.image || opt.imageUrl || opt.img);
                        if (opt.text) scanHtml(opt.text);
                    }
                });
            }

            // Translations (Hindi, etc.)
            if (q.translations && q.translations.hi) {
                const hi = q.translations.hi;
                if (hi.image_url) addUrl(hi.image_url);
                if (hi.image) addUrl(hi.image);
                if (Array.isArray(hi.images)) hi.images.forEach(addUrl);
                if (hi.explanation_image) addUrl(hi.explanation_image);
                if (Array.isArray(hi.explanation_images)) hi.explanation_images.forEach(addUrl);
                if (Array.isArray(hi.optionImages)) hi.optionImages.forEach(addUrl);
                scanHtml(hi.question);
                scanHtml(hi.explanation);
                scanHtml(hi.solution);
                scanHtml(hi.hint);
                if (Array.isArray(hi.options)) {
                    hi.options.forEach(opt => {
                        if (typeof opt === 'string') scanHtml(opt);
                        else if (opt && typeof opt === 'object') {
                            if (opt.image || opt.imageUrl || opt.img) addUrl(opt.image || opt.imageUrl || opt.img);
                            if (opt.text) scanHtml(opt.text);
                        }
                    });
                }
            }

            // Match-the-following diagrams
            if (q.matchLists) {
                (q.matchLists.listI?.items || []).forEach(it => {
                    const u = it.image_url || it.image || it.imageUrl;
                    if (u) addUrl(u);
                    if (it.text) scanHtml(it.text);
                });
                (q.matchLists.listII?.items || []).forEach(it => {
                    const u = it.image_url || it.image || it.imageUrl;
                    if (u) addUrl(u);
                    if (it.text) scanHtml(it.text);
                });
            }
        });
        return Array.from(urls);
    }

    // Helper: Pre-cache MathJax bundle and webfonts into CDN_CACHE
    async precacheMathJax(cdnCache) {
        if (!cdnCache || !navigator.onLine) return;
        for (const u of MATHJAX_OFFLINE_URLS) {
            try {
                const match = await cdnCache.match(u);
                if (!match) {
                    const resp = await fetch(u);
                    if (resp.ok) await cdnCache.put(u, resp);
                }
            } catch (err) { /* ignore single asset failure */ }
        }
    }

    // ==================== DOWNLOAD TOPIC WITH IMAGES ====================
    async downloadTopicForOffline(fileId, chapterId, topicId, questionsArray, progressCb, fullQuizData = null) {
        // If full quiz data is passed, save it to quizData so the quiz can be loaded offline
        if (fullQuizData) {
            try {
                await this.saveQuizData(fileId, fullQuizData);
            } catch (e) {
                console.warn('Could not save quiz data for offline topic:', e);
            }
        }

        const allImages = this.extractAllImagesFromQuestions(questionsArray);
        const total = allImages.length;
        let done = 0;

        const cdnCache = await this.getActiveCdnCache();
        if (cdnCache) {
            // Pre-cache math typesetting engine for offline math formulas
            await this.precacheMathJax(cdnCache);
        }

        for (const url of allImages) {
            try {
                await this.cacheSingleImage(url, cdnCache);
            } catch (e) {
                console.warn('Failed to cache image for offline:', url, e);
            }
            done++;
            if (progressCb) progressCb(done, total);
        }

        // Save download metadata
        const metaId = `${fileId}__${chapterId}__${topicId}`;
        await this.saveMetadata(metaId, {
            fileId, chapterId, topicId,
            questionCount: questionsArray.length,
            imageCount: total,
            downloadedAt: Date.now(),
            status: 'complete'
        });
    }

    async isTopicDownloaded(fileId, chapterId, topicId) {
        const metaId = `${fileId}__${chapterId}__${topicId}`;
        const meta = await this.getMetadata(metaId);
        return meta && meta.status === 'complete';
    }

    async deleteTopicOffline(fileId, chapterId, topicId) {
        const metaId = `${fileId}__${chapterId}__${topicId}`;
        const db = await this.open();
        const tx = db.transaction('metadata', 'readwrite');
        tx.objectStore('metadata').delete(metaId);
        return new Promise((resolve, reject) => {
            tx.oncomplete = () => resolve();
            tx.onerror = (e) => reject(e.target.error);
        });
    }

    // ==================== FULL FILE DOWNLOAD ====================
    async downloadFileForOffline(fileName, normalizedData, progressCb) {
        // Save the quiz data JSON
        await this.saveQuizData(fileName, normalizedData);

        // Collect all questions across all chapters, topics, sections, and flat structures
        const allQuestions = [];
        (normalizedData.chapters || []).forEach(ch => {
            (ch.topics || []).forEach(t => {
                (t.questions || []).forEach(q => allQuestions.push(q));
            });
            if (Array.isArray(ch.questions)) {
                ch.questions.forEach(q => allQuestions.push(q));
            }
        });
        if (Array.isArray(normalizedData.questions)) {
            normalizedData.questions.forEach(q => allQuestions.push(q));
        }
        if (Array.isArray(normalizedData.sections)) {
            normalizedData.sections.forEach(s => (s.questions || []).forEach(q => allQuestions.push(q)));
        }

        const allImages = this.extractAllImagesFromQuestions(allQuestions);
        const total = allImages.length;
        let done = 0;

        const cdnCache = await this.getActiveCdnCache();
        if (cdnCache) {
            // Pre-cache math typesetting engine for offline math formulas
            await this.precacheMathJax(cdnCache);
        }

        for (const url of allImages) {
            try {
                await this.cacheSingleImage(url, cdnCache);
            } catch (e) {
                console.warn('Failed to cache image:', url, e);
            }
            done++;
            if (progressCb) progressCb(done, total);
        }

        await this.saveMetadata(`file__${fileName}`, {
            fileName,
            totalQuestions: allQuestions.length,
            totalImages: total,
            downloadedAt: Date.now(),
            status: 'complete'
        });
    }

    async isFileDownloaded(fileName) {
        const meta = await this.getMetadata(`file__${fileName}`);
        return meta && meta.status === 'complete';
    }

    async deleteFileOffline(fileName) {
        await this.deleteImagesForFile(fileName);
        await this.deleteQuizData(fileName);
        const db = await this.open();
        const tx = db.transaction('metadata', 'readwrite');
        tx.objectStore('metadata').delete(`file__${fileName}`);
        return new Promise((resolve, reject) => {
            tx.oncomplete = () => resolve();
            tx.onerror = (e) => reject(e.target.error);
        });
    }

    // ==================== STORAGE USAGE ====================
    async getStorageEstimate() {
        if (navigator.storage && navigator.storage.estimate) {
            const est = await navigator.storage.estimate();
            return {
                usage: est.usage || 0,
                quota: est.quota || 0,
                usageMB: ((est.usage || 0) / 1024 / 1024).toFixed(1),
                quotaMB: ((est.quota || 0) / 1024 / 1024).toFixed(0),
                percentUsed: est.quota ? ((est.usage / est.quota) * 100).toFixed(1) : 0
            };
        }
        return { usage: 0, quota: 0, usageMB: '?', quotaMB: '?', percentUsed: 0 };
    }

    async getActualOfflineUsage() {
        let imageBytes = 0;
        let imageCount = 0;
        let dataBytes = 0;

        try {
            const db = await this.open();
            await new Promise((resolve) => {
                const tx = db.transaction('images', 'readonly');
                const req = tx.objectStore('images').openCursor();
                req.onsuccess = (ev) => {
                    const cursor = ev.target.result;
                    if (cursor) {
                        const blob = cursor.value && cursor.value.blob;
                        if (blob && typeof blob.size === 'number') {
                            imageBytes += blob.size;
                        }
                        imageCount++;
                        cursor.continue();
                    }
                };
                tx.oncomplete = () => resolve();
                tx.onerror = () => resolve();
            });

            const enc = typeof TextEncoder !== 'undefined' ? new TextEncoder() : null;
            const stores = ['quizData', 'metadata', 'customTests', 'testResults']
                .filter(s => db.objectStoreNames.contains(s));
            for (const storeName of stores) {
                await new Promise((resolve) => {
                    const tx = db.transaction(storeName, 'readonly');
                    const req = tx.objectStore(storeName).openCursor();
                    req.onsuccess = (ev) => {
                        const cursor = ev.target.result;
                        if (cursor) {
                            try {
                                const json = JSON.stringify(cursor.value);
                                dataBytes += enc ? enc.encode(json).length : json.length;
                            } catch (e) {}
                            cursor.continue();
                        }
                    };
                    tx.oncomplete = () => resolve();
                    tx.onerror = () => resolve();
                });
            }
        } catch (e) {}

        const usageBytes = imageBytes + dataBytes;
        let quota = 0;
        if (navigator.storage && navigator.storage.estimate) {
            try {
                const est = await navigator.storage.estimate();
                quota = est.quota || 0;
            } catch (e) {}
        }

        return {
            usage: usageBytes,
            usageBytes,
            usageMB: (usageBytes / 1024 / 1024).toFixed(1),
            imageBytes,
            imageMB: (imageBytes / 1024 / 1024).toFixed(1),
            dataBytes,
            dataMB: (dataBytes / 1024 / 1024).toFixed(1),
            imageCount,
            quota,
            quotaMB: quota ? (quota / 1024 / 1024).toFixed(0) : '?',
            percentUsed: quota ? ((usageBytes / quota) * 100).toFixed(1) : 0
        };
    }

    async purgeOpaqueCaches() {
        if (!('caches' in window)) return 0;
        let purged = 0;
        try {
            const keys = await caches.keys();
            for (const key of keys) {
                if (!key.endsWith('-cdn')) continue;
                if (key !== 'quizzy-v57-cdn') {
                    await caches.delete(key);
                    purged++;
                    continue;
                }
                const cache = await caches.open(key);
                const reqs = await cache.keys();
                for (const req of reqs) {
                    const resp = await cache.match(req);
                    if (resp && (resp.type === 'opaque' || resp.status === 0)) {
                        await cache.delete(req);
                        purged++;
                    }
                }
            }
        } catch (e) {}
        return purged;
    }

    // ==================== GET OFFLINE IMAGE URL ====================
    getCachedOfflineImageUrlSync(originalUrl) {
        if (!originalUrl || !this._blobUrlCache) return null;
        return this._blobUrlCache.get(originalUrl) || null;
    }

    async resolveOfflineImageUrl(originalUrl) {
        if (!originalUrl || typeof originalUrl !== 'string') return originalUrl;
        if (originalUrl.startsWith('blob:') || originalUrl.startsWith('data:')) return originalUrl;
        const cached = this._blobUrlCache.get(originalUrl);
        if (cached) return cached;
        if (this._pendingBlobResolves.has(originalUrl)) {
            return this._pendingBlobResolves.get(originalUrl);
        }
        const pending = (async () => {
            try {
                const blob = await this.getImage(originalUrl);
                if (blob) {
                    const existing = this._blobUrlCache.get(originalUrl);
                    if (existing) return existing;
                    const blobUrl = URL.createObjectURL(blob);
                    this._blobUrlCache.set(originalUrl, blobUrl);
                    return blobUrl;
                }
            } catch (e) {}
            return originalUrl;
        })();
        this._pendingBlobResolves.set(originalUrl, pending);
        try {
            return await pending;
        } finally {
            this._pendingBlobResolves.delete(originalUrl);
        }
    }

    async getOfflineImageUrl(originalUrl) {
        return this.resolveOfflineImageUrl(originalUrl);
    }

    async getAllDownloadedItems() {
        const metas = await this.getAllMetadata();
        return (metas || []).filter(m => m && m.status === 'complete');
    }
}

// Global instance
const offlineStorage = new QuizOfflineStorage();

// ==================== UI HELPERS FOR DOWNLOAD ====================
async function downloadTopicUI(fileId, chapterId, topicIdx, btnElement, fullQuizData = null) {
    if (!topics || !topics[topicIdx]) return;

    const topic = topics[topicIdx];
    const qs = topic.questions || [];
    const originalText = btnElement.innerHTML;

    // Check actual downloaded bytes (ignores Chrome's ~7MB/image opaque padding)
    const realUsage = await offlineStorage.getActualOfflineUsage();
    if (realUsage.usage > 500 * 1024 * 1024) {
        if (!confirm(`⚠️ Offline downloads use over 500MB (${realUsage.usageMB}MB used). Downloading more may slow your device. Continue?`)) {
            return;
        }
    }

    btnElement.disabled = true;
    btnElement.innerHTML = '⏳';

    try {
        await offlineStorage.downloadTopicForOffline(
            fileId, chapterId, topicIdx.toString(), qs,
            (done, total) => {
                const pct = total > 0 ? Math.round((done / total) * 100) : 100;
                btnElement.innerHTML = `⏳ ${pct}%`;
            },
            fullQuizData
        );
        btnElement.innerHTML = '✅';
        btnElement.classList.add('downloaded');
        btnElement.title = 'Available offline (click to remove)';
        btnElement.disabled = false;
    } catch (e) {
        console.error('Download failed:', e);
        btnElement.innerHTML = '❌';
        setTimeout(() => {
            btnElement.innerHTML = originalText;
            btnElement.disabled = false;
        }, 2000);
    }
}

async function downloadFileUI(fileName, normalizedData, btnElement) {
    const originalText = btnElement.innerHTML;

    const realUsage = await offlineStorage.getActualOfflineUsage();
    if (realUsage.usage > 500 * 1024 * 1024) {
        if (!confirm(`⚠️ Offline downloads use over 500MB (${realUsage.usageMB}MB used). Downloading more content may slow your device. Continue?`)) {
            return;
        }
    }

    btnElement.disabled = true;
    btnElement.innerHTML = '⏳';

    try {
        await offlineStorage.downloadFileForOffline(
            fileName, normalizedData,
            (done, total) => {
                const pct = total > 0 ? Math.round((done / total) * 100) : 100;
                btnElement.innerHTML = `⏳ ${pct}%`;
            }
        );
        btnElement.innerHTML = '✅';
        btnElement.classList.add('downloaded');
        btnElement.title = 'Available offline (click to remove)';
        btnElement.disabled = false;
    } catch (e) {
        console.error('Download failed:', e);
        btnElement.innerHTML = '❌';
        setTimeout(() => {
            btnElement.innerHTML = originalText;
            btnElement.disabled = false;
        }, 2000);
    }
}

async function checkAndShowOfflineStatus() {
    const indicator = document.getElementById('offlineIndicator');
    if (!indicator) return;

    if (!navigator.onLine) {
        indicator.classList.add('show');
        indicator.textContent = '📴 Offline Mode';
    } else {
        indicator.classList.remove('show');
    }
}

window.addEventListener('online', checkAndShowOfflineStatus);
window.addEventListener('offline', checkAndShowOfflineStatus);

// ==================== SHARED CARD BUILDERS ====================
/* One place that knows how each question type is labelled and drawn, so
   practice mode, full-quiz mode and every re-render stay in sync. */
function buildExamBadge(q) {
    const examName = q.exam_name || q.exam_reference || '';
    if (!examName) return '';
    const isAdv = (q.exam_type && String(q.exam_type).toLowerCase().includes('advanced')) || String(examName).toUpperCase().includes('ADVANCED');
    const icon = isAdv ? '🔥' : '🎯';
    const tagClass = isAdv ? 'question-exam-tag advanced' : 'question-exam-tag mains';
    return `<span class="${tagClass}">${icon} ${escapeHtml(examName)}</span>`;
}

function getTypeLabel(q) {
    const t = (q.type || '').toLowerCase();
    if (t.includes('paragraph') || t.includes('comprehension')) return 'comprehension';
    if (t === 'multi_mcq' || t === 'multi' || t === 'multiple') return 'multi';
    if (t === 'integer' || t === 'numerical') return 'integer';
    if (t === 'fill_blank' || t === 'subjective' || t === 'notebook') return 'subjective';
    return 'single';
}

function formatQuizHeaderTitle(raw) {
    if (!raw) return '';
    const s = String(raw).trim();
    // 1. Lecture DPP (e.g. "DPP of Lec 8", "DPP on Lecture 08", "DPP 08 (Lecture 08)", "Lec 04 DPP")
    const mLec = s.match(/(?:dpp.*?lec(?:ture)?\s*[:#\-_]?\s*0*(\d+))|(?:lec(?:ture)?\s*[:#\-_]?\s*0*(\d+).*?dpp)/i);
    if (mLec) {
        const num = mLec[1] || mLec[2];
        return `DPP L${num}`;
    }
    // 2. DPP Number (e.g. "Basic Concepts and Institutions : DPP 01 || MCQ QUIZ", "DPP-02", "DPP 3")
    const mDpp = s.match(/\bdpp\s*[:#\-_]?\s*0*(\d+)/i);
    if (mDpp) {
        return `DPP ${mDpp[1]}`;
    }
    // 3. Plain DPP
    if (/\bdpp\b/i.test(s)) {
        return 'DPP';
    }
    return s;
}

function getActiveQuestionText(q) {
    if (typeof currentLanguage !== 'undefined' && currentLanguage === 'hi' && q.translations && q.translations.hi && q.translations.hi.question) {
        return q.translations.hi.question;
    }
    return q.question || '';
}

function getActiveExplanationText(q) {
    if (typeof currentLanguage !== 'undefined' && currentLanguage === 'hi' && q.translations && q.translations.hi && q.translations.hi.explanation) {
        return q.translations.hi.explanation;
    }
    return q.explanation || '';
}

function getActiveOptions(q) {
    if (typeof currentLanguage !== 'undefined' && currentLanguage === 'hi' && q.translations && q.translations.hi && q.translations.hi.options && q.translations.hi.options.length) {
        return q.translations.hi.options;
    }
    return q.options || [];
}

function isImageInText(imgUrl, text) {
    if (!imgUrl || !text || typeof text !== 'string') return false;
    if (!text.includes('<img')) return false;
    if (text.includes(imgUrl)) return true;
    const cleanImg = String(imgUrl).replace(/^https?:\/\//i, '').split('?')[0].split('#')[0];
    if (text.includes(cleanImg)) return true;
    const segments = cleanImg.split('/');
    const filename = segments.pop();
    if (filename && filename.length >= 6 && text.includes(filename)) {
        return true;
    }
    return false;
}
window.isImageInText = isImageInText;

function getActiveQuestionImages(q) {
    let imgs = [];
    if (typeof currentLanguage !== 'undefined' && currentLanguage === 'hi' && q.translations && q.translations.hi) {
        if (Array.isArray(q.translations.hi.images) && q.translations.hi.images.length > 0) {
            imgs = q.translations.hi.images;
        } else if (q.translations.hi.image_url || q.translations.hi.image) {
            imgs = [q.translations.hi.image_url || q.translations.hi.image];
        }
    }
    if (imgs.length === 0) {
        if (Array.isArray(q.images) && q.images.length > 0) {
            imgs = q.images;
        } else {
            const single = q.image_url || q.image || null;
            if (single) imgs = [single];
        }
    }
    const qText = getActiveQuestionText(q);
    if (!qText || !qText.includes('<img')) return imgs;
    return imgs.filter(img => !isImageInText(img, qText));
}

function getActiveQuestionImage(q) {
    const list = getActiveQuestionImages(q);
    return list.length > 0 ? list[0] : null;
}

function getActiveExplanationImages(q) {
    let imgs = [];
    if (typeof currentLanguage !== 'undefined' && currentLanguage === 'hi' && q.translations && q.translations.hi) {
        if (Array.isArray(q.translations.hi.explanation_images) && q.translations.hi.explanation_images.length > 0) {
            imgs = q.translations.hi.explanation_images;
        } else if (q.translations.hi.explanation_image) {
            imgs = [q.translations.hi.explanation_image];
        }
    }
    if (imgs.length === 0) {
        if (Array.isArray(q.explanation_images) && q.explanation_images.length > 0) {
            imgs = q.explanation_images;
        } else if (q.explanation_image) {
            imgs = [q.explanation_image];
        }
    }
    const expText = getActiveExplanationText(q);
    if (!expText || !expText.includes('<img')) return imgs;
    return imgs.filter(img => !isImageInText(img, expText));
}

function getActiveExplanationImage(q) {
    const list = getActiveExplanationImages(q);
    return list.length > 0 ? list[0] : null;
}

function getActiveOptionImages(q) {
    if (typeof currentLanguage !== 'undefined' && currentLanguage === 'hi' && q.translations && q.translations.hi && q.translations.hi.optionImages && q.translations.hi.optionImages.length) {
        return q.translations.hi.optionImages;
    }
    return q.optionImages || [];
}

function isAcrollyContent(q) {
    if (!q) return false;
    if (q.id && (String(q.id).includes('acrolly') || String(q.id).includes('jee_mains_') || String(q.id).includes('jee_jee_'))) return true;
    if (q.exam_reference && String(q.exam_reference).startsWith('JEE_MAINS_')) return true;
    if (typeof currentFileName === 'string' && (currentFileName.includes('jee-chapterwise') || currentFileName.includes('jee-mains-tests'))) return true;
    return false;
}

function isPyqhubContent(q) {
    if (!q) return false;
    if (q.id && String(q.id).includes('pyqhub')) return true;
    if (typeof currentFileName === 'string' && currentFileName.includes('pyqhub')) return true;
    return false;
}

function renderSmartQuestionText(q) {
    const raw = getActiveQuestionText(q);
    if (!raw) return '';
    const fnAcro = typeof renderAcrollyText === 'function' ? renderAcrollyText : (typeof window !== 'undefined' ? window.renderAcrollyText : null);
    const fnPyq = typeof renderPyqhubText === 'function' ? renderPyqhubText : (typeof window !== 'undefined' ? window.renderPyqhubText : null);
    if (isAcrollyContent(q) && fnAcro) {
        return fnAcro(raw);
    }
    if (isPyqhubContent(q) && fnPyq) {
        return fnPyq(raw);
    }
    return safeHtml(raw);
}

function renderSmartExplanationText(q) {
    const raw = getActiveExplanationText(q);
    if (!raw) return '';
    const fnAcro = typeof renderAcrollyText === 'function' ? renderAcrollyText : (typeof window !== 'undefined' ? window.renderAcrollyText : null);
    const fnPyq = typeof renderPyqhubText === 'function' ? renderPyqhubText : (typeof window !== 'undefined' ? window.renderPyqhubText : null);
    if (isAcrollyContent(q) && fnAcro) {
        return fnAcro(raw);
    }
    if (isPyqhubContent(q) && fnPyq) {
        return fnPyq(raw);
    }
    return safeHtml(raw);
}

function renderSmartOptionText(q, opt) {
    if (!opt && opt !== 0) return '';
    const fnAcroOpt = typeof renderAcrollyOption === 'function' ? renderAcrollyOption : (typeof window !== 'undefined' ? window.renderAcrollyOption : null);
    const fnPyqOpt = typeof renderPyqhubOption === 'function' ? renderPyqhubOption : (typeof window !== 'undefined' ? window.renderPyqhubOption : null);
    if (isAcrollyContent(q) && fnAcroOpt) {
        const cleaned = fnAcroOpt(opt);
        return safeHtml(cleaned);
    }
    if (isPyqhubContent(q) && fnPyqOpt) {
        const cleaned = fnPyqOpt(opt);
        return safeHtml(cleaned);
    }
    return safeHtml(opt);
}

window.renderSmartQuestionText = renderSmartQuestionText;
window.renderSmartExplanationText = renderSmartExplanationText;
window.renderSmartOptionText = renderSmartOptionText;
window.getActiveQuestionText = getActiveQuestionText;
window.getActiveExplanationText = getActiveExplanationText;
window.getActiveOptions = getActiveOptions;
window.getActiveQuestionImage = getActiveQuestionImage;
window.getActiveQuestionImages = getActiveQuestionImages;
window.getActiveExplanationImage = getActiveExplanationImage;
window.getActiveExplanationImages = getActiveExplanationImages;
window.getActiveOptionImages = getActiveOptionImages;

// ==================== AHEAD-OF-TIME IMAGE PRELOADER ====================
const _preloadedImageUrls = new Set();
const _fullyLoadedImageUrls = new Set();
const _imageDimensionCache = new Map();
let _idlePreloadHandle = null;

try {
    const savedDims = JSON.parse(sessionStorage.getItem('quizzy-img-dims') || '{}');
    if (savedDims && typeof savedDims === 'object') {
        Object.keys(savedDims).forEach(k => {
            const d = savedDims[k];
            if (d && d.w > 0 && d.h > 0) _imageDimensionCache.set(k, d);
        });
    }
} catch (e) {}

function _recordImageDimensions(url, w, h) {
    if (!url || !w || !h) return;
    _imageDimensionCache.set(url, { w, h });
    try {
        const stored = JSON.parse(sessionStorage.getItem('quizzy-img-dims') || '{}');
        const keys = Object.keys(stored);
        if (keys.length > 400) delete stored[keys[0]];
        stored[url] = { w, h };
        sessionStorage.setItem('quizzy-img-dims', JSON.stringify(stored));
    } catch (e) {}
}

function _scanInlineImgUrls(html, out) {
    if (!html || typeof html !== 'string') return;
    const re = /<img[^>]+src\s*=\s*["']([^"']+)["'][^>]*>/gi;
    let m;
    while ((m = re.exec(html)) !== null) {
        if (m[1]) out.push(m[1].trim());
    }
}

function extractQuestionImageUrls(q) {
    if (!q) return [];
    const urls = [];
    const qImgs = typeof getActiveQuestionImages === 'function' 
        ? getActiveQuestionImages(q) 
        : ((q.images && q.images.length) ? q.images : (q.image_url ? [q.image_url] : []));
    if (Array.isArray(qImgs)) urls.push(...qImgs);

    const optImgs = typeof getActiveOptionImages === 'function'
        ? getActiveOptionImages(q)
        : (q.optionImages || []);
    if (Array.isArray(optImgs)) urls.push(...optImgs);

    const expImgs = typeof getActiveExplanationImages === 'function'
        ? getActiveExplanationImages(q)
        : (q.explanation_images || (q.explanation_image ? [q.explanation_image] : []));
    if (Array.isArray(expImgs)) urls.push(...expImgs);

    _scanInlineImgUrls(typeof getActiveQuestionText === 'function' ? getActiveQuestionText(q) : q.question, urls);
    _scanInlineImgUrls(typeof getActiveExplanationText === 'function' ? getActiveExplanationText(q) : q.explanation, urls);

    return urls.filter(u => u && typeof u === 'string' && !u.startsWith('data:') && !u.startsWith('blob:'));
}

function markQuestionImageLoaded(img, url) {
    const keyUrl = (img && img.dataset && img.dataset.originalUrl) || url;
    if (keyUrl) _fullyLoadedImageUrls.add(keyUrl);
    if (url) _fullyLoadedImageUrls.add(url);
    if (img) {
        if (img.naturalWidth > 0 && img.naturalHeight > 0) {
            _recordImageDimensions(keyUrl || url, img.naturalWidth, img.naturalHeight);
        }
        img.classList.add('loaded');
        const wrap = img.closest('.image-question-wrap') || img.parentElement;
        if (wrap) {
            wrap.classList.remove('is-loading');
            wrap.style.aspectRatio = '';
            wrap.style.width = '';
            wrap.style.maxWidth = '';
            wrap.style.minHeight = '';
            const shimmer = wrap.querySelector('.image-skeleton-shimmer');
            if (shimmer) shimmer.remove();
        }
    }
}
window.markQuestionImageLoaded = markQuestionImageLoaded;

function renderQuestionImageWrapHtml(url, altText, extraClass, dimHint) {
    const offlineSrc = (typeof offlineStorage !== 'undefined' && typeof offlineStorage.getCachedOfflineImageUrlSync === 'function')
        ? offlineStorage.getCachedOfflineImageUrlSync(url)
        : null;
    const initialSrc = offlineSrc || url;
    const isReady = Boolean(offlineSrc) || _fullyLoadedImageUrls.has(url);
    const loadingCls = isReady ? '' : ' is-loading';

    const cachedDim = _imageDimensionCache.get(url);
    const w = (dimHint && dimHint.width > 0) ? dimHint.width : (cachedDim ? cachedDim.w : 0);
    const h = (dimHint && dimHint.height > 0) ? dimHint.height : (cachedDim ? cachedDim.h : 0);
    const explicitW = dimHint && dimHint.explicitWidth > 0 ? dimHint.explicitWidth : 0;

    let wrapStyle = '';
    if (!isReady && w > 0 && h > 0) {
        wrapStyle = ` style="aspect-ratio:${w} / ${h};width:min(${w}px, 100%);max-height:42vh;min-height:0;"`;
    }
    const imgStyle = explicitW ? ` style="width:${explicitW}px;max-width:100%;height:auto;"` : '';
    const dimAttrs = `${w > 0 ? ` width="${w}"` : ''}${h > 0 ? ` height="${h}"` : ''}`;

    const shimmerHtml = isReady ? '' : `<div class="image-skeleton-shimmer"><span class="image-skeleton-icon">🖼️</span><span>Loading diagram...</span></div>`;
    return `
        <div class="image-question-wrap${loadingCls}${extraClass ? ' ' + extraClass : ''}"${wrapStyle}>
            ${shimmerHtml}
            <img src="${initialSrc}" class="question-image${isReady ? ' loaded' : ''}" alt="${escapeHtml(altText || 'Question Diagram')}"${dimAttrs}${imgStyle} loading="eager" fetchpriority="high" decoding="async" data-original-url="${url}" onload="markQuestionImageLoaded(this, '${url}')" onerror="handleImageError(this)" onclick="openImageZoom(this.src)">
        </div>
    `;
}
window.renderQuestionImageWrapHtml = renderQuestionImageWrapHtml;

function preloadSingleImageUrl(url) {
    if (!url || _preloadedImageUrls.has(url)) return;
    _preloadedImageUrls.add(url);

    const onDone = (imgEl) => {
        _fullyLoadedImageUrls.add(url);
        if (imgEl && imgEl.naturalWidth > 0 && imgEl.naturalHeight > 0) {
            _recordImageDimensions(url, imgEl.naturalWidth, imgEl.naturalHeight);
        }
    };

    // Resolve local IndexedDB offline blob first so downloaded exercises never swap URLs on render
    if (typeof offlineStorage !== 'undefined' && typeof offlineStorage.resolveOfflineImageUrl === 'function') {
        offlineStorage.resolveOfflineImageUrl(url).then(resolved => {
            const target = resolved || url;
            const img = new Image();
            img.decoding = 'async';
            img.onload = () => onDone(img);
            img.src = target;
        }).catch(() => {
            const img = new Image();
            img.decoding = 'async';
            img.onload = () => onDone(img);
            img.src = url;
        });
    } else {
        const img = new Image();
        img.decoding = 'async';
        img.onload = () => onDone(img);
        img.src = url;
    }
}

function preloadUpcomingImages(currentIndex, windowSize = 5) {
    if (!Array.isArray(questions) || questions.length === 0) return;

    for (let i = 1; i <= windowSize; i++) {
        const nextIdx = currentIndex + i;
        if (nextIdx < questions.length) {
            const urls = extractQuestionImageUrls(questions[nextIdx]);
            urls.forEach(preloadSingleImageUrl);
        }
    }

    if (currentIndex > 0) {
        const prevUrls = extractQuestionImageUrls(questions[currentIndex - 1]);
        prevUrls.forEach(preloadSingleImageUrl);
    }

    scheduleIdlePreload();
}

function scheduleIdlePreload() {
    if (_idlePreloadHandle) {
        if (typeof cancelIdleCallback === 'function') cancelIdleCallback(_idlePreloadHandle);
        else clearTimeout(_idlePreloadHandle);
    }

    const runIdle = () => {
        if (!Array.isArray(questions)) return;
        let idx = 0;
        const total = questions.length;
        
        function processNext() {
            while (idx < total) {
                const q = questions[idx++];
                const urls = extractQuestionImageUrls(q);
                const unhandled = urls.filter(u => !_preloadedImageUrls.has(u));
                if (unhandled.length > 0) {
                    unhandled.forEach(preloadSingleImageUrl);
                    _idlePreloadHandle = setTimeout(processNext, 120);
                    return;
                }
            }
        }
        processNext();
    };

    if (typeof requestIdleCallback === 'function') {
        _idlePreloadHandle = requestIdleCallback(runIdle, { timeout: 3000 });
    } else {
        _idlePreloadHandle = setTimeout(runIdle, 800);
    }
}

window.preloadUpcomingImages = preloadUpcomingImages;
window.extractQuestionImageUrls = extractQuestionImageUrls;

function buildQuestionBody(q, idx) {
    if (q.type === 'image_mcq') return renderImageMCQ(q, idx);
    if (q.type === 'integer' || q.type === 'paragraph_integer') return renderInteger(q, idx);
    if (q.type === 'mcq' || q.type === 'multi_mcq' || q.type === 'paragraph_mcq') return renderMCQ(q, idx);
    return renderFillBlank(q, idx); // fill_blank / untyped
}

/* Inner HTML of a question card (everything inside .question-card). */
function buildQuestionCardInner(q, idx, total) {
    const inBookmarkMode = (typeof isBookmarkSession !== 'undefined' && isBookmarkSession) || currentMode === 'bookmark';
    const isBookmarked = inBookmarkMode
        ? (typeof isQuestionBookmarked === 'function' && q.origChapterId ? isQuestionBookmarked(q.origChapterId, q.origIndex) : true)
        : ((typeof isQuestionBookmarked === 'function' && currentChapter) ? isQuestionBookmarked(currentChapter.id, idx) : false);
    const bookmarkAction = inBookmarkMode ? `removeFromBookmarkFolder(${idx})` : `toggleBookmark(${idx})`;
    const bookmarkTitle = inBookmarkMode
        ? (isBookmarked ? 'Remove from this folder' : 'Bookmark this question')
        : (isBookmarked ? 'Bookmarked' : 'Bookmark this question');
    const displayNumber = inBookmarkMode ? (idx + 1) : (q.originalNumber || (idx + 1));
    const questionLabel = `Q. ${displayNumber}`;

    const topicLabel = q.subtopic || q.sub_category || q.topicName || q.topic || (currentChapter ? currentChapter.name : '');
    const examBadge = buildExamBadge(q);
    const qText = getActiveQuestionText(q);
    const qImages = getActiveQuestionImages(q);
    const hasHi = Boolean(q.translations && q.translations.hi);

    const stemContent = `
        <div class="question-card-header">
            <div class="question-meta-group">
                <span class="question-number">${questionLabel}</span>
                <span class="meta-dot">·</span>
                <span class="type-badge">${getTypeLabel(q)}</span>

                ${examBadge}
            </div>
            <div class="question-card-top-actions">
                <button class="bookmark-btn ${isBookmarked ? 'active' : ''}" onclick="${bookmarkAction}" title="${bookmarkTitle}">
                    🔖
                </button>
            </div>
        </div>
        ${q.passage ? `
            <div class="common-passage-box" style="background:var(--bg-secondary); border:1px solid var(--border); border-left:4px solid var(--accent); border-radius:8px; padding:1rem; margin-bottom:1rem;">
                <div style="font-weight:700; font-size:0.85rem; color:var(--accent); margin-bottom:0.4rem; display:flex; align-items:center; gap:0.4rem;">
                    <span>📖</span><span>Common Comprehension Passage</span>
                </div>
                <div style="line-height:1.6; font-size:0.95rem;">${renderSmartQuestionText({question: q.passage, id: q.id})}</div>
            </div>
        ` : ''}
        ${qText ? `<div class="question-text">${renderSmartQuestionText(q)}</div>` : ''}
        ${qImages.length > 1 ? `
            <div class="q-images-container" style="display:flex;flex-direction:column;gap:0.75rem;margin:0.75rem 0;">
                ${qImages.map((img, i) => renderQuestionImageWrapHtml(img, `Question Diagram ${i + 1}`)).join('')}
            </div>
        ` : (qImages.length === 1 && q.type !== 'image_mcq' ? `
            ${renderQuestionImageWrapHtml(qImages[0], 'Question Diagram')}
        ` : '')}
        ${q.matchLists ? buildMatchLists(q.matchLists) : ''}
    `;

function renderQuestionCardFooter(q, idx) {
    const savedNote = typeof getQuestionBookmarkNote === 'function' ? getQuestionBookmarkNote(q, idx) : '';
    if (savedNote) {
        return `
            <div class="question-card-footer">
                <div class="q-note-saved-box">
                    <div class="q-note-saved-head">
                        <span>📝 Note</span>
                        <button type="button" class="q-note-edit-btn" onclick="openQuestionNoteEditor(${idx})">✏️ Edit</button>
                    </div>
                    <div class="q-note-saved-text">${escapeHtml(savedNote)}</div>
                </div>
            </div>
        `;
    }
    return `
        <div class="question-card-footer">
            <button type="button" class="q-note-add-btn" onclick="openQuestionNoteEditor(${idx})">📝 Add Note</button>
        </div>
    `;
}
window.renderQuestionCardFooter = renderQuestionCardFooter;

    return `
        ${stemContent}
        ${buildQuestionBody(q, idx)}
        ${renderQuestionCardFooter(q, idx)}
    `;
}
window.buildQuestionCardInner = buildQuestionCardInner;

/* Renders a reconstructed "List-I / List-II" matching table
   matching textbook / exam styling with borders and label cells. */
function buildMatchLists(matchLists) {
    if (!matchLists) return '';
    const listI = matchLists.listI || { title: 'Column I', items: [] };
    const listII = matchLists.listII || { title: 'Column II', items: [] };
    const itemsI = listI.items || [];
    const itemsII = listII.items || [];
    const maxLen = Math.max(itemsI.length, itemsII.length);
    if (maxLen === 0) return '';

    // If either column has no content across all rows, do not draw a broken/empty table
    const hasAnyI = itemsI.some(it => Boolean(it && ((it.text && it.text.trim()) || (it.title && it.title.trim()) || it.image_url || it.image || it.imageUrl)));
    const hasAnyII = itemsII.some(it => Boolean(it && ((it.text && it.text.trim()) || (it.title && it.title.trim()) || it.image_url || it.image || it.imageUrl)));
    if (!hasAnyI || !hasAnyII) return '';

    const defaultLabelsI = ['A', 'B', 'C', 'D', 'E', 'F'];
    const defaultLabelsII = ['p', 'q', 'r', 's', 't', 'u'];

    function formatLabel(lbl, defaultVal) {
        let raw = String(lbl || defaultVal || '').trim();
        if (!raw) return '';
        if (raw.startsWith('(') && raw.endsWith(')')) return raw;
        return `(${raw})`;
    }

    let rowsHtml = '';
    for (let i = 0; i < maxLen; i++) {
        const itI = itemsI[i];
        const itII = itemsII[i];
        const hasContentI = Boolean(itI && ((itI.text && itI.text.trim()) || (itI.title && itI.title.trim()) || itI.image_url || itI.image || itI.imageUrl));
        const labelI = hasContentI ? formatLabel(itI.label || itI.key, defaultLabelsI[i]) : '';
        const textI = itI ? (itI.text || itI.title || '') : '';
        const imgI = itI ? resolveImageUrl(itI.image_url || itI.image || itI.imageUrl || null) : null;

        const hasContentII = Boolean(itII && ((itII.text && itII.text.trim()) || (itII.title && itII.title.trim()) || itII.image_url || itII.image || itII.imageUrl));
        const labelII = hasContentII ? formatLabel(itII.label || itII.key, defaultLabelsII[i]) : '';
        const textII = itII ? (itII.text || itII.title || '') : '';
        const imgII = itII ? resolveImageUrl(itII.image_url || itII.image || itII.imageUrl || null) : null;

        rowsHtml += `
            <tr>
                <td class="match-col-label">${escapeHtml(labelI)}</td>
                <td class="match-col-content">
                    ${imgI ? `<div class="match-item-img-wrap"><img src="${imgI}" class="match-item-img" alt="Diagram ${escapeHtml(labelI)}" loading="lazy"></div>` : ''}
                    ${textI ? `<div class="match-item-text">${safeHtml(textI)}</div>` : ''}
                </td>
                <td class="match-col-label">${escapeHtml(labelII)}</td>
                <td class="match-col-content">
                    ${imgII ? `<div class="match-item-img-wrap"><img src="${imgII}" class="match-item-img" alt="Diagram ${escapeHtml(labelII)}" loading="lazy"></div>` : ''}
                    ${textII ? `<div class="match-item-text">${safeHtml(textII)}</div>` : ''}
                </td>
            </tr>
        `;
    }

    return `
        <div class="match-table-wrap">
            <table class="match-table">
                <thead>
                    <tr>
                        <th colspan="2" class="match-th">${escapeHtml(listI.title || 'Column I')}</th>
                        <th colspan="2" class="match-th">${escapeHtml(listII.title || 'Column II')}</th>
                    </tr>
                </thead>
                <tbody>
                    ${rowsHtml}
                </tbody>
            </table>
        </div>
    `;
}

function renderVideoFacade(video, id, questionText) {
    if (!video || (!video.embed_url && !video.url)) return '';
    let embedUrl = video.embed_url || '';
    let directUrl = video.url || '';
    let yId = '';
    const m = String(video.url || video.embed_url || '').match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=))([\w-]{11})/);
    if (m) {
        yId = m[1];
        if (!embedUrl) embedUrl = `https://www.youtube-nocookie.com/embed/${yId}`;
        if (!directUrl) directUrl = `https://www.youtube.com/watch?v=${yId}`;
    }
    const thumb = video.thumbnail || (yId ? `https://img.youtube.com/vi/${yId}/hqdefault.jpg` : '');
    const duration = video.duration ? `<span class="solution-video-time-tag">⏱ ${escapeHtml(video.duration)}</span>` : '';

    let title = video.title || '';
    if (!title && questionText) {
        const cleanQ = (typeof stripHtml === 'function' ? stripHtml(questionText) : String(questionText).replace(/<[^>]*>/g, '')).trim();
        title = cleanQ.length > 90 ? cleanQ.substring(0, 90) + '...' : cleanQ;
    }
    if (!title) title = 'Video Solution';

    const safeTitle = escapeHtml(title);
    const safeTitleAttr = escapeHtmlAttr(title);
    const safeEmbed = escapeHtmlAttr(embedUrl);
    const safeDirect = escapeHtmlAttr(directUrl);

    return `
        <div class="solution-video-card">
            <div class="solution-video-card-inner">
                <div class="solution-video-thumb-col" onclick="openVideoModal('${safeEmbed}', '${safeDirect}', '${safeTitleAttr}')" title="Play Video Solution">
                    ${thumb ? `<img src="${escapeHtmlAttr(thumb)}" alt="Video Solution" class="solution-video-thumb" loading="lazy">` : `<div class="solution-video-thumb-placeholder">▶</div>`}
                    <div class="solution-video-play-overlay">
                        <svg viewBox="0 0 24 24" fill="currentColor" width="22" height="22">
                            <path d="M8 5.14v13.72a1 1 0 0 0 1.5.86l11-6.86a1 1 0 0 0 0-1.72l-11-6.86a1 1 0 0 0-1.5.86z"/>
                        </svg>
                    </div>
                </div>
                <div class="solution-video-info-col">
                    <div class="solution-video-title" onclick="openVideoModal('${safeEmbed}', '${safeDirect}', '${safeTitleAttr}')">${safeTitle}</div>
                    ${duration ? `<div class="solution-video-meta">${duration}</div>` : ''}
                    <div class="solution-video-actions">
                        <button type="button" class="btn-play-video" onclick="openVideoModal('${safeEmbed}', '${safeDirect}', '${safeTitleAttr}')" title="Play Video Solution">
                            <span class="btn-play-ico">▶</span><span class="btn-play-text"> Play Video</span>
                        </button>
                        ${directUrl ? `
                        <a href="${safeDirect}" target="_blank" rel="noopener noreferrer" class="btn-yt-app" title="Watch in YouTube App">
                            <span class="btn-yt-ico"><svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" style="vertical-align:middle;display:inline-block;"><path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/></svg></span><span class="btn-yt-text"> YouTube App</span>
                        </a>` : ''}
                    </div>
                </div>
            </div>
        </div>
    `;
}

function openVideoModal(embedUrl, directUrl, title) {
    let modal = document.getElementById('videoPlayerModal');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'videoPlayerModal';
        modal.className = 'video-modal-overlay';
        modal.addEventListener('click', function(e) {
            if (e.target === modal) closeVideoModal();
        });
        document.body.appendChild(modal);
    }
    const sep = embedUrl.includes('?') ? '&' : '?';
    const autoplayEmbed = embedUrl + sep + 'autoplay=1&rel=0&enablejsapi=1';

    modal.innerHTML = `
        <div class="video-modal-dialog">
            <div class="video-modal-header">
                <div class="video-modal-title">
                    <span class="vm-red-ico">▶</span>
                    <span class="vm-title-text">${escapeHtml(title || 'Video Solution')}</span>
                </div>
                <div class="video-modal-header-actions">
                    ${directUrl ? `
                    <a href="${escapeHtmlAttr(directUrl)}" target="_blank" rel="noopener noreferrer" class="vm-btn-app" title="Watch in YouTube App">
                        <span class="btn-yt-ico"><svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" style="vertical-align:middle;display:inline-block;"><path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/></svg></span><span class="btn-yt-text"> YouTube App</span>
                    </a>` : ''}
                    <button type="button" class="vm-btn-close" onclick="closeVideoModal()" aria-label="Close video">✕</button>
                </div>
            </div>
            <div class="video-modal-body">
                <div class="video-modal-iframe-wrap">
                    <iframe id="videoModalIframe" src="${escapeHtmlAttr(autoplayEmbed)}"
                            title="Video Solution"
                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                            allowfullscreen>
                    </iframe>
                </div>
            </div>
            <div class="video-modal-footer">
                💡 If embedded video doesn't load on your device, tap <strong>↗ YouTube App</strong> to watch directly.
            </div>
        </div>
    `;
    modal.classList.add('active');
    document.body.classList.add('video-modal-open');
}

function closeVideoModal() {
    const modal = document.getElementById('videoPlayerModal');
    if (modal) {
        modal.classList.remove('active');
        modal.innerHTML = '';
    }
    document.body.classList.remove('video-modal-open');
}
window.renderVideoFacade = renderVideoFacade;
window.openVideoModal = openVideoModal;
window.closeVideoModal = closeVideoModal;

function renderExplanationBlock(q, revealed) {
    const expText = getActiveExplanationText(q);
    const expImages = getActiveExplanationImages(q);
    const hasVideo = Boolean(q.video && (q.video.embed_url || q.video.url));
    if (!expText && expImages.length === 0 && !hasVideo) return '';
    return `
        <div class="explanation-box ${revealed ? 'show' : ''}">
            <h4>💡 Explanation</h4>
            ${expText ? `<div class="explanation-text" style="line-height: 1.7; margin-top: 0.5rem;">${renderSmartExplanationText(q)}</div>` : ''}
            ${expImages.length > 1 ? `
                <div class="exp-images-container" style="display:flex;flex-direction:column;gap:0.75rem;margin:0.75rem 0;">
                    ${expImages.map((img, i) => `
                        <img class="explanation-img" src="${img}" alt="Explanation Diagram ${i + 1}" loading="lazy" data-original-url="${img}" onerror="handleImageError(this)" onclick="openImageZoom(this.src)">
                    `).join('')}
                </div>
            ` : (expImages.length === 1 ? `
                <img class="explanation-img" src="${expImages[0]}" alt="Explanation Diagram" loading="lazy" data-original-url="${expImages[0]}" onerror="handleImageError(this)" onclick="openImageZoom(this.src)">
            ` : '')}
            ${hasVideo ? renderVideoFacade(q.video, q.id, q.question) : ''}
        </div>
    `;
}

// Shared `typesetMath` lives in quiz-core.js (queued & blink-free). Keep a
// local safety fallback ONLY if quiz-render.js is loaded without quiz-core.js.
if (typeof window !== 'undefined' && typeof window.typesetMath !== 'function') {
    window.typesetMath = function(el) {
        if (!el) return Promise.resolve();
        if (window.MathJax && window.MathJax.typesetPromise) {
            return window.MathJax.typesetPromise([el]).catch(err => console.warn('MathJax error:', err));
        }
        return Promise.resolve();
    };
}

/* Redraw a single card wherever it currently lives (practice or full quiz). */
function refreshQuestionCard(idx) {
    const card = (typeof getQuestionCardElement === 'function')
        ? getQuestionCardElement(idx)
        : document.getElementById(`fullQ-${idx}`);
    if (!card) return;
    card.classList.remove('has-split-options');
    card.innerHTML = buildQuestionCardInner(questions[idx], idx, questions.length);

    // Instantly reveal any images that are already complete in browser/memory cache
    card.querySelectorAll('.image-question-wrap img').forEach(img => {
        if (img.complete && img.naturalHeight !== 0) {
            if (img.parentElement) img.parentElement.classList.remove('is-loading');
            img.classList.add('loaded');
        }
    });

    typesetMath(card);
    loadOfflineImagesInContainer(card);

    // Revealing an answer is progress worth remembering.
    if (typeof recordStudySession === 'function') recordStudySession();
    if (typeof saveActiveExercise === 'function') saveActiveExercise();
}

// ==================== PRE-RENDERED QUESTION BUFFER ====================
let _renderedChapterId = null;
let _renderedTopicName = null;
let _renderedLanguage = null;

function clearQuestionBuffer() {
    _renderedChapterId = null;
    _renderedTopicName = null;
    _renderedLanguage = null;
    window._renderedQuestionsRef = null;
    const container = document.getElementById('quizContainer');
    if (container) container.innerHTML = '';
}
window.clearQuestionBuffer = clearQuestionBuffer;

function createQuestionCardElement(idx) {
    if (!Array.isArray(questions) || idx < 0 || idx >= questions.length) return null;
    const q = questions[idx];
    if (!q) return null;
    const total = questions.length;
    const card = document.createElement('div');
    card.className = 'question-card';
    card.id = `qCard-${idx}`;
    card.dataset.qIndex = String(idx);
    card.innerHTML = buildQuestionCardInner(q, idx, total);

    // Instantly reveal any images that are already complete in browser/memory cache
    card.querySelectorAll('.image-question-wrap img').forEach(img => {
        if (img.complete && img.naturalHeight !== 0) {
            if (img.parentElement) img.parentElement.classList.remove('is-loading');
            img.classList.add('loaded');
        }
    });

    // Run math typesetting on this card element ahead of time
    typesetMath(card);

    // Load offline images from IndexedDB if downloaded
    loadOfflineImagesInContainer(card);

    return card;
}
window.createQuestionCardElement = createQuestionCardElement;

function preloadAheadCards(centerIndex, bufferSize = 5) {
    const container = document.getElementById('quizContainer');
    if (!container || !Array.isArray(questions)) return;
    const total = questions.length;
    const contPanel = document.getElementById('quizContinuePanel');

    // Pre-render upcoming questions ahead
    for (let i = 1; i <= bufferSize; i++) {
        const nextIdx = centerIndex + i;
        if (nextIdx < total && !document.getElementById(`qCard-${nextIdx}`)) {
            const aheadCard = createQuestionCardElement(nextIdx);
            if (aheadCard) {
                aheadCard.style.display = 'none';
                if (contPanel && contPanel.parentNode === container) {
                    container.insertBefore(aheadCard, contPanel);
                } else {
                    container.appendChild(aheadCard);
                }
            }
        }
    }

    // Also ensure immediate previous card is ready if not present
    if (centerIndex > 0 && !document.getElementById(`qCard-${centerIndex - 1}`)) {
        const prevCard = createQuestionCardElement(centerIndex - 1);
        if (prevCard) {
            prevCard.style.display = 'none';
            const curCard = document.getElementById(`qCard-${centerIndex}`);
            if (curCard && curCard.parentNode === container) {
                container.insertBefore(prevCard, curCard);
            } else {
                container.appendChild(prevCard);
            }
        }
    }
}

function resolveBookmarkQuestionSource(q) {
    if (!q) return '';
    const chapLower = (q.origChapter || '').trim().toLowerCase();
    const chapFormattedLower = q.origChapter ? formatQuizHeaderTitle(q.origChapter).trim().toLowerCase() : '';

    if (q.origFile && typeof manifestRoot !== 'undefined' && manifestRoot && typeof findManifestFileMeta === 'function') {
        const meta = findManifestFileMeta(manifestRoot, q.origFile, []);
        if (meta) {
            const titleLower = (meta.title || '').trim().toLowerCase();
            if (meta.title && titleLower !== chapLower && titleLower !== chapFormattedLower) {
                return meta.title;
            }
            if (Array.isArray(meta.trail) && meta.trail.length > 0) {
                const cleanTrail = meta.trail
                    .map(t => String(t).replace(/^[^\w\d(]+/, '').trim())
                    .filter(Boolean);
                if (cleanTrail.length > 0) {
                    return cleanTrail.slice(-2).join(' · ');
                }
            }
        }
    }

    if (q.origSource) {
        const srcLower = q.origSource.trim().toLowerCase();
        if (srcLower !== chapLower && srcLower !== chapFormattedLower) {
            return q.origSource;
        }
    }

    if (q.origFile) {
        const parts = String(q.origFile).replace(/\\/g, '/').split('/').filter(Boolean);
        if (parts.length >= 2) {
            const parentFolder = parts[parts.length - 2].replace(/[_-]+/g, ' ').trim();
            if (parentFolder && parentFolder.toLowerCase() !== chapLower) {
                return parentFolder;
            }
        }
        const base = parts.pop().replace(/\.json$/i, '').replace(/[_-]+/g, ' ').trim();
        if (base.toLowerCase() !== chapLower) return base;
    }
    return '';
}

function updateQuizContextBar(prefix, sourceStr, chapStr, topicStr, qNumStr) {
    const bar = document.getElementById(prefix + 'ContextBar');
    if (!bar) return;
    const srcEl = document.getElementById(prefix + 'CtxSource');
    const srcSep = document.getElementById(prefix + 'CtxSourceSep');
    const chapEl = document.getElementById(prefix + 'CtxChapter');
    const sepEl = document.getElementById(prefix + 'CtxSep');
    const topicEl = document.getElementById(prefix + 'CtxTopic');
    const qNumSep = document.getElementById(prefix + 'CtxQNumSep');
    const qNumEl = document.getElementById(prefix + 'CtxQNum');

    const s = (sourceStr || '').trim();
    let c = (chapStr || '').trim();
    let t = (topicStr || '').trim();
    const qn = (qNumStr || '').trim();

    // Avoid showing two identical adjacent segments
    if (s && c && s.toLowerCase() === c.toLowerCase()) c = '';
    if (c && t && c.toLowerCase() === t.toLowerCase()) t = '';
    if (s && !c && t && s.toLowerCase() === t.toLowerCase()) t = '';

    if (srcEl) {
        srcEl.textContent = s;
        srcEl.style.display = s ? '' : 'none';
    }
    if (srcSep) {
        srcSep.style.display = (s && (c || t || qn)) ? '' : 'none';
    }
    if (chapEl) {
        chapEl.textContent = c;
        chapEl.style.display = c ? '' : 'none';
    }
    if (sepEl) {
        sepEl.style.display = (c && t) ? '' : 'none';
    }
    if (topicEl) {
        topicEl.textContent = t;
        topicEl.style.display = t ? '' : 'none';
    }
    if (qNumSep) {
        qNumSep.style.display = (qn && (s || c || t)) ? '' : 'none';
    }
    if (qNumEl) {
        qNumEl.textContent = qn;
        qNumEl.style.display = qn ? '' : 'none';
    }

    if (s || c || t || qn) {
        bar.classList.add('visible');
    } else {
        bar.classList.remove('visible');
    }
}

// ==================== QUESTION RENDERING ====================
function renderQuestion() {
    const total = Array.isArray(questions) ? questions.length : 0;
    if (total === 0 || currentQIndex < 0 || currentQIndex >= total) return;
    const q = questions[currentQIndex];
    const container = document.getElementById('quizContainer');
    if (!container) return;

    // Reset DOM card buffer only when the underlying question set, chapter, or language changes
    // (never wipe buffered cards just because the user crossed into a new topic within a chapter)
    const currLang = typeof currentLanguage !== 'undefined' ? currentLanguage : 'en';
    const currChapId = currentChapter ? currentChapter.id : null;
    if (currChapId !== _renderedChapterId || window._renderedQuestionsRef !== questions || currLang !== _renderedLanguage) {
        container.innerHTML = '';
        _renderedChapterId = currChapId;
        window._renderedQuestionsRef = questions;
        _renderedLanguage = currLang;
    }

    // Header & progress updates
    const progEl = document.getElementById('quizProgress');
    if (progEl) progEl.textContent = `${currentQIndex + 1} / ${total}`;

    const progFill = document.getElementById('progressFill');
    if (progFill) progFill.style.width = `${((currentQIndex + 1) / total) * 100}%`;

    const inBm = (typeof isBookmarkSession !== 'undefined' && isBookmarkSession) || currentMode === 'bookmark';

    const chapTitle = document.getElementById('quizChapterTitle');
    if (chapTitle) chapTitle.textContent = currentChapter ? formatQuizHeaderTitle(currentChapter.name) : '';

    const topicName = document.getElementById('quizTopicName');
    if (topicName) topicName.textContent = inBm ? '' : (q.topicName || '');

    if (typeof updateHeaderLangPills === 'function') updateHeaderLangPills();

    // Populate context bar: 4 steps (Source › Chapter › Topic › Q#) in bookmark mode, 2 steps otherwise
    if (inBm) {
        const srcStr = resolveBookmarkQuestionSource(q);
        const chapStr = q.origChapter ? formatQuizHeaderTitle(q.origChapter) : '';
        const topicStr = q.topicName || '';
        const qNumStr = q.originalNumber ? `Q. ${q.originalNumber}` : '';
        updateQuizContextBar('quiz', srcStr, chapStr, topicStr, qNumStr);
    } else {
        const chapName = currentChapter ? formatQuizHeaderTitle(currentChapter.name) : '';
        const topicStr = q.topicName || '';
        updateQuizContextBar('quiz', '', chapName, topicStr, '');
    }

    const btnPrev = document.getElementById('btnPrev');
    if (btnPrev) btnPrev.disabled = currentQIndex === 0;

    const nextInfo = typeof getNextTopicInfo === 'function' ? getNextTopicInfo() : null;
    const isLast = currentQIndex === total - 1;
    const btnNext = document.getElementById('btnNext');
    if (btnNext) {
        if (isLast) {
            btnNext.textContent = nextInfo ? `Next: ${nextInfo.name} →` : 'Finish →';
        } else {
            btnNext.textContent = 'Next →';
        }
    }

    // Hide any currently visible question cards
    const visibleCards = container.querySelectorAll('.question-card:not([style*="display: none"])');
    visibleCards.forEach(c => {
        if (c.id !== `qCard-${currentQIndex}`) {
            c.style.display = 'none';
        }
    });

    // Ensure continue panel container exists
    let contPanel = document.getElementById('quizContinuePanel');
    if (!contPanel) {
        contPanel = document.createElement('div');
        contPanel.id = 'quizContinuePanel';
        container.appendChild(contPanel);
    }
    if (isLast) {
        contPanel.innerHTML = buildContinuePanel(nextInfo);
        contPanel.style.display = '';
    } else {
        contPanel.innerHTML = '';
        contPanel.style.display = 'none';
    }

    // Show or create target card
    let targetCard = document.getElementById(`qCard-${currentQIndex}`);
    if (!targetCard) {
        targetCard = createQuestionCardElement(currentQIndex);
        if (targetCard) {
            if (contPanel && contPanel.parentNode === container) {
                container.insertBefore(targetCard, contPanel);
            } else {
                container.appendChild(targetCard);
            }
        }
    }
    if (targetCard) {
        targetCard.style.display = '';
        // Ensure any cached images complete in browser are visible
        targetCard.querySelectorAll('.image-question-wrap img').forEach(img => {
            if (img.complete && img.naturalHeight !== 0) {
                if (img.parentElement) img.parentElement.classList.remove('is-loading');
                img.classList.add('loaded');
            }
        });
        // Typeset math if not yet processed
        typesetMath(targetCard);
    }

    // Preload next 5 question cards in background
    preloadAheadCards(currentQIndex, 5);

    // Warm up image cache (ahead-of-time preloader)
    preloadUpcomingImages(currentQIndex, 5);

    if (typeof recordStudySession === 'function') recordStudySession();
    if (typeof renderQuestionGrid === 'function') renderQuestionGrid();
    if (typeof saveActiveExercise === 'function') saveActiveExercise();
}

/* Shown on the last question so the user can jump straight into the next
   topic (or next chapter) without going back through the menus. */
function buildContinuePanel(nextInfo) {
    if (!nextInfo) {
        return `
            <div class="continue-panel">
                <h3>That was the last question! 🎉</h3>
                <p>Nothing left in this set — see how you did.</p>
                <div class="continue-actions">
                    <button class="btn btn-primary" onclick="showResults()">📊 Show Results</button>
                </div>
            </div>
        `;
    }
    const kind = nextInfo.type === 'chapter' ? 'Next chapter' : 'Next topic';
    const meta = nextInfo.type === 'topic' && nextInfo.count
        ? `<span class="continue-count">${nextInfo.count} questions</span>`
        : '';
    return `
        <div class="continue-panel">
            <h3>Set complete! 🎉</h3>
            <p>${kind}: <strong>${escapeHtml(nextInfo.name)}</strong> ${meta}</p>
            <div class="continue-actions">
                <button class="btn btn-primary" onclick="loadNextTopicOrChapter()">➡️ Continue to ${escapeHtml(nextInfo.name)}</button>
                <button class="btn btn-ghost" onclick="showResults()">📊 Show Results</button>
            </div>
        </div>
    `;
}

// ==================== IMAGE MCQ RENDERING ====================
function renderImageMCQ(q, idx) {
    const saved = userAnswers[idx];
    const selected = saved && saved.selected !== undefined ? [saved.selected] : [];
    const revealed = saved && saved.revealed;
    const isFullQuiz = currentMode === 'fullquiz';
    const solutionRequested = saved && (saved.solutionRequested || !isFullQuiz);
    const qImages = getActiveQuestionImages(q);
    const mainImg = qImages[0] || q.image_url || '';

    let showBtnText = '💡 Show Answer';
    let showBtnAction = `revealImageAnswer(${idx})`;
    let showBtnClass = '';

    if (revealed) {
        if (isFullQuiz && !solutionRequested) {
            showBtnText = '💡 Show Solution';
            showBtnAction = `revealSolutionOnly(${idx})`;
            showBtnClass = 'ready-solution';
        } else {
            showBtnText = '✅ Answer Revealed';
            showBtnAction = '';
            showBtnClass = 'revealed';
        }
    }

    return `
        ${qImages.length > 1 ? `
            <div class="q-images-container" style="display:flex;flex-direction:column;gap:0.75rem;margin:0.75rem 0;">
                ${qImages.map((img, i) => renderQuestionImageWrapHtml(img, `Question ${idx + 1} Diagram ${i + 1}`)).join('')}
            </div>
        ` : (mainImg ? `
            ${renderQuestionImageWrapHtml(mainImg, `Question ${idx + 1}`)}
        ` : '')}
        ${buildOptionList(q, idx, {
            selected, revealed,
            handler: 'selectImageMCQ',
            containerId: `imgMcqOptions-${idx}`
        })}
        <button class="show-answer-btn ${showBtnClass}"
                ${showBtnAction ? `onclick="${showBtnAction}"` : ''}
                id="imgMcqBtn-${idx}"
                ${!showBtnAction ? 'style="cursor:default;"' : ''}>
            ${showBtnText}
        </button>
        ${renderExplanationBlock(q, revealed && solutionRequested)}
    `;
}

function updateCardInCurrentMode(idx, opts) {
    /* Use the surgical in-place reveal if the function exists (loaded from
       quiz-interact.js).  Falls back to the old full-rebuild approach. */
    if (typeof _applyRevealInPlace === 'function') {
        _applyRevealInPlace(idx, opts);
    } else if (currentMode === 'fullquiz') {
        refreshQuestionCard(idx);
    } else {
        renderQuestion();
    }
}

function selectImageMCQ(idx, optIdx) {
    const q = questions[idx];
    if (!userAnswers[idx]) userAnswers[idx] = {};
    if (userAnswers[idx].revealed) return;

    userAnswers[idx].selected = optIdx;
    userAnswers[idx].type = 'image_mcq';
    userAnswers[idx].correct = (optIdx === q.correct);
    userAnswers[idx].revealed = true;

    updateCardInCurrentMode(idx, { autoShowSolution: currentMode !== 'fullquiz' });
}

function revealImageAnswer(idx) {
    if (!userAnswers[idx]) userAnswers[idx] = {};
    userAnswers[idx].revealed = true;
    updateCardInCurrentMode(idx, { autoShowSolution: true });
}

function handleImageError(img) {
    if (!img || img.dataset.hasFailed) return;
    const wrap = img.closest('.image-question-wrap') || img.parentElement;
    if (wrap) {
        wrap.classList.remove('is-loading');
        const shimmer = wrap.querySelector('.image-skeleton-shimmer');
        if (shimmer) shimmer.remove();
    }
    const originalUrl = img.dataset.originalUrl || img.src;
    if (typeof offlineStorage !== 'undefined') {
        offlineStorage.getOfflineImageUrl(originalUrl).then(offlineUrl => {
            if (offlineUrl && offlineUrl !== originalUrl && offlineUrl !== img.src) {
                img.dataset.hasFailed = '1';
                img.src = offlineUrl;
            } else {
                img.dataset.hasFailed = '1';
                img.alt = 'Image unavailable offline';
                img.style.minHeight = '70px';
                const placeholder = document.createElement('div');
                placeholder.className = 'image-offline-placeholder';
                placeholder.innerHTML = `
                    📷 Diagram not downloaded
                    <span>Download this topic for offline access</span>
                `;
                if (img.parentElement) {
                    if (img.parentElement.classList.contains('image-question-wrap')) {
                        img.parentElement.innerHTML = '';
                        img.parentElement.appendChild(placeholder);
                    } else if (!img.parentElement.querySelector('.image-offline-placeholder')) {
                        img.replaceWith(placeholder);
                    }
                }
            }
        }).catch(() => { img.dataset.hasFailed = '1'; });
    }
}

function loadOfflineImagesInContainer(container) {
    if (!container || typeof offlineStorage === 'undefined') return;
    const resolveFn = offlineStorage.resolveOfflineImageUrl
        ? (u) => offlineStorage.resolveOfflineImageUrl(u)
        : (u) => offlineStorage.getOfflineImageUrl(u);
    const images = container.querySelectorAll('img[data-original-url], img.question-image, img.explanation-img, img.mcq-opt-image');
    images.forEach(img => {
        const curSrc = img.getAttribute('src') || '';
        const origUrl = img.dataset.originalUrl || curSrc;
        if (!origUrl || curSrc.startsWith('blob:') || curSrc.startsWith('data:')) return;
        const syncBlob = offlineStorage.getCachedOfflineImageUrlSync
            ? offlineStorage.getCachedOfflineImageUrlSync(origUrl)
            : null;
        if (syncBlob && img.src !== syncBlob) {
            img.src = syncBlob;
            markQuestionImageLoaded(img, origUrl);
            return;
        }
        Promise.resolve(resolveFn(origUrl)).then(offlineUrl => {
            if (!offlineUrl || offlineUrl === origUrl || img.src === offlineUrl) return;
            const pre = new Image();
            pre.onload = () => {
                img.src = offlineUrl;
                markQuestionImageLoaded(img, origUrl);
            };
            pre.src = offlineUrl;
        }).catch(() => {});
    });
}

// ==================== FILL IN THE BLANK ====================
function renderFillBlank(q, idx) {
    const saved = userAnswers[idx];
    const revealed = saved && saved.revealed;

    return `
        <button class="show-answer-btn ${revealed ? 'revealed' : ''}"
                onclick="revealAnswer(${idx})"
                id="fibBtn-${idx}">
            ${revealed ? '✅ Answer Revealed' : '💡 Show Answer'}
        </button>
        <div class="fib-answer-box ${revealed ? 'show' : ''}" id="fibAnswer-${idx}">
            <div class="fib-answer-label">Answer</div>
            <div class="fib-answer-text">${escapeHtml(q.answer)}</div>
        </div>
        ${renderExplanationBlock(q, revealed)}
    `;
}

// ==================== INTEGER TYPE ====================
function renderInteger(q, idx) {
    const saved = userAnswers[idx];
    const hasAnswer = saved && saved.userAnswer !== undefined;
    const revealed = saved && saved.revealed;

    let feedbackHTML = '';
    if (hasAnswer && !revealed) {
        const isCorrect = saved.userAnswer.trim().toLowerCase() === String(q.answer).trim().toLowerCase();
        feedbackHTML = `
            <div class="int-feedback ${isCorrect ? 'correct' : 'wrong'}" id="intFeedback-${idx}">
                ${isCorrect ? '✅ Correct!' : '❌ Incorrect. Try again or reveal answer.'}
            </div>
        `;
    }

    return `
        <div class="int-input-wrap">
            <input type="text"
                   class="int-input"
                   placeholder="Type your answer..."
                   id="intInput-${idx}"
                   value="${hasAnswer ? escapeHtml(saved.userAnswer) : ''}"
                   onkeypress="if(event.key==='Enter')checkInteger(${idx})">
            <button class="int-check-btn" onclick="checkInteger(${idx})">Check</button>
        </div>
        ${feedbackHTML}
        <button class="show-answer-btn ${revealed ? 'revealed' : ''}"
                onclick="revealAnswer(${idx})"
                id="intShowBtn-${idx}">
            ${revealed ? '✅ Answer Revealed' : '💡 Show Answer'}
        </button>
        <div class="fib-answer-box ${revealed ? 'show' : ''}" id="intAnswer-${idx}">
            <div class="fib-answer-label">Correct Answer</div>
            <div class="fib-answer-text">${escapeHtml(q.answer)}</div>
        </div>
        ${renderExplanationBlock(q, revealed)}
    `;
}

// ==================== MCQ RENDERING ====================
const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

const OPTION_KEY_PATTERN = /^\s*(\([1-6a-fA-D]\)|[1-6a-fA-D]|\([ivx]+\)|[ivx]+|Option\s*[1-6a-fA-D]?)\s*$/i;

function isBlankOption(str, index, allOpts) {
    if (typeof parseOptionBadge === 'function') {
        return parseOptionBadge(str, index || 0, allOpts).isBlank;
    }
    if (!str) return true;
    return OPTION_KEY_PATTERN.test(String(str).trim());
}

/* Returns true if all 4 options are either blank/key or have <= 15 plain characters,
   and options has no images. In that case, the 2x2 grid layout is used.
   If ANY option > 15 characters, or has images, or not 4 options: returns false (zero change). */
function shouldUseTwoByTwoGrid(q) {
    if (!q) return false;
    if (q.type === 'fill_blank' || q.type === 'numeric') return false;

    let options = getActiveOptions(q);
    if (options.length === 0 && q.type === 'image_mcq') options = ['', '', '', ''];
    if (options.length < 2) return false;

    const optImages = getActiveOptionImages(q);
    if (optImages && optImages.some(img => Boolean(img))) return false;

    return options.every((opt, i) => {
        if (isBlankOption(opt, i, options)) return true;
        if (opt === null || opt === undefined) return true;
        const s = String(opt).trim();
        if (s === '') return true;
        // Strip HTML tags and entities
        const stripped = s.replace(/<[^>]*>/g, '').replace(/&nbsp;/gi, ' ').trim();
        return stripped.length <= 15;
    });
}
window.shouldUseTwoByTwoGrid = shouldUseTwoByTwoGrid;

function isCompactOptionList(options, optImages) {
    return false; // Replaced by 2x2 grid layout
}

/* The single source of truth for what one option row looks like, shared by every
   question type and by both practice and test mode. */
/**
 * Computes the reveal CSS class and optional flag/badge text for an option.
 * Practice modes show color-only feedback (distinguishing unmarked correct
 * options with `.correct-unmarked`), while test review keeps text labels.
 */
function getOptionRevealInfo(q, optIdx, selected, showTextFlags) {
    const isChosen = selected.includes(optIdx);
    const isCorrect = isCorrectOption(q, optIdx);
    const isPartial = q.type === 'multi_mcq' && isChosen && isCorrect && !allCorrectSelected(q, selected);

    let statusCls = '';
    let flag = '';
    let compactBadge = '';

    if (isCorrect && isChosen) {
        statusCls = 'correct';
        if (showTextFlags) {
            flag = 'Correct (Marked By You)';
            compactBadge = '✓';
        }
    } else if (isCorrect) {
        statusCls = showTextFlags ? 'correct' : 'correct-unmarked';
        if (showTextFlags) {
            flag = 'Correct (Not Marked By You)';
            compactBadge = '✓';
        }
    } else if (isChosen) {
        statusCls = 'wrong';
        if (showTextFlags) {
            flag = 'Incorrect (Marked By You)';
            compactBadge = '✕';
        }
    }

    return { isChosen, isCorrect, isPartial, statusCls, flag, compactBadge };
}

function buildOptionList(q, idx, { selected = [], revealed = false, isMulti = false, handler = 'selectMCQ', containerId, readOnly = false }) {
    let options = getActiveOptions(q);
    if (options.length === 0 && q.type === 'image_mcq') options = ['', '', '', ''];

    const optImages = getActiveOptionImages(q);
    const is2x2 = shouldUseTwoByTwoGrid(q);
    const showTextFlags = typeof currentMode !== 'undefined' && currentMode === 'test';
    const getBadgeInfo = (rawOpt, i) => {
        if (typeof parseOptionBadge === 'function') return parseOptionBadge(rawOpt, i, options);
        const s = rawOpt ? String(rawOpt).trim() : '';
        return { isBlank: !s || OPTION_KEY_PATTERN.test(s), badge: OPTION_LETTERS[i] || String(i + 1) };
    };
    const getRowState = (i) => {
        const isChosen = selected.includes(i);
        let stateCls = isChosen ? ' selected' : '';
        let flag = '';
        if (revealed) {
            const info = getOptionRevealInfo(q, i, selected, showTextFlags);
            if (info.statusCls) stateCls += ` ${info.statusCls}`;
            if (info.isPartial) stateCls += ' partial';
            flag = info.flag;
        }
        return { stateCls, flag };
    };

    if (is2x2) {
        const rows = options.map((opt, i) => {
            const { stateCls, flag } = getRowState(i);
            const { isBlank, badge: displayBadge } = getBadgeInfo(opt, i);
            const label = isBlank ? '' : renderSmartOptionText(q, opt);

            return `
                <div class="mcq-option mcq-option-2x2${isBlank ? ' is-blank' : ''}${stateCls}${readOnly ? ' read-only' : ''}"${readOnly ? '' : ` onclick="${handler}(${idx}, ${i})"`} title="${isBlank ? escapeHtml(displayBadge) : ('Option ' + escapeHtml(displayBadge))}">
                    <div class="mcq-letter">${escapeHtml(displayBadge)}</div>
                    <div class="mcq-text">
                        ${label ? `<span class="mcq-opt-text">${label}</span>` : ''}
                        ${flag ? `<div class="mcq-flag">${flag}</div>` : ''}
                    </div>
                </div>
            `;
        }).join('');

        return `<div class="mcq-options mcq-options-grid-2x2" id="${containerId}">${rows}</div>`;
    }

    const rows = options.map((opt, i) => {
        const { stateCls, flag } = getRowState(i);
        const { isBlank, badge: key } = getBadgeInfo(opt, i);
        const rawOptImg = optImages && optImages[i];
        const cachedOptSrc = rawOptImg && typeof offlineStorage !== 'undefined' && typeof offlineStorage.getCachedOfflineImageUrlSync === 'function'
            ? offlineStorage.getCachedOfflineImageUrlSync(rawOptImg)
            : null;
        const optImg = rawOptImg
            ? `<img class="mcq-opt-image" src="${cachedOptSrc || rawOptImg}" alt="Option ${escapeHtml(key)}" loading="lazy" data-original-url="${rawOptImg}" onerror="handleImageError(this)">`
            : '';
        const label = isBlank
            ? ''
            : (opt && String(opt).trim() !== '' ? renderSmartOptionText(q, opt) : '');

        return `
            <div class="mcq-option${isBlank && !optImg ? ' is-blank' : ''}${stateCls}${readOnly ? ' read-only' : ''}"${readOnly ? '' : ` onclick="${handler}(${idx}, ${i})"`}>
                <div class="mcq-letter">${escapeHtml(key)}</div>
                <div class="mcq-text">
                    ${label ? `<span class="mcq-opt-text">${label}</span>` : ''}
                    ${optImg}
                    ${flag ? `<div class="mcq-flag">${flag}</div>` : ''}
                </div>
            </div>
        `;
    }).join('');

    return `<div class="mcq-options" id="${containerId}">${rows}</div>`;
}

function renderMCQ(q, idx) {
    const saved = userAnswers[idx];
    const isMulti = q.type === 'multi_mcq';
    const selected = saved ? (isMulti ? (saved.selected || []) : (saved.selected !== undefined ? [saved.selected] : [])) : [];
    const revealed = saved && saved.revealed;
    const isFullQuiz = currentMode === 'fullquiz';
    const solutionRequested = saved && (saved.solutionRequested || !isFullQuiz);

    let submitHTML = '';
    if (isMulti && !revealed) {
        const count = selected.length;
        submitHTML = `
            <div class="multi-selected-count" id="multiCount-${idx}">${count} option${count !== 1 ? 's' : ''} selected</div>
            <button class="multi-submit-btn" id="multiSubmit-${idx}" onclick="submitMultiMCQ(${idx})" ${count === 0 ? 'disabled' : ''}>
                ✅ Submit Answer
            </button>
        `;
    }

    let showBtnText = '💡 Show Answer';
    let showBtnAction = `revealAnswer(${idx})`;
    let showBtnClass = '';

    if (revealed) {
        if (isFullQuiz && !solutionRequested) {
            showBtnText = '💡 Show Solution';
            showBtnAction = `revealSolutionOnly(${idx})`;
            showBtnClass = 'ready-solution';
        } else {
            showBtnText = '✅ Answer Revealed';
            showBtnAction = '';
            showBtnClass = 'revealed';
        }
    }

    return `
        ${buildOptionList(q, idx, {
            selected, revealed, isMulti,
            handler: 'selectMCQ',
            containerId: `mcqOptions-${idx}`
        })}
        ${submitHTML}
        <button class="show-answer-btn ${showBtnClass}"
                ${showBtnAction ? `onclick="${showBtnAction}"` : ''}
                id="mcqBtn-${idx}"
                ${!showBtnAction ? 'style="cursor:default;"' : ''}>
            ${showBtnText}
        </button>
        ${renderExplanationBlock(q, revealed && solutionRequested)}
    `;
}

function isCorrectOption(q, index) {
    if (q.type === 'multi_mcq') {
        return q.correct && q.correct.includes(index);
    }
    return q.correct === index;
}

function allCorrectSelected(q, selected) {
    if (q.type !== 'multi_mcq' || !q.correct) return false;
    const correctSet = new Set(q.correct);
    const selectedSet = new Set(selected);
    return correctSet.size === selectedSet.size && [...correctSet].every(x => selectedSet.has(x));
}

// ==================== FULL QUIZ MODE ====================
function renderFullQuiz() {
    const container = document.getElementById('fullQuizContainer');
    const total = questions.length;

    const topicNames = [...new Set(questions.map(q => q.topicName).filter(Boolean))];

    const inBmFull = (typeof isBookmarkSession !== 'undefined' && isBookmarkSession) || currentMode === 'bookmark';

    document.getElementById('fullQuizTitle').textContent = currentChapter ? formatQuizHeaderTitle(currentChapter.name) : '';
    const topicEl = document.getElementById('fullQuizTopicName');
    if (topicEl) {
        topicEl.textContent = inBmFull
            ? ''
            : (topicNames.length === 1
                ? topicNames[0]
                : (topicNames.length > 1 ? `${topicNames.length} topics` : ''));
    }

    // Populate full quiz context bar (3-4 steps in bookmark mode, 2 steps otherwise)
    if (inBmFull) {
        const sources = [...new Set(questions.map(q => resolveBookmarkQuestionSource(q)).filter(Boolean))];
        const chapters = [...new Set(questions.map(q => q.origChapter ? formatQuizHeaderTitle(q.origChapter) : '').filter(Boolean))];
        const srcStr = sources.length === 1 ? sources[0] : (sources.length > 1 ? `${sources.length} sources` : '');
        const chapStr = chapters.length === 1 ? chapters[0] : (chapters.length > 1 ? `${chapters.length} chapters` : '');
        const topicSummary = topicNames.length === 1 ? topicNames[0] : (topicNames.length > 1 ? `${topicNames.length} topics` : '');
        const qCountStr = `${total} Qs`;
        updateQuizContextBar('fullQuiz', srcStr, chapStr, topicSummary, qCountStr);
    } else {
        const chapName = currentChapter ? formatQuizHeaderTitle(currentChapter.name) : '';
        const topicSummary = topicNames.length === 1 ? topicNames[0] : (topicNames.length > 1 ? `${topicNames.length} topics` : '');
        updateQuizContextBar('fullQuiz', '', chapName, topicSummary, '');
    }
    document.getElementById('fullQuizProgress').textContent = `${total} Questions`;
    document.getElementById('fullProgressFill').style.width = '100%';

    container.innerHTML = questions.map((q, idx) => {
        return `
            <div class="question-card" id="fullQ-${idx}">
                ${buildQuestionCardInner(q, idx, total)}
            </div>
        `;
    }).join('');

    const nextInfo = typeof getNextTopicInfo === 'function' ? getNextTopicInfo() : null;
    container.insertAdjacentHTML('beforeend', buildContinuePanel(nextInfo));

    typesetMath(container);
    loadOfflineImagesInContainer(container);

    if (typeof recordStudySession === 'function') recordStudySession();
    if (typeof saveActiveExercise === 'function') saveActiveExercise();
}

let _fqNavState = null;
if (typeof window !== 'undefined' && !window._quizzyFqScrollResetBound) {
    window._quizzyFqScrollResetBound = true;
    const clearFqState = () => { _fqNavState = null; };
    window.addEventListener('wheel', clearFqState, { passive: true });
    window.addEventListener('touchstart', clearFqState, { passive: true });
}

function getFullQuizStickyAnchorY() {
    const screen = document.getElementById('screenFullQuiz');
    const head = screen ? screen.querySelector('.quiz-sticky-head') : null;
    if (head) {
        const cs = getComputedStyle(head);
        const rect = head.getBoundingClientRect();
        const pinnedTop = parseFloat(cs.top);
        const isPinnedPos = cs.position === 'sticky' || cs.position === 'fixed';
        const topBase = (isPinnedPos && !isNaN(pinnedTop)) ? pinnedTop : Math.max(0, rect.top);
        if (rect.height > 0) {
            return Math.round(topBase + rect.height + 12);
        }
    }
    const navbar = document.querySelector('.navbar');
    return navbar ? Math.round(navbar.getBoundingClientRect().bottom + 12) : 135;
}

function scrollFullQuizToCard(idx, instant) {
    const card = document.getElementById(`fullQ-${idx}`);
    if (!card) return;
    const anchorY = getFullQuizStickyAnchorY();
    const rawY = Math.round(window.scrollY + card.getBoundingClientRect().top - anchorY);
    const destY = (idx === 0 && rawY < 55) ? 0 : Math.max(0, rawY);
    const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    const clampedY = Math.min(maxScroll, destY);
    _fqNavState = { y: clampedY, ts: Date.now() };
    window.scrollTo({ top: clampedY, behavior: instant ? 'auto' : 'smooth' });
}

function scrollFullQuizStep(direction) {
    const cards = Array.from(document.querySelectorAll('#fullQuizContainer .question-card'));
    if (cards.length === 0) return;

    const anchorY = getFullQuizStickyAnchorY();
    const viewH = window.innerHeight;
    const usableH = Math.max(180, viewH - anchorY - 24);
    const curY = (_fqNavState && (Date.now() - _fqNavState.ts < 520)) ? _fqNavState.y : window.scrollY;
    const realScrollY = window.scrollY;
    const maxScroll = Math.max(0, document.documentElement.scrollHeight - viewH);

    const docTops = cards.map(c => realScrollY + c.getBoundingClientRect().top);
    const docBottoms = cards.map(c => realScrollY + c.getBoundingClientRect().bottom);

    const cardTargetY = (idx) => {
        const raw = Math.round(docTops[idx] - anchorY);
        return (idx === 0 && raw < 55) ? 0 : Math.max(0, raw);
    };

    const snapToY = (y) => {
        const destY = Math.max(0, Math.min(maxScroll, Math.round(y)));
        _fqNavState = { y: destY, ts: Date.now() };
        window.scrollTo({ top: destY, behavior: 'smooth' });
    };

    let curIdx = -1;
    for (let i = 0; i < cards.length; i++) {
        if ((docBottoms[i] - curY) > anchorY + 28) {
            curIdx = i;
            break;
        }
    }

    if (direction > 0) {
        if (curIdx === -1) return;

        const relTop = docTops[curIdx] - curY;
        const relBottom = docBottoms[curIdx] - curY;

        // If the active card itself starts well below anchor (not Q1 at top-of-page), align to it first
        if (!(curIdx === 0 && curY < 55) && relTop > anchorY + 48) {
            snapToY(cardTargetY(curIdx));
            return;
        }

        // Tall card: step down cleanly inside it until its bottom is visible
        if (relBottom > viewH - 18) {
            const endOfCardY = Math.round(docBottoms[curIdx] - viewH + 24);
            if (endOfCardY > curY + 24) {
                const stepY = Math.min(endOfCardY, Math.round(curY + Math.max(240, usableH * 0.78)));
                snapToY(stepY);
                return;
            }
        }

        if (curIdx + 1 < cards.length) {
            snapToY(cardTargetY(curIdx + 1));
            return;
        }

        const cont = document.querySelector('#fullQuizContainer .continue-panel');
        if (cont) {
            const contBottom = realScrollY + cont.getBoundingClientRect().bottom;
            if ((contBottom - curY) > viewH - 18) {
                snapToY(contBottom - viewH + 24);
            }
        }
    } else {
        if (curIdx === -1) {
            snapToY(cardTargetY(cards.length - 1));
            return;
        }

        const relTop = docTops[curIdx] - curY;
        const topY = cardTargetY(curIdx);

        // Tall card scrolled past its top: return to top (stepping cleanly if very tall)
        if (relTop < anchorY - 24 && topY < curY - 24) {
            const stepY = Math.max(topY, Math.round(curY - Math.max(240, usableH * 0.78)));
            snapToY(stepY);
            return;
        }

        if (curIdx > 0) {
            snapToY(cardTargetY(curIdx - 1));
        } else if (curY > 4) {
            snapToY(0);
        }
    }
}

function scrollToNext() {
    scrollFullQuizStep(1);
}

function scrollToPrev() {
    scrollFullQuizStep(-1);
}

window.getFullQuizStickyAnchorY = getFullQuizStickyAnchorY;
window.scrollFullQuizToCard = scrollFullQuizToCard;
window.scrollFullQuizStep = scrollFullQuizStep;
window.scrollToNext = scrollToNext;
window.scrollToPrev = scrollToPrev;

// ==================== IMAGE ZOOM LIGHTBOX ====================
function openImageZoom(src) {
    if (!src) return;
    let overlay = document.getElementById('imgZoomOverlay');
    if (!overlay) {
        overlay = document.createElement('div');
        overlay.id = 'imgZoomOverlay';
        overlay.className = 'img-zoom-overlay';
        overlay.addEventListener('click', function(e) {
            if (e.target === overlay) {
                closeImageZoom();
            }
        });
        document.body.appendChild(overlay);

        // Close on Escape key
        document.addEventListener('keydown', function(e) {
            if (e.key === 'Escape') closeImageZoom();
        });
    }
    overlay.innerHTML = `<img src="${src}" alt="" onclick="event.stopPropagation()">`;
    overlay.style.display = 'flex';
    requestAnimationFrame(() => {
        overlay.classList.add('active');
    });
    document.body.style.overflow = 'hidden';
}

function closeImageZoom() {
    const overlay = document.getElementById('imgZoomOverlay');
    if (overlay) {
        overlay.classList.remove('active');
        setTimeout(() => {
            if (!overlay.classList.contains('active')) {
                overlay.innerHTML = '';
                overlay.style.display = 'none';
            }
        }, 200);
    }
    document.body.style.overflow = '';
}
window.openImageZoom = openImageZoom;
window.closeImageZoom = closeImageZoom;

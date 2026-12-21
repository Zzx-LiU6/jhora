// ================================================================
// ===== 工具函数 =====
// ================================================================
function showToast(msg) {
    const t = document.getElementById('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(t._timer);
    t._timer = setTimeout(() => t.classList.remove('show'), 2800);
}

function closeModal(id) {
    document.getElementById(id).classList.remove('open');
    if (id === 'filterModal') {
        filterDraft = null;
        filterOpener?.focus();
        filterOpener = null;
    }
}

function getPasteEl(type) {
    if (type === 'full') return document.getElementById('pasteFull');
    if (type === 'divisional') return document.getElementById('pasteDivisional');
    if (type === 'dasha') return document.getElementById('pasteDasha');
    if (type === 'transit') return document.getElementById('pasteTransit');
    return null;
}

function clearPaste(type) {
    const el = getPasteEl(type);
    if (el) {
        el.value = '';
        updateOutputFreshness();
        showToast('已清空');
    }
}

// ================================================================
// ===== 弹窗控制 =====
// ================================================================
function openTutorialModal() {
    document.getElementById('tutorialModal').classList.add('open');
}

function openFilterModal() {
    if (filterDraft) return;
    filterOpener = document.activeElement;
    filterDraft = {...committedFilters};
    advancedFilters.open = false;
    renderFilterDraft();
    filterModal.classList.add('open');
    const panel = filterModal.querySelector('.filter-panel');
    panel.scrollTop = 0;
    panel.querySelector('.close-btn').focus();
}

function openGlossaryModal() {
    document.getElementById('glossaryModal').classList.add('open');
}

document.querySelectorAll('.modal-overlay').forEach(el => {
    el.addEventListener('click', function(e) {
        if (e.target === this) closeModal(this.id);
    });
});

// ================================================================
// ===== 筛选状态 =====
// ================================================================
const FILTER_CONTROLS = {
    outer: 'fOuter', sree: 'fSree', varnada: 'fVarnada', bhrigu: 'fBhrigu',
    otherLagna: 'fOtherLagna', al: 'fAL', ul: 'fUL', a2: 'fA2',
    a3: 'fA3', a4: 'fA4', a5: 'fA5', a6: 'fA6',
    a7: 'fA7', a8: 'fA8', a9: 'fA9', a10: 'fA10',
    a11: 'fA11', varnadas: 'fVarnadas', kunda: 'fKunda', maandi: 'fMaandi',
    gulika: 'fGulika', otherUpagraha: 'fOtherUpagraha', sphutaYoga: 'fSphutaYoga', otherSphuta: 'fOtherSphuta',
    charaKaraka: 'fCharaKaraka', ashtakavarga: 'fAshtakavarga', vimsopaka: 'fVimsopaka', shadbala: 'fShadbala',
    vaiseshikamsa: 'fVaiseshikamsa', md: 'fMD', ad: 'fAD', pratyantardasa: 'fPratyantardasa',
};
const DEFAULT_PRESET = 'balanced';
const FILTER_KEYS = Object.keys(FILTER_CONTROLS);
const FILTER_PRESETS = Object.fromEntries([
    ['minimal', []],
    ['balanced', ['md', 'ad', 'charaKaraka', 'ashtakavarga', 'vimsopaka', 'shadbala', 'al', 'ul']],
    ['complete', FILTER_KEYS]
].map(([mode, enabled]) => [mode, Object.freeze(Object.fromEntries(
    FILTER_KEYS.map(key => [key, enabled.includes(key)])))]));

const filterModal = document.getElementById('filterModal');
const advancedFilters = document.getElementById('advancedFilters');
const advancedKeys = FILTER_KEYS.filter(key =>
    advancedFilters.contains(document.getElementById(FILTER_CONTROLS[key])));
const presetButtons = [...filterModal.querySelectorAll('[data-preset]')];
const presetLabels = Object.fromEntries(presetButtons.map(button => [button.dataset.preset, button.textContent]));

let committedFilters = {...FILTER_PRESETS[DEFAULT_PRESET]};
let filterDraft = null;
let filterOpener = null;

function getFilterState() {
    return {...committedFilters};
}

function matchingPreset(settings) {
    return Object.keys(FILTER_PRESETS).find(mode => FILTER_KEYS
        .every(key => settings[key] === FILTER_PRESETS[mode][key]));
}

function countSelected(settings, keys = FILTER_KEYS) {
    return keys.filter(key => settings[key]).length;
}

function updateFilterBadge() {
    const label = presetLabels[matchingPreset(committedFilters)];
    document.getElementById('modeBadge').textContent =
        `${label ? label + '已启用' : '自定义筛选'} · ${countSelected(committedFilters)} 项`;
}

function updateDraftPreset() {
    const mode = matchingPreset(filterDraft);
    for (const button of presetButtons) {
        const active = button.dataset.preset === mode;
        button.classList.toggle('active-preset', active);
        button.setAttribute('aria-pressed', String(active));
    }
    const label = presetLabels[mode] || '自定义筛选';
    document.getElementById('filterDraftStatus').textContent =
        `${label} · 已选 ${countSelected(filterDraft)} 项（仅计可选项）`;
    document.getElementById('advancedFilterCount').textContent =
        `已选 ${countSelected(filterDraft, advancedKeys)}/${advancedKeys.length} 项`;
}

function renderFilterDraft() {
    for (const [key, id] of Object.entries(FILTER_CONTROLS)) {
        document.getElementById(id).checked = filterDraft[key];
    }
    updateDraftPreset();
}

function resetAllFilters() {
    applyPreset(DEFAULT_PRESET);
}

function applyPreset(mode) {
    if (!filterDraft || !Object.hasOwn(FILTER_PRESETS, mode)) return;
    filterDraft = {...FILTER_PRESETS[mode]};
    renderFilterDraft();
}

function confirmFilters() {
    if (!filterDraft) return;
    committedFilters = {...filterDraft};
    closeModal('filterModal');
    updateFilterBadge();
    updateOutputFreshness();
}

filterModal.addEventListener('change', event => {
    if (!filterDraft) return;
    const entry = Object.entries(FILTER_CONTROLS).find(([, id]) => id === event.target.id);
    if (!entry) return;
    filterDraft[entry[0]] = event.target.checked;
    updateDraftPreset();
});

document.addEventListener('keydown', event => {
    if (!filterDraft) return;
    if (event.key === 'Escape') {
        event.preventDefault();
        closeModal('filterModal');
        return;
    }
    if (event.key !== 'Tab') return;
    const items = [...filterModal.querySelectorAll('button:not(:disabled), input:not(:disabled), summary')]
        .filter(item => item.getClientRects().length > 0);
    const first = items[0], last = items.at(-1);
    if (!items.includes(document.activeElement) ||
        document.activeElement === (event.shiftKey ? first : last)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
    }
});

// ================================================================
// ===== 清洗与输出 =====
// ================================================================
const INPUT_TYPES = ['full', 'divisional', 'dasha', 'transit'];
const DASHA_FILTERS = ['md', 'ad', 'pratyantardasa'];
const SUPPLEMENT_FILTERS = ['charaKaraka', 'ashtakavarga', 'vimsopaka', 'shadbala', 'vaiseshikamsa'];
let displayedResult = null;

function readCleaningInputs() {
    return Object.fromEntries(INPUT_TYPES.map(type => [type, getPasteEl(type).value.trim()]));
}

function readBirthSettings() {
    return {
        keepFullBirth: document.getElementById('fKeepFullBirth').checked,
        gender: document.querySelector('input[name="gender"]:checked')?.value
    };
}

function outputSignature(only, inputs, filters, birth) {
    const {full, divisional, dasha} = inputs;
    const usesFull = !only || only === 'full';
    const usesDivisional = !only || only === 'divisional';
    const usesDasha = !only || only === 'full' || only === 'dasha';
    const embedded = usesDasha && full && window.JhoraParser.extractDashaFromFull(full);
    const relevantInputs = only ? [inputs[only]] : Object.values(inputs);
    // 大运预览只依赖框1的大运段。全盘预览的大运也受框3优先级及冲突校验影响。
    if (only === 'full') relevantInputs.push(dasha);
    if (only === 'dasha') relevantInputs.push(embedded);

    const settings = Object.entries(filters).filter(([key]) => {
        if (DASHA_FILTERS.includes(key)) return usesDasha && (dasha || embedded);
        if (SUPPLEMENT_FILTERS.includes(key)) return usesFull && full;
        return (usesFull && full) || (usesDivisional && divisional);
    });
    return JSON.stringify([relevantInputs, settings, usesFull ? [birth.gender, Boolean(full && birth.keepFullBirth)] : null]);
}

function displayResult(text = '', provenance = null) {
    displayedResult = text ? {text, provenance} : null;
    document.getElementById('outputText').value = text;
    document.getElementById('snapshotNotice').hidden = !text || provenance !== null;
    document.getElementById('staleNotice').hidden = true;
}

function updateOutputFreshness() {
    const provenance = displayedResult?.provenance;
    const stale = Boolean(provenance && provenance.signature !== outputSignature(
        provenance.only, readCleaningInputs(), getFilterState(), readBirthSettings()
    ));
    document.getElementById('staleNotice').hidden = !stale;
    return stale;
}

for (const type of INPUT_TYPES) getPasteEl(type).addEventListener('input', updateOutputFreshness);
document.getElementById('fKeepFullBirth').addEventListener('change', updateOutputFreshness);
document.querySelectorAll('input[name="gender"]').forEach(radio =>
    radio.addEventListener('change', updateOutputFreshness));

function cleanSingle(type) {
    generateOutput(type);
}

function mergeAndGenerate() {
    generateOutput();
}

function generateOutput(only = null) {
    // 失败时仅可保留明确标识的历史快照。
    if (displayedResult?.provenance) displayResult();

    const inputs = readCleaningInputs();
    const filters = getFilterState();
    const birth = readBirthSettings();
    try {
        const {text: result, warning} = window.JhoraParser.buildOutput(
            inputs, filters, birth.keepFullBirth, only, birth.gender
        );

        if (!result) {
            showToast('⚠️ ' + warning);
            return;
        }
        displayResult(result, {only, signature: outputSignature(only, inputs, filters, birth)});
        const storageError = only ? '' : saveHistory(result);
        if (storageError) {
            showToast('⚠️ 清洗成功，历史保存失败：' + storageError + (warning ? '。' + warning : ''));
        } else if (warning) {
            showToast('⚠️ ' + warning + '。其余结果已显示在输出区');
        } else {
            showToast(only ? '✅ 单段清洗结果已显示在输出区' : '✅ 合并生成完成（已自动保存历史）');
        }
    } catch (e) {
        showToast('⚠️ 生成出错: ' + e.message);
        console.error(e);
    }
}

// ================================================================
// ===== 导出 TXT =====
// ================================================================
function exportTxt() {
    const content = displayedResult?.text;
    if (!content) {
        showToast('⚠️ 输出区为空，请先生成文本');
        return;
    }
    const stale = updateOutputFreshness();
    const a = document.createElement('a');
    let url;
    try {
        const blob = new Blob([content], {type: 'text/plain;charset=utf-8'});
        url = URL.createObjectURL(blob);
        a.href = url;
        a.download = `jhora-星盘数据-${new Date().toISOString().slice(0, 10)}.txt`;
        document.body.append(a);
        a.click();
        showToast(stale ? '⬇️ 已请求下载可能过期的结果' : '⬇️ 已请求下载 TXT 文件');
    } catch {
        showToast('⚠️ 无法发起 TXT 下载，请手动复制输出文本');
    } finally {
        a.remove();
        if (url) setTimeout(() => URL.revokeObjectURL(url), 0);
    }
}

// ================================================================
// ===== 历史记录 =====
// ================================================================
const HISTORY_KEY = 'jhoraHistory';
const HISTORY_LIMIT = 20;

function readHistory() {
    let raw;
    try {
        raw = localStorage.getItem(HISTORY_KEY);
    } catch {
        return {items: [], error: '无法读取浏览器本地历史'};
    }
    if (raw === null) return {items: []};

    let stored;
    try {
        stored = JSON.parse(raw);
    } catch {
        return {items: [], error: '历史数据无法解析，原始存储已保留'};
    }
    if (!Array.isArray(stored)) {
        return {items: [], error: '历史数据格式不受支持，原始存储已保留'};
    }

    const items = [];
    const seen = new Set();
    for (const row of stored) {
        if (!row || typeof row.content !== 'string' || !row.content.trim() || seen.has(row.content)) continue;
        seen.add(row.content);
        items.push({
            content: row.content,
            time: typeof row.time === 'string' ? row.time : '',
            savedAt: Number.isSafeInteger(row.savedAt) ? row.savedAt :
                Number.isSafeInteger(row.id) ? row.id : null
        });
        if (items.length === HISTORY_LIMIT) break;
    }
    return {items};
}

function writeHistory(items) {
    try {
        localStorage.setItem(HISTORY_KEY, JSON.stringify(items));
    } catch (error) {
        return error?.name === 'QuotaExceededError' ? '浏览器存储空间不足' : '无法写入浏览器本地历史';
    }
    updateHistoryBadge(items);
    return '';
}

function saveHistory(content) {
    const {items, error} = readHistory();
    if (error) return error;
    const now = new Date();
    const entry = {
        content,
        savedAt: now.getTime(),
        time: now.toLocaleString('zh-CN', {hour12: false})
    };
    return writeHistory([entry, ...items.filter(item => item.content !== content)].slice(0, HISTORY_LIMIT));
}

function updateHistoryBadge(items = readHistory().items) {
    document.getElementById('historyBadge').textContent = items.length ? `(${items.length})` : '';
}

function openHistoryModal() {
    const {items, error} = readHistory();
    const list = document.getElementById('historyList');
    document.getElementById('historyCount').textContent = `共 ${items.length} 条`;
    list.replaceChildren();
    if (!items.length) {
        const empty = document.createElement('div');
        empty.className = 'history-empty';
        empty.textContent = error || '暂无历史记录。合并生成后会自动保存。';
        list.append(empty);
    }

    for (const item of items) {
        const row = document.createElement('div');
        row.className = 'history-item';
        row.addEventListener('click', () => loadHistory(item));
        const remove = document.createElement('button');
        remove.type = 'button';
        remove.className = 'del';
        remove.textContent = '✕';
        remove.setAttribute('aria-label', '删除此历史记录');
        remove.addEventListener('click', event => {
            event.stopPropagation();
            deleteHistory(item.content);
        });
        const open = document.createElement('button');
        open.type = 'button';
        open.className = 'history-open';
        const time = document.createElement('span');
        time.className = 'time';
        time.textContent = item.time || '时间未知';
        const preview = document.createElement('span');
        preview.className = 'preview';
        preview.textContent = item.content.slice(0, 80) + (item.content.length > 80 ? '…' : '');
        open.append(time, preview);
        row.append(remove, open);
        list.append(row);
    }
    document.getElementById('historyModal').classList.add('open');
}

function loadHistory(item) {
    displayResult(item.content);
    closeModal('historyModal');
    showToast('✅ 已打开历史快照');
}

function deleteHistory(content) {
    const {items, error} = readHistory();
    const failure = error || writeHistory(items.filter(item => item.content !== content));
    if (failure) {
        showToast('⚠️ 历史删除失败：' + failure);
        return;
    }
    openHistoryModal();
    showToast('🗑 已删除');
}

function clearAllHistory() {
    if (!confirm('确定要清空所有历史记录吗？')) return;
    try {
        localStorage.removeItem(HISTORY_KEY);
    } catch {
        showToast('⚠️ 历史清空失败：无法删除浏览器本地历史');
        return;
    }
    updateHistoryBadge([]);
    openHistoryModal();
    showToast('🗑 已清空全部历史');
}

// ================================================================
// ===== 复制 & AI 跳转 =====
// ================================================================
const PROMPT_URL = 'https://jhora-prompt.pages.dev';
const AI_URLS = new Map([
    ['chatgpt', 'https://chat.openai.com/'],
    ['deepseek', 'https://chat.deepseek.com/'],
    ['gemini', 'https://gemini.google.com/'],
    ['claude', 'https://claude.ai/']
]);

async function copyText(content) {
    try {
        if (typeof navigator.clipboard?.writeText === 'function') {
            await navigator.clipboard.writeText(content);
            return true;
        }
    } catch {
        // 浏览器不可用或拒绝时，尝试旧复制接口。
    }
    if (typeof document.execCommand !== 'function') return false;
    const previousFocus = document.activeElement;
    const field = document.createElement('textarea');
    field.value = content;
    field.readOnly = true;
    field.style.cssText = 'position:fixed;top:0;left:0;opacity:0;pointer-events:none';
    let exact = field.value === content;
    // textarea 会规范化 CRLF。旧快照通过 copy 事件提供保存的原始字符串。
    field.addEventListener('copy', event => {
        if (!event.clipboardData) return;
        event.clipboardData.setData('text/plain', content);
        event.preventDefault();
        exact = true;
    });
    document.body.append(field);
    try {
        field.select();
        return document.execCommand('copy') === true && exact;
    } catch {
        return false;
    } finally {
        field.remove();
        previousFocus?.focus({preventScroll: true});
    }
}

function selectDisplayedText(result) {
    if (displayedResult !== result) return;
    closeModal('aiModal');
    const output = document.getElementById('outputText');
    output.focus();
    output.select();
}

async function copyAndShowModal() {
    const result = displayedResult;
    if (!result) {
        showToast('⚠️ 输出区为空，请先生成文本');
        return;
    }
    const copied = await copyText(result.text);
    if (!copied) {
        selectDisplayedText(result);
        showToast('⚠️ 复制失败，请手动选择并复制输出文本');
        return;
    }
    const stale = displayedResult === result && updateOutputFreshness();
    showToast(stale ? '📋 已复制可能过期的结果' : '📋 已复制');
    if (displayedResult === result) {
        document.getElementById('aiCopyNotice').textContent = stale ?
            '已复制可能过期的结果。如需最新数据，请重新清洗。' : '文本已复制，点击平台直达官网，粘贴即可解读';
        document.getElementById('aiFallback').hidden = true;
        document.getElementById('aiModal').classList.add('open');
    }
}

function requestExternalOpen(url) {
    let tab;
    try {
        // 先打开空白页以检测拦截，再切断 opener 并导航到固定地址。
        tab = window.open('about:blank', '_blank');
        if (!tab || tab.closed) return false;
        tab.opener = null;
        tab.location.replace(url);
        return true;
    } catch {
        try { tab?.close(); } catch { /* 浏览器可能禁止控制新窗口。 */ }
        return false;
    }
}

function showExternalFallback(url, opened, linkId) {
    const inModal = document.getElementById('aiModal').classList.contains('open');
    const link = document.getElementById(linkId || (inModal ? 'aiFallback' : 'externalFallback'));
    link.href = url;
    link.hidden = opened;
    return opened ? '已请求打开新页面，请在新标签页查看' : '跳转失败，请使用手动打开链接';
}

function openAI(platform) {
    const url = AI_URLS.get(platform);
    if (url) showToast(showExternalFallback(url, requestExternalOpen(url)));
}

function openPromptSite() {
    showToast(showExternalFallback(PROMPT_URL, requestExternalOpen(PROMPT_URL), 'headerFallback'));
}

// ================================================================
// ===== 专业话术生成器 =====
// ================================================================
async function generatePrompt() {
    const checks = {
        all: document.getElementById('promptAll').checked,
        career: document.getElementById('promptCareer').checked,
        marriage: document.getElementById('promptMarriage').checked,
        dasha: document.getElementById('promptDasha').checked,
    };
    if (!checks.all && !checks.career && !checks.marriage && !checks.dasha) {
        checks.all = true;
    }
    let sections = [];
    if (checks.all) {
        sections.push(
            `**全盘概览**：分析 Lagna（上升点）、AK（Atmakaraka，灵魂指标星）、整体财运、健康、人际关系潜力。指出命盘中突出的 Raja Yoga（尊贵组合）或困难 Yoga，并给出综合评价。`
            );
    }
    if (checks.career) {
        sections.push(
            `**事业与财运**：分析 D1（本命盘）和 D10（Dasamsa，事业分盘）中的职业征象。重点关注：10 宫主星状态、10 宫 lord 的 placement、Karma Bhava（业力宫）相关 yoga、当前 Dasha 对事业的影响、适合的行业方向与最佳职业时机。`
            );
    }
    if (checks.marriage) {
        sections.push(
            `**婚姻与感情**：分析 D1（本命盘）和 D9（Navamsa，婚姻分盘）中的婚姻征象。重点关注：7 宫主星状态、7 宫 lord 的 placement、DK（Darakaraka，婚姻指标星）的 condition、Venus（女）/ Jupiter（男）的状态、婚姻相关的 Yoga 和 Dasha 指示。`
            );
    }
    if (checks.dasha) {
        sections.push(
            `**大运流年**：重点分析当前 Vimsottari Dasha 的运行情况。结合 MD（主运）、AD（次运）、Pratyantardasa（小小运）的叠加效应，预测未来 3-5 年的关键时间节点、重大事件窗口（如职业转折、婚姻机会、财务波动），并给出每个阶段的行动建议。`
            );
    }

    let prompt = `【角色设定】\n你是一位精通印度占星（Jyotish）的资深占星师，擅长 Parashara 和 Jaimini 体系。\n\n`;
    prompt += `【任务】\n请基于以下标准化印占星盘数据，进行深度专业解读。\n\n`;
    prompt += `【解读重点】\n`;
    sections.forEach((s, i) => { prompt += `${i+1}. ${s}\n`; });
    prompt += `\n【分析要求】\n`;
    prompt += `- 请结合行星的 Shadbala（六力量）、Ashtakavarga（八宫分）、Vimsopaka（二十宫分）等综合参数。\n`;
    prompt += `- 给出有层次、有依据的结论，避免泛泛而谈。\n`;
    prompt += `- 对于不理想的行星位置，请给出实际的缓解建议（如 Gemstone、Mantra、Daan）。\n`;
    prompt += `- 对于关键的时间节点，请明确说明潜在的机遇和风险。\n\n`;
    prompt += `【星盘数据】\n（请在此处粘贴您从工具输出的标准化星盘文本）`;

    const copied = await copyText(prompt);
    showToast(copied ? '📝 专业话术已复制，请粘贴到AI并替换【星盘数据】部分' : '⚠️ 专业话术复制失败，请检查剪贴板权限后重试');
}

async function copyDefaultPrompt() {
    const prompt = `【角色设定】\n你是一位精通印度占星（Jyotish）的资深占星师，擅长 Parashara 和 Jaimini 体系。\n\n` +
        `【任务】\n请基于以下标准化印占星盘数据，进行深度专业解读。\n\n` +
        `【解读重点】\n` +
        `1. **全盘概览**：分析 Lagna、AK、整体财运、健康、人际关系潜力，指出突出的 Yoga。\n` +
        `2. **事业与财运**：分析 D1 和 D10 的职业征象，重点关注 10 宫主、Karma Bhava、当前 Dasha 的影响。\n` +
        `3. **婚姻与感情**：分析 D1 和 D9 的婚姻征象，重点关注 7 宫主、DK、Venus/Jupiter 的状态。\n` +
        `4. **大运流年**：分析当前 Vimsottari Dasha 的 MD/AD/Pratyantardasa 叠加效应，预测未来 3-5 年关键节点。\n\n` +
        `【分析要求】\n` +
        `- 结合 Shadbala、Ashtakavarga、Vimsopaka 等综合参数。\n` +
        `- 给出有层次、有依据的结论，避免泛泛而谈。\n` +
        `- 对于不理想的位置给出缓解建议（Gemstone、Mantra、Daan）。\n` +
        `- 对于关键时间节点明确说明机遇和风险。\n\n` +
        `【星盘数据】\n（请在此处粘贴您从工具输出的标准化星盘文本）`;

    const copied = await copyText(prompt);
    showToast(copied ? '📝 默认话术已复制，请粘贴到AI并替换【星盘数据】部分' : '⚠️ 默认话术复制失败，请检查剪贴板权限后重试');
}

// ================================================================
// ===== 快捷键 =====
// ================================================================
document.addEventListener('keydown', function(e) {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        mergeAndGenerate();
    }
});

// ================================================================
// ===== 跳转到提问助手（带数据复制） =====
// ================================================================
async function goToPrompt() {
    const result = displayedResult;
    if (!result) {
        showToast('⚠️ 输出区为空，请先生成星盘数据');
        return;
    }

    // 两项操作在用户点击的同一调用栈发起，打开页面无需等待剪贴板。
    const pendingCopy = copyText(result.text);
    const opened = requestExternalOpen(PROMPT_URL);
    const copied = await pendingCopy;
    if (!copied) selectDisplayedText(result);
    const stale = displayedResult === result && updateOutputFreshness();
    const copyNotice = copied ? (stale ? '已复制可能过期的结果' : '数据已复制，请自行粘贴') :
        '复制失败，请手动复制输出文本';
    showToast(copyNotice + '。' + showExternalFallback(PROMPT_URL, opened));
}

// ================================================================
// ===== 页面初始化 =====
// ================================================================
document.addEventListener('DOMContentLoaded', function() {
    updateFilterBadge();
    updateHistoryBadge();
});

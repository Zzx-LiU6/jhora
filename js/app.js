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
    if (id === 'filterModal') filterDraft = null;
    document.getElementById(id).classList.remove('open');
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
    filterDraft = {...committedFilters};
    renderFilterDraft();
    document.getElementById('filterModal').classList.add('open');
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
const MINIMAL_FILTERS = ['charaKaraka', 'ashtakavarga', 'vimsopaka', 'md'];
const PRO_FILTERS = [...MINIMAL_FILTERS, 'outer', 'sree', 'varnada', 'bhrigu', 'al', 'ul',
    'a2', 'a4', 'a7', 'a10', 'a11', 'maandi', 'gulika', 'shadbala', 'vaiseshikamsa', 'ad'];
const FILTER_PRESETS = Object.fromEntries([
    ['minimal', MINIMAL_FILTERS], ['pro', PRO_FILTERS]
].map(([mode, enabled]) => [mode, Object.freeze(Object.fromEntries(
    Object.keys(FILTER_CONTROLS).map(key => [key, enabled.includes(key)])))]));

let committedFilters = {...FILTER_PRESETS.minimal};
let filterDraft = null;

function getFilterState() {
    return {...committedFilters};
}

function matchingPreset(settings) {
    return Object.keys(FILTER_PRESETS).find(mode => Object.keys(FILTER_CONTROLS)
        .every(key => settings[key] === FILTER_PRESETS[mode][key]));
}

function updateFilterBadge() {
    const labels = {minimal: '极简模式已启用', pro: '专业模式已启用'};
    const label = labels[matchingPreset(committedFilters)] || '自定义筛选';
    const count = Object.values(committedFilters).filter(Boolean).length;
    document.getElementById('modeBadge').textContent = `${label} · ${count} 项`;
}

function updateDraftPreset() {
    const mode = matchingPreset(filterDraft);
    for (const [name, id] of [['minimal', 'presetMinimal'], ['pro', 'presetPro']]) {
        const button = document.getElementById(id);
        button.classList.toggle('active-preset', mode === name);
        button.setAttribute('aria-pressed', String(mode === name));
    }
}

function renderFilterDraft() {
    for (const [key, id] of Object.entries(FILTER_CONTROLS)) {
        document.getElementById(id).checked = filterDraft[key];
    }
    updateDraftPreset();
}

function resetAllFilters() {
    applyPreset('minimal');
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
}

document.getElementById('filterModal').addEventListener('change', event => {
    if (!filterDraft) return;
    const entry = Object.entries(FILTER_CONTROLS).find(([, id]) => id === event.target.id);
    if (!entry) return;
    filterDraft[entry[0]] = event.target.checked;
    updateDraftPreset();
});

document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && filterDraft) closeModal('filterModal');
});

// ================================================================
// ===== 清洗与输出 =====
// ================================================================
let activeHistorySnapshot = null;

function getDisplayedResult() {
    return activeHistorySnapshot ?? document.getElementById('outputText').value;
}

function cleanSingle(type) {
    generateOutput(type);
}

function mergeAndGenerate() {
    generateOutput();
}

function generateOutput(only = null) {
    const output = document.getElementById('outputText');
    const snapshot = document.getElementById('snapshotNotice');
    // 失败时仅可保留明确标识的历史快照。旧清洗成品不能充作本次结果。
    if (activeHistorySnapshot === null) output.value = '';

    const inputs = {};
    for (const type of ['full', 'divisional', 'dasha', 'transit']) {
        inputs[type] = getPasteEl(type).value.trim();
    }
    const filters = getFilterState();
    const keepFullBirth = document.getElementById('fKeepFullBirth').checked;
    try {
        const gender = document.querySelector('input[name="gender"]:checked')?.value;
        const {text: result, warning} = window.JhoraParser.buildOutput(inputs, filters, keepFullBirth, only, gender);

        if (!result) {
            showToast('⚠️ ' + warning);
            return;
        }
        output.value = result;
        activeHistorySnapshot = null;
        snapshot.hidden = true;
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
    const content = getDisplayedResult();
    if (!content.trim()) {
        showToast('⚠️ 输出区为空，请先生成文本');
        return;
    }
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `jhora-星盘数据-${new Date().toISOString().slice(0,10)}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('⬇️ 已导出 TXT 文件');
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
    activeHistorySnapshot = item.content;
    document.getElementById('outputText').value = item.content;
    document.getElementById('snapshotNotice').hidden = false;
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
let copiedText = '';

function copyAndShowModal() {
    const output = document.getElementById('outputText');
    const content = getDisplayedResult();
    if (!content.trim()) {
        showToast('⚠️ 输出区为空，请先生成文本');
        return;
    }
    copiedText = content;
    navigator.clipboard.writeText(copiedText).then(() => {
        showToast('📋 已复制');
        document.getElementById('aiModal').classList.add('open');
    }).catch(() => {
        output.select();
        document.execCommand('copy');
        showToast('📋 已复制');
        document.getElementById('aiModal').classList.add('open');
    });
}

function openAI(platform) {
    const urls = {
        chatgpt: 'https://chat.openai.com/',
        deepseek: 'https://chat.deepseek.com/',
        gemini: 'https://gemini.google.com/',
        claude: 'https://claude.ai/'
    };
    if (urls[platform]) {
        window.open(urls[platform], '_blank');
        showToast('🔗 已打开 ' + platform.charAt(0).toUpperCase() + platform.slice(1));
    }
}

// ================================================================
// ===== 专业话术生成器 =====
// ================================================================
function generatePrompt() {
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

    navigator.clipboard.writeText(prompt).then(() => {
        showToast('📝 专业话术已复制，请粘贴到AI并替换【星盘数据】部分');
    }).catch(() => {
        const ta = document.createElement('textarea');
        ta.value = prompt;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        ta.remove();
        showToast('📝 专业话术已复制，请粘贴到AI并替换【星盘数据】部分');
    });
}

function copyDefaultPrompt() {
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

    navigator.clipboard.writeText(prompt).then(() => {
        showToast('📝 默认话术已复制，请粘贴到AI并替换【星盘数据】部分');
    }).catch(() => {
        const ta = document.createElement('textarea');
        ta.value = prompt;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        ta.remove();
        showToast('📝 默认话术已复制，请粘贴到AI并替换【星盘数据】部分');
    });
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
function goToPrompt() {
    const output = document.getElementById('outputText');
    const data = output.value.trim();

    if (!data) {
        showToast('⚠️ 输出区为空，请先生成星盘数据');
        return;
    }

    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(data)
            .then(() => {
                showToast('✅ 数据已复制，请到提问助手 Ctrl+V 粘贴');
                setTimeout(() => {
                    window.open('https://jhora-prompt.pages.dev', '_blank');
                }, 300);
            })
            .catch(() => {
                showToast('📋 请手动复制数据（Ctrl+C）');
                setTimeout(() => {
                    window.open('https://jhora-prompt.pages.dev', '_blank');
                }, 300);
            });
    } else {
        showToast('📋 请手动复制数据（Ctrl+C）');
        setTimeout(() => {
            window.open('https://jhora-prompt.pages.dev', '_blank');
        }, 300);
    }
}

// ================================================================
// ===== 页面初始化 =====
// ================================================================
document.addEventListener('DOMContentLoaded', function() {
    updateFilterBadge();
    updateHistoryBadge();
});

// Browser-side test adapter. Loaded by run.py after the application has initialized.
([fixtureTexts, appSource]) => {
    const cases = [];
    const test = (id, links, source, operation, expected, run) =>
        cases.push({id, links, source, operation, expected, run});
    const f = (name, chart = 'gpt-4o') => fixtureTexts[chart + '/' + name + '.txt'];
    const A = f('d1'), B = f('d1', 'gpt-5'), full = f('full-chart');
    const pd = f('dasha-pd-saturn-moon'), ad = f('dasha-ad-saturn');
    const md = f('dasha-md'), d9 = f('d9'), d10 = f('d10');
    const parser = window.JhoraParser;
    const el = id => document.getElementById(id);
    const click = selector => {
        const node = document.querySelector(selector);
        if (!node) throw new Error('测试入口不存在 ' + selector);
        node.click();
    };
    const handler = expr => click('button[onclick="' + expr + '"]');
    const clean = type => handler("cleanSingle('" + type + "')");
    const generate = () => {
        handler('mergeAndGenerate()');
        return el('outputText').value;
    };
    const inputs = ({full = '', div = '', dasha = '', transit = ''}) => {
        for (const [id, value] of Object.entries({
            pasteFull: full, pasteDivisional: div, pasteDasha: dasha, pasteTransit: transit
        })) {
            el(id).value = value;
            el(id).dispatchEvent(new Event('input', {bubbles: true}));
        }
    };
    const put = data => { inputs(data); return generate(); };
    const notice = () => el('toast').textContent;
    const history = () => JSON.parse(localStorage.getItem('jhoraHistory') || '[]');
    const check = (ok, detail, failure = 'FAIL') => ({
        status: ok ? 'PASS' : failure, detail
    });
    const checked = (id, value) => { if (el(id).checked !== value) el(id).click(); };
    const filter = (items, preset) => {
        handler('openFilterModal()');
        if (preset) el(preset).click();
        for (const [id, value] of Object.entries(items)) checked(id, value);
        filterEnd('确认');
    };
    const filterEnd = text => {
        const btn = [...el('filterModal').querySelectorAll('button')]
            .find(b => b.textContent.trim() === text);
        if (!btn) throw new Error('筛选按钮不存在 ' + text);
        btn.click();
    };
    const section = (out, type) => out.match(new RegExp('=== ' + type + ' 分盘 ===\\n([\\s\\S]*?)(?=\\n===|$)'))?.[1] || '';
    const bodies = ['Lagna', 'Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu'];
    const missingBodies = text => bodies.filter(n => !new RegExp('^' + n + '(?=\\s|$)', 'm').test(text));
    const tags = out => [...out.matchAll(/=== (D\d+) 分盘 ===/g)].map(m => m[1]);
    const reject = (data, reason) => {
        const before = history().length;
        const out = put(data);
        return check(!out.trim() && history().length === before && reason.test(notice()),
            {notice: notice(), charts: tags(out), outputLength: out.length, historyDelta: history().length - before});
    };

    for (const chart of ['gpt-4o', 'gpt-5']) {
        const isA = chart === 'gpt-4o';
        const birthDate = isA ? 'May 13, 2024' : 'August 7, 2025';
        const dashaStart = isA ? '2016-01-24' : '2023-07-11';
        test('FULL-' + chart, 'C01 C03 C05', chart + '/full-chart.txt', '框1合并',
            '出生日期正确；仅有 D1；保留十个必需点及 Chara、Ashtakavarga、Vimsopaka；排除 ASCII 图', () => {
                const out = put({full: f('full-chart', chart)});
                const supplement = ['Chara karaka', 'Ashtakavarga', 'Vimsopaka'].filter(s => !out.includes(s));
                const absent = missingBodies(section(out, 'D1'));
                const ascii = /^\+---|^\|/m.test(out);
                return check(out.includes(birthDate) && String(tags(out)) === 'D1' &&
                    !absent.length && !supplement.length && !ascii,
                    {birth: out.includes(birthDate), charts: tags(out), absent, missingSupplements: supplement, ascii});
            });
        test('COMPACT-' + chart, 'C02 C05', chart + '/full-chart.txt 792–821 行',
            '仅框1合并，框3为空', '输出 Vimsottari，含原始首周期日期，排除其他 Dasa 体系', () => {
                const out = put({full: f('full-chart', chart)});
                return check(/=== Vimsottari/.test(out) && out.includes(dashaStart) &&
                    !/Moola Dasa|Ashtottari Dasa|Kalachakra Dasa|Narayana Dasa|Sudasa/i.test(out),
                    {hasVimsottari: /=== Vimsottari/.test(out), hasStart: out.includes(dashaStart)});
            });
        test('D1-' + chart, 'C03 C05 C08', chart + '/d1.txt', '框1合并独立 D1',
            '识别唯一 D1，保留 Lagna 与九大星，不补造出生字段', () => {
                const out = put({full: f('d1', chart)});
                const absent = missingBodies(section(out, 'D1'));
                const invented = /^(Date|Time|Time Zone|Gender|Place):/m.test(out);
                return check(String(tags(out)) === 'D1' && !absent.length && !invented,
                    {charts: tags(out), absent, invented});
            });
        const divisions = isA ? [7, 9, 10, 60] : [9, 10];
        for (const n of divisions) {
            test('DIV-' + chart + '-D' + n, 'C03 C05 C08', chart + '/d' + n + '.txt',
                '解析器读取原始 Longitude 表头及行', '分盘类型精确匹配且缺失必需点数为 0', () => {
                    const blocks = parser.extractBodyLongitudeBlocks(f('d' + n, chart));
                    const actual = blocks.map(b => parser.detectDivisionalType(b.header));
                    const absent = missingBodies(blocks[0]?.lines.join('\n') || '');
                    return check(String(actual) === 'D' + n && !absent.length, {charts: actual, absent});
                });
        }
        test('TRANSIT-' + chart, 'C05 P2-03', chart + '/transit.txt 3–11 行',
            '解析器读取九个行星及对应 House 标记', 'House 与原文一致；Tara 的 Good friend 不影响 House', () => {
                const actual = parser.parseTransitData(f('transit', chart));
                const names = ['太阳', '月亮', '火星', '水星', '木星', '金星', '土星', 'Rahu', 'Ketu'];
                const houses = isA ? [6,4,2,6,2,4,9,7,1] : [12,10,8,12,8,10,3,1,7];
                const good = isA ? [0,3,4,5] : [1,6];
                const mismatches = names.filter((name, i) => actual[name]?.house !== String(houses[i]) ||
                    actual[name]?.good !== good.includes(i));
                return check(Object.keys(actual).length === 9 && !mismatches.length,
                    {count: Object.keys(actual).length, mismatches});
            });
    }
    test('NAMES', 'C03 P1-06', 'gpt-5/d1.txt 7、10、48–70 行', '框1合并，确认启用所有 Arudha 和 Varnadas',
        '保留逆行与 Karaka 标记以及 AL、UL、A2–A11、V2–V12', () => {
            const names = ['AL', 'UL', ...Array.from({length: 10}, (_, i) => 'A' + (i + 2)),
                ...Array.from({length: 11}, (_, i) => 'V' + (i + 2))];
            filter(Object.fromEntries([...names.slice(0, 12).map(n => ['f' + n, true]), ['fVarnadas', true]]));
            const out = put({full: B});
            const missing = names.filter(n => !new RegExp('^' + n + '\\s', 'm').test(out));
            const marks = ['Mercury (R) - MK', 'Saturn (R) - PiK'].every(s => out.includes(s));
            return check(marks && !missing.length, {marks, missing});
        });
    test('ZERO', 'C06', 'gpt-4o/d10.txt 48 行', '框2导入 D10，分别启用和关闭 AL',
        '开启保留原始 AL 零度位置，关闭按正常选项删除', () => {
            filter({fAL: true});
            const on = section(put({div: d10}), 'D10');
            filter({fAL: false});
            const off = section(generate(), 'D10');
            const preserved = /^AL\s+0 Ar 00' 00\.00"/m.test(on);
            return check(preserved && !/^AL\s/m.test(off), {preserved, disabledRemoved: !/^AL\s/m.test(off)});
        });
    test('SUP-EMPTY', 'C07 P1-01', 'gpt-4o/full-chart.txt 146–156 行', '框1完整模式合并；检查 Vaiseshikamsas',
        '保留表头、三列；Sun 两列为空，Mercury 中间列为空、末列为 2-Bhedaka', () => {
            filter({}, 'presetComplete');
            const part = put({full}).split('Vaiseshikamsas')[1]?.split('Vimsopaka')[0] || '';
            const row = name => part.split('\n').find(l => l.trimStart().startsWith(name))?.split('|').map(s => s.trim());
            const sun = row('Sun'), merc = row('Mercury');
            const header = part.split('\n')[0];
            return check(header?.split('|').length === 3 && header.includes('Dasa Varga (10)') &&
                header.includes('Shodasa Varga (16)') &&
                JSON.stringify(sun) === JSON.stringify(['Sun', '', '']) &&
                JSON.stringify(merc) === JSON.stringify(['Mercury', '', '2-Bhedaka']),
                {header, sun, merc}, part && !part.includes('|') ? 'NOT IMPLEMENTED' : 'FAIL');
        });
    test('SUP-BOUNDARY', 'C07 P1-01', 'GPT-4o 全盘 Chara、Ashtakavarga 至 Planet Activity',
        '框1综合合并，检查补充区块尾界', '保留选中表格，排除 Pinda、Planet Age/Activity 和 ASCII 盘', () => {
            filter({}, 'presetComplete');
            const out = put({full});
            const valid = ['Chara karaka', 'Ashtakavarga', 'Shadbala', 'Vimsopaka'].every(s => out.includes(s));
            const leaked = /Sodhya Pinda|Planet\s+(Age|Activity)|^\+---/m.test(out);
            return check(valid && !leaked, {valid, leaked});
        });
    test('SUP-ASCII-SWITCH', 'C07 P1-01', 'GPT-4o 全盘在 Vimsopaka 前插入同文件第一张 ASCII 盘',
        '框1综合合并', '边界之后的 Vimsopaka 仍被识别，ASCII 盘仍被排除', () => {
            const lines = full.split('\n');
            const board = lines.slice(193, 218).join('\n');
            const altered = full.replace(/^(Vimsopaka Dasa Varga.*)$/m, board + '\n$1');
            const out = put({full: altered});
            // C07 的表头改用显式列分隔，仍逐列断言 Vimsopaka 并排除 ASCII。
            const kept = /^Vimsopaka \| Dasa Varga \(10\) \| Shodasa Varga \(16\) \| Sapta Varga \(7\) \| Shad Varga \(6\)$/m.test(out);
            const ascii = /^\+---|^\|/m.test(out);
            return check(kept && !ascii, {kept, ascii});
        });
    test('SUP-ASCII-ACTIVE', 'C07 P1-01', 'GPT-4o 全盘在已开启的 Ashtakavarga 表头后插入同文件第一张 ASCII 盘',
        '框1综合合并', '边界之后的 Vimsopaka 仍被识别，ASCII 盘仍被排除', () => {
            const board = full.split('\n').slice(193, 218).join('\n');
            const altered = full.replace(/^(Ashtakavarga of Rasi Chart:)$/m, '$1\n' + board);
            const out = put({full: altered});
            // C07 的表头改用显式列分隔，仍逐列断言 Vimsopaka 并排除 ASCII。
            const kept = /^Vimsopaka \| Dasa Varga \(10\) \| Shodasa Varga \(16\) \| Sapta Varga \(7\) \| Shad Varga \(6\)$/m.test(out);
            const ascii = /^\+---|^\|/m.test(out);
            return check(kept && !ascii, {kept, ascii});
        });
    test('SUP-ENTRY', 'P1-05 C03', 'GPT-4o 全盘前 193 行放框1',
        '综合模式直接合并，再单段清洗并合并', '两条路径均保留已选 Shadbala', () => {
            filter({}, 'presetBalanced');
            const direct = /Shadbala/.test(put({full: full.split('\n').slice(0, 193).join('\n')}));
            clean('full');
            const after = /Shadbala/.test(generate());
            return check(direct && after, {direct, after});
        });
    for (const chart of ['gpt-4o', 'gpt-5']) {
        test('MD-' + chart, 'C02 C09', chart + '/dasha-md.txt',
            '解析独立 MD', '9 个顺序周期，首项和末项起始日与原文一致', () => {
                const periods = parser.parseDashaBlocks(f('dasha-md', chart)).periods;
                const result = Object.fromEntries(periods.map(node => [node.name, node]));
                const keys = periods.map(node => node.name);
                const isA = chart === 'gpt-4o';
                return check(keys.length === 9 && result[isA ? 'Sat' : 'Sun']?.start.date ===
                    (isA ? '2016-01-24' : '2023-07-11') && result[isA ? 'Jup' : 'Ven']?.start.date ===
                    (isA ? '2120-01-26' : '2123-07-13') &&
                    keys.every((k, i) => i === 0 || result[keys[i-1]].end.date === result[k].start.date),
                    {count: keys.length, first: keys[0], last: keys.at(-1)});
            });
    }
    for (const [kind, parent, begin, end] of [
        ['ad-saturn', 'Sat', '2016-01-24', '2035-01-24'],
        ['ad-mercury', 'Merc', '2035-01-24', '2052-01-25'],
        ['pd-saturn-moon', 'Moon', '2026-12-29', '2028-07-30'],
        ['pd-saturn-sun', 'Sun', '2026-01-15', '2026-12-29']
    ]) {
        test('DASHA-' + kind, 'C09 P1-03', 'gpt-4o/dasha-' + kind + '.txt',
            '解析独立子周期及显式父级', '9 个子区间归入正确父级，起止及相邻边界与原文日期对应', () => {
                const {periods} = parser.parseDashaBlocks(f('dasha-' + kind));
                const mdName = kind.startsWith('ad') ? parent : 'Sat';
                const mdNode = periods.find(node => node.name === mdName);
                const children = kind.startsWith('ad') ? mdNode?.children || [] :
                    mdNode?.children.find(node => node.name === parent)?.children || [];
                const first = children[0]?.start.date, last = children.at(-1)?.end.date;
                return check(children.length === 9 && first === begin && last === end &&
                    children.every((c, i) => i === 0 || children[i-1].end.date === c.start.date),
                    {parent, count: children.length, first, last});
            });
    }
    test('DASHA-TIME', 'C02 C09', 'gpt-4o/dasha-ad-mercury.txt 第 3 行',
        '解析详细 MD，检查结果是否具备起止时间精度', '保留原文 20:46:03 与 5:23:13 的语义', () => {
            const node = parser.parseDashaBlocks(f('dasha-ad-mercury')).periods.find(node => node.name === 'Merc');
            const clocks = JSON.stringify(node).match(/\b\d{1,2}:\d\d:\d\d\b/g) || [];
            return check(clocks.includes('20:46:03') && clocks.includes('5:23:13'), {clocks});
        });
    test('DUP-IDENTICAL', 'C01', 'GPT-4o D9 原样拼接两次', '框2导入并合并',
        '阻止清洗并指出 D9', () => reject({div: d9 + d9}, /D9|D-9/));
    test('DUP-DIFFERENT', 'C01', '两套真实 D1 拼接', '框1放 A、框2放 B',
        '跨框重复 D1 阻止清洗并指出 D1', () => reject({full: A, div: B}, /D1|D-1/));
    test('DIV-TOGETHER', 'C01 C05', 'GPT-4o D9 与 D10 原样拼接', '框2合并',
        'D9 与 D10 共存', () => {
            const actual = tags(put({div: d9 + d10}));
            return check(actual.length === 2 && actual.includes('D9') && actual.includes('D10'), {actual});
        });
    test('DIV-REPLACE', 'C01', '两套真实独立 D1', '框2清洗 A，主动清空框2，再导入 B',
        '仅有新 D1，保留 B 的 Lagna', () => {
            inputs({div: A}); clean('divisional'); handler("clearPaste('divisional')");
            const out = put({div: B});
            return check(String(tags(out)) === 'D1' && /Lagna\s+5 Vi 01' 36\.12"/.test(out),
                {charts: tags(out), lagna: section(out, 'D1').match(/^Lagna.*$/m)?.[0]});
        });
    test('DIV-APPEND', 'C01 C03 P0-02', 'GPT-4o D9 后追加原始 D10', '框2单段清洗 D9，再追加并单段清洗 D10、合并',
        '原有 D9 和追加的 D10 均保留', () => {
            inputs({div: d9}); clean('divisional');
            el('pasteDivisional').value += '\n' + d10;
            el('pasteDivisional').dispatchEvent(new Event('input', {bubbles: true}));
            clean('divisional');
            const out = generate(), actual = tags(out);
            return check(actual.includes('D9') && actual.includes('D10'), {actual});
        });
    test('ROUND-TRIP', 'C03 P0-01', 'GPT-4o D1、D9、MD、Transit', '分别比较直接合并及四框各单段清洗后合并',
        '两条路径均保留 D1、D9、首个 MD 和首个 Transit House', () => {
            const data = {full: A, div: d9, dasha: md, transit: f('transit')};
            const inspect = out => ({
                D1: tags(out).includes('D1'), D9: tags(out).includes('D9'),
                MD: out.includes('2016-01-24'), transit: /太阳.*第6宫/.test(out)
            });
            const direct = inspect(put(data));
            inputs(data);
            ['full','divisional','dasha','transit'].forEach(clean);
            const after = inspect(generate());
            return check(Object.values(direct).every(Boolean) && Object.values(after).every(Boolean), {direct, after});
        });
    test('REFILTER', 'C03 P0-01', 'GPT-4o 独立 D1，含 AL', '极简单段清洗、确认开启 AL、合并',
        '从原始数据恢复 AL，并保留必需点', () => {
            filter({}, 'presetMinimal'); inputs({full: A}); clean('full'); filter({fAL: true});
            const out = generate(), restored = /^AL\s/m.test(section(out, 'D1'));
            const absent = missingBodies(section(out, 'D1'));
            return check(restored && !absent.length, {restored, absent});
        });
    test('REQUIRED', 'C03 C04', 'GPT-4o D1 仅删除 Sun 行',
        '先生成完整 A，再用缺 Sun 的输入重新生成',
        '明确失败；历史数和原先成功记录保持不变', () => {
            put({full: A});
            const saved = history();
            put({full: A.replace(/^Sun.*\n/m, '')});
            return check(JSON.stringify(history()) === JSON.stringify(saved) &&
                /⚠|失败|缺少/.test(notice()), {notice: notice(), historyCount: history().length});
        });
    test('UNKNOWN', 'C08 P1-02', 'GPT-4o D9 表头编号改为未知标记，另附有效 D10',
        '框2合并', '整次拒绝并指出原始表头或未知分盘', () =>
            reject({div: d9.replace('(in D-9)', '(in Unknown-chart)') + d10}, /Unknown-chart|无法识别|未知/));
    test('UNKNOWN-ALONE', 'C08 P1-02', 'GPT-4o D9 表头编号改为未知标记',
        '仅框2合并', '不得回退 D1；明确指出未知表头', () =>
            reject({div: d9.replace('(in D-9)', '(in Unknown-chart)')}, /Unknown-chart|无法识别|未知/));
    test('WRONG-BOX', 'C05 P1-02', 'GPT-4o 完整 Transit', '误放框2',
        '拒绝并明确提示错误输入框或预期分盘类型', () =>
            reject({div: f('transit')}, /框|分盘|Transit/i));
    test('BLANK', 'C04 P1-09', '仅空白字符', '框1放空格及换行',
        '提示没有可用输入，输出和成功历史保持空', () =>
            reject({full: '  \n '}, /输入|粘贴|空/));
    test('DASHA-BLANK', 'C02 P1-09', 'GPT-4o 全盘，框3仅空白字符', '合并',
        '回退框1，输出 Vimsottari 及 Sat 开始日期', () => {
            const out = put({full, dasha: ' \n '});
            return check(/Vimsottari/.test(out) && out.includes('2016-01-24'),
                {hasVimsottari: /=== Vimsottari/.test(out), notice: notice()});
        });
    test('DASHA-INVALID', 'C02 C04 P1-09', 'GPT-4o 全盘，框3非空普通文本', '合并',
        '明确拒绝坏的框3，不自动回退、不新增历史', () =>
            reject({full, dasha: 'Invalid dasha text'}, /大运|dasha|框3/i));
    test('DASHA-DETAIL', 'C02', '同一 GPT-4o 全盘 + 独立 MD，日期与时间精度不同',
        '框1+框3合并', '接受两来源，优先使用详细 MD 的首日和末尾（全盘紧凑格式无末尾）', () => {
            const out = put({full, dasha: md});
            return check(out.includes('2016-01-24') && out.includes('2136-01-26'),
                {first: out.includes('2016-01-24'), detailEnd: out.includes('2136-01-26'), notice: notice()});
        });
    test('DASHA-COVERAGE', 'C02', '同一 GPT-4o 全盘 + Sat 的独立 AD（仅覆盖一个 MD）',
        '综合模式合并', '接受覆盖范围差异，仅输出框3实际覆盖的 Sat 及 AD', () => {
            filter({}, 'presetBalanced');
            const out = put({full, dasha: ad});
            const sat = /Sat MD:/.test(out), moon = /Moon AD:/.test(out);
            const other = /Merc MD:/.test(out);
            return check(sat && moon && !other, {sat, moon, other, notice: notice()});
        });
    test('DASHA-NO-MATCH', 'C02', 'GPT-4o 全盘 + GPT-5 独立 MD',
        '用两组真实大运构造无法可靠对应的来源组合',
        '不能因 MD 星体名称重叠判为冲突；仅使用框3的 Sun 2023-07-11 开始日', () => {
            const out = put({full, dasha: f('dasha-md', 'gpt-5')});
            const detail = out.includes('2023-07-11'), compact = out.includes('2016-01-24');
            return check(detail && !compact, {detail, compact, notice: notice()});
        });
    test('DASHA-CONFLICT', 'C02 C04', 'GPT-4o 全盘 + Sat AD；连续边界 2026-01-15 改成 2026-01-16',
        '保留完全一致的父级和其他 AD 锚点，合并两来源',
        '阻止冲突并指出 Sat 周期内的日期或 AD 差异', () => {
            const changed = ad.replaceAll('2026-01-15', '2026-01-16');
            return reject({full, dasha: changed}, /2026-01-1[56]|Ven|Sun|Sat/i);
        });
    test('DASHA-SAME-NAME', 'C02 C09 P1-04', 'GPT-4o Sat 独立 MD 区间，另复制为 Sat 同名异期',
        '在框3拼接两个独立 Vimsottari 区块后合并', '两个清楚区分的 Sat 周期均保留', () => {
            const sat = md.match(/^ +Sat:.*$/m)[0];
            const row = sat.replaceAll('2016-01-24', '2136-01-26').replaceAll('2035-01-24', '2155-01-26');
            const source = 'Vimsottari Dasa:\nMaha Dasas:\n';
            const out = put({dasha: source + sat + '\n' + source + row});
            return check(out.includes('2016-01-24') && out.includes('2136-01-26'),
                {periods: out.match(/^Sat MD:.*$/gm) || []});
        });
    test('PD-PARENT-SWITCH', 'C09 P1-03', 'GPT-4o Sat AD 列表，追加真实 Moon AD 标题及 PD 区块（去掉重复导出总标题）',
        '解析同一 Vimsottari 区块', '9 个 PD 归入显式 Moon AD，其他 AD 无 PD', () => {
            const moonTail = pd.slice(pd.indexOf('  Moon AD:'));
            const root = parser.parseDashaBlocks(ad + moonTail).periods.find(node => node.name === 'Sat');
            const distribution = Object.fromEntries(root.children.map(node => [node.name, node.children.length]));
            return check(distribution.Moon === 9 && Object.entries(distribution).every(([k,n]) => k === 'Moon' || n === 0),
                distribution);
        });
    test('PD-ONLY', 'C09 P2-01', 'GPT-4o Moon PD + 独立完整 MD', '关闭 AD，只选择 PD',
        'Moon AD 与 Sat MD 归属可见，首个 PD 及日期可见，不输出无关 MD', () => {
            filter({fMD: false, fAD: false, fPratyantardasa: true});
            const out = put({dasha: md + pd});
            const parent = /Sat MD/.test(out) && /Moon AD/.test(out);
            const child = out.includes('2027-02-14');
            const other = /Merc MD/.test(out);
            return check(parent && child && !other, {parent, child, other});
        });
    test('MD-INDEPENDENT', 'C09', '现有大运筛选弹窗', '检查 MD、AD、PD 是否都可独立选择',
        '三个选项均可操作且不强制开启父级', () => {
            handler('openFilterModal()');
            const labels = [...el('filterModal').querySelectorAll('label')];
            const controls = ['MD', 'AD', 'PD'].map(name =>
                labels.find(label => label.textContent.trim().startsWith(name))?.querySelector('input'));
            if (controls.some(control => !control || control.disabled)) {
                return check(false, {enabled: controls.map(c => !!c && !c.disabled)}, 'NOT IMPLEMENTED');
            }
            controls.forEach(control => { if (control.checked) control.click(); });
            controls[2].click();
            const selections = controls.map(control => control.checked);
            return check(String(selections) === 'false,false,true', {selections});
        });
    test('AD-ONLY', 'C09', 'GPT-4o Sat AD', '综合模式只显示 AD 与 MD',
        '显示 Moon AD 及 Sat MD，未补造 PD', () => {
            filter({}, 'presetBalanced');
            const out = put({dasha: ad});
            return check(/Sat MD/.test(out) && /Moon AD/.test(out) && !out.includes('2027-02-14'),
                {hasSat: /Sat MD/.test(out), hasMoon: /Moon AD/.test(out), inventedPD: out.includes('2027-02-14')});
        });
    test('DATE-INVALID', 'P2-02', 'GPT-4o MD 首日改为 2016-99-99', '框3合并',
        '非法日期不得作为有效大运输出，应明确提示', () => {
            const out = put({dasha: md.replace('2016-01-24', '2016-99-99')});
            return check(!out.includes('2016-99-99') && /⚠|失败|日期/.test(notice()),
                {invalidPrinted: out.includes('2016-99-99'), notice: notice()});
        });
    test('DATE-INVERTED', 'P2-02', 'GPT-4o Sat MD 单独提取，结束年改为 2015', '框3合并',
        '倒置区间不作为有效大运输出，应明确提示', () =>
            reject({dasha: 'Vimsottari Dasa:\nMaha Dasas:\n' +
                md.match(/^ +Sat:.*$/m)[0].replace('2035-01-24', '2015-01-24')}, /日期|大运|区间|时间/));
    test('TRANSIT-RANGE', 'P2-03', 'GPT-4o Transit 的首个 6th 改成 13th', '解析行运表',
        '第13宫不作为有效宫位输出', () => {
            const actual = parser.parseTransitData(f('transit').replace('6th', '13th'))['太阳'];
            return check(actual?.house !== '13', {actual});
        });
    test('NAME-SPACE', 'P1-06', 'GPT-5 D1 的 AL 首个列间隔改为制表符', '框1确认启用 AL 并生成',
        'AL 后可用制表符且保持结果', () => {
            filter({fAL: true});
            const out = put({full: B.replace(/^AL +/m, 'AL\t')});
            return check(/^AL\s/m.test(out), {hasAL: /^AL\s/m.test(out)});
        });
    test('NAME-SCOPE', 'P1-06', 'GPT-5 D1 中的 Mrityu 与 Mrityu Sphuta', '只确认开启 Other Upagraha',
        '保留 Mrityu，关闭的 Mrityu Sphuta 不因名称重叠保留', () => {
            filter({fOtherUpagraha: true, fOtherSphuta: false});
            const out = put({full: B});
            const upagraha = /^Mrityu\s+\d/m.test(out);
            const sphuta = /^Mrityu Sphuta\s/m.test(out);
            return check(upagraha && !sphuta, {upagraha, sphuta});
        });
    test('SUP-DIV-FILTER', 'P1-05', '旧路径的诊断输入，由 GPT-4o D1 后接全盘 Chara 表构造',
        '直接调用合并解析器；定制关闭 Chara；分别从框1、框2传入',
        '关闭的表格不能从任一入口进入成品。框2可拒绝职责外的表格', () => {
            const mix = A + full.split('\n').slice(102, 113).join('\n');
            const filters = {...getFilterState(), charaKaraka: false};
            const fromFull = /Chara karaka/.test(parser.mergeAll(mix, '', '', '', filters, false));
            let fromDiv = false, rejection = '';
            try {
                fromDiv = /Chara karaka/.test(parser.mergeAll('', mix, '', '', filters, false));
            } catch (error) {
                // 原用例已允许框2明确拒绝职责外的表格，不能把其他异常当作通过。
                if (!/^框2.*Chara karaka/.test(error.message)) throw error;
                rejection = error.message;
            }
            return check(!fromFull && !fromDiv, {fromFull, fromDiv, rejection});
        });
    test('BIRTH-ZONE', 'P1-07', 'GPT-4o 全盘把原 Time Zone 行挪到 Place 后、删除城市续行',
        '解析出生信息', '时区作为独立字段保留，不进入 Place', () => {
            const altered = full.replace(/^Time Zone:.*\n/m, '')
                .replace(/^ +San Francisco.*$/m, full.match(/^Time Zone:.*$/m)[0]);
            const birth = parser.extractBirthInfo(altered, false);
            const zone = /^Time Zone:/m.test(birth), swallowed = /^Place:.*Time Zone:/m.test(birth);
            return check(zone && !swallowed, {zone, swallowed});
        });
    const genders = out => out.match(/^Gender:\s*.+$/gmi) || [];
    test('GENDER-DEFAULT', 'C10 P1-07', 'GPT-4o 全盘，原文无 Gender', '保持初始性别选择后生成',
        '初始为 Not specified，输出无 Gender', () => {
            const selected = document.querySelector('[name="gender"]:checked')?.value;
            const out = put({full});
            return check(!genders(out).length && /^(not[_ -]?specified|unspecified)$/i.test(selected || ''),
                {selected, genders: genders(out)}, 'NOT IMPLEMENTED');
        });
    for (const [id, rawGender, selection] of [['SAME', 'Male', 'male'], ['CONFLICT', 'Female', 'male']]) {
        test('GENDER-' + id, 'C10 P1-07', 'GPT-4o 全盘 Natal Chart 后插入 ' + rawGender,
            '显式选择 Male，再合并', id === 'SAME' ? '只输出一个 Male' : '拒绝并提示性别冲突，无成功历史', () => {
                click('[name="gender"][value="' + selection + '"]');
                const text = full.replace('Natal Chart\n', 'Natal Chart\nGender: ' + rawGender + '\n');
                if (id === 'CONFLICT') return reject({full: text}, /性别|gender/i);
                const result = genders(put({full: text}));
                return check(result.length === 1 && /Male$/.test(result[0]), {result});
            });
    }
    test('GENDER-NO-TITLE', 'C10 P1-07', 'GPT-4o 全盘仅移除 Natal Chart 行',
        '显式选择 Male 后合并', '原文无性别时补充一条 Male', () => {
            click('[name="gender"][value="male"]');
            const result = genders(put({full: full.replace(/^Natal Chart\n/m, '')}));
            return check(result.length === 1 && /Male$/.test(result[0]), {result});
        });
    test('HISTORY-LIMIT', 'C04', 'GPT-4o D1；21 次仅改变 Sun 经度的合法秒值',
        '生成21条不同文本后查看历史', '历史恰有20个不同结果且为最新20条', () => {
            const outputs = [];
            for (let i = 0; i < 21; i++) {
                const modified = A.replace(/^(Sun[^\n]*?')\s+\d\d\.\d\d"/m,
                    '$1 ' + String(i).padStart(2, '0') + '.00"');
                outputs.push(put({full: modified}));
            }
            const rows = history();
            return check(new Set(outputs).size === 21 && JSON.stringify(rows.map(r => r.content)) ===
                JSON.stringify(outputs.slice(1).reverse()), {distinctOutputs: new Set(outputs).size, count: rows.length});
        });
    test('HISTORY-RECENT', 'C04', '两套真实 D1', 'A、B、A 依次生成，测试时钟每次推进1秒',
        '只保留两条，A 更新记录时间并移至首位', () => {
            const OriginalDate = Date;
            let tick = 0;
            window.Date = class extends OriginalDate {
                constructor(...args) { super(...(args.length ? args : [1700000000000 + tick * 1000])); }
                static now() { return 1700000000000 + tick * 1000; }
            };
            try {
                const first = put({full: A}), time = history()[0]?.time;
                tick++; put({full: B});
                tick++; put({full: A});
                const rows = history();
                const current = rows.find(row => row.content === first);
                return check(rows.length === 2 && rows[0]?.content === first && current?.time !== time,
                    {count: rows.length, firstIsA: rows[0]?.content === first, timeRefreshed: current?.time !== time});
            } finally { window.Date = OriginalDate; }
        });
    test('HISTORY-SNAPSHOT', 'C11', '两套真实 D1', '生成 A，随后换输入 B 并开启 AL，再打开历史首项',
        '恢复 A 成品，保留当前输入及筛选，不保存原始工作会话', () => {
            filter({fAL: false});
            const snapshot = put({full: A});
            inputs({full: B}); filter({fAL: true});
            const before = ['pasteFull','pasteDivisional','pasteDasha','pasteTransit'].map(id => el(id).value);
            const filterBefore = getFilterState();
            handler('openHistoryModal()'); click('#historyList .history-item');
            const preserved = before.every((v,i) => el(['pasteFull','pasteDivisional','pasteDasha','pasteTransit'][i]).value === v);
            const filtersPreserved = JSON.stringify(getFilterState()) === JSON.stringify(filterBefore);
            const storesRaw = Object.values(history()[0] || {}).some(v => v === A || v === B);
            return check(el('outputText').value === snapshot && preserved && filtersPreserved && !storesRaw,
                {restored: el('outputText').value === snapshot, preserved, filtersPreserved, storesRaw});
        });
    test('HISTORY-LABEL', 'C11', 'GPT-4o 独立 D1', '生成、打开历史，选择首项，检查持续可见的输出标题或状态',
        '当前结果明确标识为历史快照', () => {
            put({full: A});
            handler('openHistoryModal()'); click('#historyList .history-item');
            const label = [...document.querySelectorAll('.output-area, .action-bar')]
                .map(node => node.innerText).join('\n');
            const labelled = /历史快照|历史结果|history snapshot/i.test(label);
            return check(labelled, {labelled}, 'NOT IMPLEMENTED');
        });
    test('HISTORY-DOM', 'P1-08', 'js/app.js 静态防御性检查', '检查历史预览是否将记录字段拼接进 HTML 写入点',
        '预览以文本方式渲染；用户字段不进入 innerHTML 模板', () => {
            const body = appSource.split('function openHistoryModal()')[1]?.split('function loadHistory')[0] || '';
            const unsafeSink = /\$\{item\.(preview|time|content)\}/.test(body) && /\.innerHTML\s*=\s*html\b/.test(body);
            return check(!unsafeSink, {unsafeSink, method: 'static inspection'});
        });
    test('STORAGE-SHAPE', 'P2-04', 'GPT-4o D1；浏览器本地历史设为 JSON 对象',
        '合并并打开历史', '生成结果可用，历史界面可恢复，脚本没有未处理异常', () => {
            localStorage.setItem('jhoraHistory', '{}');
            const out = put({full: A});
            let error = '';
            const onError = event => { error = event.message; event.preventDefault(); };
            window.addEventListener('error', onError);
            try { handler('openHistoryModal()'); }
            finally { window.removeEventListener('error', onError); }
            return check(tags(out).includes('D1') && !error && !/生成出错/.test(notice()),
                {generated: tags(out).includes('D1'), error, notice: notice()});
        });
    test('STORAGE-QUOTA', 'P2-04', 'GPT-4o D1；模拟存储拒绝', '生成时历史写入抛出 QuotaExceededError',
        '结果仍可用，提示只针对保存失败且不声称已保存', () => {
            Storage.prototype.setItem = () => { throw new DOMException('模拟配额不足', 'QuotaExceededError'); };
            const out = put({full: A}), info = notice();
            return check(tags(out).includes('D1') && /历史|保存/.test(info) && !/已自动保存|生成出错/.test(info),
                {generated: tags(out).includes('D1'), info});
        });
    for (const [action, close] of [
        ['cancel', () => filterEnd('取消')],
        ['close', () => click('#filterModal .close-btn')],
        ['overlay', () => el('filterModal').click()]
    ]) {
        test('FILTER-' + action, 'C12 P1-10', 'GPT-4o D1（含 AL）',
            '打开极简筛选，开启 AL，使用 ' + action + ' 关闭再生成',
            '未确认 AL 继续关闭；预设标识保持；结果不含 AL', () => {
                filter({}, 'presetMinimal');
                const before = el('modeBadge').textContent;
                handler('openFilterModal()'); checked('fAL', true); close();
                const out = put({full: A}), leaked = /^AL\s/m.test(out);
                return check(!leaked && el('modeBadge').textContent === before,
                    {leaked, before, badge: el('modeBadge').textContent});
            });
    }
    test('FILTER-PRESET-DRAFT', 'C12 P1-10', '极简切换完整，随后取消',
        '打开弹窗并切换预设，观察未确认徽章与取消后的输出',
        '徽章不预先变化，取消后极简仍生效', () => {
            filter({}, 'presetMinimal');
            const before = el('modeBadge').textContent;
            handler('openFilterModal()'); el('presetComplete').click();
            const draft = el('modeBadge').textContent;
            filterEnd('取消');
            const leaked = /^AL\s/m.test(put({full: A}));
            return check(before === draft && !leaked, {before, draft, leaked});
        });
    test('FILTER-RESET-DRAFT', 'C12 P1-10', '完整模式后打开弹窗恢复默认',
        '确认完整，再在新草稿恢复默认，取消后生成',
        '取消恢复默认后仍保留已确认完整选项', () => {
            filter({}, 'presetComplete');
            handler('openFilterModal()'); handler('resetAllFilters()'); filterEnd('取消');
            const retained = /^AL\s/m.test(put({full: A})) && /^Uranus\s/m.test(el('outputText').value);
            return check(retained && /完整模式/.test(el('modeBadge').textContent),
                {retained, badge: el('modeBadge').textContent});
        });
    test('FILTER-CONFIRM', 'C12', 'GPT-4o D1；勾选 AL',
        '确定后生成', 'AL 生效且输入字节未改动', () => {
            filter({}, 'presetMinimal');
            inputs({full: A}); filter({fAL: true});
            const included = /^AL\s/m.test(generate());
            return check(included && el('pasteFull').value === A, {included, retained: el('pasteFull').value === A});
        });
    test('COPY-FAIL', 'P2-05', 'GPT-4o D1；模拟 Clipboard 写入和旧复制接口均失败',
        '生成，点击复制成品，等待降级逻辑', '不能提示已经复制或进入已复制弹窗', async () => {
            put({full: A});
            Object.defineProperty(navigator, 'clipboard', {value: {writeText: async () => { throw new Error('denied'); }}});
            document.execCommand = () => false;
            handler('copyAndShowModal()'); await new Promise(resolve => setTimeout(resolve, 0));
            const opened = el('aiModal').classList.contains('open');
            return check(!opened && !/已复制/.test(notice()) && /失败|手动|无法/.test(notice()),
                {opened, notice: notice()});
        });
    test('POPUP-FAIL', 'P2-05', '模拟 window.open 被阻止',
        '通过复制成品入口打开 AI 平台弹窗并点击 Gemini', '拦截后应给出反馈，不能报已打开', async () => {
            put({full: A});
            Object.defineProperty(navigator, 'clipboard', {value: {writeText: async () => {}}});
            handler('copyAndShowModal()'); await Promise.resolve();
            window.open = () => null;
            handler("openAI('gemini')");
            return check(!/已打开/.test(notice()) && /拦截|失败|无法/.test(notice()), {notice: notice()});
        });
    test('EXPORT', 'C11 P2-05', 'GPT-4o D1 历史快照',
        '恢复快照后触发 TXT 导出；读取实际下载的内容', 'TXT 解码结果等于快照文本', () => {
            const text = put({full: A}); inputs({full: B});
            handler('openHistoryModal()'); click('#historyList .history-item');
            handler('exportTxt()');
            return text.trim(); // run.py obtains the browser download and checks bytes.
        });
    test('R1-REPEAT', 'C03 P0-01', '四个 GPT-4o 原始输入',
        '记录直接合并成品；连续两轮单段清洗和合并，再检查四框',
        '每轮成品完全一致，四个原始输入逐字保留', () => {
            const data = {full: A, div: d9, dasha: md, transit: f('transit')};
            const ids = ['pasteFull','pasteDivisional','pasteDasha','pasteTransit'];
            const direct = put(data);
            const repeats = [];
            for (let i = 0; i < 2; i++) {
                ['full','divisional','dasha','transit'].forEach(clean);
                repeats.push(!!direct && direct === generate());
            }
            const rawIntact = ids.every((id, i) => el(id).value === Object.values(data)[i]);
            return check(rawIntact && repeats.every(Boolean), {rawIntact, repeats});
        });
    test('R1-EDIT-CLEAR', 'C03 P0-01 P0-02', 'GPT-4o D9/D10；替换和清空',
        '预览 D9，替换为 D10，合并；再清空框2合并',
        '只有 D10；清空后输出为空，历史不增加', () => {
            inputs({div: d9}); clean('divisional');
            inputs({div: d10});
            const afterEdit = tags(generate());
            const beforeClear = history().length;
            handler("clearPaste('divisional')");
            const afterClear = generate();
            return check(String(afterEdit) === 'D10' && !afterClear &&
                history().length === beforeClear && /输入|粘贴|空/.test(notice()),
                {afterEdit, afterClear: afterClear.length, historyDelta: history().length - beforeClear, notice: notice()});
        });
    test('R1-STALE-RECOVERY', 'C01 C03 C04 P0-02 P1-09', '两套真实 D9 与 GPT-4o D10',
        '先生成 D9，再追加另一份 D9 和 D10；单段检测及合并失败后删除第二份 D9，再合并',
        '两种清洗均指出 D9 共2份，清除旧成品且不写历史；纠正后保留 D9 和 D10', () => {
            const first = put({div: d9});
            const before = history().length;
            inputs({div: d9 + f('d9', 'gpt-5') + d10});
            const countNotice = () => /D9/.test(notice()) && /2\s*份/.test(notice());
            clean('divisional');
            const previewRejected = !el('outputText').value && countNotice() && history().length === before;
            const failed = generate(), feedback = notice();
            const failureDidNotSave = history().length === before;
            const repaired = put({div: d9 + d10}), actual = tags(repaired);
            return check(!!first && previewRejected && !failed && failureDidNotSave &&
                /D9.*2\s*份/.test(feedback) && actual.includes('D9') && actual.includes('D10'),
                {previewRejected, failureDidNotSave, feedback, actual});
        });
    test('R1-ASCII-D9', 'C01 C05 P0-02', 'GPT-4o 全盘及独立 D9',
        '框1放全盘，框2放 D9，合并', 'D1、D9 各一份，ASCII 图不计入重复', () => {
            const actual = tags(put({full, div: d9}));
            return check(String(actual) === 'D1,D9', {actual, notice: notice()});
        });
    test('R1-EMPTY-REQUIRED', 'C03 P1-02', 'GPT-4o D1 去掉 Lagna 行',
        '框1合并缺 Lagna 的 D1', '明确指出 Lagna，阻止输出及成功历史', () =>
            reject({full: A.replace(/^Lagna.*\n/m, '')}, /Lagna/));
    test('R1-MALFORMED-REQUIRED', 'C03 P1-02', 'GPT-4o D1 将 Rahu 行替换为 Rahu Tithi Sphuta',
        '框1合并；Rahu Tithi Sphuta 行仍存在', '特殊点不能代替 Rahu', () =>
            reject({full: A.replace(/^Rahu\s+-.*\n/m, '')}, /缺少.*Rahu/));
    test('R1-NON-CHART', 'C05 P1-02', '仅出生日期，无分盘表头',
        '框1合并', '日期不作为 D1，明确指出框1', () =>
            reject({full: 'Date: May 13, 2024'}, /框1.*经度表/));
    test('R1-UNSUPPORTED', 'C08 P1-02', 'GPT-4o D9 改为 D-0 编号，保留其余记录；与 D10 合并',
        '框2导入不支持的编号及有效分盘', '明确指出 D0 暂不支持并拒绝本次清洗', () =>
            reject({div: d9.replace('(in D-9)', '(in D-0)') + d10}, /暂不支持.*D0/));
    test('R1-WRONG-FULL', 'C05 P1-02', 'GPT-4o 独立 D9', '将 D9 误放框1',
        '明确说明框1接受 D1 或全盘', () => reject({full: d9}, /框1.*D1/));
    test('R1-EMPTY', 'C04 P1-09', '四框均为空',
        '合并', '提示没有源文本，清空输出且不写历史', () => reject({}, /输入|粘贴|空/));
    test('R1-BLANK-ALL', 'C04 P1-09', '四框都只有空白',
        '合并', '提示没有源文本，清空输出且不写历史', () =>
            reject({full: ' ', div: '\n', dasha: '\t', transit: '\r\n '}, /输入|粘贴|空/));
    test('R1-BAD-TRANSIT', 'C05 P1-09', 'GPT-4o D1 与误放框4的独立 MD',
        '合并有效 D1 和无效框4', '指出框4，整次失败且历史不增加', () =>
            reject({full: A, transit: md}, /框4.*行运|框4.*Transit/));
    test('R1-BAD-TRANSIT-MIXED', 'C05 P1-09', 'GPT-4o Transit 后附一行普通文本',
        '合并包含有效行运和不相关文本的框4', '指出框4，拒绝无效部分混入成功成品', () =>
            reject({transit: f('transit') + '\nInvalid transit text'}, /框4.*行运/));
    test('R1-BAD-DASHA-MIXED', 'C02 P1-09', 'GPT-4o D1 与独立 MD 后追加非大运文本',
        '合并有效 D1 和包含混杂文本的框3', '指出框3，整次失败且历史不增加', () =>
            reject({full: A, dasha: md + '\nInvalid dasha text'}, /框3.*大运/));
    test('R1-FALLBACK-DETAIL', 'C02 P1-09', 'GPT-4o D1 后接可解析的独立 MD，模拟框1可解析大运',
        '分别留空框3、填入空白框3、提供另一套有效框3',
        '空和空白均使用框1，详细框3有效时整体优先，无混合', () => {
            const withEmbedded = A + md;
            const empty = put({full: withEmbedded});
            const blank = put({full: withEmbedded, dasha: ' \n '});
            const explicit = put({full: withEmbedded, dasha: f('dasha-md', 'gpt-5')});
            const fallback = empty.includes('Sat MD: 2016-01-24') && blank === empty;
            const priority = explicit.includes('Sun MD: 2023-07-11') && !explicit.includes('Sat MD: 2016-01-24');
            return check(fallback && priority, {fallback, priority});
        });
    test('R1-FALLBACK-COMPACT', 'C02 P1-09', 'GPT-4o 真实全盘紧凑大运，框3空白',
        '合并并核对回退来源与精度', '保留有效 D1，输出框1的真实 MD 起日，不伪造终点、时刻或 PD', () => {
            filter({fAD: true, fPratyantardasa: true});
            const out = put({full, dasha: ' \n '});
            const actual = tags(out), dasha = out.split('=== Vimsottari 大运 ⭐ ===')[1] || '';
            const hasStart = /Sat MD: 2016-01-24（开始）/.test(dasha);
            const invented = /~|\(\d{1,2}:\d\d:\d\d\)| PD:/.test(dasha);
            return check(String(actual) === 'D1' && hasStart && !invented, {actual, hasStart, invented});
        });
    for (const chart of ['gpt-4o', 'gpt-5']) {
        test('R2-TABLES-' + chart, 'C07 P1-01', chart + '/full-chart.txt',
            '完整模式合并，核对五张表的表头、行数以及列数',
            'Chara 8×3、Ashtakavarga 8×13、Shadbala 7×6、Vaiseshikamsas 9×3、Vimsopaka 9×5', () => {
                filter({}, 'presetComplete');
                const out = put({full: f('full-chart', chart)});
                const supplemental = out.match(/^=== 补充数据 ===\n\n([\s\S]*?)(?=\n\n=== |$(?![\s\S]))/m)?.[1];
                const blocks = supplemental?.split('\n\n') || [];
                const shapes = blocks.map(block => {
                    let rows = block.split('\n').map(line => line.split('|').map(cell => cell.trim()));
                    if (rows[0][0].startsWith('Ashtakavarga')) rows.shift();
                    return [rows[0], rows.length - 1, rows.every(row => row.length === rows[0].length)];
                });
                const dimensions = [[8,3], [8,13], [7,6], [9,3], [9,5]];
                const numbers = shapes.length === 5 && shapes.every(([header, count, uniform], index) =>
                    uniform && count === dimensions[index][0] && header.length === dimensions[index][1]);
                const rows = out.split('\n');
                const values = rows.includes('Chara karaka | Planet | Meaning of portfolio') &&
                    rows.includes('Planet | Shadbala | In rupas | % Strength | IshtaPhala | KashtaPhala') &&
                    rows.some(line => /^Sun \|\s*\|\s*$/.test(line)) &&
                    rows.some(line => line.startsWith(chart === 'gpt-4o' ? 'Mercury |  | 2-Bhedaka' : 'Mercury | 3-Uttama | 3-Kusuma'));
                return check(numbers && values, {shapes, values});
            });
        test('R2-PLACE-' + chart, 'P1-07', chart + '/full-chart.txt',
            '原样解析真实地点、多行城市和时区；随后删去 Altitude 字段',
            '原地点和续行保留，时区独立，省略可选字段不改变输出', () => {
                const source = f('full-chart', chart);
                const birth = parser.extractBirthInfo(source, false);
                const without = parser.extractBirthInfo(source.replace(/^Altitude:.*\n/m, ''), false);
                const coords = /^Place:\s+122 W.*37 N/m.test(birth);
                const city = /^ +San Francisco, California, USA$/m.test(birth);
                const zone = /^Time Zone:\s+7:00:00 \(West of GMT\)$/m.test(birth);
                return check(coords && city && zone && without === birth, {coords, city, zone, unchanged: without === birth});
            });
    }
    test('R2-SUP-BOUNDARIES', 'C07 P1-01', 'GPT-4o 全盘派生，在两条 Chara 行之间插空白，在表尾插未知区块和其他大运',
        '完整模式合并，核查表前后有效内容',
        '空白后仍保留 Chara 后续行，未知区块和其他大运不混入，Ashtakavarga 与 Vimsopaka 仍保留', () => {
            filter({}, 'presetComplete');
            const edited = full.replace(/^(AmK\s+Saturn)/m, '\n$1')
                .replace(/^Ashtakavarga of Rasi Chart:/m, 'Unknown supplement:\nExperimental marker 123\n' +
                    'Yogini Dasa:\nUnexpected Dasa row 2024\n\nAshtakavarga of Rasi Chart:');
            const out = put({full: edited});
            const kept = ['AmK | Saturn | Minister (advisor)', 'DK | Jupiter | Spouse (partner)',
                'Ashtakavarga of Rasi Chart:', 'Vimsopaka | Dasa Varga'].every(value => out.includes(value));
            const leaked = /Unknown supplement|Experimental marker|Yogini Dasa|Unexpected Dasa row|^\+---|^\|/m.test(out);
            return check(kept && !leaked, {kept, leaked});
        });
    test('R2-SUP-ASCII-ROWS', 'C07 P1-01', 'GPT-4o 全盘，在 Ashtakavarga 的 As 行与 Su 行之间插入同文件 ASCII 星盘',
        '完整模式合并，核对相邻数据行',
        'As、Su 与后续各表保留，ASCII 不出现在成品中', () => {
            const board = full.split('\n').slice(193, 218).join('\n');
            const edited = full.replace(/^(Su\s+4\*\s+4\s+2.*)$/m, board + '\n$1');
            const out = put({full: edited});
            const as = /^As \| 5 \| 6 \| 4\*/m.test(out), su = /^Su \| 4\* \| 4 \| 2/m.test(out);
            const ascii = /^\+---|^\|/m.test(out);
            return check(as && su && !ascii && /Vimsopaka \| Dasa Varga/.test(out), {as, su, ascii});
        });
    test('R2-SUP-TRAILING', 'C07', 'GPT-4o Vaiseshikamsas 的 Moon 最后一列置空，保留列空格',
        '完整模式合并，读取 Moon 的全部字段',
        'Moon 保留第一项数值，尾列为空且仍为三列', () => {
            filter({}, 'presetComplete');
            const edited = full.replace(/^(Moon +2-Paarijaata +)3-Kusuma( +)$/m, '$1        $2');
            const row = put({full: edited}).split('Vaiseshikamsas')[1]?.split('Vimsopaka')[0]
                .match(/^Moon.*$/m)?.[0].split('|').map(cell => cell.trim());
            return check(JSON.stringify(row) === JSON.stringify(['Moon', '2-Paarijaata', '']), {row});
        });
    test('SUP-AMBIGUOUS', 'C07', 'GPT-4o Vaiseshikamsas 一行折叠列分隔，使 2-Bhedaka 的原列无法确认',
        '完整模式合并，读取失败表格、相邻表格和提示',
        '保留该表原始排版并提醒列边界不可靠，其他表格继续输出', () => {
            filter({}, 'presetComplete');
            const edited = full.replace(/^Mercury +2-Bhedaka +$/m, 'Mercury 2-Bhedaka');
            const out = put({full: edited});
            const raw = /^Vaiseshikamsas Dasa Varga \(10\) Shodasa Varga \(16\)$/m.test(out) &&
                /^Mercury 2-Bhedaka$/m.test(out);
            const adjacent = /Vimsopaka \| Dasa Varga/.test(out);
            return check(raw && adjacent && /Vaiseshikamsas.*列边界.*保留原格式/.test(notice()),
                {raw, adjacent, notice: notice()});
        });
    for (const name of ['d7', 'd10', 'd60']) {
        test('R2-ZERO-' + name, 'C03 C06 P1-06', 'GPT-4o/' + name + '.txt',
            '同时仅开启 AL、UL、A2、A10、A11，读取零度和必需点',
            '五个同经度点均各自保留，九星与 Lagna 保留，关闭的 A3 不因前缀或零度保留', () => {
                filter({fAL: true, fUL: true, fA2: true, fA10: true, fA11: true});
                const out = section(put({div: f(name)}), name.toUpperCase());
                const points = [...out.matchAll(/^(AL|UL|A2|A10|A11)(?:\s*\(R\))?\s+0 Ar 00' 00\.00"/gm)]
                    .map(match => match[1]);
                const absent = missingBodies(out), other = /^A3\b/m.test(out);
                return check(new Set(points).size === 5 && points.length === 5 && !absent.length && !other, {points, absent, other});
            });
    }
    test('R2-SHORT-NAME', 'P1-06', 'GPT-4o D60 按次单独选择 A2、A10、A11',
        '三次各只开启一个选项并生成', '开启的名称及 (R) 后缀保留，另两项均关闭', () => {
            const names = ['A2','A10','A11'];
            const result = names.map(name => {
                filter(Object.fromEntries(names.map(n => ['f' + n, n === name])));
                const out = section(put({div: f('d60')}), 'D60');
                return [...out.matchAll(/^(A2|A10|A11)\s+\(R\)/gm)].map(m => m[1]).join(',');
            });
            return check(String(result) === String(names), {result});
        });
    test('R2-CATEGORY-ISOLATION', 'P1-06', 'GPT-4o D60 的 Varnada、V2、Maandi、Gulika、Dhooma',
        '交替开启现有分类，核对带逆行标记的实际行',
        'Varnada Lagna 与 V2 分开筛选，Maandi、Gulika、其他 Upagraha 各遵循独立选项', () => {
            const names = ['Varnada Lagna', 'V2', 'Maandi', 'Gulika', 'Dhooma'];
            const options = ['fVarnada', 'fVarnadas', 'fMaandi', 'fGulika', 'fOtherUpagraha'];
            const results = options.map(option => {
                filter(Object.fromEntries(options.map(id => [id, id === option])));
                const out = section(put({div: f('d60')}), 'D60');
                return names.filter(name => new RegExp('^' + name + '\\s+(?:\\(R\\)\\s+)?\\d', 'm').test(out));
            });
            return check(results.every((result, i) => String(result) === names[i]), {results});
        });
    test('R2-SPHUTA-NAME', 'C03 P1-06', 'GPT-4o D60 移除 Yoga Sphuta(Sun-Moon)(R) 的括号前空格',
        '分别只开 Yoga 类与只开其他 Sphuta，再核对解析器与成品',
        '复合 Yoga、Avayoga 只随 Yoga 类保留，Rahu Tithi Sphuta 和 Mrityu Sphuta 只随其他类保留，Rahu 仍保留', () => {
            const edited = f('d60').replace('Yoga Sphuta (Sun-Moon) (R)', 'Yoga Sphuta(Sun-Moon)(R)');
            const obtain = yoga => {
                filter({fSphutaYoga: yoga, fOtherSphuta: !yoga});
                const out = section(put({div: edited}), 'D60');
                const rows = parser.filterBodyList(parser.extractBodyLongitudeBlocks(edited)[0].lines, getFilterState());
                return {
                    yoga: out.includes('Yoga Sphuta(Sun-Moon)(R)'),
                    avayoga: /^Avayoga Sphuta\b/m.test(out),
                    rahuSphuta: /^Rahu Tithi Sphuta \(R\)/m.test(out),
                    mrityu: /^Mrityu Sphuta \(R\)/m.test(out),
                    rahu: /^Rahu(?:\s+-|\s+\d)/m.test(out),
                    matching: out.trim() === rows.join('\n')
                };
            };
            const on = obtain(true), off = obtain(false);
            return check(on.yoga && on.avayoga && !on.rahuSphuta && !on.mrityu && on.rahu && on.matching &&
                !off.yoga && !off.avayoga && off.rahuSphuta && off.mrityu && off.rahu && off.matching, {on, off});
        });
    test('R2-PLACE-STOP', 'P1-07', 'GPT-4o 独立 D1 加 Place；分别接经度表头和补充表头',
        '解析两个出生信息片段',
        'Place 不合并后续任何区块标题', () => {
            const place = 'Place: 122 W';
            const a = parser.extractBirthInfo(place + '\n' + A, false);
            const b = parser.extractBirthInfo(place + '\n  Planet  Shadbala In rupas % Strength IshtaPhala KashtaPhala', false);
            return check(a === place && b === place, {a, b});
        });
    test('R2-GENDER-ORIGINAL', 'C10 P1-07', 'GPT-5 全盘插入原始 Gender 行',
        '默认未指定，分别单段清洗与合并；检查原始输入',
        '两个输出均保留原始标签和值一次，原始输入不变', () => {
            const source = f('full-chart', 'gpt-5').replace('Natal Chart\n', 'Natal Chart\nGender: Male\n');
            inputs({full: source});
            clean('full');
            const preview = genders(el('outputText').value);
            const merged = genders(generate());
            return check(String(preview) === 'Gender: Male' && String(merged) === 'Gender: Male' &&
                el('pasteFull').value === source, {preview, merged});
        });
    test('R2-GENDER-EXPLICIT', 'C10 P1-07', '两套真实独立 D1，均无出生信息',
        '明确选女性，合并及单段清洗；清空原文后粘贴另一份并合并',
        '三次都只补一条 Female，不伪造出生时间、地点或 Natal Chart，清空仅清原文', () => {
            click('[name="gender"][value="female"]');
            const first = put({full: A});
            clean('full');
            const preview = el('outputText').value;
            handler("clearPaste('full')");
            const second = put({full: B});
            const texts = [first, preview, second];
            const valid = texts.every(out => String(genders(out)) === 'Gender: Female' &&
                !/^(?:Date:|Time:|Time Zone:|Place:|Natal Chart)/m.test(out));
            return check(valid, {genders: texts.map(genders), raw: el('pasteFull').value === B});
        });
    test('R2-GENDER-DOUBLE-CONFLICT', 'C10 P1-07', 'GPT-4o 全盘派生，插入两条相互冲突的原始 Gender',
        '默认不指定并合并',
        '明确告知性别冲突，不生成成品或历史', () =>
            reject({full: full.replace('Natal Chart\n', 'Natal Chart\nGender: Male\nGender: Female\n')}, /性别冲突/));
    test('R2-TRANSIT-COLUMNS', 'P2-03', 'GPT-5 行运中保持列宽，替换 Sun 的 Tara 与 Vedha',
        '在 Tara 写入 1st (Good)，其他列含序数及 Good，保留原 House',
        'Sun 仍在 12 宫，无 House Good；Moon 正常保留吉标记', () => {
            const source = f('transit', 'gpt-5');
            const edited = source.replace(/^Sun.*$/m, line => line.slice(0, 11) +
                '1st (Good)'.padEnd(27) + line.slice(38, 66) + '8th (Good)'.padEnd(17) + '2nd');
            const out = put({transit: edited});
            const sun = out.match(/^太阳: .*$/m)?.[0];
            const moon = out.match(/^月亮: .*$/m)?.[0];
            return check(sun === '太阳: 第12宫' && moon === '月亮: 第10宫 (吉)', {sun, moon});
        });
    test('R2-TRANSIT-ALL-HOUSES', 'P2-03', 'GPT-4o 固定列表头及 Sun 行，派生 1 至 12 宫',
        '逐宫替换 House 字段，保留 (Good) 和列宽',
        '每个有效宫位恰好解析成对应编号且保留 Good', () => {
            const source = f('transit');
            const ordinals = ['1st','2nd','3rd','4th','5th','6th','7th','8th','9th','10th','11th','12th'];
            const actual = ordinals.map(house => {
                const edited = source.replace(/^Sun.*$/m, line => line.slice(0, 54) +
                    (house + ' (Good)').padEnd(11) + line.slice(65));
                return parser.parseTransitData(edited)['太阳'];
            });
            return check(actual.every((item, i) => item?.house === String(i + 1) && item.good), {actual});
        });
    test('R2-TRANSIT-INVALID', 'P2-03 C04', 'GPT-4o 行运在原列填入非法宫位或空位',
        '保留其他有效行星，分别合并 0th、13th 和空白 House',
        '每次都明确提示 House，产出与成功历史为空', () => {
            const results = ['0th', '13th', ''].map(house => reject({
                transit: f('transit').replace(/^Sun.*$/m, line =>
                    line.slice(0, 54) + house.padEnd(11) + line.slice(65))
            }, /框4.*House/));
            return check(results.every(r => r.status === 'PASS'), results.map(r => r.detail));
        });
    const satPD = f('dasha-pd-saturn-sun');
    const mercAD = f('dasha-ad-mercury');
    const combine = (...parts) => parts.join('\n\n');
    for (const chart of ['gpt-4o','gpt-5']) {
        test('R3-COMPACT-TREE-' + chart, 'C02 P1-09', chart + '/full-chart.txt',
            '提取实际 Vimsottari 段并检验结构、父级与其他体系边界',
            '9 个 MD 各有 9 个 AD，只有起始日，首尾组与原文一致，后续 Moola 不进入树', () => {
                const embedded = parser.extractDashaFromFull(f('full-chart', chart));
                const tree = parser.parseDashaBlocks(embedded, '框1');
                const [first, last] = [tree.periods[0], tree.periods.at(-1)];
                const expected = chart === 'gpt-4o' ? ['Sat','2016-01-24','Jup','Rah','2133-09-04'] :
                    ['Sun','2023-07-11','Ven','Ket','2142-05-11'];
                const actual = [first.name, first.start.date, last.name, last.children.at(-1).name,
                    last.children.at(-1).start.date];
                const shape = tree.periods.length === 9 && tree.periods.every(node =>
                    node.children.length === 9 && node.children[0].name === node.name &&
                    node.children[0].start.date === node.start.date &&
                    [node, ...node.children].every(n => n.end === null && n.start.clock === null) &&
                    node.children.every(n => n.children.length === 0));
                return check(String(actual) === String(expected) && shape && !/Moola Dasa/.test(embedded),
                    {actual, shape, lastEmbeddedLine: embedded.trim().split('\n').at(-1)});
            });
    }
    test('R3-ORDER-DEDUP', 'C09 P1-03 P1-04', 'GPT-4o MD、Sat/Merc 两份 AD、Sun/Moon 两份 PD',
        '正序、逆序和重复粘贴解析，比较明确父级和时间',
        '方向无关，重复不扩展，Sat/Merc 下的同名 AD 及 Sun/Moon 下的同名 PD 各自保留', () => {
            const files = [md, ad, mercAD, pd, satPD];
            const normal = parser.parseDashaBlocks(combine(...files));
            const reverse = parser.parseDashaBlocks(combine(...files.slice().reverse(), pd, ad, md));
            const sat = normal.periods.find(n => n.name === 'Sat');
            const merc = normal.periods.find(n => n.name === 'Merc');
            const sunAD = sat.children.find(n => n.name === 'Sun');
            const moonAD = sat.children.find(n => n.name === 'Moon');
            const otherSun = merc.children.find(n => n.name === 'Sun');
            const moons = [sunAD, moonAD].map(parent => parent.children.find(n => n.name === 'Moon')?.start.date);
            const equal = JSON.stringify(normal) === JSON.stringify(reverse);
            const declarationsJoined = sat.listed && sunAD.listed && moonAD.listed;
            return check(equal && declarationsJoined && normal.periods.length === 9 && sat.children.length === 9 &&
                merc.children.length === 9 && sunAD.children.length === 9 && moonAD.children.length === 9 &&
                otherSun?.start.date === '2041-04-18' && String(moons) === '2026-02-01,2026-12-29',
                {equal, declarationsJoined, count: normal.periods.length, moons, mercSun: otherSun?.start.date});
        });
    test('R3-NO-IMPLICIT-PARENT', 'C09 P1-03', '独立 AD 删去 MD，独立 PD 删去 AD，或用新总标题隔断父级',
        '分别与有效 D1 合并', '三种输入均拒绝，不能借用前一个列表行作父级', () => {
            const results = [
                ad.replace(/^ .* MD:.*$/m, ''),
                pd.replace(/^ +Moon AD:.*$/m, ''),
                ad + '\nVimsottari Dasa:\n' + pd.slice(pd.indexOf('   Pratyantardasas'))
            ].map(dasha => reject({full: A, dasha}, /框3.*父级/));
            return check(results.every(r => r.status === 'PASS'), results.map(r => r.detail));
        });
    test('R3-PARENT-ONLY', 'C02 C09', 'GPT-4o Moon PD 导出的两个父级声明，移除 PD 列表',
        '将只有声明的文本放框3，框1留有完整紧凑段',
        '明确拒绝缺列表的框3，不把声明当成列表，也不回退', () => {
            const prefix = pd.slice(0, pd.indexOf('   Pratyantardasas'));
            return reject({full, dasha: prefix}, /框3.*父级声明.*周期列表/);
        });
    test('R3-SWITCH-MD', 'C09 P1-03', 'GPT-4o Sat PD 段后接 Merc AD 段，省去第二个 Vimsottari 总标题',
        '解析同一标题内从 PD 切换到另一显式 MD',
        'Sat / Moon 仍有9条 PD，Merc 仅有自己的9条 AD', () => {
            const {periods} = parser.parseDashaBlocks(combine(pd, mercAD.replace(/^Vimsottari Dasa:/, '')));
            const [sat, merc] = periods;
            return check(sat.name === 'Sat' && sat.children[0].children.length === 9 &&
                merc.name === 'Merc' && merc.children.length === 9 && merc.children.every(n => !n.children.length),
                {sat: sat.name, satPD: sat.children[0].children.length, merc: merc.name, mercAD: merc.children.length});
        });
    test('R3-SAME-AD-IN-PARENT', 'C09 P1-04', 'GPT-4o Sat AD 中将 Sun 那一条重命名为 Sat，日期不变',
        '解析同一 MD 内两个起止日期不同的 Sat AD',
        '保留两个记录及各自的真实开始日', () => {
            const {periods} = parser.parseDashaBlocks(ad.replace(/^  Sun:/m, '  Sat:'));
            const dates = periods[0].children.filter(n => n.name === 'Sat').map(n => n.start.date);
            return check(String(dates) === '2016-01-24,2026-01-15', {dates});
        });
    test('R3-OUTSIDE-PARENT', 'C09 P2-02', 'Sat AD 首行提前一天；Moon PD 尾行在 AD 末日超出一秒',
        '分别合并两份派生输入', '明确指出 AD 或 PD 超出父级，拒绝写入历史', () => {
            const results = [
                ad.replace('Sat: 2016-01-24', 'Sat: 2016-01-23'),
                pd.replace(/(Sun: .*2028-07-30 \()6:11:16/, (_, prefix) => prefix + '6:11:17')
            ].map(dasha => reject({dasha}, /超出父级/));
            return check(results.every(r => r.status === 'PASS'), results.map(r => r.detail));
        });
    test('R3-CALENDAR', 'P2-02', '衍生的同日详细周期，含世纪闰年、非法时间及等端点',
        '核对 2000/2028 闰日、非闰日、24点、非法分钟/秒与相等起止时刻',
        '只接受合法闰日同日递增区间，错误明确且不生成历史', () => {
            const detail = (start, end) => 'Vimsottari Dasa:\nMaha Dasas:\nSun: ' + start + ' - ' + end;
            const bad = [
                ['1900-02-29 (5:00:00)','1900-03-01 (6:00:00)'],
                ['2027-02-29 (5:00:00)','2027-03-01 (6:00:00)'],
                ['2028-02-29 (24:00:00)','2028-03-01 (6:00:00)'],
                ['2028-02-29 (5:60:00)','2028-03-01 (6:00:00)'],
                ['2028-02-29 (5:00:60)','2028-03-01 (6:00:00)'],
                ['2028-02-29 (5:00:00)','2028-02-29 (05:00:00)']
            ].map(([start,end]) => reject({dasha: detail(start, end)}, /日期|时间|区间/));
            const legal = ['2000','2028'].map(year => put({
                dasha: detail(year + '-02-29 (5:00:00)', year + '-02-29 (05:00:01)')
            }));
            return check(bad.every(r => r.status === 'PASS') &&
                legal.every(out => out.includes('(5:00:00) ~ ') && out.includes('(05:00:01)')),
                {rejects: bad.map(r => r.detail.notice), legal: legal.map(out => out.match(/^Sun MD:.*$/m)?.[0])});
        });
    test('R3-SAME-SOURCE-CONFLICT', 'P1-04 P2-02', '同一 Sat MD 起点完全相同，末端差一秒的详细记录',
        '框3重复导入冲突的区间', '不覆盖原记录，报告 Sat MD 两个端点并终止', () =>
            reject({dasha: combine(md, md.replaceAll('20:46:03', '20:46:04'))},
                /Sat MD.*20:46:03.*20:46:04/));
    test('R3-CROSS-TIMESTAMP', 'C02 C04', 'GPT-4o D1 后接详细 MD，框3独立 MD 的第一个末端差一秒',
        '关闭 MD、AD、PD 后合并两来源，随后单段清洗框1',
        '筛选关闭仍阻止两条路径，提示两来源与精确冲突，历史不增加', () => {
            filter({fMD: false, fAD: false, fPratyantardasa: false});
            const source = {full: combine(A, md), dasha: md.replace('20:46:03', '20:46:04')};
            const pattern = /框1与框3.*Sat MD.*20:46:03.*20:46:04/;
            const result = reject(source, pattern);
            clean('full');
            return check(result.status === 'PASS' && !el('outputText').value && !history().length && pattern.test(notice()),
                {merge: result.detail, preview: notice()});
        });
    test('R3-CROSS-SAME-DAY-DISJOINT', 'C02 P1-04', '经度样本加两份人工同名、同日起始但区间前后相接的详细 MD',
        '框1放起早的周期，框3放同日稍后的周期',
        '时间上不重叠不强行对应，只输出框3的区间', () => {
            const row = (start, end) => 'Vimsottari Dasa:\nMaha Dasas:\nSun: 2028-02-29 (' +
                start + ') - 2028-02-29 (' + end + ')';
            const out = put({full: combine(A,row('5:00:00','6:00:00')), dasha: row('6:00:00','7:00:00')});
            const actual = out.match(/^Sun MD: .*$/gm) || [];
            return check(actual.length === 1 && actual[0].includes('(6:00:00) ~ 2028-02-29 (7:00:00)'),
                {actual, notice: notice()});
        });
    test('R3-COMPACT-INVALID', 'P2-02', 'GPT-4o 真实紧凑段把首个 AD 的日期改成非法闰日',
        '生成并校验框1错误与历史', '拒绝非法日历日期，无成品和成功历史', () =>
            reject({full: full.replace('Sat  Sat 2016-01-24','Sat  Sat 2017-02-29')}, /框1.*日期.*2017-02-29/));
    test('R3-CROSS-PD-PRIORITY', 'C02 C09', 'GPT-4o 完整全盘与真实 Moon 单一 PD 导出',
        '启用 MD、AD、PD 后合并', '只输出9条 PD 与明确的 Sat / Moon 父级，不从框1补齐 AD 或 MD', () => {
            filter({fMD: true, fAD: true, fPratyantardasa: true});
            const out = put({full, dasha: pd});
            const shown = [...out.matchAll(/^\s*([A-Za-z]+) (MD|AD|PD):[^\n]*$/gm)].map(m => [m[1],m[2],m[0].includes('（父级）')]);
            return check(shown.length === 11 && String(shown[0]) === 'Sat,MD,true' &&
                String(shown[1]) === 'Moon,AD,true' && shown.slice(2).every(r => r[1] === 'PD' && !r[2]),
                {shown});
        });
    test('R3-ALL-FILTERS', 'C09 C03', 'GPT-4o 真实 MD+Sat AD+Sun/Moon PD，另放独立 D1',
        '遍历 MD/AD/PD 的 8 种组合，再恢复全选，核对输入不变',
        '完整层级只随各自开关输出，父级只保留归属，全部未选时仍有 D1 且无大运', () => {
            const raw = combine(md, ad, pd, satPD);
            inputs({full: A, dasha: raw});
            const combinations = [];
            for (let bits = 0; bits < 8; bits++) {
                const [m,a,p] = [4,2,1].map(n => Boolean(bits & n));
                filter({fMD: m, fAD: a, fPratyantardasa: p});
                const out = generate();
                const levels = {MD: 0, AD: 0, PD: 0}, parents = {MD: [], AD: []};
                for (const match of out.matchAll(/^\s*([A-Za-z]+) (MD|AD|PD):[^\n]*$/gm)) {
                    if (match[0].includes('（父级）')) parents[match[2]].push(match[1]);
                    else levels[match[2]]++;
                }
                const passed = String(tags(out)) === 'D1' &&
                    /=== Vimsottari/.test(out) === Boolean(bits) &&
                    levels.MD === (m ? 9 : 0) && levels.AD === (a ? 9 : 0) && levels.PD === (p ? 18 : 0) &&
                    String(parents.MD) === (!m && (a || p) ? 'Sat' : '') &&
                    String(parents.AD) === (!a && p ? 'Sun,Moon' : '') && el('pasteDasha').value === raw;
                combinations.push({switches: [m,a,p], levels, parents, passed});
            }
            return check(combinations.every(item => item.passed), combinations);
        });
    test('R3-FILTERED-ONLY-INPUT', 'C09 C04', 'GPT-4o 独立 MD，关闭全部大运选项',
        '输入只有框3，分别单段清洗和合并，再开启 MD',
        '关闭时没有大运成品或历史，原文不变，开启后重新输出9条 MD', () => {
            filter({fMD: false, fAD: false, fPratyantardasa: false});
            const off = put({dasha: md});
            const empty = !off && !history().length && /没有可输出/.test(notice());
            clean('dasha');
            const previewEmpty = !el('outputText').value && !history().length;
            filter({fMD: true});
            const count = (generate().match(/^[A-Za-z]+ MD:/gm) || []).length;
            return check(empty && previewEmpty && count === 9 && el('pasteDasha').value === md,
                {empty, previewEmpty, count});
        });
    test('R4-SUPPLEMENT-PARITY', 'P1-05 C03 C05 C07 C12', 'GPT-4o 完整全盘与框2的职责外补充表',
        '关闭五项、开启五项、再次关闭及重开，逐状态比较单段和合并，再尝试将补充表放框2',
        '同一配置下输出一致，原文及空列保留，框2仍明确拒绝补充表', () => {
            const ids = ['fCharaKaraka', 'fAshtakavarga', 'fShadbala', 'fVaiseshikamsa', 'fVimsopaka'];
            const headers = ['Chara karaka', 'Ashtakavarga', 'Shadbala', 'Vaiseshikamsas', 'Vimsopaka'];
            const supplemental = out => out.split('=== 补充数据 ===\n\n')[1]?.split(/\n\n=== /, 1)[0] || '';
            inputs({full});
            const passes = [false, true, false, true].map(on => {
                filter(Object.fromEntries(ids.map(id => [id, on])));
                const before = history().length;
                clean('full');
                const preview = supplemental(el('outputText').value);
                const noSave = history().length === before;
                const merged = supplemental(generate());
                return {on, same: preview === merged, noSave, raw: el('pasteFull').value === full,
                    expectedTables: headers.every(name => merged.includes(name) === on),
                    emptyCell: !on || merged.includes('Mercury |  | 2-Bhedaka')};
            });
            const rejected = reject({div: A + full.split('\n').slice(102, 113).join('\n')}, /框2.*Chara karaka/);
            return check(passes.every(({on, ...checks}) => Object.values(checks).every(Boolean)) &&
                rejected.status === 'PASS', {passes, rejected: rejected.detail.notice});
        });

    // These are inert literal fixtures. The blank event attribute contains no code.
    const literalHistory = '<b>样本</b>\n  &amp; <svg></svg> <span onclick="">空</span>';
    test('R4-HISTORY-LITERAL', 'P1-08 C11', '本地纯文本记录，包含普通标签、SVG、实体及空事件属性',
        '把含原样文本、旧预览和错误类型记录的数组写入本地存储，打开列表与快照',
        '元数据和预览均为原样文本，未生成标记元素或事件属性，完整结果只进入只读文本框', () => {
            const time = '<i>本地测试</i> &amp;';
            localStorage.setItem('jhoraHistory', JSON.stringify([null, {content: {}},
                {content: literalHistory, time, preview: '<em>旧预览</em>'}]));
            handler('openHistoryModal()');
            const list = el('historyList');
            const preview = list.querySelector('.preview'), stamp = list.querySelector('.time');
            const plain = preview?.textContent === literalHistory && stamp?.textContent === time;
            const noMarkup = !list.querySelector('b, svg, i, em, [onclick]') &&
                preview?.childElementCount === 0 && stamp?.childElementCount === 0;
            click('#historyList .history-item');
            const snapshot = el('outputText').value === literalHistory && el('outputText').readOnly;
            return check(plain && noMarkup && snapshot && !el('snapshotNotice').hidden, {plain, noMarkup, snapshot});
        });
    test('R4-HISTORY-LITERAL-GENERATED', 'P1-08 C11', 'GPT-4o D1 加含普通标签和实体的日期字段',
        '实际生成，查看历史预览与完整输出',
        '标签、实体和空格原样保存，预览不产生标记节点', () => {
            const rawDate = 'Date: <b>样本</b>  &amp;';
            const out = put({full: rawDate + '\n' + A});
            handler('openHistoryModal()');
            const preview = el('historyList').querySelector('.preview');
            const plain = preview?.textContent.includes(rawDate) && !preview.querySelector('b');
            click('#historyList .history-item');
            const snapshot = out.includes(rawDate) && el('outputText').value === out;
            return check(plain && snapshot, {plain, snapshot});
        });
    test('R4-LEGACY-HISTORY', 'C04 P2-04', '旧数组混合重复、缺时间、空白差异和无效记录',
        '只读取时核对顺序与原始字节，随后生成另一份结果',
        '有效成品保留，严格区分空格和换行，重复整理，读取时不写回', () => {
            const snapshots = ['文本 B\n', '文本 B ', '文本 B'];
            const items = [{content:snapshots[0],time:'最新'}, null, {content:42}, {content:snapshots[1]},
                {content:snapshots[0],time:'旧'}, {preview:'缺少正文'}, {content:snapshots[2],time:42}];
            const raw = JSON.stringify(items);
            localStorage.setItem('jhoraHistory', raw);
            handler('openHistoryModal()');
            const visible = [...el('historyList').querySelectorAll('.preview')].map(e => e.textContent);
            const untouched = localStorage.getItem('jhoraHistory') === raw;
            closeModal('historyModal');
            const result = put({full: A});
            const persisted = history().map(item => item.content);
            return check(untouched && JSON.stringify(visible) === JSON.stringify(snapshots) &&
                JSON.stringify(persisted) === JSON.stringify([result, ...snapshots]), {visible, untouched, count: persisted.length});
        });
    test('R4-SNAPSHOT-COPY', 'C11 C04 C12', '两套真实 D1 和模拟剪贴板写入',
        '生成 A，换入 B 并查看 A 快照，调整已提交筛选后复制，再合并生成 B',
        '复制选中快照且不增历史，筛选确认不修改快照，新清洗从 B 原文生成并退出快照', async () => {
            filter({fAL: false});
            const original = put({full: A});
            inputs({full: B});
            handler('openHistoryModal()');
            click('#historyList .history-item');
            filter({fAL: true});
            let copied;
            Object.defineProperty(navigator, 'clipboard', {value: {writeText: async value => { copied = value; }}});
            handler('copyAndShowModal()');
            await Promise.resolve();
            const before = !el('snapshotNotice').hidden && el('outputText').value === original &&
                history().length === 1 && el('pasteFull').value === B;
            const result = generate();
            const exited = el('snapshotNotice').hidden && /^AL\s/m.test(result) &&
                result !== original && history().length === 2;
            return check(before && copied === original && exited, {before, copiedSnapshot: copied === original, exited});
        });
    test('R4-EXPORT-EXACT', 'C11 C04', '前后含空格与换行的本地纯文本快照',
        '查看快照后触发现有 TXT 导出并读取下载',
        '下载内容含原有边界空白，与快照的实际字节一致', () => {
            const content = '  保存的正文\r\n\r\n末行  \r\n';
            localStorage.setItem('jhoraHistory', JSON.stringify([{content}]));
            handler('openHistoryModal()');
            click('#historyList .history-item');
            handler('exportTxt()');
            return content;
        });
    test('R4-HISTORY-RELOAD', 'C04', '两套真实 D1 依次生成 A、B、A',
        '重新加载同源应用文档，核对读取顺序和容量，预览一次后检查存储',
        '刷新后显示 A、B 两条，读取及单段预览不写入历史', async () => {
            const first = put({full:A}), second = put({full:B});
            put({full:A});
            const storage = localStorage.getItem('jhoraHistory');
            const frame = document.createElement('iframe');
            const loaded = new Promise(resolve => { frame.onload = resolve; });
            frame.src = location.pathname;
            document.body.append(frame);
            await loaded;
            const page = frame.contentWindow;
            page.openHistoryModal();
            const titles = [...page.document.querySelectorAll('#historyList .preview')].map(node => node.textContent);
            const expected = [first, second].map(value => value.slice(0, 80) + (value.length > 80 ? '…' : ''));
            const sorted = String(titles) === String(expected) &&
                page.document.getElementById('historyBadge').textContent === '(2)';
            page.document.querySelector('#historyList .history-item')?.click();
            const restored = page.document.getElementById('outputText').value === first;
            clean('full');
            const untouched = storage === localStorage.getItem('jhoraHistory');
            frame.remove();
            return check(sorted && restored && untouched, {sorted, restored, untouched});
        });
    test('R4-STORAGE-INIT', 'P2-04', '合法 JSON null 根结构，启动前已存入同源存储',
        '用全新的应用文档读取异常历史，再打开历史和筛选',
        '应用正常初始化，显示历史格式提示，原始存储保持原样', async () => {
            localStorage.setItem('jhoraHistory', 'null');
            const frame = document.createElement('iframe');
            const loaded = new Promise(resolve => { frame.onload = resolve; });
            frame.src = location.pathname;
            document.body.append(frame);
            await loaded;
            const page = frame.contentWindow;
            const badge = page.document.getElementById('modeBadge').textContent;
            page.openHistoryModal();
            page.openFilterModal();
            const notes = page.document.getElementById('historyList').textContent;
            const opened = page.document.getElementById('filterModal').classList.contains('open');
            const preserved = localStorage.getItem('jhoraHistory') === 'null';
            frame.remove();
            return check(/综合模式.*8 项/.test(badge) && /格式.*保留/.test(notes) && opened && preserved,
                {badge, notes, opened, preserved});
        });
    test('R4-STORAGE-PRESERVE-RAW', 'P2-04', '无效 JSON、错误根结构与读取权限拒绝',
        '分别生成，查看历史界面并核对原存储',
        '正确成品保留，仅报告历史失败，原始存储未覆盖，历史弹窗安全打开', () => {
            const errors = [];
            for (const raw of ['{broken', '{"unrecognized": true}', '[]']) {
                localStorage.setItem('jhoraHistory', raw);
                const read = Storage.prototype.getItem;
                if (raw === '[]') Storage.prototype.getItem = () => { throw new DOMException('模拟拒绝','SecurityError'); };
                const generated = put({full:A});
                const feedback = notice();
                handler('openHistoryModal()');
                const modal = el('historyModal').classList.contains('open') && el('historyList').textContent.length > 0;
                Storage.prototype.getItem = read;
                const retained = localStorage.getItem('jhoraHistory') === raw;
                errors.push({ok: tags(generated).includes('D1') && /清洗成功，历史保存失败/.test(feedback) &&
                    retained && modal, feedback, retained, modal});
                closeModal('historyModal');
            }
            return check(errors.every(row => row.ok), errors);
        });
    test('R4-STORAGE-DELETE-CLEAR', 'C04 P2-04', '两套真实 D1 及模拟权限拒绝',
        '拒绝写入、删除和清空，恢复权限后再删除与清空',
        '失败如实提示且不改变记录，权限恢复后删除和清空持久化', () => {
            put({full:A}); put({full:B});
            const raw = localStorage.getItem('jhoraHistory');
            const {setItem, removeItem} = Storage.prototype;
            const deny = () => { throw new DOMException('模拟拒绝','SecurityError'); };
            const originalConfirm = window.confirm;
            window.confirm = () => true;
            Storage.prototype.setItem = deny;
            Storage.prototype.removeItem = deny;
            const out = put({full:B});
            const saveWarning = notice();
            handler('openHistoryModal()');
            click('#historyList .history-item .del');
            const deleteWarning = notice();
            handler('clearAllHistory()');
            const clearWarning = notice();
            const preserved = raw === localStorage.getItem('jhoraHistory');
            Storage.prototype.setItem = setItem;
            Storage.prototype.removeItem = removeItem;
            click('#historyList .history-item .del');
            const deleted = history().length === 1;
            handler('clearAllHistory()');
            window.confirm = originalConfirm;
            const cleared = history().length === 0 && !el('historyBadge').textContent;
            return check(tags(out).includes('D1') && /历史保存失败/.test(saveWarning) &&
                /删除失败/.test(deleteWarning) && /清空失败/.test(clearWarning) && preserved && deleted && cleared,
                {saveWarning, deleteWarning, clearWarning, preserved, deleted, cleared});
        });
    test('R4-FILTER-DRAFT-LIVE', 'P1-10 C12', '真实 GPT-4o D1，极简已提交',
        '开启 AL 草稿后直接从两个入口清洗，再确认、重开、取消手动回到极简的草稿',
        '草稿不影响两入口与外部徽标，确认显示自定义与数量，重开显示已提交，取消保持不变', () => {
            filter({}, 'presetMinimal');
            const initial = el('modeBadge').textContent;
            inputs({full:A});
            handler('openFilterModal()'); checked('fAL',true);
            clean('full');
            const preview = !/^AL\s/m.test(el('outputText').value);
            const live = !/^AL\s/m.test(generate());
            const unchanged = el('modeBadge').textContent === initial && !getFilterState().al &&
                !el('presetMinimal').classList.contains('active-preset');
            filterEnd('确认');
            const badge = el('modeBadge').textContent;
            const committed = getFilterState().al && /自定义.*1 项/.test(badge) && /^AL\s/m.test(generate());
            handler('openFilterModal()');
            const reopened = el('fAL').checked;
            checked('fAL',false);
            const highlight = el('presetMinimal').classList.contains('active-preset');
            filterEnd('取消');
            return check(preview && live && unchanged && committed && reopened && highlight &&
                el('modeBadge').textContent === badge && el('pasteFull').value === A,
                {preview, live, unchanged, committed, reopened, highlight, badge});
        });
    test('R4-FILTER-PRESET-RESET', 'P1-10 C12', '真实 GPT-4o D1，Panchang 独立开启',
        '选择完整后确认；再恢复默认草稿，确认并重新打开',
        '提交前外部徽标不变，提交后准确显示完整或综合及数量，Panchang 和原文未变', () => {
            const initial = el('modeBadge').textContent;
            inputs({full:A});
            checked('fKeepFullBirth',true);
            handler('openFilterModal()');
            el('presetComplete').click();
            const draftOnly = el('modeBadge').textContent === initial &&
                el('presetComplete').classList.contains('active-preset');
            filterEnd('确认');
            const complete = el('modeBadge').textContent;
            const completeCount = Object.values(getFilterState()).filter(Boolean).length;
            handler('openFilterModal()'); handler('resetAllFilters()');
            const resetDraft = el('modeBadge').textContent === complete && !el('fVaiseshikamsa').checked &&
                el('presetBalanced').classList.contains('active-preset');
            filterEnd('确认');
            const reset = el('modeBadge').textContent;
            handler('openFilterModal()');
            const reopened = el('fAL').checked && el('fMD').checked &&
                el('fAD').checked && !el('fVaiseshikamsa').checked && !el('fPratyantardasa').checked;
            return check(draftOnly && /完整模式/.test(complete) && complete.includes(completeCount + ' 项') &&
                resetDraft && reset === initial && reopened && el('fKeepFullBirth').checked &&
                el('pasteFull').value === A, {draftOnly, complete, resetDraft, reset, reopened});
        });
    test('R4-FILTER-ESCAPE', 'C12', '极简已提交，开启 AL 草稿',
        'Escape 关闭弹窗，再次打开', '丢弃草稿，重开显示原已提交值', () => {
            filter({}, 'presetMinimal');
            handler('openFilterModal()'); checked('fAL', true);
            document.dispatchEvent(new KeyboardEvent('keydown', {key:'Escape', bubbles:true}));
            const closed = !el('filterModal').classList.contains('open');
            handler('openFilterModal()');
            return check(closed && !el('fAL').checked && !getFilterState().al,
                {closed, reopenedAL: el('fAL').checked});
        });
    const setClipboard = value => Object.defineProperty(navigator, 'clipboard', {value, configurable: true});
    const settleAction = () => new Promise(resolve => setTimeout(resolve, 0));
    const isStale = () => !el('staleNotice').hidden;
    const promptUrl = 'https://jhora-prompt.pages.dev';

    test('R5-COPY-CLIPBOARD', 'P2-05 C04', 'GPT-4o D1；Chromium 剪贴板权限及真实 Clipboard API',
        '合并后点击复制成品，再单段预览并复制；读回剪贴板',
        '精确复制普通结果和预览，不降级，不修改原文或新增历史', async () => {
            const merged = put({full: A});
            let fallback = 0;
            document.execCommand = () => { fallback++; return false; };
            await copyAndShowModal();
            const modal = el('aiModal').classList.contains('open');
            const mergedCopy = await navigator.clipboard.readText();
            handler("closeModal('aiModal')");
            clean('full');
            const preview = el('outputText').value;
            await copyAndShowModal();
            const previewCopy = await navigator.clipboard.readText();
            const unchanged = el('pasteFull').value === A && history().length === 1;
            return check(modal && mergedCopy === merged && previewCopy === preview &&
                !fallback && unchanged && merged !== preview,
                {modal, mergedExact: mergedCopy === merged, previewExact: previewCopy === preview, fallback, unchanged});
        });

    test('R5-COPY-FALLBACK', 'P2-05 C11', '本地快照，含 CRLF 和首尾空格；模拟旧复制接口',
        '分别移除 Clipboard API、同步抛错、模拟权限拒绝；检查 copy 事件数据',
        '三种情况下可靠降级，保持精确字符、输出与历史，无假成功', async () => {
            const content = '  保存的正文\r\n\r\n末行  \r\n';
            localStorage.setItem('jhoraHistory', JSON.stringify([{content}]));
            handler('openHistoryModal()');
            click('#historyList .history-item');
            const display = el('outputText').value;
            const captured = [];
            document.execCommand = command => {
                const clipboardData = new DataTransfer();
                const event = new ClipboardEvent('copy', {clipboardData, cancelable: true});
                document.activeElement.dispatchEvent(event);
                captured.push([command, clipboardData.getData('text/plain'), event.defaultPrevented]);
                return true;
            };
            const passed = [];
            for (const clipboard of [undefined, {writeText() { throw new Error('模拟同步错误'); }},
                {writeText: async () => { throw new DOMException('模拟拒绝', 'NotAllowedError'); }}]) {
                setClipboard(clipboard);
                await copyAndShowModal();
                passed.push(el('aiModal').classList.contains('open') && /已复制/.test(notice()));
                closeModal('aiModal');
            }
            const exact = captured.length === 3 && captured.every(([op, text, handled]) =>
                op === 'copy' && text === content && handled);
            const unchanged = el('outputText').value === display && history().length === 1 &&
                history()[0].content === content && !el('snapshotNotice').hidden;
            return check(passed.every(Boolean) && exact && unchanged, {passed, exact, unchanged});
        });

    test('R5-COPY-MANUAL', 'P2-05', 'GPT-4o D1；模拟剪贴板和旧接口不可用或抛错',
        '复制后检查选区、提示及输入/输出/历史',
        '失败不提示成功，原输出可直接手动复制，无状态变更', async () => {
            const wanted = put({full: A});
            const previousHistory = localStorage.getItem('jhoraHistory');
            const previousFilters = getFilterState();
            setClipboard(undefined);
            const outcomes = [];
            const output = el('outputText');
            for (const fallback of [undefined, () => { throw new Error('模拟旧接口错误'); }]) {
                document.execCommand = fallback;
                handler('copyAndShowModal()');
                await settleAction();
                outcomes.push(!el('aiModal').classList.contains('open') && /复制失败.*手动/.test(notice()) &&
                    document.activeElement === output && output.selectionStart === 0 &&
                    output.selectionEnd === wanted.length && output.value === wanted);
            }
            const preserved = el('pasteFull').value === A && previousHistory === localStorage.getItem('jhoraHistory') &&
                JSON.stringify(previousFilters) === JSON.stringify(getFilterState());
            return check(outcomes.every(Boolean) && preserved, {outcomes, preserved});
        });

    test('R5-PROMPT-OUTCOMES', 'P2-05 R-02 C11', '本地快照；模拟剪贴板及窗口句柄',
        '分别验证复制成功/失败与跳转成功/失败组合，同时包含 null 和抛错',
        '两项结果独立，点击同栈发起跳转，地址固定且隔离 opener；失败提供手动链接', async () => {
            const content = '  快照正文\r\n第二行  \r\n';
            localStorage.setItem('jhoraHistory', JSON.stringify([{content}]));
            handler('openHistoryModal()');
            click('#historyList .history-item');
            const output = el('outputText').value;
            const snapshots = localStorage.getItem('jhoraHistory');
            document.execCommand = () => false;
            const results = [];
            for (const [success, popup] of [[true, 'success'], [true, 'null'], [false, 'success'], [false, 'throw']]) {
                let allowCopy;
                let written;
                const calls = [];
                setClipboard({writeText: value => {
                    written = value;
                    return new Promise((resolve, reject) => {
                        allowCopy = () => success ? resolve() : reject(new Error('模拟拒绝'));
                    });
                }});
                const tab = {opener: window, closed: false, location: {replace: url => {
                    calls.push(['navigate', url, tab.opener === null]);
                }}};
                window.open = (url, target) => {
                    calls.push(['open', url, target]);
                    if (popup === 'throw') throw new Error('模拟禁止');
                    return popup === 'null' ? null : tab;
                };
                handler('goToPrompt()');
                const synchronous = calls[0]?.join('|') === 'open|about:blank|_blank';
                allowCopy?.();
                await settleAction();
                const message = notice();
                const link = el('externalFallback');
                const opened = popup === 'success';
                const correct = synchronous && written === content &&
                    (success ? /数据已复制/.test(message) : /复制失败/.test(message)) &&
                    (opened ? calls[1]?.join('|') === 'navigate|' + promptUrl + '|true' &&
                        /已请求打开/.test(message) && link.hidden :
                        calls.length === 1 && /跳转失败/.test(message) && !link.hidden && link.href === new URL(promptUrl).href) &&
                    !/已打开/.test(message);
                results.push({success, popup, synchronous, message, correct});
            }
            const preserved = el('outputText').value === output && !el('snapshotNotice').hidden &&
                snapshots === localStorage.getItem('jhoraHistory');
            return check(results.every(row => row.correct) && preserved, {results, preserved});
        });

    test('R5-EXTERNAL-ENTRIES', 'P2-05 R-02', '页首与 AI 弹窗；模拟窗口抛错及不可用窗口',
        '通过页首和 AI 按钮分别打开助手和 Gemini',
        '只访问固定地址，跳转失败时从当前区域提供手动链接，页首不复制', async () => {
            let writes = 0;
            setClipboard({writeText: async () => { writes++; }});
            window.open = () => { throw new Error('模拟禁止'); };
            handler('openPromptSite()');
            const top = !el('headerFallback').hidden && el('headerFallback').href === new URL(promptUrl).href &&
                /跳转失败/.test(notice()) && writes === 0;
            put({full: A});
            await copyAndShowModal();
            window.open = () => ({closed: true});
            handler("openAI('gemini')");
            const modal = !el('aiFallback').hidden && el('aiFallback').href === 'https://gemini.google.com/' &&
                /跳转失败/.test(notice()) && writes === 1 && history().length === 1;
            return check(top && modal, {top, modal, writes});
        });

    test('SNAPSHOT-STALE', 'R-03 C11 C12', 'GPT-4o / GPT-5 D1 及全盘',
        '编辑输入、取消草稿、确认筛选、修改性别/Panchang、重清洗、故意失败及查看快照',
        '仅相关输入或已确认设置标记过期；旧结果可见，重清洗清除标记；按 R1 处理失败', () => {
            filter({fAL: false});
            const original = put({full: full});
            const initial = Boolean(original) && !isStale();
            inputs({full: B});
            const edited = isStale() && el('outputText').value === original && history().length === 1;
            inputs({full});
            const restored = !isStale();
            handler('openFilterModal()');
            checked('fAL', true);
            const draft = !isStale();
            filterEnd('取消');
            const cancelled = !isStale();
            filter({fAL: true});
            const confirmed = isStale();
            const regenerated = /\nAL\s/.test(generate()) && !isStale();
            click('input[name="gender"][value="male"]');
            const gender = isStale() && /Gender: Male/.test(generate()) && !isStale();
            el('fKeepFullBirth').click();
            const panchang = isStale() && /Tithi:/.test(generate()) && !isStale();
            const count = history().length;
            inputs({full: '无效输入'});
            const failed = !generate() && !isStale() && history().length === count;
            handler('openHistoryModal()');
            click('#historyList .history-item');
            inputs({full: B});
            const snapshot = !isStale() && !el('snapshotNotice').hidden && el('outputText').value.length > 0;
            const clearedSnapshot = generate() && !isStale() && el('snapshotNotice').hidden;
            const states = [initial, edited, restored, draft, cancelled, confirmed, regenerated,
                gender, panchang, failed, snapshot, Boolean(clearedSnapshot)];
            return check(states.every(Boolean), {initial, edited, restored, draft, cancelled, confirmed,
                regenerated, gender, panchang, failed, snapshot, clearedSnapshot: Boolean(clearedSnapshot)});
        });

    test('R5-STALE-PREVIEW', 'R-03 C03', 'GPT-4o Transit、D1、MD、全盘及 GPT-5 全盘',
        '分别预览行运及大运，编辑无关输入和设置，再修改相关设置及清空原文',
        '预览只对对应原始数据、相关筛选或大运来源变更标记过期', () => {
            filter({fAL: false, fAD: false});
            inputs({full, dasha: md, transit: f('transit')});
            clean('transit');
            const original = el('outputText').value;
            inputs({full: B, dasha: md, transit: f('transit')});
            filter({fAL: true});
            el('fKeepFullBirth').click();
            click('input[name="gender"][value="male"]');
            const unrelated = Boolean(original) && !isStale() && el('outputText').value === original;
            handler("clearPaste('transit')");
            const clear = isStale() && el('outputText').value === original;
            clean('dasha');
            const dash = el('outputText').value;
            inputs({full: A, dasha: md});
            const natal = Boolean(dash) && !isStale() && el('outputText').value === dash;
            filter({fAD: true});
            const layers = isStale();
            clean('dasha');
            const reset = !isStale() && Boolean(el('outputText').value);
            inputs({full, dasha: md});
            const embedded = isStale();
            return check(unrelated && clear && natal && layers && reset && embedded && !history().length,
                {unrelated, clear, natal, layers, reset, embedded});
        });

    test('R5-STALE-COPY', 'R-03 P2-05', '两套真实 D1；模拟 Clipboard API',
        '生成 A，换入 B 后直接复制旧结果',
        '复制 A 的精确文本，保持过期提示并通知用户，历史及原始输入不变', async () => {
            const original = put({full: A});
            inputs({full: B});
            let copied;
            setClipboard({writeText: async text => { copied = text; }});
            await copyAndShowModal();
            const flagged = isStale() && /可能过期/.test(notice()) && /可能过期/.test(el('aiCopyNotice').textContent);
            return check(copied === original && flagged && el('pasteFull').value === B && history().length === 1,
                {exact: copied === original, flagged, currentInputUntouched: el('pasteFull').value === B});
        });

    test('R5-EXPORT-STALE', 'R-03 P2-05', '两套真实 D1，先合并 A 后把原文换成 B',
        '导出仍显示的旧结果；检查反馈及实际下载字节',
        '旧结果仍可下载，提示可能过期，UTF-8 字节与显示正文一致', () => {
            const original = put({full: A});
            inputs({full: B});
            handler('exportTxt()');
            if (!isStale() || !/可能过期/.test(notice()) || history().length !== 1) return null;
            return original;
        });

    test('R5-EXPORT-FAIL', 'P2-05', 'GPT-4o D1，模拟浏览器不能生成下载地址',
        '合并后导出，URL.createObjectURL 抛错',
        '提示不能发起下载，无假成功，保留原结果及历史', () => {
            const output = put({full: A});
            URL.createObjectURL = () => { throw new Error('模拟下载被禁止'); };
            handler('exportTxt()');
            return check(/无法发起.*手动/.test(notice()) && el('outputText').value === output &&
                history().length === 1, {notice: notice(), preserved: el('outputText').value === output});
        });

    test('R5-MISPLACED-DIVISION', 'C05 P1-02', 'GPT-4o 原样独立 D1 加独立 D9',
        '在框1拼接 D1 和 D9，再把 D9 放回框2',
        '错放阻断成功输出与历史；纠正后保留 D1 和 D9', () => {
            const invalid = reject({full: A + d9}, /框1.*D9.*框2/);
            const recovered = String(tags(put({full: A, div: d9}))) === 'D1,D9' && history().length === 1;
            return check(invalid.status === 'PASS' && recovered, {invalid: invalid.detail, recovered});
        });

    test('R5-TRANSIT-CONFLICT', 'C05 P2-03', 'GPT-4o Transit 追加 Sun 行，分别保留或更改其 House/Good',
        '验证相同记录及两种冲突记录',
        '相同记录不增加输出，冲突阻断输出及历史，提示涉及的行星', () => {
            const raw = f('transit');
            const sun = raw.split('\n').find(line => /^Sun\s/.test(line));
            const input = row => ({transit: raw + row + '\n'});
            const original = put({transit: raw});
            const identical = put(input(sun)) === original;
            const differentHouse = reject(input(sun.replace('6th', '7th')), /框4.*House.*冲突.*Sun/);
            const differentGood = reject(input(sun.replace('(Good)', '      ')), /框4.*House.*冲突.*Sun/);
            return check(identical && differentHouse.status === 'PASS' && differentGood.status === 'PASS',
                {identical, differentHouse: differentHouse.detail, differentGood: differentGood.detail});
        });

    test('R5-DATE-TIMEZONES', 'R-01 C02 C09 P2-02', '两套真实全盘、MD 及 GPT-4o AD/PD',
        '在三个 Chromium 时区反序导入；校验日期精度、排序、父级与冲突',
        '各时区导出逐字符等同，无本地时区换算，真实父级及日期精度不变', () => {
            filter({fAD: true, fPratyantardasa: true});
            const runs = ['gpt-4o', 'gpt-5'].map(chart => {
                const natal = f('full-chart', chart);
                const compact = put({full: natal});
                const mdText = f('dasha-md', chart);
                const expected = mdText.split('\n').filter(line => /^\w+: \d/.test(line));
                const reverse = mdText.split('\n').filter(line => !/^\w+: \d/.test(line)).join('\n') +
                    '\n' + [...expected].reverse().join('\n');
                const detailed = put({full: natal, dasha: chart === 'gpt-4o' ? combine(pd, ad, reverse) : reverse});
                const actual = detailed.match(/^\w+ MD: .*$/gm) || [];
                const ordered = expected.every((line, i) => actual[i] === line.replace(':', ' MD:').replace(' - ', ' ~ '));
                const compactSection = compact.split('=== Vimsottari 大运 ⭐ ===')[1] || '';
                const dateOnly = (compactSection.match(/MD: \d{4}-\d{2}-\d{2}（开始）/g) || []).length === 9 &&
                    !/\d:\d{2}:\d{2}|\bPD:| ~ /.test(compactSection);
                const parent = chart !== 'gpt-4o' || /^Sat MD:[\s\S]*?^  Moon AD:[\s\S]*?^    Moon PD:/m.test(detailed);
                return {ordered, dateOnly, parent, compact, detailed};
            });
            const shifted = ad.replaceAll('2026-01-15', '2026-01-16');
            const conflict = reject({full, dasha: shifted}, /框1与框3.*冲突/);
            return {zone: Intl.DateTimeFormat().resolvedOptions().timeZone, runs, conflict: conflict.status === 'PASS'};
        });

    for (const width of [1280, 320, 375, 390]) {
        test('R5-VIEWPORT-' + width, 'C05 C11 C12 R-02', 'Chromium 视口 ' + width + 'px；GPT-4o D1',
            '验证页面及弹窗宽度、生成及错误恢复、筛选确认/关闭和历史交互',
            '无横向溢出，关键按钮可被真实指针点击，无未捕获 JS 错误',
            () => inputs({full: A}));
    }

    test('SHARED-PROFILE', 'R-04 C04 C11', 'GPT-4o D1；同源共享存储与独立 Chromium context',
        '同一配置第二页读取本地历史，另一配置检查隔离，然后从第二页清空',
        '同源共享浏览器配置可继续看到历史；独立上下文为空；显式清空对同配置生效',
        () => put({full: A}));

    const presetKeys = {
        minimal: [],
        balanced: ['md', 'ad', 'charaKaraka', 'ashtakavarga', 'vimsopaka', 'shadbala', 'al', 'ul'],
        complete: ['outer', 'md', 'ad', 'pratyantardasa', 'charaKaraka', 'ashtakavarga', 'vimsopaka',
            'shadbala', 'vaiseshikamsa', 'al', 'ul', 'a2', 'a3', 'a4', 'a5', 'a6', 'a7', 'a8', 'a9',
            'a10', 'a11', 'sree', 'varnada', 'varnadas', 'otherLagna', 'maandi', 'gulika',
            'otherUpagraha', 'sphutaYoga', 'otherSphuta', 'bhrigu', 'kunda']
    };
    const modeNames = {minimal: '极简模式', balanced: '综合模式', complete: '完整模式'};
    const matchingSettings = (settings, mode) =>
        Object.keys(settings).length === 32 &&
        presetKeys.complete.every(key => settings[key] === presetKeys[mode].includes(key));
    const selectedPreset = () => [...el('filterModal').querySelectorAll('[data-preset][aria-pressed="true"]')]
        .map(button => button.dataset.preset).join();
    const advancedSummary = () => el('advancedFilters').querySelector('summary');

    test('R6-PRESET-CONFIG', 'C03 C09 C12', '三组完整配置及初始状态',
        '检查默认值，逐项核对三个预设的草稿、徽标、提交和必保项',
        '三个预设与批准的 32 项配置完全一致，计数分别为 0、8、32；必保项保持锁定', () => {
            const initial = matchingSettings(getFilterState(), 'balanced') &&
                el('modeBadge').textContent === '综合模式已启用 · 8 项' && !el('fKeepFullBirth').checked;
            checked('fKeepFullBirth', true);
            const modes = Object.entries(modeNames).map(([mode, label]) => {
                const previous = getFilterState();
                const badge = el('modeBadge').textContent;
                handler('openFilterModal()');
                el('filterModal').querySelector(`[data-preset="${mode}"]`).click();
                const draft = Object.fromEntries(presetKeys.complete.map(key => [key, el(FILTER_CONTROLS[key]).checked]));
                const draftOnly = matchingSettings(draft, mode) && selectedPreset() === mode &&
                    el('filterDraftStatus').textContent === `${label} · 已选 ${presetKeys[mode].length} 项（仅计可选项）` &&
                    JSON.stringify(getFilterState()) === JSON.stringify(previous) && el('modeBadge').textContent === badge;
                const locked = [...el('filterBasics').querySelectorAll('input:disabled')];
                locked.forEach(input => input.click());
                filterEnd('确认');
                return {mode, draftOnly, committed: matchingSettings(getFilterState(), mode) &&
                    el('modeBadge').textContent === `${label}已启用 · ${presetKeys[mode].length} 项`,
                    locked: locked.length === 2 && locked.every(input => input.checked),
                    panchang: el('fKeepFullBirth').checked};
            });
            return check(initial && modes.every(({mode, ...checks}) => Object.values(checks).every(Boolean)),
                {initial, modes});
        });

    test('R6-PRESET-OUTPUT', 'C03 C05 C07 C09 C12', '现有完整样本，组合 MD、AD 和 PD 导出',
        '比较三种预设从同一输入得到的 D1、补充计算及大运层级',
        '只输出预设选中且已有的数据；必保项始终存在，永久剔除项目不进入输出', () => {
            const raw = {full, dasha: combine(md, ad, pd)};
            const names = ['Chara karaka', 'Ashtakavarga', 'Vimsopaka', 'Shadbala', 'Vaiseshikamsas'];
            const modes = Object.keys(presetKeys).map(mode => {
                filter({}, `preset${mode[0].toUpperCase()}${mode.slice(1)}`);
                const out = put(raw);
                const d1 = section(out, 'D1').split('\n').filter(line => line && !line.startsWith('Body'));
                const tables = names.filter(name => out.includes(name)).length;
                const levels = ['MD', 'AD', 'PD'].filter(level =>
                    new RegExp(`^\\s*\\w+ ${level}:.*$`, 'm').test(out));
                return {mode, tables, levels, d1Rows: d1.length, valid: !missingBodies(section(out, 'D1')).length &&
                    (mode === 'minimal' ? d1.length === 10 && tables === 0 && !levels.length :
                        mode === 'balanced' ? d1.length === 12 && tables === 4 && String(levels) === 'MD,AD' :
                            d1.length > 12 && tables === 5 && String(levels) === 'MD,AD,PD') &&
                    !/Sodhya Pinda|Planet\s+(Age|Activity)/i.test(out) &&
                    el('pasteFull').value === full && el('pasteDasha').value === raw.dasha};
            });
            return check(modes.every(row => row.valid), {modes});
        });

    test('R6-ADVANCED-MAPPING', 'C03 C12', 'GPT-4o D1，现有进阶筛选对应的全部行类型',
        '从极简逐次单独打开每个进阶开关，并同时生成左右数据对照',
        '每个开关仅保留其现有数据组，必保项和原文保持', () => {
            const expected = {
                fSree: /^Sree Lagna\s/, fVarnada: /^Varnada Lagna\s/, fVarnadas: /^V(?:[2-9]|1[0-2])\s/,
                fOtherLagna: /^(?:Bhava|Hora|Ghati|Vighati|Pranapada|Indu) Lagna\s/,
                fMaandi: /^Maandi\s/, fGulika: /^Gulika\s/,
                fOtherUpagraha: /^(?:Dhooma|Vyatipata|Parivesha|Indra Chapa|Upaketu|Kaala|Mrityu|Artha Prahara|Yama Ghantaka)\s+\d/,
                fSphutaYoga: /^(?:Yoga Sphuta|Avayoga Sphuta)\s/,
                fOtherSphuta: /^(?:Prana Sphuta|Deha Sphuta|Mrityu Sphuta|Sookshma TriSphuta|Tithi Sphuta|Rahu Tithi Sphuta|Kshetra Sphuta|Beeja Sphuta|TriSphuta|ChatusSphuta|PanchaSphuta)\s/,
                fBhrigu: /^Bhrigu Bindu\s/, fKunda: /^Kunda\s/
            };
            filter({}, 'presetMinimal');
            const base = new Set(section(put({full: A}), 'D1').trim().split('\n').map(line => line.trim()));
            const cases = Object.entries(expected).map(([id, pattern]) => {
                filter({[id]: true}, 'presetMinimal');
                const output = section(generate(), 'D1');
                const added = output.trim().split('\n').map(line => line.trim()).filter(line => !base.has(line));
                const raw = A.split('\n').filter(line => pattern.test(line)).map(line => line.trim());
                return {id, count: added.length, valid: raw.length > 0 && JSON.stringify(added) === JSON.stringify(raw) &&
                    !missingBodies(output).length && el('pasteFull').value === A};
            });
            return check(cases.every(row => row.valid), {cases});
        });

    test('R6-ADVANCED-DRAFT', 'C03 C11 C12 R-03', 'GPT-4o D1 与进阶折叠草稿',
        '切换折叠及完整预设、恢复默认、手动匹配综合、取消、确认，再在快照上操作',
        '草稿计数实时且不改外部状态；打开始终折叠；仅相关配置提交使普通输出过期', () => {
            const result = put({full: A});
            const badge = el('modeBadge').textContent;
            const count = () => el('advancedFilterCount').textContent;
            handler('openFilterModal()');
            const initial = !el('advancedFilters').open && count() === '已选 0/11 项' && !isStale();
            el('presetComplete').click();
            const collapsed = !el('advancedFilters').open && count() === '已选 11/11 项' && !isStale() &&
                el('modeBadge').textContent === badge;
            advancedSummary().click();
            el('presetComplete').click();
            const open = el('advancedFilters').open;
            handler('resetAllFilters()');
            const reset = el('advancedFilters').open && count() === '已选 0/11 项' && selectedPreset() === 'balanced';
            checked('fSree', true);
            const custom = !selectedPreset() && count() === '已选 1/11 项' && !isStale() &&
                /自定义筛选.*9 项/.test(el('filterDraftStatus').textContent);
            checked('fSree', false);
            const matched = selectedPreset() === 'balanced' && count() === '已选 0/11 项';
            checked('fSree', true);
            filterEnd('取消');
            const cancelled = !isStale() && el('modeBadge').textContent === badge && el('outputText').value === result;
            handler('openFilterModal()');
            const reopened = !el('advancedFilters').open && !el('fSree').checked;
            advancedSummary().click();
            checked('fSree', true);
            filterEnd('确认');
            const committed = isStale() && /自定义筛选.*9 项/.test(el('modeBadge').textContent);
            handler('openHistoryModal()');
            click('#historyList .history-item');
            filter({}, 'presetComplete');
            const historyUnchanged = !el('snapshotNotice').hidden && !isStale() &&
                el('outputText').value === result && history().length === 1;
            const evidence = {initial, collapsed, open, reset, custom, matched, cancelled, reopened, committed, historyUnchanged};
            return check(Object.values(evidence).every(Boolean), evidence);
        });

    test('R6-AUTHOR-OUTPUT', 'C04 C11', 'GPT-4o D1 与模拟剪贴板写入',
        '生成、复制、读取历史条目',
        '署名仅属于界面；所得正文、剪贴板和历史不包含署名', async () => {
            const out = put({full: A});
            let copied;
            setClipboard({writeText: async text => { copied = text; }});
            await copyAndShowModal();
            const credit = document.querySelector('.author-credit')?.textContent;
            return check(credit === 'Made by LiU' && copied === out &&
                history()[0]?.content === out && !out.includes(credit),
                {credit, copiedExact: copied === out, historyExact: history()[0]?.content === out});
        });

    test('R6-AUTHOR-EXPORT', 'C11', 'GPT-4o D1 生成并真实下载',
        '从普通输出导出 TXT 并按字节读回',
        'TXT 与成品完全相同，正文不含署名', () => {
            const out = put({full: A});
            handler('exportTxt()');
            return out && !out.includes('Made by LiU') ? out : null;
        });

    window.regressionCases = cases;
}

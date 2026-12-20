// Vimsottari imports carry calendar values only. No time zone or missing endpoint is inferred.
window.VimsottariDasa = (() => {
    const header = /^Vimsottari Dasa(?:\s*\([^)]*\))?:$/i;
    const planets = new Set(['Sun', 'Moon', 'Mars', 'Rah', 'Jup', 'Sat', 'Merc', 'Ket', 'Ven']);
    const listHeadings = new Map([
        ['maha dasas:', 'MD'], ['antardasas in this md:', 'AD'], ['pratyantardasas in this ad:', 'PD']
    ]);
    const detailedRow = /^([A-Za-z]+)(?:\s+(MD|AD))?:\s+(\S+)\s+\(([^()]*)\)\s*-\s*(\S+)\s+\(([^()]*)\)$/i;
    const detail = point => point.clock === null ? point.date : `${point.date} (${point.clock})`;
    const periodText = node => detail(node.start) + (node.end ? ' ~ ' + detail(node.end) : '（开始）');
    const label = node => `${node.name} ${node.level}`;

    function parsePoint(date, clock, fail) {
        const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
        if (!match) fail(`日期格式无效：${date}`);
        const [year, month, day] = match.slice(1).map(Number);
        const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
        const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
        if (!year || !(month >= 1 && month <= 12) || day < 1 || day > days[month - 1]) {
            fail(`日期无效：${date}`);
        }
        let seconds = null;
        if (clock !== null) {
            const time = /^(\d{1,2}):(\d{2}):(\d{2})$/.exec(clock);
            if (!time) fail(`时间格式无效：${date} (${clock})`);
            const [hour, minute, second] = time.slice(1).map(Number);
            if (hour > 23 || minute > 59 || second > 59) fail(`时间无效：${date} (${clock})`);
            seconds = hour * 3600 + minute * 60 + second;
        }
        return {date, clock, seconds};
    }

    // 同日但精度不同的时间点无法比较先后；仅在双方都提供时刻时比较秒数。
    function compareKnown(a, b) {
        const day = a.date.localeCompare(b.date);
        if (day || a.seconds === null || b.seconds === null) return day;
        return a.seconds - b.seconds;
    }

    function comparePeriods(a, b) {
        return compareKnown(a.start, b.start) ||
            Number(a.start.seconds !== null) - Number(b.start.seconds !== null) ||
            a.name.localeCompare(b.name) ||
            (a.end && b.end ? compareKnown(a.end, b.end) : Number(!!a.end) - Number(!!b.end));
    }

    function samePoint(a, b) {
        return a === b || Boolean(a && b && a.date === b.date && a.seconds === b.seconds);
    }

    function checkParent(node, parent, fail) {
        if (!parent) return;
        const startsBefore = compareKnown(node.start, parent.start) < 0;
        const endsAfter = parent.end && node.end && compareKnown(node.end, parent.end) > 0;
        const startsOutside = parent.end && (compareKnown(node.start, parent.end) > 0 ||
            (samePoint(node.start, parent.end) && node.start.seconds !== null));
        if (startsBefore || endsAfter || startsOutside) {
            fail(`${label(node)} [${periodText(node)}] 超出父级 ${label(parent)} [${periodText(parent)}]`);
        }
    }

    function addPeriod(siblings, parent, node, fail) {
        checkParent(node, parent, fail);
        const previous = siblings.find(item => item.name === node.name && samePoint(item.start, node.start));
        if (!previous) {
            siblings.push(node);
            return node;
        }
        if (!samePoint(previous.end, node.end)) {
            fail(`${parent ? label(parent) + ' / ' : ''}${label(node)} 周期冲突：${periodText(previous)} 与 ${periodText(node)}`);
        }
        // 父级声明和列表中的同一区间是一条记录，但只有列表行参与完整层级筛选。
        previous.listed ||= node.listed;
        return previous;
    }

    function readDetailed(rows, root, error) {
        let md = null;
        let ad = null;
        let level = null;
        let waitingForRows = false;
        for (const {number, text} of rows) {
            const fail = message => error(number, message);
            const heading = listHeadings.get(text.toLowerCase());
            const row = detailedRow.exec(text);
            const declared = row?.[2]?.toUpperCase();
            if ((heading || declared) && waitingForRows) fail(`${level} 列表没有周期记录`);
            if (heading) {
                if (heading === 'MD') { md = null; ad = null; }
                if (heading === 'AD') ad = null;
                if (heading !== 'MD' && !md) fail(`${heading} 缺少显式 MD 父级`);
                if (heading === 'PD' && !ad) fail('PD 缺少显式 AD 父级');
                level = heading;
                waitingForRows = true;
                continue;
            }

            if (!row || !planets.has(row[1])) fail(`无法识别记录：${text}`);
            const type = declared || level;
            if (!type) fail(`缺少周期层级或列表标题：${text}`);
            const parent = type === 'MD' ? null : type === 'AD' ? md : ad;
            if (type !== 'MD' && !parent) fail(`${type} 缺少显式父级：${text}`);
            const start = parsePoint(row[3], row[4], fail);
            const end = parsePoint(row[5], row[6], fail);
            if (compareKnown(start, end) >= 0) fail(`区间结束必须晚于开始：${text}`);
            const node = addPeriod(parent ? parent.children : root, parent,
                {level: type, name: row[1], start, end, listed: !declared, children: []}, fail);

            if (declared === 'MD') { md = node; ad = null; }
            if (declared === 'AD') ad = node;
            if (declared) level = null;
            waitingForRows = false;
        }
        if (waitingForRows) error(rows.at(-1).number, `${level} 列表没有周期记录`);
    }

    function readCompact(rows, root, error) {
        let md = null;
        let lastAD = null;
        for (const {text, number} of rows) {
            const fields = text.split(/\s+/);
            const fail = message => error(number, message);
            if (fields.length % 2 !== 0) {
                const name = fields.shift();
                if (fields.length < 2 || !planets.has(name) || name !== fields[0]) {
                    fail(`无法确定紧凑 MD 及其首个 AD：${text}`);
                }
                const start = parsePoint(fields[1], null, fail);
                if (md && compareKnown(md.start, start) >= 0) fail('紧凑 MD 的起始日期没有递增');
                // 下一 MD 的显式起始日期只用于验证上一组归属，不写成上一组的结束日期。
                if (lastAD && compareKnown(lastAD, start) >= 0) fail(`前一个 AD 的起始日期超出 MD ${md.name} 范围`);
                md = addPeriod(root, null, {level: 'MD', name, start, end: null, listed: true, children: []}, fail);
                lastAD = null;
            }
            if (!md) fail(`紧凑 AD 续行缺少明确的 MD：${text}`);
            for (let i = 0; i < fields.length; i += 2) {
                const name = fields[i];
                if (!planets.has(name)) fail(`无法识别紧凑 AD：${text}`);
                const start = parsePoint(fields[i + 1], null, fail);
                if (lastAD && compareKnown(lastAD, start) >= 0) fail(`MD ${md.name} 的 AD 起始日期没有递增`);
                addPeriod(md.children, md, {level: 'AD', name, start, end: null, listed: true, children: []}, fail);
                lastAD = start;
            }
        }
    }

    function parse(text, source = '框3') {
        const periods = [];
        const sections = [];
        let current = null;
        const fail = (number, message) => { throw new Error(`${source}大运第 ${number} 行：${message}`); };
        text.split(/\r?\n/).forEach((raw, index) => {
            const line = raw.trim();
            if (!line) return;
            if (!current || header.test(line)) {
                current = {line: index + 1, rows: []};
                sections.push(current);
            }
            if (!header.test(line)) current.rows.push({number: index + 1, text: line});
        });

        for (const section of sections) {
            const {rows} = section;
            if (!rows.length) fail(section.line, '大运区块没有周期记录');
            // 紧凑组首行有 MD 名称和一个完整的 AD 名称/日期对；框3只接收独立详细导出。
            const compact = source === '框1' && /^[A-Za-z]+\s+[A-Za-z]+\s+\d/.test(rows[0].text);
            if (compact) readCompact(rows, periods, fail);
            else readDetailed(rows, periods, fail);
        }
        const hasListRow = nodes => nodes.some(node => node.listed || hasListRow(node.children));
        if (sections.length && !hasListRow(periods)) {
            fail(sections[0].line, '只包含父级声明，缺少独立周期列表');
        }

        function sort(nodes) {
            nodes.sort(comparePeriods);
            nodes.forEach(node => sort(node.children));
        }
        sort(periods);
        return {source, periods};
    }

    function endsBeforeOrAt(end, start) {
        return end && (compareKnown(end, start) < 0 || (end.seconds !== null && samePoint(end, start)));
    }

    function uniquePairs(left, right) {
        const pairs = new Map();
        const used = new Set();
        function anchor(key) {
            function group(items) {
                const groups = new Map();
                for (const item of items) {
                    const identity = key(item);
                    if (identity === null) continue;
                    if (!groups.has(identity)) groups.set(identity, []);
                    groups.get(identity).push(item);
                }
                return groups;
            }
            const a = group(left);
            const b = group(right);
            for (const [k, l] of a) {
                const r = b.get(k);
                if (l.length !== 1 || r?.length !== 1 || pairs.has(l[0]) || used.has(r[0])) continue;
                const [aPeriod] = l;
                const [bPeriod] = r;
                if (endsBeforeOrAt(aPeriod.end, bPeriod.start) || endsBeforeOrAt(bPeriod.end, aPeriod.start)) continue;
                pairs.set(aPeriod, bPeriod);
                used.add(bPeriod);
            }
        }
        // 先锚定精确起时，再使用独一的同名起日或结束日。多候选时不任选。
        anchor(node => node.start.seconds === null ? null : `${node.name} ${node.start.date} ${node.start.seconds}`);
        anchor(node => `${node.name} ${node.start.date}`);
        anchor(node => node.end ? `${node.name} ${node.end.date}` : null);

        // 两个同序锚点之间只有一个同名未匹配周期时，可确认该周期即使起日改变。
        const explicitPairs = new Map(pairs);
        for (let i = 1; i < left.length - 1; i++) {
            const middle = left[i];
            if (pairs.has(middle)) continue;
            const prev = right.indexOf(explicitPairs.get(left[i - 1]));
            const next = right.indexOf(explicitPairs.get(left[i + 1]));
            if (prev >= 0 && next === prev + 2 && !used.has(right[prev + 1]) &&
                right[prev + 1].name === middle.name) {
                pairs.set(middle, right[prev + 1]);
                used.add(right[prev + 1]);
            }
        }
        return pairs;
    }

    function checkConflicts(first, second) {
        function compare(left, right, path) {
            for (const [a, b] of uniquePairs(left, right)) {
                const context = [...path, label(a)];
                for (const [field, title] of [['start', '开始'], ['end', '结束']]) {
                    if (a[field] && b[field] && compareKnown(a[field], b[field]) !== 0) {
                        throw new Error(`${first.source}与${second.source}大运冲突：${context.join(' / ')} ${title}时间 ${detail(a[field])} 与 ${detail(b[field])}`);
                    }
                }
                compare(a.children, b.children, context);
            }
        }
        compare(first.periods, second.periods, []);
    }

    function serialize(tree, filters) {
        const selected = {MD: filters.md, AD: filters.ad, PD: filters.pratyantardasa};
        function render(node, depth) {
            const children = node.children.flatMap(child => render(child, depth + 1));
            const visible = selected[node.level] && node.listed;
            if (!visible && !children.length) return [];
            const suffix = visible ? '' : '（父级）';
            return [`${'  '.repeat(depth)}${label(node)}: ${periodText(node)}${suffix}`, ...children];
        }
        return tree.periods.flatMap(node => render(node, 0)).join('\n');
    }

    return {parse, serialize, checkConflicts};
})();

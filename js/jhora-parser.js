// ================================================================
// ===== 核心解析引擎 JhoraParser =====
// ================================================================
const REQUIRED_BODIES = ['Lagna', 'Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu'];
// 原有分盘排序。数字表头还接受其他正整数编号，此处不是支持清单。
const DIVISION_ORDER = ['D1', 'D2', 'D3', 'D4', 'D5', 'D6', 'D7', 'D8', 'D9', 'D10',
    'D11', 'D12', 'D16', 'D20', 'D24', 'D27', 'D30', 'D40', 'D45', 'D60', 'D81', 'D108', 'D144'];
const LONGITUDE_POSITION = /\s+\d{1,3}\s+[A-Za-z]{2}\s+\d{1,2}['′]\s+\d{1,2}(?:\.\d+)?["″](?=\s|$)/;
const VIMSOTTARI_HEADER = /^Vimsottari Dasa(?:\s*\([^)]*\))?:\s*$/i;

function isLongitudeRow(line) {
    return /^[A-Za-z]/.test(line) && LONGITUDE_POSITION.test(line);
}

function bodyName(line) {
    return line.trim().split(LONGITUDE_POSITION, 1)[0].trimEnd()
        .replace(/\s*-\s*(?:AK|AmK|BK|MK|PiK|PK|GK|DK)\s*$/i, '')
        .replace(/\s*\(R\)$/i, '').trim().replace(/\s+/g, ' ')
        .replace(/^Yoga Sphuta\s*\(Sun\s*-\s*Moon\)$/i, 'Yoga Sphuta');
}

function requireBodies(lines, box, type) {
    const names = new Set(lines.filter(isLongitudeRow).map(bodyName));
    const missing = REQUIRED_BODIES.filter(name => !names.has(name));
    if (missing.length) throw new Error(`${box} ${type} 缺少必需星体：${missing.join('、')}`);
}

const SUPPLEMENT_HEADERS = {
    charaKaraka: /^Chara\s+karaka\b/i,
    ashtakavarga: /^Ashtakavarga\b/i,
    shadbala: /^Planet\s+Shadbala\b/i,
    vaiseshikamsa: /^Vaiseshikamsas?\b/i,
    vimsopaka: /^Vimsopaka\b/i,
    removed: /^(?:Sodhya Pinda|Rasi Pinda|Graha Pinda|Planet\s+(?:Age|Activity)\b)/i
};
const DASA_BOUNDARY = /^(?:[A-Za-z][A-Za-z -]*\s+Dasa\b(?!\s+Varga\b)|Sudasa\b)/i;
const ASCII_CHART_LINE = /^(?:\+-+|\|)/;
const ASHTAKAVARGA_COLUMNS = /^Ar\s+Ta\s+Ge\s+Cn\s+Le\s+Vi\s+Li\s+Sc\s+Sg\s+Cp\s+Aq\s+Pi$/;
const SUPPLEMENT_ROWS = {
    charaKaraka: /^(?:AK|AmK|BK|MK|PiK|PK|GK|DK)(?=\s|$)/,
    ashtakavarga: /^(?:As|Su|Mo|Ma|Me|Ju|Ve|Sa)(?=\s|$)/,
    shadbala: /^(?:Sun|Moon|Mars|Mercury|Jupiter|Venus|Saturn)(?=\s|$)/,
    vaiseshikamsa: /^(?:Sun|Moon|Mars|Mercury|Jupiter|Venus|Saturn|Rahu|Ketu)(?=\s|$)/,
    vimsopaka: /^(?:Sun|Moon|Mars|Mercury|Jupiter|Venus|Saturn|Rahu|Ketu)(?=\s|$)/
};

function supplementType(line) {
    return Object.keys(SUPPLEMENT_HEADERS).find(type => SUPPLEMENT_HEADERS[type].test(line));
}

function splitSupplementRow(type, line, header) {
    const trimmed = line.trim();
    if (type === 'charaKaraka') {
        return trimmed.match(/^(\S+)\s+(Sun|Moon|Mars|Mercury|Jupiter|Venus|Saturn|Rahu|Ketu)\s+(\S.*)$/)?.slice(1);
    }
    if (type === 'vaiseshikamsa') {
        // 两列均左对齐，缺值应体现为空白列，不能把后一个词移到前一列。
        const first = header.search(/Dasa Varga/i);
        const second = header.search(/Shodasa Varga/i);
        const cells = [line.slice(0, first).trim(), line.slice(first, second).trimEnd(), line.slice(second).trimEnd()];
        const splitToken = [first, second].some(index => /\S/.test(line[index - 1] || '') && /\S/.test(line[index] || ''));
        return !splitToken && SUPPLEMENT_ROWS[type].test(cells[0]) && !/\s/.test(cells[0]) &&
            cells.slice(1).every(cell => !cell || /^\d+-[A-Za-z]+(?:[ -][A-Za-z]+)*$/.test(cell)) ? cells : null;
    }
    if (type === 'vimsopaka') {
        const match = trimmed.match(/^(\S+)((?:\s+\d+(?:\.\d+)?\s+\(\d+(?:\.\d+)?%\)){4})$/);
        return match && [match[1], ...match[2].match(/\d+(?:\.\d+)?\s+\(\d+(?:\.\d+)?%\)/g)];
    }
    // Shadbala 和 Ashtakavarga 的数字单元格不能靠移动位置补齐。
    const cells = trimmed.split(/\s+/);
    const numeric = type === 'ashtakavarga' ? /^\d+\*?$/ : /^\d+(?:\.\d+)?$/;
    return cells.slice(1).every(value => numeric.test(value)) ? cells : null;
}

function formatSupplement({type, raw}) {
    const [header, ...data] = raw;
    let rows = data.filter(line => line.trim());
    let columns, title;
    switch (type) {
        case 'charaKaraka':
            columns = header.trim().match(/^(Chara\s+karaka)\s+(Planet)\s+(Meaning of portfolio)$/i)?.slice(1);
            break;
        case 'ashtakavarga':
            title = header.trim();
            if (ASHTAKAVARGA_COLUMNS.test(rows[0]?.trim())) {
                // 原表星体标识列没有列名，输出也保留空表头。
                columns = ['', ...rows.shift().trim().split(/\s+/)];
            }
            break;
        case 'shadbala':
            columns = header.trim().match(/^(Planet)\s+(Shadbala)\s+(In rupas)\s+(% Strength)\s+(IshtaPhala)\s+(KashtaPhala)$/i)?.slice(1);
            break;
        case 'vaiseshikamsa':
            columns = header.trim().match(/^(Vaiseshikamsas?)\s+(Dasa Varga \(\d+\))\s+(Shodasa Varga \(\d+\))$/i)?.slice(1);
            break;
        case 'vimsopaka':
            columns = header.trim().match(/^(Vimsopaka)\s+(Dasa Varga \(\d+\))\s+(Shodasa Varga \(\d+\))\s+(Sapta Varga \(\d+\))\s+(Shad Varga \(\d+\))$/i)?.slice(1);
            break;
    }
    if (columns && rows.length) {
        const cells = rows.map(line => splitSupplementRow(type, line, header));
        if (cells.every(row => row?.length === columns.length && row.every(cell => !cell.includes('|')))) {
            const lines = [columns, ...cells].map(row => row.join(' | ').trimEnd());
            return {text: (title ? [title, ...lines] : lines).join('\n')};
        }
    }
    return {text: raw.join('\n'), warning: `${header.trim()} 的列边界无法可靠确认，已保留原格式`};
}

function resolveBirthGender(lines, gender) {
    const original = lines.filter(line => /^Gender\s*:\s*\S/i.test(line));
    const values = new Set(original.map(line => line.slice(line.indexOf(':') + 1).trim().toLowerCase()));
    const selected = gender === 'male' ? 'Male' : gender === 'female' ? 'Female' : '';
    if (values.size > 1 || (selected && values.size && !values.has(selected.toLowerCase()))) {
        throw new Error('性别冲突：请核对原文 Gender 与当前选择');
    }
    if (!original.length && selected) {
        const index = /^Natal Chart$/i.test(lines[0]) ? 1 : 0;
        lines.splice(index, 0, 'Gender: ' + selected);
        return lines;
    }
    const first = lines.indexOf(original[0]);
    return lines.filter((line, index) => !/^Gender\s*:/i.test(line) || index === first);
}

window.JhoraParser = {
    extractBirthInfo: function(text, keepFull, gender = 'unspecified') {
        const coreFields = new Set(['gender', 'date', 'time', 'time zone', 'place', 'nakshatra', 'ayanamsa']);
        const extraFields = new Set(['lunar yr-mo', 'tithi', 'vedic weekday', 'yoga', 'karana', 'hora lord',
            'sunrise', 'sunset', 'sidereal time']);
        const result = [];
        let keepContinuation = false;
        for (const raw of text.split(/\r?\n/)) {
            const line = raw.trim();
            if (!line) { keepContinuation = false; continue; }
            if (/^Body\b/i.test(line) || ASCII_CHART_LINE.test(line) || DASA_BOUNDARY.test(line) ||
                supplementType(line)) break;
            if (/^[A-Z]:\\/i.test(line)) { keepContinuation = false; continue; }
            if (/^Natal Chart$/i.test(line)) {
                result.push(line);
                keepContinuation = false;
                continue;
            }

            const field = line.match(/^([A-Za-z][A-Za-z0-9 .()/-]*):/);
            if (field) {
                const name = field[1].trim().toLowerCase();
                const keep = coreFields.has(name) || (keepFull && extraFields.has(name));
                if (keep && (name !== 'gender' || /:\s*\S/.test(line))) result.push(line);
                keepContinuation = keep && name !== 'gender';
            } else if (keepContinuation && /^\s/.test(raw)) {
                result.push(raw.trimEnd());
            } else {
                keepContinuation = false;
            }
        }
        return resolveBirthGender(result, gender).join('\n');
    },

    extractBodyLongitudeBlocks: function(text, filters, box = '分盘') {
        const blocks = [];
        let body = null;
        let supplement = null;

        function finishSupplement() {
            if (supplement) {
                if (supplement.keep) blocks.push({header: '=== 补充数据 ===', ...formatSupplement(supplement)});
                supplement = null;
            }
        }

        for (const raw of text.split(/\r?\n/)) {
            const line = raw.trim();
            if (!line) {
                if (supplement) supplement.raw.push(raw);
                continue;
            }
            if (/^[A-Z]:\\/i.test(line)) continue;
            if (box === '框2' && !/^Body\b/i.test(line) && !(body && isLongitudeRow(line))) {
                throw new Error(`框2仅接受独立分盘经度表，发现其他内容：${line}`);
            }

            if (/^Body\b/i.test(line)) {
                finishSupplement();
                body = {header: line, lines: []};
                blocks.push(body);
                continue;
            }
            if (ASCII_CHART_LINE.test(line)) {
                // 跳过网格本身。网格之前的表可在后续遇到同结构数据时继续。
                body = null;
                continue;
            }
            if (DASA_BOUNDARY.test(line)) {
                finishSupplement();
                body = null;
                continue;
            }

            const type = supplementType(line);
            if (type) {
                finishSupplement();
                body = null;
                const enabledByDefault = ['charaKaraka', 'ashtakavarga', 'vimsopaka'].includes(type);
                supplement = {
                    type, raw: [raw],
                    keep: type !== 'removed' && (enabledByDefault ? filters?.[type] !== false : filters?.[type] === true)
                };
                continue;
            }
            if (supplement) {
                const row = !line.endsWith(':') && SUPPLEMENT_ROWS[supplement.type]?.test(line);
                const columnHeader = supplement.type === 'ashtakavarga' && /^(?:Ar|Ta|Ge|Cn|Le|Vi|Li|Sc|Sg|Cp|Aq|Pi)\s+(?:Ar|Ta|Ge|Cn|Le|Vi|Li|Sc|Sg|Cp|Aq|Pi)\b/.test(line);
                if (row || columnHeader) {
                    supplement.raw.push(raw);
                    continue;
                }
                finishSupplement();
            }
            if (body) {
                if (!isLongitudeRow(line)) throw new Error(`${box} 分盘经度行无法识别：${line}`);
                body.lines.push(line);
            }
        }
        finishSupplement();
        return blocks;
    },

    detectDivisionalType: function(headerText) {
        const match = headerText.match(/^Body\s+Longitude\s*\(in\s+D-(\d+)(?:\s+\([^()]+\))?\s*\)(?=\s|$)/i);
        if (match) return 'D' + Number(match[1]);
        if (/^Body\s+Longitude\s+Nakshatra\s+Pada\s+Rasi\s+Navamsa(?:\s|$)/i.test(headerText)) return 'D1';
        return null;
    },

    filterBodyList: function(lines, filters) {
        const userSelectableMap = {
            // 基础星体
            outer: ['Uranus', 'Neptune', 'Pluto'],
            // 辅助 Lagna（常用 + 其他打包）
            sree: ['Sree Lagna'],
            varnada: ['Varnada Lagna'],
            bhrigu: ['Bhrigu Bindu'],
            otherLagna: ['Bhava Lagna', 'Hora Lagna', 'Ghati Lagna', 'Vighati Lagna', 'Pranapada Lagna', 'Indu Lagna'],
            // Arudha
            al: ['AL'],
            ul: ['UL'],
            a2: ['A2'],
            a3: ['A3'],
            a4: ['A4'],
            a5: ['A5'],
            a6: ['A6'],
            a7: ['A7'],
            a8: ['A8'],
            a9: ['A9'],
            a10: ['A10'],
            a11: ['A11'],
            // 高阶 Pada
            varnadas: ['V2', 'V3', 'V4', 'V5', 'V6', 'V7', 'V8', 'V9', 'V10', 'V11', 'V12'],
            kunda: ['Kunda'],
            // 虚星
            maandi: ['Maandi'],
            gulika: ['Gulika'],
            otherUpagraha: ['Dhooma', 'Vyatipata', 'Parivesha', 'Indra Chapa', 'Upaketu', 'Kaala', 'Mrityu', 'Artha Prahara', 'Yama Ghantaka'],
            // Sphuta
            //sphutaPrasna: ['Prasna Marga Sphuta'],
            sphutaYoga: ['Yoga Sphuta', 'Avayoga Sphuta'],
            otherSphuta: ['Prana Sphuta', 'Deha Sphuta', 'Mrityu Sphuta', 'Sookshma TriSphuta', 'Tithi Sphuta', 'Rahu Tithi Sphuta', 'Kshetra Sphuta', 'Beeja Sphuta', 'TriSphuta', 'ChatusSphuta', 'PanchaSphuta']
        };

        const categoryByName = new Map(Object.entries(userSelectableMap).flatMap(([key, names]) =>
            names.map(name => [name, key])));
        return lines.filter(line => {
            const name = bodyName(line);
            if (REQUIRED_BODIES.includes(name)) return true;
            const category = categoryByName.get(name);
            if (category) return Boolean(filters[category]);
            // 未列入可选分类的 Sphuta（如 Prasna Marga Sphuta）维持原默认排除。
            return !/Sphuta/i.test(name);
        });
    },

    parseDashaBlocks: function(text) {
        const blocks = text.split(/(?=Vimsottari Dasa:)/i).filter(s => s.trim().length > 0);
        const result = { mdMap: {} };
        for (const block of blocks) {
            const lines = block.split('\n');
            let currentMD = null;
            let currentAD = null;
            let inMaha = false;
            let inAntar = false;
            let inPraty = false;

            for (const line of lines) {
                const trimmed = line.trim();
                if (!trimmed) continue;

                if (/Maha Dasas:/i.test(trimmed)) {
                    inMaha = true;
                    inAntar = false;
                    inPraty = false;
                    continue;
                }
                if (/Antardasas in this MD:/i.test(trimmed)) {
                    inAntar = true;
                    inMaha = false;
                    inPraty = false;
                    continue;
                }
                if (/Pratyantardasas in this AD:/i.test(trimmed)) {
                    inPraty = true;
                    inAntar = false;
                    inMaha = false;
                    continue;
                }

                if (!inMaha && !inAntar && !inPraty) {
                    let mdMatch = trimmed.match(/^([A-Za-z]+)\s+MD:\s+([\d-]+)\s+\(.*?\)\s*-\s*([\d-]+)\s+\(.*?\)/);
                    if (mdMatch) {
                        const name = mdMatch[1];
                        const start = mdMatch[2];
                        const end = mdMatch[3];
                        if (!result.mdMap[name]) {
                            result.mdMap[name] = { start, end, adMap: {} };
                        }
                        currentMD = name;
                        currentAD = null;
                        inMaha = false;
                        inAntar = false;
                        inPraty = false;
                        continue;
                    }
                    let adMatch = trimmed.match(/^([A-Za-z]+)\s+AD:\s+([\d-]+)\s+\(.*?\)\s*-\s*([\d-]+)\s+\(.*?\)/);
                    if (adMatch && currentMD) {
                        const name = adMatch[1];
                        const start = adMatch[2];
                        const end = adMatch[3];
                        if (!result.mdMap[currentMD].adMap[name]) {
                            result.mdMap[currentMD].adMap[name] = { start, end, pdList: [] };
                        }
                        currentAD = name;
                        inAntar = false;
                        continue;
                    }
                }

                if (inMaha) {
                    const match = trimmed.match(/^([A-Za-z]+):\s+([\d-]+)\s+\(.*?\)\s*-\s*([\d-]+)\s+\(.*?\)/);
                    if (match) {
                        const name = match[1];
                        const start = match[2];
                        const end = match[3];
                        if (!result.mdMap[name]) {
                            result.mdMap[name] = { start, end, adMap: {} };
                        }
                        continue;
                    }
                }

                if (inAntar) {
                    const match = trimmed.match(/^([A-Za-z]+):\s+([\d-]+)\s+\(.*?\)\s*-\s*([\d-]+)\s+\(.*?\)/);
                    if (match && currentMD) {
                        const name = match[1];
                        const start = match[2];
                        const end = match[3];
                        if (!result.mdMap[currentMD].adMap[name]) {
                            result.mdMap[currentMD].adMap[name] = { start, end, pdList: [] };
                        }
                        currentAD = name;
                        continue;
                    }
                }

                if (inPraty) {
                    const match = trimmed.match(/^([A-Za-z]+):\s+([\d-]+)\s+\(.*?\)\s*-\s*([\d-]+)\s+\(.*?\)/);
                    if (match && currentAD && currentMD) {
                        const name = match[1];
                        const start = match[2];
                        const end = match[3];
                        result.mdMap[currentMD].adMap[currentAD].pdList.push({ name, start, end });
                        continue;
                    }
                }
            }
        }
        return result;
    },

    mergeDashaTrees: function(trees) {
        const merged = { mdMap: {} };
        for (const tree of trees) {
            for (const [mdName, mdData] of Object.entries(tree.mdMap)) {
                if (!merged.mdMap[mdName]) {
                    merged.mdMap[mdName] = { start: mdData.start, end: mdData.end, adMap: {} };
                }
                for (const [adName, adData] of Object.entries(mdData.adMap)) {
                    if (!merged.mdMap[mdName].adMap[adName]) {
                        merged.mdMap[mdName].adMap[adName] = { start: adData.start, end: adData.end, pdList: [] };
                    }
                    for (const pd of adData.pdList) {
                        const exists = merged.mdMap[mdName].adMap[adName].pdList.some(
                            p => p.name === pd.name && p.start === pd.start && p.end === pd.end
                        );
                        if (!exists) {
                            merged.mdMap[mdName].adMap[adName].pdList.push(pd);
                        }
                    }
                }
            }
        }
        return merged;
    },

    serializeDashaTree: function(tree, filters) {
        const lines = [];
        const showAD = filters.ad;
        const showPD = filters.pratyantardasa;

        // 按 MD 开始时间排序，而不是按字母
        const mdNames = Object.keys(tree.mdMap).sort((a, b) => {
            const dateA = new Date(tree.mdMap[a].start);
            const dateB = new Date(tree.mdMap[b].start);
            return dateA - dateB;
        });

        for (const mdName of mdNames) {
            const md = tree.mdMap[mdName];
            lines.push(`${mdName} MD: ${md.start} ~ ${md.end}`);
            if (showAD) {
                // AD 和 PD 也按时间排序
                const adNames = Object.keys(md.adMap).sort((a, b) => {
                    const dateA = new Date(md.adMap[a].start);
                    const dateB = new Date(md.adMap[b].start);
                    return dateA - dateB;
                });
                for (const adName of adNames) {
                    const ad = md.adMap[adName];
                    lines.push(`  ${adName} AD: ${ad.start} ~ ${ad.end}`);
                    if (showPD && ad.pdList.length > 0) {
                        const pdSorted = ad.pdList.sort((a, b) => {
                            const dateA = new Date(a.start);
                            const dateB = new Date(b.start);
                            return dateA - dateB;
                        });
                        for (const pd of pdSorted) {
                            lines.push(`    ${pd.name}: ${pd.start} ~ ${pd.end}`);
                        }
                    }
                }
            }
        }
        return lines.join('\n');
    },

    extractDashaFromFull: function(text) {
        const lines = text.split('\n');
        let dashaLines = [];
        let inDasha = false;
        for (const line of lines) {
            if (VIMSOTTARI_HEADER.test(line.trim())) {
                inDasha = true;
            }
            if (inDasha) {
                if (/Moola Dasa|Ashtottari Dasa|Kalachakra Dasa|Narayana Dasa|Sudasa/i.test(line)) break;
                dashaLines.push(line);
            }
        }
        return dashaLines.join('\n');
    },

    parseTransitData: function(text, strict = false) {
        const lines = text.split('\n');
        const result = {};

        const planetMap = {
            'Sun': '太阳',
            'Moon': '月亮',
            'Mars': '火星',
            'Mercury': '水星',
            'Jupiter': '木星',
            'Venus': '金星',
            'Saturn': '土星',
            'Rahu': 'Rahu',
            'Ketu': 'Ketu'
        };

        let columns = null;
        const fail = message => {
            if (strict) throw new Error('框4' + message);
        };
        for (const line of lines) {
            const raw = line.trimEnd();
            const trimmed = raw.trim();
            if (!trimmed || /^-+$/.test(trimmed) || /^Reference:/i.test(trimmed)) continue;

            if (/^Planet\b/i.test(trimmed)) {
                if (/^Planet\s+Tara\s+Murthi\s+House\s+Under vedha from\s+Causing vedha to$/i.test(trimmed)) {
                    columns = {
                        planetEnd: raw.search(/\bTara\b/i),
                        houseStart: raw.search(/\bHouse\b/i),
                        houseEnd: raw.search(/\bUnder vedha from\b/i)
                    };
                } else {
                    columns = null;
                    fail(`无法识别行运表头：${trimmed}`);
                }
                continue;
            }

            if (!columns) {
                fail('行运文本无法识别，请保留含 Planet 和 House 的原始表头');
                continue;
            }
            const planet = raw.slice(0, columns.planetEnd).trim();
            const displayName = Object.hasOwn(planetMap, planet) ? planetMap[planet] : null;
            if (!displayName) {
                fail(`行运记录的 Planet 列无法识别：${trimmed}`);
                continue;
            }
            const houseCell = raw.slice(columns.houseStart, columns.houseEnd).trimEnd();
            const house = houseCell.match(/^(1st|2nd|3rd|[4-9]th|1[0-2]th)(?:\s+(\(Good\)))?$/i);
            if (!house) {
                fail(`行运记录的 House 列须为第1至12宫：${planet}（${houseCell.trim() || '空'}）`);
                continue;
            }
            result[displayName] = {house: house[1].slice(0, -2), good: Boolean(house[2])};
        }

        return result;
    },

    parseChartInputs: function(fullText, divText, filters) {
        const charts = [];
        const supplements = [];
        const counts = new Map();

        for (const [source, box, text] of [['full', '框1', fullText], ['divisional', '框2', divText]]) {
            if (!text) continue;
            const blocks = this.extractBodyLongitudeBlocks(text, filters, box);
            const tables = blocks.filter(block => block.header !== '=== 补充数据 ===');
            if (!tables.length) throw new Error(`${box} 未识别到分盘经度表，请检查输入框和源文本`);

            for (const {header, lines} of tables) {
                const type = this.detectDivisionalType(header);
                if (!type) throw new Error(`${box} 无法识别分盘表头：${header}`);
                const number = Number(type.slice(1));
                if (!Number.isSafeInteger(number) || number < 1) {
                    throw new Error(`${box} 暂不支持分盘 ${type}：${header}`);
                }
                counts.set(type, (counts.get(type) || 0) + 1);
                charts.push({type, lines, source, box});
            }
            if (source === 'full') {
                supplements.push(...blocks.filter(block => block.header === '=== 补充数据 ==='));
            }
        }

        const conflicts = [...counts].filter(([, count]) => count > 1);
        if (conflicts.length) {
            const details = conflicts.map(([type, count]) => `${type}（${count} 份）`).join('、');
            throw new Error(`框1/框2 分盘重复：${details}。请删除重复分盘后重试`);
        }
        if (fullText && !charts.some(chart => chart.source === 'full' && chart.type === 'D1')) {
            throw new Error('框1需要完整全盘或 D1 经度表，其他独立分盘请粘贴到框2');
        }
        for (const chart of charts) {
            const {lines, box, type} = chart;
            requireBodies(lines, box, type);
            chart.lines = this.filterBodyList(lines, filters);
            requireBodies(chart.lines, box, type);
        }
        const order = type => {
            const index = DIVISION_ORDER.indexOf(type);
            return index < 0 ? DIVISION_ORDER.length : index;
        };
        charts.sort((a, b) => order(a.type) - order(b.type));
        return {charts, supplements};
    },

    buildOutput: function({full, divisional, dasha, transit}, filters, keepFullBirth, only = null, gender = 'unspecified') {
        const include = type => !only || only === type;
        if (!(only ? {full, divisional, dasha, transit}[only] : full || divisional || dasha || transit)) {
            throw new Error(only ? '当前输入框为空，请粘贴源文本' : '请至少粘贴一个输入框的内容');
        }
        const outputSections = [];
        const warnings = [];

        if (include('full') || include('divisional')) {
            // 单段查看也检查两框之间的重复，只输出用户当前选择的一段。
            const {charts, supplements} = this.parseChartInputs(full, divisional, filters);
            const birthInfo = include('full') ? this.extractBirthInfo(full, keepFullBirth, gender) : '';
            if (birthInfo) outputSections.push('【出生基础信息】', birthInfo);
            else if (!only) outputSections.push('【出生基础信息】',
                '⚠️ 未检测到出生信息。请粘贴“完整全盘计算文本”（框1）以补充。');

            for (const chart of charts) {
                if (include(chart.source)) {
                    outputSections.push(`=== ${chart.type} 分盘 ===`, chart.lines.join('\n'));
                }
            }
            if (include('full') && supplements.length) {
                outputSections.push('=== 补充数据 ===', supplements.map(block => block.text).join('\n\n'));
                warnings.push(...supplements.map(block => block.warning).filter(Boolean));
            }
        }

        if (include('dasha') || only === 'full') {
            const detailed = include('dasha') ? dasha : '';
            const source = detailed || (full && this.extractDashaFromFull(full));
            if (detailed) {
                const invalidLine = detailed.split('\n').map(line => line.trim()).find(line => line &&
                    !VIMSOTTARI_HEADER.test(line) &&
                    !/^(?:Maha Dasas|Antardasas in this MD|Pratyantardasas in this AD):$/i.test(line) &&
                    !/^[A-Za-z]+(?:\s+(?:MD|AD))?:\s+[\d-]+\s+\([^)]*\)\s*-\s*[\d-]+\s+\([^)]*\)$/.test(line));
                if (invalidLine) throw new Error(`框3大运文本无法识别：${invalidLine}`);
            }
            if (source) {
                const tree = this.parseDashaBlocks(source);
                const dashaStr = this.serializeDashaTree(this.mergeDashaTrees([tree]), filters);
                if (dashaStr) {
                    outputSections.push('=== Vimsottari 大运 ⭐ ===', dashaStr);
                } else if (detailed) {
                    throw new Error('框3未识别到有效的 Vimsottari 大运，请检查独立大运文本');
                } else {
                    warnings.push('框1的内置大运目前无法解析，请在框3粘贴详细大运');
                }
            }
        }

        if (include('transit') && transit) {
            const transitData = this.parseTransitData(transit, true);
            if (!Object.keys(transitData).length) {
                throw new Error('框4未识别到有效的 Transit 数据，请检查行运表格');
            }
            outputSections.push('=== 当前过运 (Gochara) ===');
            for (const [planet, data] of Object.entries(transitData)) {
                const goodTag = data.good ? ' (吉)' : '';
                outputSections.push(`${planet}: 第${data.house}宫${goodTag}`);
            }
        }

        return {text: outputSections.join('\n\n'), warning: warnings.join('；')};
    },

    mergeAll: function(full, divisional, dasha, transit, filters, keepFullBirth) {
        return this.buildOutput({
            full: full.trim(), divisional: divisional.trim(), dasha: dasha.trim(), transit: transit.trim()
        }, filters, keepFullBirth).text;
    }
};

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

function requireBodies(lines, box, type) {
    const names = new Set(lines.filter(isLongitudeRow).map(line =>
        line.split(LONGITUDE_POSITION, 1)[0].replace(/\s*-\s*[A-Za-z]+$/, '').replace(/\s+\(R\)$/i, '')));
    const missing = REQUIRED_BODIES.filter(name => !names.has(name));
    if (missing.length) throw new Error(`${box} ${type} 缺少必需星体：${missing.join('、')}`);
}

window.JhoraParser = {
    extractBirthInfo: function(text, keepFull) {
        console.log('🔍 extractBirthInfo 收到 keepFull:', keepFull);
        const lines = text.split('\n');
        let birthLines = [];
        let i = 0;

        // 核心白名单
        const keepPrefixes = [
            'Natal Chart',
            'Gender:',
            'Date:',
            'Time:',
            'Time Zone:',
            'Nakshatra:',
            'Ayanamsa:'
        ];

        // 如果 keepFull 为 true，额外保留这些
        const fullPrefixes = [
            'Lunar Yr-Mo:',
            'Tithi:',
            'Vedic Weekday:',
            'Yoga:',
            'Karana:',
            'Hora Lord:',
            'Sunrise:',
            'Sunset:',
            'Sidereal Time:'
        ];

        while (i < lines.length) {
            const trimmed = lines[i].trim();
            if (!trimmed) { i++; continue; }

            if (/^[A-Z]:\\/.test(trimmed)) { i++; continue; }
            if (/^E:\\/.test(trimmed)) { i++; continue; }
            if (/^C:\\/.test(trimmed)) { i++; continue; }

            if (/^Body\s+Longitude/.test(trimmed)) break;
            if (/Chara karaka|Ashtakavarga/i.test(trimmed)) break;
            if (/^\+-+/.test(trimmed)) break;

            // Place: 行特殊处理
            if (trimmed.startsWith('Place:')) {
                const coords = trimmed.replace(/^Place:\s*/, '').trim();
                let city = '';
                if (i + 1 < lines.length) {
                    const nextLine = lines[i + 1].trim();
                    if (nextLine && !/^[A-Za-z]+:/.test(nextLine)) {
                        city = nextLine;
                        i++;
                    }
                }
                const merged = city ? `Place: ${coords} (${city})` : `Place: ${coords}`;
                birthLines.push(merged);
                i++;
                continue;
            }

            // 检查核心白名单
            const shouldKeep = keepPrefixes.some(p => trimmed.startsWith(p));
            if (shouldKeep) {
                birthLines.push(trimmed);
                i++;
                continue;
            }

            // 如果勾选了“保留完整出生信息”，检查扩展白名单
            if (keepFull) {
                const shouldKeepFull = fullPrefixes.some(p => trimmed.startsWith(p));
                if (shouldKeepFull) {
                    birthLines.push(trimmed);
                }
            }

            i++;
        }

        return birthLines.join('\n').trim();
    },

extractBodyLongitudeBlocks: function(text, filters, box = '分盘') {
    const lines = text.split('\n');
    const blocks = [];
    let currentBlock = [];
    let header = '';
    let inBodyList = false;
    let inSupplementary = false;
    let supplementaryLines = [];
    let currentSupplementType = '';
    let prevSupplementType = '';

    function finishBodyList() {
        if (inBodyList) blocks.push({ header, lines: currentBlock });
        currentBlock = [];
        inBodyList = false;
    }

    const f = filters || { 
        charaKaraka: true, 
        ashtakavarga: true, 
        vimsopaka: true,
        shadbala: false, 
        vaiseshikamsa: false 
    };

    function getSupplementType(line) {
        if (/^Chara karaka/i.test(line)) return 'charaKaraka';
        if (/Ashtakavarga/i.test(line)) return 'ashtakavarga';
        if (/Vimsopaka/i.test(line)) return 'vimsopaka';
        if (/Shadbala/i.test(line)) return 'shadbala';
        if (/Vaiseshikamsa/i.test(line)) return 'vaiseshikamsa';
        if (/Sodhya Pinda|Rasi Pinda|Graha Pinda|Planet\s+Age|Planet\s+Activity/i.test(line)) return 'removed';
        return 'other';
    }

    function shouldKeepSupplement(type) {
        if (type === 'charaKaraka') return f.charaKaraka !== false;
        if (type === 'ashtakavarga') return f.ashtakavarga !== false;
        if (type === 'vimsopaka') return f.vimsopaka !== false;
        if (type === 'shadbala') return f.shadbala === true;
        if (type === 'vaiseshikamsa') return f.vaiseshikamsa === true;
        if (type === 'removed') return false;
        return false;
    }

    for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed) continue;

        if (/^[A-Z]:\\/.test(trimmed)) continue;
        if (/^E:\\/.test(trimmed)) continue;
        if (/^C:\\/.test(trimmed)) continue;

        if (box === '框2' && !/^Body\b/i.test(trimmed) && !(inBodyList && isLongitudeRow(trimmed))) {
            throw new Error(`框2仅接受独立分盘经度表，发现其他内容：${trimmed}`);
        }

        if (/^\+-+/.test(trimmed)) {
            finishBodyList();
            if (inSupplementary && supplementaryLines.length > 0) {
                blocks.push({ header: '=== 补充数据 ===', lines: supplementaryLines });
                supplementaryLines = [];
                inSupplementary = false;
                currentSupplementType = '';
                prevSupplementType = '';
            }
            continue;
        }

        if (VIMSOTTARI_HEADER.test(trimmed) || /^(?:Moola Dasa|Ashtottari Dasa|Kalachakra Dasa|Narayana Dasa|Sudasa)/i.test(trimmed)) {
            finishBodyList();
            if (supplementaryLines.length > 0) {
                blocks.push({ header: '=== 补充数据 ===', lines: supplementaryLines });
                supplementaryLines = [];
            }
            inSupplementary = false;
            currentSupplementType = '';
            prevSupplementType = '';
            continue;
        }

        const isSupplementary = /Ashtakavarga|Shadbala|Vaiseshikamsa|Vimsopaka|Chara karaka|Shodasa Varga|Sapta Varga|Shad Varga|Planet\s+Activity|Planet\s+Age|Sodhya Pinda|Rasi Pinda|Graha Pinda/i.test(trimmed);

        if (/^Body\b/i.test(trimmed)) {
            finishBodyList();
            if (supplementaryLines.length) {
                blocks.push({ header: '=== 补充数据 ===', lines: supplementaryLines });
                supplementaryLines = [];
            }
            header = trimmed;
            inBodyList = true;
            inSupplementary = false;
            currentSupplementType = '';
            prevSupplementType = '';
            continue;
        }

        if (isSupplementary && inBodyList) {
            finishBodyList();
            inSupplementary = true;
            const type = getSupplementType(trimmed);
            if (type === 'removed' || !shouldKeepSupplement(type)) {
                currentSupplementType = 'skipped';
                continue;
            }
            currentSupplementType = type;
            prevSupplementType = type;
            supplementaryLines.push(trimmed);
            continue;
        }

        if (inSupplementary) {
            if (trimmed === '') {
                if (supplementaryLines.length > 0) {
                    blocks.push({ header: '=== 补充数据 ===', lines: supplementaryLines });
                    supplementaryLines = [];
                }
                inSupplementary = false;
                currentSupplementType = '';
                prevSupplementType = '';
                continue;
            }

            // 检测新的数据块标题
            const newType = getSupplementType(trimmed);
            if (newType !== 'other' && newType !== 'skipped' && newType !== currentSupplementType) {
                if (supplementaryLines.length > 0) {
                    blocks.push({ header: '=== 补充数据 ===', lines: supplementaryLines });
                    supplementaryLines = [];
                }
                currentSupplementType = newType;
                prevSupplementType = newType;
                if (newType === 'removed' || !shouldKeepSupplement(newType)) {
                    currentSupplementType = 'skipped';
                    continue;
                }
                supplementaryLines.push(trimmed);
                continue;
            }

            // 如果当前块是被丢弃的类型，跳过所有行
            if (currentSupplementType === 'skipped') {
                continue;
            }

            supplementaryLines.push(trimmed);
            continue;
        }

        if (inBodyList) {
            if (!isLongitudeRow(trimmed)) {
                throw new Error(`${box} 分盘经度行无法识别：${trimmed}`);
            }
            currentBlock.push(trimmed);
        }
    }

    finishBodyList();
    if (supplementaryLines.length > 0) {
        blocks.push({ header: '=== 补充数据 ===', lines: supplementaryLines });
    }

    return blocks;
},

    detectDivisionalType: function(headerText) {
        const match = headerText.match(/^Body\s+Longitude\s*\(in\s+D-(\d+)(?:\s+\([^()]+\))?\s*\)(?=\s|$)/i);
        if (match) return 'D' + Number(match[1]);
        if (/^Body\s+Longitude\s+Nakshatra\s+Pada\s+Rasi\s+Navamsa(?:\s|$)/i.test(headerText)) return 'D1';
        return null;
    },

    filterBodyList: function(lines, filters) {
        const keep = [];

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

        for (const line of lines) {
            const trimmed = line.trim();
            const firstWord = trimmed.match(/^([^\s\-]+)/)?.[1] || '';

            // 1. 强制保留
            if (REQUIRED_BODIES.includes(firstWord)) {
                keep.push(line);
                continue;
            }

            // 2. 检查用户是否勾选了某个选项
            let userSelected = false;
            for (const [key, keywords] of Object.entries(userSelectableMap)) {
                if (filters[key]) {
                    const matched = keywords.some(kw => {
                        if (key === 'al') {
                            // AL 精确匹配
                            return trimmed === kw || trimmed.startsWith(kw + ' ');
                        }
                        if (key === 'ul') {
                            return trimmed === kw || trimmed.startsWith(kw + ' ');
                        }
                        return trimmed.includes(kw);
                    });
                    if (matched) {
                        keep.push(line);
                        userSelected = true;
                        break;
                    }
                }
            }
            if (userSelected) continue;

            if (trimmed.includes('Rahu Tithi Sphuta')) {
                continue;
            }

            // 3. 默认排除（excludeKeywords）
            const excludeKeywords = [
                'Sphuta', 'Tithi', 'Yoga', 'Avayoga',
                'Bhava', 'Hora', 'Ghati', 'Vighati', 'Varnada',
                'Sree', 'Pranapada', 'Indu', 'Bhrigu',
                'Dhooma', 'Vyatipata', 'Parivesha', 'Indra Chapa',
                'Upaketu', 'Kaala', 'Mrityu', 'Artha Prahara',
                'Yama Ghantaka', 'AL', 'A2', 'A3', 'A4', 'A5',
                'A6', 'A7', 'A8', 'A9', 'A10', 'A11', 'UL',
                'V2', 'V3', 'V4', 'V5', 'V6', 'V7', 'V8',
                'V9', 'V10', 'V11', 'V12', 'Kunda',
                'Uranus', 'Neptune', 'Pluto',
                'Maandi', 'Gulika'
            ];

            const hasExcludeKeyword = excludeKeywords.some(kw => trimmed.includes(kw));
            if (!hasExcludeKeyword) {
                keep.push(line);
            }
        }

        return keep;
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

        const houseMap = {
            '1st': '1', '2nd': '2', '3rd': '3', '4th': '4', '5th': '5',
            '6th': '6', '7th': '7', '8th': '8', '9th': '9',
            '10th': '10', '11th': '11', '12th': '12'
        };

        for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed) continue;
            if (/Planet\s+Tara/i.test(trimmed)) continue;
            if (/^-+/.test(trimmed) || /^Reference:/i.test(trimmed)) continue;

            let match = trimmed.match(/^(Sun|Moon|Mars|Mercury|Jupiter|Venus|Saturn|Rahu|Ketu)\s+/i);
            if (!match) {
                if (strict) throw new Error(`框4行运文本无法识别：${trimmed}`);
                continue;
            }

            const engName = match[1];
            const cnName = planetMap[engName] || engName;

            let houseMatch = trimmed.match(/\b(1st|2nd|3rd|4th|5th|6th|7th|8th|9th|10th|11th|12th)\b/);
            if (!houseMatch) {
                houseMatch = trimmed.match(/\b(\d+)(?:st|nd|rd|th)\s*(?:\(Good\))?/);
            }
            if (!houseMatch) {
                if (strict) throw new Error(`框4行运记录缺少宫位：${trimmed}`);
                continue;
            }

            let houseNum = houseMap[houseMatch[1]] || houseMatch[1];
            const isGood = /\(Good\)/i.test(trimmed);

            result[cnName] = {
                house: houseNum,
                good: isGood
            };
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
                supplements.push(...blocks.filter(block => block.header === '=== 补充数据 ===')
                    .map(block => block.lines.join('\n')));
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

    buildOutput: function({full, divisional, dasha, transit}, filters, keepFullBirth, only = null) {
        const include = type => !only || only === type;
        if (!(only ? {full, divisional, dasha, transit}[only] : full || divisional || dasha || transit)) {
            throw new Error(only ? '当前输入框为空，请粘贴源文本' : '请至少粘贴一个输入框的内容');
        }
        const outputSections = [];
        let warning = '';

        if (include('full') || include('divisional')) {
            // 单段查看也检查两框之间的重复，只输出用户当前选择的一段。
            const {charts, supplements} = this.parseChartInputs(full, divisional, filters);
            const birthInfo = include('full') && full ? this.extractBirthInfo(full, keepFullBirth) : '';
            if (birthInfo) outputSections.push('【出生基础信息】', birthInfo);
            else if (!only) outputSections.push('【出生基础信息】',
                '⚠️ 未检测到出生信息。请粘贴“完整全盘计算文本”（框1）以补充。');

            for (const chart of charts) {
                if (include(chart.source)) {
                    outputSections.push(`=== ${chart.type} 分盘 ===`, chart.lines.join('\n'));
                }
            }
            if (include('full') && supplements.length) {
                outputSections.push('=== 补充数据 ===', supplements.join('\n\n'));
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
                    warning = '框1的内置大运目前无法解析，请在框3粘贴详细大运';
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

        return {text: outputSections.join('\n\n'), warning};
    },

    mergeAll: function(full, divisional, dasha, transit, filters, keepFullBirth) {
        return this.buildOutput({
            full: full.trim(), divisional: divisional.trim(), dasha: dasha.trim(), transit: transit.trim()
        }, filters, keepFullBirth).text;
    }
};

# R0-D 回归基线

基线提交 `021b01e05871d7cd6f61f4fa95dc42c80eb13244`，Chromium `156.0.8078.79`。18 份样本通过 R0-B SHA-256 清单验证。

执行命令 `python tests/run.py --report tests/BASELINE.md`。

| 状态 | 数量 |
|---|---:|
| PASS | 32 |
| FAIL | 42 |
| BLOCKED | 1 |
| NOT IMPLEMENTED | 4 |
| NOT COVERED | 5 |

## 测试明细

| 编号 | 关联 | 样本或衍生说明 | 操作 | 预期 | 实际证据 | 状态 |
|---|---|---|---|---|---|---|
| FULL-gpt-4o | C01 C03 C05 | gpt-4o/full-chart.txt | 框1合并 | 出生日期正确；仅有 D1；保留十个必需点及 Chara、Ashtakavarga、Vimsopaka；排除 ASCII 图 | {"birth": true, "charts": ["D1"], "absent": [], "missingSupplements": [], "ascii": false} | PASS |
| COMPACT-gpt-4o | C02 C05 | gpt-4o/full-chart.txt 792–821 行 | 仅框1合并，框3为空 | 输出 Vimsottari，含原始首周期日期，排除其他 Dasa 体系 | {"hasVimsottari": false, "hasStart": false} | FAIL |
| D1-gpt-4o | C03 C05 C08 | gpt-4o/d1.txt | 框1合并独立 D1 | 识别唯一 D1，保留 Lagna 与九大星，不补造出生字段 | {"charts": ["D1"], "absent": [], "invented": false} | PASS |
| DIV-gpt-4o-D7 | C03 C05 C08 | gpt-4o/d7.txt | 解析器读取原始 Longitude 表头及行 | 分盘类型精确匹配且缺失必需点数为 0 | {"charts": ["D7"], "absent": []} | PASS |
| DIV-gpt-4o-D9 | C03 C05 C08 | gpt-4o/d9.txt | 解析器读取原始 Longitude 表头及行 | 分盘类型精确匹配且缺失必需点数为 0 | {"charts": ["D9"], "absent": []} | PASS |
| DIV-gpt-4o-D10 | C03 C05 C08 | gpt-4o/d10.txt | 解析器读取原始 Longitude 表头及行 | 分盘类型精确匹配且缺失必需点数为 0 | {"charts": ["D10"], "absent": []} | PASS |
| DIV-gpt-4o-D60 | C03 C05 C08 | gpt-4o/d60.txt | 解析器读取原始 Longitude 表头及行 | 分盘类型精确匹配且缺失必需点数为 0 | {"charts": ["D60"], "absent": []} | PASS |
| TRANSIT-gpt-4o | C05 P2-03 | gpt-4o/transit.txt 3–11 行 | 解析器读取九个行星及对应 House 标记 | House 与原文一致；Tara 的 Good friend 不影响 House | {"count": 9, "mismatches": []} | PASS |
| FULL-gpt-5 | C01 C03 C05 | gpt-5/full-chart.txt | 框1合并 | 出生日期正确；仅有 D1；保留十个必需点及 Chara、Ashtakavarga、Vimsopaka；排除 ASCII 图 | {"birth": true, "charts": ["D1"], "absent": [], "missingSupplements": [], "ascii": false} | PASS |
| COMPACT-gpt-5 | C02 C05 | gpt-5/full-chart.txt 792–821 行 | 仅框1合并，框3为空 | 输出 Vimsottari，含原始首周期日期，排除其他 Dasa 体系 | {"hasVimsottari": false, "hasStart": false} | FAIL |
| D1-gpt-5 | C03 C05 C08 | gpt-5/d1.txt | 框1合并独立 D1 | 识别唯一 D1，保留 Lagna 与九大星，不补造出生字段 | {"charts": ["D1"], "absent": [], "invented": false} | PASS |
| DIV-gpt-5-D9 | C03 C05 C08 | gpt-5/d9.txt | 解析器读取原始 Longitude 表头及行 | 分盘类型精确匹配且缺失必需点数为 0 | {"charts": ["D9"], "absent": []} | PASS |
| DIV-gpt-5-D10 | C03 C05 C08 | gpt-5/d10.txt | 解析器读取原始 Longitude 表头及行 | 分盘类型精确匹配且缺失必需点数为 0 | {"charts": ["D10"], "absent": []} | PASS |
| TRANSIT-gpt-5 | C05 P2-03 | gpt-5/transit.txt 3–11 行 | 解析器读取九个行星及对应 House 标记 | House 与原文一致；Tara 的 Good friend 不影响 House | {"count": 9, "mismatches": []} | PASS |
| NAMES | C03 P1-06 | gpt-5/d1.txt 7、10、48–70 行 | 框1合并，确认启用所有 Arudha 和 Varnadas | 保留逆行与 Karaka 标记以及 AL、UL、A2–A11、V2–V12 | {"marks": true, "missing": []} | PASS |
| ZERO | C06 | gpt-4o/d10.txt 48 行 | 框2导入 D10，分别启用和关闭 AL | 开启保留原始 AL 零度位置，关闭按正常选项删除 | {"preserved": true, "disabledRemoved": true} | PASS |
| SUP-EMPTY | C07 P1-01 | gpt-4o/full-chart.txt 146–156 行 | 框1专业模式合并；检查 Vaiseshikamsas | 保留表头、三列；Sun 两列为空，Mercury 中间列为空、末列为 2-Bhedaka | {"header": " Dasa Varga (10) Shodasa Varga (16)", "sun": ["Sun"], "merc": ["Mercury                        2-Bhedaka"]} | NOT IMPLEMENTED |
| SUP-BOUNDARY | C07 P1-01 | GPT-4o 全盘 Chara、Ashtakavarga 至 Planet Activity | 框1专业合并，检查补充区块尾界 | 保留选中表格，排除 Pinda、Planet Age/Activity 和 ASCII 盘 | {"valid": true, "leaked": false} | PASS |
| SUP-ASCII-SWITCH | C07 P1-01 | GPT-4o 全盘在 Vimsopaka 前插入同文件第一张 ASCII 盘 | 框1专业合并 | 边界之后的 Vimsopaka 仍被识别，ASCII 盘仍被排除 | {"kept": true, "ascii": false} | PASS |
| SUP-ASCII-ACTIVE | C07 P1-01 | GPT-4o 全盘在已开启的 Ashtakavarga 表头后插入同文件第一张 ASCII 盘 | 框1专业合并 | 边界之后的 Vimsopaka 仍被识别，ASCII 盘仍被排除 | {"kept": false, "ascii": false} | FAIL |
| SUP-ENTRY | P1-05 C03 | GPT-4o 全盘前 193 行放框1 | 专业模式直接合并，再单段清洗并合并 | 两条路径均保留已选 Shadbala | {"direct": true, "after": false} | FAIL |
| MD-gpt-4o | C02 C09 | gpt-4o/dasha-md.txt | 解析独立 MD | 9 个顺序周期，首项和末项起始日与原文一致 | {"count": 9, "first": "Sat", "last": "Jup"} | PASS |
| MD-gpt-5 | C02 C09 | gpt-5/dasha-md.txt | 解析独立 MD | 9 个顺序周期，首项和末项起始日与原文一致 | {"count": 9, "first": "Sun", "last": "Ven"} | PASS |
| DASHA-ad-saturn | C09 P1-03 | gpt-4o/dasha-ad-saturn.txt | 解析独立子周期及显式父级 | 9 个子区间归入正确父级，起止及相邻边界与原文日期对应 | {"parent": "Sat", "count": 9, "first": "2016-01-24", "last": "2035-01-24"} | PASS |
| DASHA-ad-mercury | C09 P1-03 | gpt-4o/dasha-ad-mercury.txt | 解析独立子周期及显式父级 | 9 个子区间归入正确父级，起止及相邻边界与原文日期对应 | {"parent": "Merc", "count": 9, "first": "2035-01-24", "last": "2052-01-25"} | PASS |
| DASHA-pd-saturn-moon | C09 P1-03 | gpt-4o/dasha-pd-saturn-moon.txt | 解析独立子周期及显式父级 | 9 个子区间归入正确父级，起止及相邻边界与原文日期对应 | {"parent": "Moon", "count": 9, "first": "2026-12-29", "last": "2028-07-30"} | PASS |
| DASHA-pd-saturn-sun | C09 P1-03 | gpt-4o/dasha-pd-saturn-sun.txt | 解析独立子周期及显式父级 | 9 个子区间归入正确父级，起止及相邻边界与原文日期对应 | {"parent": "Sun", "count": 9, "first": "2026-01-15", "last": "2026-12-29"} | PASS |
| DASHA-TIME | C02 C09 | gpt-4o/dasha-ad-mercury.txt 第 3 行 | 解析详细 MD，检查结果是否具备起止时间精度 | 保留原文 20:46:03 与 5:23:13 的语义 | {"clocks": []} | FAIL |
| DUP-IDENTICAL | C01 | GPT-4o D9 原样拼接两次 | 框2导入并合并 | 阻止清洗并指出 D9 | {"notice": "✅ 合并生成完成（已自动保存历史）", "charts": ["D9"], "outputLength": 719, "historyDelta": 1} | FAIL |
| DUP-DIFFERENT | C01 | 两套真实 D1 拼接 | 框1放 A、框2放 B | 跨框重复 D1 阻止清洗并指出 D1 | {"notice": "✅ 合并生成完成（已自动保存历史）", "charts": ["D1"], "outputLength": 699, "historyDelta": 1} | FAIL |
| DIV-TOGETHER | C01 C05 | GPT-4o D9 与 D10 原样拼接 | 框2合并 | D9 与 D10 共存 | {"actual": ["D9", "D10"]} | PASS |
| DIV-REPLACE | C01 | 两套真实独立 D1 | 框2清洗 A，主动清空框2，再导入 B | 仅有新 D1，保留 B 的 Lagna | {"charts": ["D1"], "lagna": "Lagna                    5 Vi 01' 36.12\" UPha      3    Vi   Aq"} | PASS |
| DIV-APPEND | C01 C03 P0-02 | GPT-4o D9 后追加原始 D10 | 框2单段清洗 D9，再追加并单段清洗 D10、合并 | 原有 D9 和追加的 D10 均保留 | {"actual": ["D1"]} | FAIL |
| ROUND-TRIP | C03 P0-01 | GPT-4o D1、D9、MD、Transit | 分别比较直接合并及四框各单段清洗后合并 | 两条路径均保留 D1、D9、首个 MD 和首个 Transit House | {"direct": {"D1": true, "D9": true, "MD": true, "transit": true}, "after": {"D1": true, "D9": false, "MD": false, "transit": false}} | FAIL |
| REFILTER | C03 P0-01 | GPT-4o 独立 D1，含 AL | 极简单段清洗、确认开启 AL、合并 | 从原始数据恢复 AL，并保留必需点 | {"restored": false, "absent": []} | FAIL |
| REQUIRED | C03 C04 | GPT-4o D1 仅删除 Sun 行 | 先生成完整 A，再用缺 Sun 的输入重新生成 | 明确失败；历史数和原先成功记录保持不变 | {"notice": "✅ 合并生成完成（已自动保存历史）", "historyCount": 2} | FAIL |
| UNKNOWN | C08 P1-02 | GPT-4o D9 表头编号改为未知标记，另附有效 D10 | 框2合并 | 整次拒绝并指出原始表头或未知分盘 | {"notice": "✅ 合并生成完成（已自动保存历史）", "charts": ["D10"], "outputLength": 790, "historyDelta": 1} | FAIL |
| UNKNOWN-ALONE | C08 P1-02 | GPT-4o D9 表头编号改为未知标记 | 仅框2合并 | 不得回退 D1；明确指出未知表头 | {"notice": "✅ 合并生成完成（已自动保存历史）", "charts": ["D1"], "outputLength": 719, "historyDelta": 1} | FAIL |
| WRONG-BOX | C05 P1-02 | GPT-4o 完整 Transit | 误放框2 | 拒绝并明确提示错误输入框或预期分盘类型 | {"notice": "✅ 合并生成完成（已自动保存历史）", "charts": ["D1"], "outputLength": 904, "historyDelta": 1} | FAIL |
| BLANK | C04 P1-09 | 仅空白字符 | 框1放空格及换行 | 提示没有可用输入，输出和成功历史保持空 | {"notice": "✅ 合并生成完成（已自动保存历史）", "charts": [], "outputLength": 43, "historyDelta": 1} | FAIL |
| DASHA-BLANK | C02 P1-09 | GPT-4o 全盘，框3仅空白字符 | 合并 | 回退框1，输出 Vimsottari 及 Sat 开始日期 | {"hasVimsottari": false, "notice": "✅ 合并生成完成（已自动保存历史）"} | FAIL |
| DASHA-INVALID | C02 C04 P1-09 | GPT-4o 全盘，框3非空普通文本 | 合并 | 明确拒绝坏的框3，不自动回退、不新增历史 | {"notice": "✅ 合并生成完成（已自动保存历史）", "charts": ["D1"], "outputLength": 2527, "historyDelta": 1} | FAIL |
| DASHA-DETAIL | C02 | 同一 GPT-4o 全盘 + 独立 MD，日期与时间精度不同 | 框1+框3合并 | 接受两来源，优先使用详细 MD 的首日和末尾（全盘紧凑格式无末尾） | {"first": true, "detailEnd": true, "notice": "✅ 合并生成完成（已自动保存历史）"} | PASS |
| DASHA-COVERAGE | C02 | 同一 GPT-4o 全盘 + Sat 的独立 AD（仅覆盖一个 MD） | 专业模式合并 | 接受覆盖范围差异，仅输出框3实际覆盖的 Sat 及 AD | {"sat": true, "moon": true, "other": false, "notice": "✅ 合并生成完成（已自动保存历史）"} | PASS |
| DASHA-NO-MATCH | C02 | GPT-4o 全盘 + GPT-5 独立 MD | 用两组真实大运构造无法可靠对应的来源组合 | 不能因 MD 星体名称重叠判为冲突；仅使用框3的 Sun 2023-07-11 开始日 | {"detail": true, "compact": false, "notice": "✅ 合并生成完成（已自动保存历史）"} | PASS |
| DASHA-CONFLICT | C02 C04 | GPT-4o 全盘 + Sat AD；连续边界 2026-01-15 改成 2026-01-16 | 保留完全一致的父级和其他 AD 锚点，合并两来源 | 阻止冲突并指出 Sat 周期内的日期或 AD 差异 | {"notice": "✅ 合并生成完成（已自动保存历史）", "charts": ["D1"], "outputLength": 2585, "historyDelta": 1} | FAIL |
| DASHA-SAME-NAME | C02 C09 P1-04 | GPT-4o Sat 独立 MD 区间，另复制为 Sat 同名异期 | 在框3拼接两个独立 Vimsottari 区块后合并 | 两个清楚区分的 Sat 周期均保留 | {"periods": ["Sat MD: 2016-01-24 ~ 2035-01-24"]} | FAIL |
| PD-PARENT-SWITCH | C09 P1-03 | GPT-4o Sat AD 列表，追加真实 Moon AD 标题及 PD 区块（去掉重复导出总标题） | 解析同一 Vimsottari 区块 | 9 个 PD 归入显式 Moon AD，其他 AD 无 PD | {"Sat": 0, "Merc": 0, "Ket": 0, "Ven": 0, "Sun": 0, "Moon": 0, "Mars": 0, "Rah": 0, "Jup": 9} | FAIL |
| PD-ONLY | C09 P2-01 | GPT-4o Moon PD + 独立完整 MD | 关闭 AD，只选择 PD | Moon AD 与 Sat MD 归属可见，首个 PD 及日期可见，不输出无关 MD | {"parent": false, "child": false, "other": true} | FAIL |
| MD-INDEPENDENT | C09 | 现有大运筛选弹窗 | 检查 MD、AD、PD 是否都可独立选择 | 三个选项均可操作且不强制开启父级 | {"enabled": [false, true, true]} | NOT IMPLEMENTED |
| AD-ONLY | C09 | GPT-4o Sat AD | 专业模式只显示 AD 与 MD | 显示 Moon AD 及 Sat MD，未补造 PD | {"hasSat": true, "hasMoon": true, "inventedPD": false} | PASS |
| DATE-INVALID | P2-02 | GPT-4o MD 首日改为 2016-99-99 | 框3合并 | 非法日期不得作为有效大运输出，应明确提示 | {"invalidPrinted": true, "notice": "✅ 合并生成完成（已自动保存历史）"} | FAIL |
| DATE-INVERTED | P2-02 | GPT-4o Sat MD 单独提取，结束年改为 2015 | 框3合并 | 倒置区间不作为有效大运输出，应明确提示 | {"notice": "✅ 合并生成完成（已自动保存历史）", "charts": [], "outputLength": 101, "historyDelta": 1} | FAIL |
| TRANSIT-RANGE | P2-03 | GPT-4o Transit 的首个 6th 改成 13th | 解析行运表 | 第13宫不作为有效宫位输出 | {"actual": {"house": "13", "good": true}} | FAIL |
| NAME-SPACE | P1-06 | GPT-5 D1 的 AL 首个列间隔改为制表符 | 框1确认启用 AL 并生成 | AL 后可用制表符且保持结果 | {"hasAL": false} | FAIL |
| NAME-SCOPE | P1-06 | GPT-5 D1 中的 Mrityu 与 Mrityu Sphuta | 只确认开启 Other Upagraha | 保留 Mrityu，关闭的 Mrityu Sphuta 不因名称重叠保留 | {"upagraha": true, "sphuta": true} | FAIL |
| SUP-DIV-FILTER | P1-05 | 旧路径的诊断输入，由 GPT-4o D1 后接全盘 Chara 表构造 | 直接调用合并解析器；定制关闭 Chara；分别从框1、框2传入 | 关闭的表格不能从任一入口进入成品。框2可拒绝职责外的表格 | {"fromFull": false, "fromDiv": true} | FAIL |
| BIRTH-ZONE | P1-07 | GPT-4o 全盘把原 Time Zone 行挪到 Place 后、删除城市续行 | 解析出生信息 | 时区作为独立字段保留，不进入 Place | {"zone": false, "swallowed": true} | FAIL |
| GENDER-DEFAULT | C10 P1-07 | GPT-4o 全盘，原文无 Gender | 保持初始性别选择后生成 | 初始为 Not specified，输出无 Gender | {"selected": "female", "genders": ["Gender: Female"]} | NOT IMPLEMENTED |
| GENDER-SAME | C10 P1-07 | GPT-4o 全盘 Natal Chart 后插入 Male | 显式选择 Male，再合并 | 只输出一个 Male | {"result": ["Gender: Male", "Gender: Male"]} | FAIL |
| GENDER-CONFLICT | C10 P1-07 | GPT-4o 全盘 Natal Chart 后插入 Female | 显式选择 Male，再合并 | 拒绝并提示性别冲突，无成功历史 | {"notice": "✅ 合并生成完成（已自动保存历史）", "charts": ["D1"], "outputLength": 2540, "historyDelta": 1} | FAIL |
| GENDER-NO-TITLE | C10 P1-07 | GPT-4o 全盘仅移除 Natal Chart 行 | 显式选择 Male 后合并 | 原文无性别时补充一条 Male | {"result": []} | FAIL |
| HISTORY-LIMIT | C04 | GPT-4o D1；21 次仅改变 Sun 经度的合法秒值 | 生成21条不同文本后查看历史 | 历史恰有20个不同结果且为最新20条 | {"distinctOutputs": 21, "count": 20} | PASS |
| HISTORY-RECENT | C04 | 两套真实 D1 | A、B、A 依次生成，测试时钟每次推进1秒 | 只保留两条，A 更新记录时间并移至首位 | {"count": 2, "firstIsA": false, "timeRefreshed": false} | FAIL |
| HISTORY-SNAPSHOT | C11 | 两套真实 D1 | 生成 A，随后换输入 B 并开启 AL，再打开历史首项 | 恢复 A 成品，保留当前输入及筛选，不保存原始工作会话 | {"restored": true, "preserved": true, "filtersPreserved": true, "storesRaw": false} | PASS |
| HISTORY-LABEL | C11 | GPT-4o 独立 D1 | 生成、打开历史，选择首项，检查持续可见的输出标题或状态 | 当前结果明确标识为历史快照 | {"labelled": false} | NOT IMPLEMENTED |
| HISTORY-DOM | P1-08 | js/app.js 静态防御性检查 | 检查历史预览是否将记录字段拼接进 HTML 写入点 | 预览以文本方式渲染；用户字段不进入 innerHTML 模板 | {"unsafeSink": true, "method": "static inspection"} | FAIL |
| STORAGE-SHAPE | P2-04 | GPT-4o D1；浏览器本地历史设为 JSON 对象 | 合并并打开历史 | 生成结果可用，历史界面可恢复，脚本没有未处理异常 | {"generated": true, "error": "Uncaught TypeError: history.forEach is not a function", "notice": "⚠️ 生成出错: history.some is not a function"} | FAIL |
| STORAGE-QUOTA | P2-04 | GPT-4o D1；模拟存储拒绝 | 生成时历史写入抛出 QuotaExceededError | 结果仍可用，提示只针对保存失败且不声称已保存 | {"generated": true, "info": "⚠️ 生成出错: 模拟配额不足"} | FAIL |
| FILTER-cancel | C12 P1-10 | GPT-4o D1（含 AL） | 打开极简筛选，开启 AL，使用 cancel 关闭再生成 | 未确认 AL 继续关闭；预设标识保持；结果不含 AL | {"leaked": true, "before": "极简模式已启用", "badge": "极简模式已启用"} | FAIL |
| FILTER-close | C12 P1-10 | GPT-4o D1（含 AL） | 打开极简筛选，开启 AL，使用 close 关闭再生成 | 未确认 AL 继续关闭；预设标识保持；结果不含 AL | {"leaked": true, "before": "极简模式已启用", "badge": "极简模式已启用"} | FAIL |
| FILTER-overlay | C12 P1-10 | GPT-4o D1（含 AL） | 打开极简筛选，开启 AL，使用 overlay 关闭再生成 | 未确认 AL 继续关闭；预设标识保持；结果不含 AL | {"leaked": true, "before": "极简模式已启用", "badge": "极简模式已启用"} | FAIL |
| FILTER-PRESET-DRAFT | C12 P1-10 | 极简切换专业，随后取消 | 打开弹窗并切换预设，观察未确认徽章与取消后的输出 | 徽章不预先变化，取消后极简仍生效 | {"before": "极简模式已启用", "draft": "专业模式已启用", "leaked": true} | FAIL |
| FILTER-RESET-DRAFT | C12 P1-10 | 专业模式后打开弹窗重置 | 确认专业，再在新草稿重置，取消后生成 | 取消恢复默认后仍保留已确认专业选项 | {"retained": false, "badge": "专业模式已启用"} | FAIL |
| FILTER-CONFIRM | C12 | GPT-4o D1；勾选 AL | 确定后生成 | AL 生效且输入字节未改动 | {"included": true, "retained": true} | PASS |
| COPY-FAIL | P2-05 | GPT-4o D1；模拟 Clipboard 写入和旧复制接口均失败 | 生成，点击复制成品，等待降级逻辑 | 不能提示已经复制或进入已复制弹窗 | {"opened": true, "notice": "📋 已复制"} | FAIL |
| POPUP-FAIL | P2-05 | 模拟 window.open 被阻止 | 通过复制成品入口打开 AI 平台弹窗并点击 Gemini | 拦截后应给出反馈，不能报已打开 | {"notice": "🔗 已打开 Gemini"} | FAIL |
| EXPORT | C11 P2-05 | GPT-4o D1 历史快照 | 恢复快照后触发 TXT 导出；读取实际下载的内容 | TXT 解码结果等于快照文本 | {"downloadBytes": 781, "expectedBytes": 781} | PASS |
| UNSUPPORTED-LIST | C08 | 待补样本或环境 | 可识别但不支持的明确类型 | 待获得可靠验收条件再运行 | 缺少已确认的支持列表，未知表头已由 UNKNOWN 测试。 | NOT COVERED |
| SUP-AMBIGUOUS | C07 | 待补样本或环境 | 无法可靠辨认的表格列边界 | 待获得可靠验收条件再运行 | 缺少可判定列边界歧义的代表样本和列布局约定。 | NOT COVERED |
| CROSS-DATE | R-01 | 待补样本或环境 | 非 ISO 日期跨浏览器排序 | 待获得可靠验收条件再运行 | 当前 JHora 样本为 ISO 日期，其他日期格式范围未确认。 | NOT COVERED |
| PHYSICAL-MOBILE | R-02 P2-05 | 待补样本或环境 | 真实 iOS Safari / Android WebView 剪贴板、下载与延迟弹窗 | 待获得可靠验收条件再运行 | 此次运行仅使用云端 Chromium，未接入实际设备。 | BLOCKED |
| SNAPSHOT-STALE | R-03 C11 | 待补样本或环境 | 历史快照之外，编辑输入后旧生成结果的时效提示 | 待获得可靠验收条件再运行 | 已测历史恢复与标识，尚无普通生成结果时效提示规则。 | NOT COVERED |
| SHARED-PROFILE | R-04 | 待补样本或环境 | 多人共享设备或浏览器配置的隐私边界 | 待获得可靠验收条件再运行 | 独立上下文已测历史保存；共享配置访问条件未实测。 | NOT COVERED |

## 产品规则映射

| 编号 | 测试与结果 |
|---|---|
| C01 | FULL-gpt-4o (PASS), FULL-gpt-5 (PASS), DUP-IDENTICAL (FAIL), DUP-DIFFERENT (FAIL), DIV-TOGETHER (PASS), DIV-REPLACE (PASS), DIV-APPEND (FAIL) |
| C02 | COMPACT-gpt-4o (FAIL), COMPACT-gpt-5 (FAIL), MD-gpt-4o (PASS), MD-gpt-5 (PASS), DASHA-TIME (FAIL), DASHA-BLANK (FAIL), DASHA-INVALID (FAIL), DASHA-DETAIL (PASS), DASHA-COVERAGE (PASS), DASHA-NO-MATCH (PASS), DASHA-CONFLICT (FAIL), DASHA-SAME-NAME (FAIL) |
| C03 | FULL-gpt-4o (PASS), D1-gpt-4o (PASS), DIV-gpt-4o-D7 (PASS), DIV-gpt-4o-D9 (PASS), DIV-gpt-4o-D10 (PASS), DIV-gpt-4o-D60 (PASS), FULL-gpt-5 (PASS), D1-gpt-5 (PASS), DIV-gpt-5-D9 (PASS), DIV-gpt-5-D10 (PASS), NAMES (PASS), SUP-ENTRY (FAIL), DIV-APPEND (FAIL), ROUND-TRIP (FAIL), REFILTER (FAIL), REQUIRED (FAIL) |
| C04 | REQUIRED (FAIL), BLANK (FAIL), DASHA-INVALID (FAIL), DASHA-CONFLICT (FAIL), HISTORY-LIMIT (PASS), HISTORY-RECENT (FAIL) |
| C05 | FULL-gpt-4o (PASS), COMPACT-gpt-4o (FAIL), D1-gpt-4o (PASS), DIV-gpt-4o-D7 (PASS), DIV-gpt-4o-D9 (PASS), DIV-gpt-4o-D10 (PASS), DIV-gpt-4o-D60 (PASS), TRANSIT-gpt-4o (PASS), FULL-gpt-5 (PASS), COMPACT-gpt-5 (FAIL), D1-gpt-5 (PASS), DIV-gpt-5-D9 (PASS), DIV-gpt-5-D10 (PASS), TRANSIT-gpt-5 (PASS), DIV-TOGETHER (PASS), WRONG-BOX (FAIL) |
| C06 | ZERO (PASS) |
| C07 | SUP-EMPTY (NOT IMPLEMENTED), SUP-BOUNDARY (PASS), SUP-ASCII-SWITCH (PASS), SUP-ASCII-ACTIVE (FAIL), SUP-AMBIGUOUS (NOT COVERED) |
| C08 | D1-gpt-4o (PASS), DIV-gpt-4o-D7 (PASS), DIV-gpt-4o-D9 (PASS), DIV-gpt-4o-D10 (PASS), DIV-gpt-4o-D60 (PASS), D1-gpt-5 (PASS), DIV-gpt-5-D9 (PASS), DIV-gpt-5-D10 (PASS), UNKNOWN (FAIL), UNKNOWN-ALONE (FAIL), UNSUPPORTED-LIST (NOT COVERED) |
| C09 | MD-gpt-4o (PASS), MD-gpt-5 (PASS), DASHA-ad-saturn (PASS), DASHA-ad-mercury (PASS), DASHA-pd-saturn-moon (PASS), DASHA-pd-saturn-sun (PASS), DASHA-TIME (FAIL), DASHA-SAME-NAME (FAIL), PD-PARENT-SWITCH (FAIL), PD-ONLY (FAIL), MD-INDEPENDENT (NOT IMPLEMENTED), AD-ONLY (PASS) |
| C10 | GENDER-DEFAULT (NOT IMPLEMENTED), GENDER-SAME (FAIL), GENDER-CONFLICT (FAIL), GENDER-NO-TITLE (FAIL) |
| C11 | HISTORY-SNAPSHOT (PASS), HISTORY-LABEL (NOT IMPLEMENTED), EXPORT (PASS), SNAPSHOT-STALE (NOT COVERED) |
| C12 | FILTER-cancel (FAIL), FILTER-close (FAIL), FILTER-overlay (FAIL), FILTER-PRESET-DRAFT (FAIL), FILTER-RESET-DRAFT (FAIL), FILTER-CONFIRM (PASS) |

## 审计缺陷与潜在风险映射

| 编号 | 测试与结果 |
|---|---|
| P0-01 | ROUND-TRIP (FAIL), REFILTER (FAIL) |
| P0-02 | DIV-APPEND (FAIL) |
| P1-01 | SUP-EMPTY (NOT IMPLEMENTED), SUP-BOUNDARY (PASS), SUP-ASCII-SWITCH (PASS), SUP-ASCII-ACTIVE (FAIL) |
| P1-02 | UNKNOWN (FAIL), UNKNOWN-ALONE (FAIL), WRONG-BOX (FAIL) |
| P1-03 | DASHA-ad-saturn (PASS), DASHA-ad-mercury (PASS), DASHA-pd-saturn-moon (PASS), DASHA-pd-saturn-sun (PASS), PD-PARENT-SWITCH (FAIL) |
| P1-04 | DASHA-SAME-NAME (FAIL) |
| P1-05 | SUP-ENTRY (FAIL), SUP-DIV-FILTER (FAIL) |
| P1-06 | NAMES (PASS), NAME-SPACE (FAIL), NAME-SCOPE (FAIL) |
| P1-07 | BIRTH-ZONE (FAIL), GENDER-DEFAULT (NOT IMPLEMENTED), GENDER-SAME (FAIL), GENDER-CONFLICT (FAIL), GENDER-NO-TITLE (FAIL) |
| P1-08 | HISTORY-DOM (FAIL) |
| P1-09 | BLANK (FAIL), DASHA-BLANK (FAIL), DASHA-INVALID (FAIL) |
| P1-10 | FILTER-cancel (FAIL), FILTER-close (FAIL), FILTER-overlay (FAIL), FILTER-PRESET-DRAFT (FAIL), FILTER-RESET-DRAFT (FAIL) |
| P2-01 | PD-ONLY (FAIL) |
| P2-02 | DATE-INVALID (FAIL), DATE-INVERTED (FAIL) |
| P2-03 | TRANSIT-gpt-4o (PASS), TRANSIT-gpt-5 (PASS), TRANSIT-RANGE (FAIL) |
| P2-04 | STORAGE-SHAPE (FAIL), STORAGE-QUOTA (FAIL) |
| P2-05 | COPY-FAIL (FAIL), POPUP-FAIL (FAIL), EXPORT (PASS), PHYSICAL-MOBILE (BLOCKED) |
| R-01 | CROSS-DATE (NOT COVERED) |
| R-02 | PHYSICAL-MOBILE (BLOCKED) |
| R-03 | SNAPSHOT-STALE (NOT COVERED) |
| R-04 | SHARED-PROFILE (NOT COVERED) |

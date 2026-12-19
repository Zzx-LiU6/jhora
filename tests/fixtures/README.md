# JHora 8.0 原始回归样本

本目录保存 18 份 Jagannatha Hora 8.0 实际导出的 TXT，软件版本和星盘设置由样本提供者说明。两套星盘均为虚构测试数据，日期和时间为人为设定的测试参数，性别是软件测试设置。

| 星盘 | 日期 | 时间 | 性别设置 | 地点 | 出生时区 |
|---|---|---|---|---|---|
| A · GPT-4o | 2024-05-13 | 10:00:00 | Female | San Francisco, California, USA | UTC−7 |
| B · GPT-5 | 2025-08-07 | 10:00:00 | Male | San Francisco, California, USA | UTC−7 |

两份全盘第 5–9 行可核验日期、时间、时区与地点。TXT 未导出 Gender 字段，性别来自提供者的说明。过运参照保留导出原文，两个文件都没有注明行运日期或时刻。

## 文件清单与完整性

同步的 GitHub main 提交为 `021b01e05871d7cd6f61f4fa95dc42c80eb13244`。首次加入当前可见 Git 历史时，全部 TXT 已使用下表中的英文路径，根目录没有待移动 TXT。各文件的原始中文文件名均**无法核实**，下表以可追溯的首次提交代替。GPT-5 的独立 D1 由文件内容确认，表头和 72 条星体及点位记录与全盘 D1 对应区块相同。

18/18 份工作区字节均与同步提交及各文件首次入库的 Git Blob 一致，18 个 SHA-256 各不相同。所有文件都只含 ASCII 字节，可用 UTF-8 无损读取，无 BOM，仅使用 LF，末尾有 LF。行数按原始 LF 个数计，包含空白行。该校验基线始于仓库中可见的首次上传，无法核验上传前的本地文件是否使用相同换行或编码。

| 相对路径 | 实际类型与用途 | 首次入库 | 字节 | 行数 | SHA-256 | 验收 |
|---|---|---|---:|---:|---|---|
| `gpt-4o/full-chart.txt` | 完整全盘，覆盖出生字段、D1、补充表、ASCII 盘和多种大运 | `4d0d466` | 49631 | 1010 | `bd5c10b6bbfe1e985161ca9b90eaf50dd5b27a5193df41934dca600a1b428520` | 通过 |
| `gpt-4o/d1.txt` | 独立 D1，经度表头无显式分盘编号，用于核对全盘 | `94b0db4` | 4615 | 74 | `ac8ab6d6ee6d941c9b19215d4bb7465f49d3c6c3f0287cc79346ca844a48b182` | 通过 |
| `gpt-4o/d7.txt` | 独立 D7，含 Trd 嵌套表头和零度行 | `c05e3a5` | 5191 | 74 | `a34d2d364536eb98b988048fef599ce8fe5ae572c459e1e475944974bd0cd9da` | 通过 |
| `gpt-4o/d9.txt` | 独立 D9，含标准 D-9 表头，用于核对 D1 Navamsa | `d5e87fb` | 4759 | 74 | `40b002e18a484d03b3d2b7ed26d3635ed86f6524ee3446ffab1c669b44b37a67` | 通过 |
| `gpt-4o/d10.txt` | 独立 D10，含 Trd 嵌套表头和零度行 | `b7e87ed` | 5263 | 74 | `501b91a8abf4ab8671b732eea2605d478fa195e0cd318dd53f96ac1d4f9593b3` | 通过 |
| `gpt-4o/d60.txt` | 独立 D60，含 Trd 嵌套表头、逆行标记和零度行 | `8f64f10` | 5551 | 74 | `595cae28429ff3d863d64c68c17573269d40713c7484f3df9e456928311e8212` | 通过 |
| `gpt-4o/dasha-md.txt` | 独立 Vimsottari MD 列表，含日期与时间 | `49ff551` | 494 | 14 | `bf2cebf02ddd16116f07b7f722f703575ba40ebadc9965e7495bf30f3c15f5e1` | 通过 |
| `gpt-4o/dasha-ad-saturn.txt` | Sat MD 下的 AD 列表 | `141f783` | 575 | 16 | `555f17a3ef4c9cd056fe2b2822bd4d300e460e32593edf817cc12fb09cebfda9` | 通过 |
| `gpt-4o/dasha-ad-mercury.txt` | Merc MD 下的 AD 列表 | `04063a9` | 574 | 16 | `717caeca9f4a453554e24e2e004e5ecfde1e538b4f2eb1a3aa957cfcd6f5f006` | 通过 |
| `gpt-4o/dasha-pd-saturn-moon.txt` | Sat MD → Moon AD 下的 PD 列表 | `9f60b5e` | 639 | 17 | `5e74cfef1df15c0ab5edfacb0522288cf72f3513ff85a2ea34c366610634b626` | 通过 |
| `gpt-4o/dasha-pd-saturn-sun.txt` | Sat MD → Sun AD 下的 PD 列表 | `cdd7e44` | 646 | 17 | `c0fa4a3c98f0a1443b3dbd0c619b85a842510ffdca44ed9656bf0dfacb9f5c02` | 通过 |
| `gpt-4o/transit.txt` | Transit 六列表及参照信息，用于核对 Tara 与 House 标记 | `021b01e` | 1029 | 14 | `0f7c0e02d9fc57b592b66da23c53b82033203121a6ba480c514bc666ac126f84` | 通过 |
| `gpt-5/full-chart.txt` | 完整全盘，覆盖出生字段、D1、补充表、ASCII 盘和多种大运 | `9d78e3b` | 49545 | 1010 | `16f5b8f82fcb3027bd268216bc42083a4b8ac01ef3b76fa4a701b41e7a78bc29` | 通过 |
| `gpt-5/d1.txt` | 独立 D1，经度表头无显式分盘编号，用于核对全盘 | `47c1cf5` | 4615 | 74 | `3148a431ac1ac128715e02a51bb8360919bb31feec3de3dcda3f5422ab3ba934` | 通过 |
| `gpt-5/d9.txt` | 独立 D9，含标准 D-9 表头，用于核对 D1 Navamsa | `03ed875` | 4759 | 74 | `c2e9c0747ac69780f2a487504fd6e4f09cd114234f8e4004f2977a604e609796` | 通过 |
| `gpt-5/d10.txt` | 独立 D10，含 Trd 嵌套表头和零度行 | `7e75611` | 5263 | 74 | `6b52802aa43e17e65869d14248b695ddd92a1d7364a63b7d4d56e6a6d9b580c5` | 通过 |
| `gpt-5/dasha-md.txt` | 独立 Vimsottari MD 列表，含日期与时间 | `8769626` | 491 | 14 | `1bce5b0ccda54049c0e0e745b58cb2548c3249c912f418659784a46623dee0b7` | 通过 |
| `gpt-5/transit.txt` | Transit 六列表及参照信息，用于核对 Tara 与 House 标记 | `5f0c79f` | 1040 | 14 | `1130debfcaf294e7786fad0b5ef213cedaa4e644e0017d321a2976ce1e447c4a` | 通过 |

## 一致性检验

- 两套 `d1.txt` 的 74 行与各自 `full-chart.txt` 第 29–102 行逐字节一致。两套 D9 的 Lagna 和九大星在第 3–12 行的 Rasi 与对应 D1 的 Navamsa 一致。其他独立分盘按表头和完整的 72 条经度记录验收，当前证据无法独立重算 D7、D10 或 D60 的星位。
- 两套独立 MD 均有 9 个连续区间，其开始日期和名称与全盘紧凑格式逐项匹配。紧凑格式只有日期，无法从中核实独立 MD 的时、分、秒和最后一个 MD 的结束时刻。
- GPT-4o 的两个独立 AD 文件各有 9 个连续区间，首尾与对应 MD 日期及时间完全相等，AD 开始日期与全盘对应条目一致。Sat MD 为 `2016-01-24 (23:44:48) - 2035-01-24 (20:46:03)`，Merc MD 为 `2035-01-24 (20:46:03) - 2052-01-25 (5:23:13)`。
- GPT-4o 的两个独立 PD 文件各有 9 个连续区间，均归属上述 Sat MD。Sun AD 为 `2026-01-15 (17:08:04) - 2026-12-29 (7:20:20)`，Moon AD 为 `2026-12-29 (7:20:20) - 2028-07-30 (6:11:16)`。PD 文件中显式 MD、AD 日期时间与父级样本一致，子区间首尾覆盖整个 AD。
- 两份 Transit 均有六列表头、9 条行星记录和参照行。参照原文均为 `Moon of natal D-1`。Transit 文本不包含可独立关联特定星盘的出生字段，也没有行运日期时间，所属星盘沿用提供者的归档。

## 真实格式覆盖矩阵

| 格式 | 样本与行号 | 证据 |
|---|---|---|
| D1 无显式编号 | 两套 `d1.txt` 第 1 行、两套全盘第 29 行 | `Body … Longitude … Nakshatra Pada Rasi Navamsa` |
| 标准 D9 | 两套 `d9.txt` 第 1 行 | `Longitude (in D-9)` |
| Trd 嵌套括号 | GPT-4o D7/D10/D60、GPT-5 D10 第 1 行 | `(in D-7 (Trd))`、`(in D-10 (Trd))`、`(in D-60 (Trd))` |
| 逆行及 Chara Karaka | GPT-5 `d1.txt` 第 7、10 行 | `Mercury (R) - MK`、`Saturn (R) - PiK` |
| 特殊点位及组合名称 | GPT-5 `d1.txt` 第 48–70 行，GPT-4o D7 第 41–42 行、D60 第 38 行 | AL、A2–A11、UL、V2–V12，`Yoga Sphuta (Sun-Moon)`、`Rahu Tithi Sphuta`、`Mrityu Sphuta (R)` |
| 零度记录 | GPT-4o D7/D10/D60、GPT-5 D9/D10 第 48–59 行 | AL、A2–A11、UL 均为 `0 Ar 00' 00.00"`，D60 这些行还带 `(R)` |
| ASCII 及区块边界 | 两套全盘第 194–790 行 | 多个 ASCII 星盘，使用 `+---…---+` 边框 |
| 补充表和空字段 | 两套全盘第 103–193 行，GPT-4o 第 147–152 行 | Chara Karaka、Ashtakavarga、三类 Pinda、Shadbala、Vaiseshikamsas、Vimsopaka、Planet Age/Activity。Vaiseshikamsas 含空行、整行空指标及部分空列 |
| 全盘紧凑 Vimsottari | 两套全盘第 792–821 行 | `Vimsottari Dasa ():`，同一行多个名称与日期，并含缩进续行 |
| 其他 Dasa 体系 | 两套全盘第 822、852、879、909、960 行 | Moola、Ashtottari、Kalachakra、Narayana、Sudasa 的不同标题 |
| 独立 MD、AD、PD | 两套 MD 第 1–5 行，GPT-4o AD 第 3–7 行、PD 第 3–8 行 | `Maha Dasas:`、`Antardasas in this MD:`、`Pratyantardasas in this AD:`，独立区间有括号时间 |
| 一位与两位小时 | GPT-4o MD 第 5–7 行，GPT-5 MD 第 5 行 | `23:44:48`、`5:23:13`、`0:26:11`、`0:49:57` |
| Transit 六列及参照 | 两套 Transit 第 1、3–11、13 行 | Planet、Tara、Murthi、House、Under vedha from、Causing vedha to，以及 Reference |
| Tara 和 House 的 Good 区别 | GPT-5 Transit 第 3–4 行、GPT-4o Transit 第 8 行 | GPT-5 Sun 有 `Good friend` 且 House 为 `12th`，Moon 的 House 为 `10th (Good)`。GPT-4o Venus 同时含 `Good friend` 和 `4th (Good)` |

## 原文特征与公开发布检查

- 上述零度记录和补充表空列按原文保留，当前资料无法确认其计算含义。Transit 的 `-`、仅有空格的行以及尾随空格也已保留。
- 两份全盘第 1 行包含本地 Windows 盘符路径 `E:\Jagannatha Hora\GPT-4o` 和 `E:\Jagannatha Hora\GPT-5`。这会公开目录结构，样本仍保留原始字节。检查中未发现电子邮件、用户主目录、账号标识或联系人数据。地理坐标属于上述虚构测试设置。

## 覆盖限制与维护原则

- 本批覆盖 JHora 8.0 的两套英文导出，无法验证其他版本、语言、非 ASCII 文本、BOM、CRLF 或损坏及截断输入。GPT-5 没有独立 AD/PD，样本没有独立的非 Vimsottari 大运，也没有其他 Transit 参照。
- 原始 fixture 以入库时的实际字节为基准，维护时保留缩进、尾随空格、空行、编码和换行。新增导出需记录来源、文件尺寸、行数和 SHA-256。人工衍生样本应显式标注为衍生数据及其来源，当前目录只有真实导出。
- 后续建立回归基线时，先从这些样本人工核对需要保留的字段与层级，明确零值及空字段的处理规则，再编写最小断言。现行解析器输出只用于比较，不能代替预期结果。

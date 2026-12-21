"""Run the JHora R0-D baseline with the existing Playwright/Chromium environment."""
import argparse
from collections import Counter
from functools import partial
from hashlib import sha256
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import re
from shutil import which
import subprocess
from threading import Thread

ROOT = Path(__file__).resolve().parents[1]
TESTS = ROOT / "tests"
FIXTURES = TESTS / "fixtures"
STATES = ("PASS", "FAIL", "BLOCKED", "NOT IMPLEMENTED", "NOT COVERED")


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def check_viewport(page):
    def button(handler):
        return page.locator(f'button[onclick="{handler}"]').first

    def no_overflow():
        return page.evaluate("""() => document.documentElement.scrollWidth <= innerWidth &&
            [...document.querySelectorAll('.modal-overlay.open .modal-box')]
                .every(box => box.scrollWidth <= box.clientWidth + 1)""")

    layout = [no_overflow()]
    button("mergeAndGenerate()").click()
    generated = "D1" in page.locator("#outputText").input_value()
    valid_input = page.locator("#pasteFull").input_value()

    button("openFilterModal()").click()
    layout.append(no_overflow())
    page.locator("#filterModal .close-btn").click()
    closed = not page.locator("#filterModal").is_visible()
    button("openFilterModal()").click()
    details = page.locator("#advancedFilters")
    collapsed = details.get_attribute("open") is None
    page.locator("#filterModal .close-btn").press("Shift+Tab")
    focus_wrapped = page.locator("#filterModal").get_by_role("button", name="确认", exact=True).evaluate(
        "element => document.activeElement === element")
    details.locator("summary").press("Enter")
    expanded = details.get_attribute("open") is not None
    page.locator("#fSree").check()
    advanced_usable = page.locator("#advancedFilterCount").inner_text() == "已选 1/11 项"
    page.locator("#presetComplete").click()
    layout.append(no_overflow())
    geometry = page.evaluate("""() => {
        const bounds = selector => document.querySelector(selector).getBoundingClientRect();
        const close = (a, b) => Math.abs(a - b) <= 1;
        const desktop = innerWidth > 550;
        const pairs = [['#filterBasics', '#filterDasa'], ['#advancedLagna', '#advancedUpagraha'],
            ['#advancedSphuta', '#advancedDerived']];
        const cards = pairs.map(([a, b]) => {
            const first = bounds(a), second = bounds(b);
            return desktop ? close(first.width, second.width) && close(first.height, second.height) &&
                close(first.top, second.top) && close(first.bottom, second.bottom) && first.right < second.left :
                close(first.left, second.left) && close(first.right, second.right) && first.bottom < second.top;
        });
        const presets = ['#presetMinimal', '#presetBalanced', '#presetComplete'].map(bounds);
        const evenPresets = presets.every(rect =>
            close(rect.width, presets[0].width) && close(rect.top, presets[0].top));
        const labelsFit = [...document.querySelectorAll('.filter-panel label, .preset-row button')]
            .every(label => label.scrollWidth <= label.clientWidth + 1);
        const note = document.querySelector('.important-note');
        const credit = document.querySelector('.author-credit');
        const name = credit.querySelector('span');
        const noteStyle = getComputedStyle(note), creditStyle = getComputedStyle(credit);
        const nameStyle = getComputedStyle(name);
        const gap = credit.getBoundingClientRect().top - note.getBoundingClientRect().bottom;
        return {cards, evenPresets, labelsFit, author: {
            noteSize: noteStyle.fontSize, creditSize: creditStyle.fontSize, gap,
            creditWeight: creditStyle.fontWeight, nameWeight: nameStyle.fontWeight,
            noteColor: noteStyle.color, creditColor: creditStyle.color, nameColor: nameStyle.color,
            valid: close(gap, 24) && parseFloat(noteStyle.fontSize) - parseFloat(creditStyle.fontSize) === 1 &&
                creditStyle.fontWeight === '400' && nameStyle.fontWeight === '600' &&
                creditStyle.color === noteStyle.color &&
                nameStyle.color === getComputedStyle(document.querySelector('.action-bar .btn-primary')).backgroundColor &&
                creditStyle.textAlign === 'center' && creditStyle.position === 'static'
        }};
    }""")
    page.locator("#filterModal").get_by_role("button", name="确认", exact=True).click()
    confirmed = "完整模式已启用 · 32 项" == page.locator("#modeBadge").inner_text() and not page.locator("#filterModal").is_visible()
    focus_restored = button("openFilterModal()").evaluate("element => document.activeElement === element")

    button("openHistoryModal()").click()
    layout.append(no_overflow())
    page.locator(".history-open").first.click()
    snapshot = page.locator("#snapshotNotice").is_visible() and not page.locator("#historyModal").is_visible()

    page.locator("#pasteFull").fill("无效输入")
    button("mergeAndGenerate()").click()
    rejected = "框1" in page.locator("#toast").inner_text() and page.locator("#snapshotNotice").is_visible()
    page.locator("#pasteFull").fill(valid_input)
    button("mergeAndGenerate()").click()
    recovered = "D1" in page.locator("#outputText").input_value() and not page.locator("#snapshotNotice").is_visible()
    layout.append(no_overflow())
    detail = dict(width=page.viewport_size["width"], noHorizontalOverflow=layout, generated=generated,
                  closed=closed, confirmed=confirmed, snapshot=snapshot, rejected=rejected, recovered=recovered,
                  collapsed=collapsed, expanded=expanded, advancedUsable=advanced_usable,
                  focusWrapped=focus_wrapped, focusRestored=focus_restored, geometry=geometry)
    return {"status": "PASS" if all(layout) and all([generated, closed, confirmed, snapshot, rejected, recovered,
             collapsed, expanded, advanced_usable, focus_wrapped, focus_restored, all(geometry["cards"]),
             geometry["evenPresets"], geometry["labelsFit"], geometry["author"]["valid"]])
            else "FAIL", "detail": detail}


def check_shared_profile(page, browser, server_url):
    history = page.locator('button[onclick="openHistoryModal()"]')
    with browser.new_context() as isolated:
        separate = isolated.new_page()
        separate.goto(server_url + "/index.html")
        empty = separate.evaluate("localStorage.getItem('jhoraHistory') === null")

    second = page.context.new_page()
    second.goto(server_url + "/index.html")
    second.locator('button[onclick="openHistoryModal()"]').click()
    preview = second.locator("#historyList .preview").first
    expected = page.locator("#outputText").input_value()
    shared = preview.text_content() == expected[:80] + ("…" if len(expected) > 80 else "")
    second.once("dialog", lambda dialog: dialog.accept())
    second.locator(".history-clear-all").click()
    history.click()
    cleared = (page.evaluate("localStorage.getItem('jhoraHistory') === null") and
               page.locator(".history-open").count() == 0)
    return {"status": "PASS" if shared and empty and cleared else "FAIL",
            "detail": dict(shared=shared, isolated=empty, cleared=cleared)}


def check_date_timezones(page, invoke, case_id, prepare, browser):
    results = [page.evaluate(invoke, case_id)]
    for zone in ("Pacific/Honolulu", "Asia/Kathmandu"):
        with browser.new_context(timezone_id=zone) as context:
            results.append(prepare(context).evaluate(invoke, case_id))
    identical = all(row["runs"] == results[0]["runs"] for row in results)
    evidence = [{"zone": row["zone"], "conflict": row["conflict"], "runs": [
        {key: run[key] for key in ("ordered", "dateOnly", "parent")} for run in row["runs"]
    ]} for row in results]
    verified = len({row["zone"] for row in results}) == 3 and all(
        row["conflict"] and all(all(run.values()) for run in row["runs"]) for row in evidence
    )
    return {"status": "PASS" if verified and identical else "FAIL",
            "detail": {"identical": identical, "zones": evidence}}


def read_fixtures():
    manifest = (FIXTURES / "README.md").read_text(encoding="utf-8")
    rows = re.findall(r"^\| `(gpt-[^/]+/[^ `]+)` [^\n]*?\| `([a-f0-9]{64})`", manifest, re.M)
    expected = dict(rows)
    raw = {p.relative_to(FIXTURES).as_posix(): p.read_bytes() for p in FIXTURES.glob("*/*.txt")}
    actual = {name: sha256(value).hexdigest() for name, value in raw.items()}
    if len(rows) != 18 or len(expected) != 18 or actual != expected:
        differing = sorted(k for k in actual.keys() | expected.keys() if actual.get(k) != expected.get(k))
        raise ValueError(f"R0-B SHA-256 manifest mismatch (expected 18 unique entries): {differing}")
    return {key: value.decode("ascii") for key, value in raw.items()}


def run_browser(server_url, fixtures):
    from playwright.sync_api import sync_playwright

    spec = (TESTS / "regression.js").read_text(encoding="utf-8")
    app = (ROOT / "js/app.js").read_text(encoding="utf-8")
    executable = os.environ.get("JHORA_CHROMIUM") or which("chromium") or which("chromium-browser")
    if not executable:
        raise RuntimeError("Chromium executable unavailable; set JHORA_CHROMIUM.")
    results = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=executable)
        version = browser.version
        def prepare(context):
            context.route("**/*", lambda route: route.continue_()
                          if route.request.url.startswith(server_url + "/") else route.abort())
            page = context.new_page()
            page.goto(server_url + "/index.html", wait_until="load")
            page.wait_for_function("() => typeof mergeAndGenerate === 'function' && !!window.JhoraParser",
                                   timeout=4000)
            page.evaluate(spec, [fixtures, app])
            return page

        with browser.new_context() as context:
            catalog = prepare(context).evaluate("regressionCases.map(({run, ...meta}) => meta)")
        ids = [row["id"] for row in catalog]
        if len(set(ids)) != len(ids):
            raise ValueError("Duplicate case IDs in regression.js.")
        for row in catalog:
            case_id = row["id"]
            try:
                options = {"accept_downloads": True, "timezone_id": "UTC"}
                if case_id.startswith("R5-VIEWPORT-"):
                    width = int(case_id.rsplit("-", 1)[1])
                    options["viewport"] = {"width": width, "height": 850 if width >= 1000 else 680}
                    options["has_touch"] = width < 1000
                    options["is_mobile"] = width < 1000
                if case_id == "R5-COPY-CLIPBOARD":
                    options["permissions"] = ["clipboard-read", "clipboard-write"]
                with browser.new_context(**options) as context:
                    page = prepare(context)
                    errors = []
                    page.on("pageerror", lambda error: errors.append(str(error)))
                    invoke = "(id) => regressionCases.find(test => test.id === id).run()"
                    if case_id in {"EXPORT", "R4-EXPORT-EXACT", "R5-EXPORT-STALE", "R6-AUTHOR-EXPORT"}:
                        from playwright.sync_api import TimeoutError as PlaywrightTimeout
                        try:
                            with page.expect_download(timeout=4000) as pending:
                                expected = page.evaluate(invoke, case_id)
                            saved = pending.value.path().read_bytes()
                            wanted = expected.encode("utf-8") if isinstance(expected, str) else None
                            result = {"status": "PASS" if saved == wanted else "FAIL",
                                      "detail": {"downloadBytes": len(saved),
                                                 "expectedBytes": len(wanted) if wanted is not None else None}}
                        except PlaywrightTimeout:
                            result = {"status": "BLOCKED", "detail": "Chromium did not emit a download event."}
                    elif case_id == "R5-DATE-TIMEZONES":
                        result = check_date_timezones(page, invoke, case_id, prepare, browser)
                    elif case_id.startswith("R5-VIEWPORT-"):
                        page.evaluate(invoke, case_id)
                        result = check_viewport(page)
                    elif case_id == "SHARED-PROFILE":
                        page.evaluate(invoke, case_id)
                        result = check_shared_profile(page, browser, server_url)
                    else:
                        result = page.evaluate(invoke, case_id)
                    if not isinstance(result, dict) or result.get("status") not in STATES:
                        raise ValueError("Invalid result from case.")
                    if errors:
                        result = {"status": "FAIL", "detail": {"uncaught": errors, "case": result["detail"]}}
            except Exception as error:
                # A harness error or missing UI locator needs diagnosis before attributing a product defect.
                result = {"status": "BLOCKED", "detail": f"{type(error).__name__}: {error}"}
            results.append({**row, **result})
            print(f"{result['status']:15} {case_id}", flush=True)
        browser.close()
    return results, version


def remaining_cases():
    cases = [
        ("UNSUPPORTED-LIST", "C08", "可识别但不支持的明确类型",
         "缺少已确认的支持列表，未知表头已由 UNKNOWN 测试。", "NOT COVERED"),
        ("CROSS-DATE", "R-01", "非 ISO 日期跨浏览器排序",
         "当前 JHora 样本为 ISO 日期，其他日期格式范围未确认。", "NOT COVERED"),
        ("PHYSICAL-MOBILE", "R-02 P2-05", "真实 iOS Safari / Android WebView 剪贴板、下载与延迟弹窗",
         "此次运行仅使用云端 Chromium，未接入实际设备。", "BLOCKED"),
    ]
    return [dict(id=i, links=links, source="待补样本或环境", operation=operation,
                 expected="待获得可靠验收条件再运行", detail=detail, status=status)
            for i, links, operation, detail, status in cases]


def cell(value):
    if not isinstance(value, str):
        value = json.dumps(value, ensure_ascii=False)
    return value.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace("|", "&#124;").replace("\n", " ↵ ")


def report(rows, chromium):
    counts = Counter(row["status"] for row in rows)
    head = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=ROOT, text=True).strip()
    out = ["# R0-D 回归基线", "",
           f"基线提交 `{head}`，Chromium `{chromium}`。18 份样本通过 R0-B SHA-256 清单验证。",
           "", "执行命令 `python tests/run.py --report tests/BASELINE.md`。",
           "", "| 状态 | 数量 |", "|---|---:|"]
    out.extend(f"| {state} | {counts[state]} |" for state in STATES)
    out.extend(["", "## 测试明细", "",
                "| 编号 | 关联 | 样本或衍生说明 | 操作 | 预期 | 实际证据 | 状态 |",
                "|---|---|---|---|---|---|---|"])
    for row in rows:
        out.append("| " + " | ".join(cell(row[k]) for k in
            ("id", "links", "source", "operation", "expected", "detail", "status")) + " |")
    for title, pattern in [("产品规则映射", r"C\d\d"), ("审计缺陷与潜在风险映射", r"P[012]-\d\d|R-\d\d")]:
        out.extend(["", "## " + title, "", "| 编号 | 测试与结果 |", "|---|---|"])
        links = sorted({ref for row in rows for ref in re.findall(pattern, row["links"])})
        for ref in links:
            mapped = [f"{row['id']} ({row['status']})" for row in rows if ref in row["links"].split()]
            out.append(f"| {ref} | {', '.join(mapped)} |")
    return "\n".join(out) + "\n"


def main():
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument("--report", type=Path, help="write the full Markdown report to this path")
    args = args.parse_args()
    try:
        fixtures = read_fixtures()
        with ThreadingHTTPServer(("127.0.0.1", 0), partial(Handler, directory=ROOT)) as server:
            thread = Thread(target=server.serve_forever, daemon=True)
            thread.start()
            try:
                results, version = run_browser(f"http://127.0.0.1:{server.server_port}", fixtures)
            finally:
                server.shutdown()
                thread.join()
    except Exception as error:
        print(f"BLOCKED: {type(error).__name__}: {error}")
        return 2
    all_rows = results + remaining_cases()
    stats = Counter(row["status"] for row in all_rows)
    print(f"Chromium {version} | 18/18 fixture hashes | {len(results)} runnable cases")
    print(" | ".join(f"{key}={stats[key]}" for key in STATES))
    if args.report:
        args.report.write_text(report(all_rows, version), encoding="utf-8")
    if any(row["status"] == "BLOCKED" for row in results):
        return 2
    return int(any(row["status"] in ("FAIL", "NOT IMPLEMENTED") for row in results))


if __name__ == "__main__":
    raise SystemExit(main())

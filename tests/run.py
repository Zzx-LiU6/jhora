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
                with browser.new_context(accept_downloads=True) as context:
                    page = prepare(context)
                    invoke = "(id) => regressionCases.find(test => test.id === id).run()"
                    if case_id == "EXPORT":
                        from playwright.sync_api import TimeoutError as PlaywrightTimeout
                        try:
                            with page.expect_download(timeout=4000) as pending:
                                expected = page.evaluate(invoke, case_id)
                            saved = pending.value.path().read_bytes()
                            result = {"status": "PASS" if saved == expected.encode("utf-8") else "FAIL",
                                      "detail": {"downloadBytes": len(saved),
                                                 "expectedBytes": len(expected.encode("utf-8"))}}
                        except PlaywrightTimeout:
                            result = {"status": "BLOCKED", "detail": "Chromium did not emit a download event."}
                    else:
                        result = page.evaluate(invoke, case_id)
                    if not isinstance(result, dict) or result.get("status") not in STATES:
                        raise ValueError("Invalid result from case.")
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
        ("SUP-AMBIGUOUS", "C07", "无法可靠辨认的表格列边界",
         "缺少可判定列边界歧义的代表样本和列布局约定。", "NOT COVERED"),
        ("CROSS-DATE", "R-01", "非 ISO 日期跨浏览器排序",
         "当前 JHora 样本为 ISO 日期，其他日期格式范围未确认。", "NOT COVERED"),
        ("PHYSICAL-MOBILE", "R-02 P2-05", "真实 iOS Safari / Android WebView 剪贴板、下载与延迟弹窗",
         "此次运行仅使用云端 Chromium，未接入实际设备。", "BLOCKED"),
        ("SNAPSHOT-STALE", "R-03 C11", "历史快照之外，编辑输入后旧生成结果的时效提示",
         "已测历史恢复与标识，尚无普通生成结果时效提示规则。", "NOT COVERED"),
        ("SHARED-PROFILE", "R-04", "多人共享设备或浏览器配置的隐私边界",
         "独立上下文已测历史保存；共享配置访问条件未实测。", "NOT COVERED"),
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

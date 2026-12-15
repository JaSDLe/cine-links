#!/usr/bin/env python3
"""把 sites.json 内联进 templates/index.html.tpl，生成单文件 index.html。

用法：python build.py
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
SITES_FILE = ROOT / "sites.json"
TEMPLATE = ROOT / "templates" / "index.html.tpl"
OUTPUT = ROOT / "index.html"

SITES_MARK = "/*__DATA__*/{}"
GBK_MARK = '/*__GBK__*/""'


def gbk_table() -> str:
    """GBK 双字节区（0x81-0xFE 高位，0x40-0xFE 低位，跳过 0x7F）逐位解码成字符表。

    JS 端按同一顺序反查，索引 = (hi-0x81)*190 + row_offset，用于在浏览器里做 GBK 百分号编码。
    """
    chars = []
    for hi in range(0x81, 0xFF):
        for lo in range(0x40, 0xFF):
            if lo == 0x7F:
                continue
            try:
                chars.append(bytes((hi, lo)).decode("gbk"))
            except UnicodeDecodeError:
                chars.append("\ufffd")
    return "".join(chars)


def js_literal(value) -> str:
    text = json.dumps(value, ensure_ascii=False)
    return text.replace("</", "<\\/").replace("\u2028", "\\u2028").replace("\u2029", "\\u2029")


def main() -> int:
    if not SITES_FILE.exists() or not TEMPLATE.exists():
        print("缺少 sites.json 或 templates/index.html.tpl", file=sys.stderr)
        return 1
    try:
        data = json.loads(SITES_FILE.read_text(encoding="utf-8"))
    except json.JSONDecodeError as exc:
        print(f"sites.json 解析失败：{exc}", file=sys.stderr)
        return 1
    sites = data.get("sites", [])
    live = data.get("live") or {}

    html = TEMPLATE.read_text(encoding="utf-8")
    if SITES_MARK not in html or GBK_MARK not in html:
        print("模板缺少 __DATA__ / __GBK__ 占位符", file=sys.stderr)
        return 1
    html = html.replace(SITES_MARK, js_literal(data), 1)
    html = html.replace(GBK_MARK, js_literal(gbk_table()), 1)

    OUTPUT.write_text(html, encoding="utf-8", newline="\n")
    size_kb = OUTPUT.stat().st_size / 1024
    tpb_note = "TPB 页面内结果：已配置中转" if live.get("tpb_proxy") else "TPB 页面内结果：未配置 live.tpb_proxy（只给搜索链接）"
    print(f"已生成 {OUTPUT.name}：{len(sites)} 个站点，{size_kb:.0f} KB；{tpb_note}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

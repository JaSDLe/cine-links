#!/usr/bin/env python3
"""cine-links：把片名变成各站点的直达链接（只拼链接，不抓取、不下载）。

用法：
  python scripts/url.py "片名" [--year 2024] [--season 1] [--episode 2] [--quality 1080p]
                        [--kind movie,tv,subtitle] [--id yts] [--douban 豆瓣ID或链接] [--json]
  python scripts/url.py --list
"""
from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path
from urllib.parse import quote

ROOT = Path(__file__).resolve().parent.parent
SITES_FILE = ROOT / "sites.json"
KIND_LABEL = {"movie": "电影", "tv": "剧集", "subtitle": "字幕"}
PLACEHOLDER = re.compile(r"{(\w+)}")
DOUBAN_SUBJECT = re.compile(r"douban\.com/subject/(\d+)")


def extract_douban(text: str | None, *, bare_digits: bool = False) -> str | None:
    """从豆瓣链接里取 subject ID；bare_digits=True 时也接受纯数字形式。"""
    if not text:
        return None
    text = text.strip()
    m = DOUBAN_SUBJECT.search(text)
    if m:
        return m.group(1)
    if bare_digits and text.isdigit():
        return text
    return None


def load_sites() -> list[dict]:
    if not SITES_FILE.exists():
        sys.exit(f"找不到 {SITES_FILE}")
    try:
        data = json.loads(SITES_FILE.read_text(encoding="utf-8"))
    except json.JSONDecodeError as exc:
        sys.exit(f"sites.json 解析失败：{exc}")
    sites = []
    for site in data.get("sites", []):
        search = site.get("search") or ""
        if "{q}" not in search:
            print(f"[跳过] {site.get('id', '?')}: search 缺失或没有 {{q}} 占位", file=sys.stderr)
            continue
        sites.append(site)
    return sites


def encode_query(text: str, encoding: str | None) -> str:
    enc = (encoding or "utf-8").lower()
    try:
        return quote(text.encode(enc), safe="-_.~")
    except LookupError:
        print(f"[警告] 未知 encoding={enc}，按 utf-8 处理", file=sys.stderr)
        return quote(text.encode("utf-8"), safe="-_.~")


def pad(n: int | None) -> str | None:
    return None if n is None else f"{int(n):02d}"


def render(tpl: str, values: dict) -> str | None:
    """把占位替换成对应值；缺值的占位直接去掉并合并多余空格。

    `{q} {year} {quality}` 只给年份 → `片名 2021`；都不给 → `片名`；
    `{q} {s}{e} {quality}` 只给季 → `片名 S01`。模板里不要把可选占位粘在中文词中间。
    """
    def sub(m: re.Match) -> str:
        v = values.get(m.group(1))
        return "" if v is None else str(v)

    out = PLACEHOLDER.sub(sub, tpl)
    return re.sub(r"\s+", " ", out).strip()


def build_query(site: dict, title: str, *, year=None, season=None, episode=None, quality=None) -> str:
    mode = "tv" if (season is not None or episode is not None) else "movie"
    if mode == "tv":
        tpl = site.get("tv_query") or site.get("movie_query") or "{q}"
    else:
        tpl = site.get("movie_query") or "{q}"
    values = {
        "q": title,
        "year": year,
        "quality": quality or None,
        "season": pad(season),
        "episode": pad(episode),
        "s": f"S{pad(season)}" if season is not None else None,
        "e": f"E{pad(episode)}" if episode is not None else None,
    }
    return render(tpl, values) or title


def build_url(site: dict, title: str, *, year=None, season=None, episode=None, quality=None) -> str:
    query = build_query(site, title, year=year, season=season, episode=episode, quality=quality)
    return site["search"].replace("{q}", encode_query(query, site.get("encoding")))


def notes_for(site: dict) -> list[str]:
    notes = []
    if site.get("needs_login"):
        notes.append("需登录")
    if site.get("note"):
        notes.append(str(site["note"]))
    return notes


def fmt_table(rows: list[dict]) -> str:
    if not rows:
        return "没有匹配的站点：检查 sites.json 各条的 kind 字段，或调整 --kind / --id。"
    lines = ["| 站点 | 类型 | 直达链接 | 备注 |", "| --- | --- | --- | --- |"]
    for r in rows:
        label = "/".join(KIND_LABEL.get(k, k) for k in r["kind"])
        note = "；".join(r["notes"]).replace("|", "\\|") or "—"
        lines.append(f"| {r['name']} | {label} | [打开]({r['url']}) | {note} |")
    return "\n".join(lines)


def list_sites(sites: list[dict]) -> str:
    lines = ["| id | 站点 | 类型 | 语言 | 编码 | 备注 |", "| --- | --- | --- | --- | --- | --- |"]
    for s in sites:
        kinds = "/".join(KIND_LABEL.get(k, k) for k in s.get("kind", []))
        langs = "/".join(s.get("lang", [])) or "—"
        note = "；".join(notes_for(s)).replace("|", "\\|") or "—"
        lines.append(
            f"| `{s.get('id', '?')}` | {s.get('name', '?')} | {kinds or '—'} | {langs} "
            f"| {s.get('encoding', 'utf-8')} | {note} |"
        )
    return "\n".join(lines)


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(
        prog="url.py",
        description="把片名变成各站点的直达链接。只输出 URL，不访问网络。",
    )
    ap.add_argument("title", nargs="?", help="片名，原样传入，不要翻译改写")
    ap.add_argument("--year", type=int, help="年份")
    ap.add_argument("--season", type=int, help="季（两位补零）")
    ap.add_argument("--episode", type=int, help="集（两位补零）")
    ap.add_argument("--quality", default="", help="清晰度关键词，如 1080p / 2160p / 720p；拼进查询模板的 {quality}")
    ap.add_argument("--kind", default="all", help="movie,tv,subtitle 的逗号组合，默认 all")
    ap.add_argument("--id", default="", help="只输出指定站点 id，逗号分隔")
    ap.add_argument("--douban", default="", help="豆瓣 subject ID 或豆瓣链接；有 detail 模板的站点（SubHD）直接出 /d/{豆瓣ID} 详情页")
    ap.add_argument("--list", action="store_true", help="列出 sites.json 里的站点")
    ap.add_argument("--json", action="store_true", help="输出 JSON")
    args = ap.parse_args(argv)

    sites = load_sites()

    if args.list:
        text = list_sites(sites)
        print(json.dumps(sites, ensure_ascii=False, indent=2) if args.json else text)
        return 0

    title = (args.title or "").strip()
    douban = extract_douban(args.douban, bare_digits=True)
    # 片名位置直接贴了豆瓣链接也能识别，并置空 title（不拿链接去搜站内）
    if DOUBAN_SUBJECT.search(title):
        douban = douban or DOUBAN_SUBJECT.search(title).group(1)
        title = ""
    if not title and not douban:
        ap.error("需要片名或豆瓣链接，例如：python scripts/url.py \"沙丘\"  /  python scripts/url.py --douban 1292052")

    kinds = {k.strip().lower() for k in args.kind.split(",") if k.strip()}
    only_ids = {k.strip() for k in args.id.split(",") if k.strip()}
    mode = "tv" if (args.season is not None or args.episode is not None) else "movie"
    # 没显式指定 --kind / --id 时，按模式自动筛站：
    # 电影模式只出 movie + subtitle 站，剧集模式只出 tv + subtitle 站。
    auto_mode_filter = not only_ids and "all" in kinds
    mode_allowed = {"tv", "subtitle"} if mode == "tv" else {"movie", "subtitle"}

    rows = []
    for site in sites:
        site_kinds = site.get("kind") or ["movie"]
        detail_tpl = site.get("detail") if douban else None
        has_detail = bool(detail_tpl and "{douban}" in detail_tpl)
        if title:
            if auto_mode_filter and not (set(site_kinds) & mode_allowed):
                continue
        elif not has_detail:
            continue  # 只给了豆瓣 ID 时，没有 detail 模板的站点不出
        if "all" not in kinds and not (set(site_kinds) & kinds):
            continue
        if only_ids and site.get("id") not in only_ids:
            continue
        if has_detail:
            url = detail_tpl.replace("{douban}", douban)
            notes = ["豆瓣 ID 直达详情页"] + notes_for(site)
        else:
            url = build_url(
                site,
                title,
                year=args.year,
                season=args.season,
                episode=args.episode,
                quality=(args.quality or "").strip() or None,
            )
            notes = notes_for(site)
        rows.append(
            {
                "id": site.get("id", ""),
                "name": site.get("name", site.get("id", "?")),
                "kind": site_kinds,
                "lang": site.get("lang", []),
                "url": url,
                "notes": notes,
            }
        )

    if args.json:
        print(json.dumps(rows, ensure_ascii=False, indent=2))
    else:
        print(fmt_table(rows))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<title>cine-links</title>
<link rel="icon" href="data:,">
<style>
:root {
  --bg: #faf9f7; --fg: #1b1a17; --muted: #6d6961; --faint: #98938a;
  --line: #e5e1d9; --card: #ffffff; --tag: #efede7;
  --accent: #2e6f5e; --accent-fg: #ffffff; --accent-soft: #e6f0ec;
  --warn: #a8641f; --warn-soft: #f7ecdd;
}
@media (prefers-color-scheme: dark) {
  :root {
    --bg: #15151a; --fg: #ecebe5; --muted: #9d9a91; --faint: #75726b;
    --line: #2b2b33; --card: #1c1c23; --tag: #26262d;
    --accent: #66b9a1; --accent-fg: #0e1f1a; --accent-soft: #1d2f2a;
    --warn: #e0a866; --warn-soft: #33271a;
  }
}
* { box-sizing: border-box; }
html { -webkit-text-size-adjust: 100%; }
body {
  margin: 0; background: var(--bg); color: var(--fg);
  font: 15px/1.6 -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC",
    "Hiragino Sans GB", "Microsoft YaHei", sans-serif;
}
.wrap { max-width: 760px; margin: 0 auto; padding: 32px 20px 48px; }
h1 { margin: 0; font-size: 22px; font-weight: 600; letter-spacing: .2px; }
.sub { margin: 4px 0 0; color: var(--muted); font-size: 13px; }
.banner {
  margin: 18px 0 0; padding: 10px 12px; border: 1px solid var(--line);
  border-left: 3px solid var(--warn); background: var(--card);
  border-radius: 8px; font-size: 13px; color: var(--muted);
}
.banner[hidden] { display: none; }
.search { margin-top: 22px; }
#q {
  width: 100%; padding: 14px 16px; font-size: 17px; color: var(--fg);
  background: var(--card); border: 1px solid var(--line); border-radius: 12px;
  outline: none; -webkit-appearance: none;
}
#q:focus { border-color: var(--accent); }
.opt { display: flex; align-items: center; gap: 10px 14px; margin-top: 10px; font-size: 13px; color: var(--muted); flex-wrap: wrap; }
.opt label { display: inline-flex; align-items: center; gap: 4px; white-space: nowrap; }
.opt input, .opt select {
  padding: 6px 8px; font-size: 14px; color: var(--fg);
  background: var(--card); border: 1px solid var(--line); border-radius: 8px; outline: none;
}
.opt input { width: 62px; }
.opt input:focus, .opt select:focus { border-color: var(--accent); }
.opt .hint { color: var(--faint); font-size: 12px; }
.list { margin-top: 22px; display: flex; flex-direction: column; gap: 12px; }
.site {
  padding: 14px 16px; background: var(--card); border: 1px solid var(--line); border-radius: 12px;
}
.site-head { display: flex; gap: 14px; align-items: flex-start; justify-content: space-between; }
.meta { min-width: 0; flex: 1; }
.name { font-size: 15px; font-weight: 600; display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
.tag { font-size: 11px; font-weight: 400; padding: 1px 7px; border-radius: 999px; background: var(--tag); color: var(--muted); white-space: nowrap; }
.tag.gbk { background: var(--accent-soft); color: var(--accent); }
.tag.warn { background: var(--warn-soft); color: var(--warn); }
.note { margin-top: 3px; font-size: 13px; color: var(--muted); }
.url {
  margin-top: 4px; font-size: 12px; color: var(--faint);
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}
.actions { display: flex; gap: 8px; flex: 0 0 auto; }
.open {
  display: inline-block; padding: 8px 16px; border-radius: 8px; background: var(--accent);
  color: var(--accent-fg); text-decoration: none; font-size: 14px; font-weight: 500;
  white-space: nowrap;
}
.open.disabled { background: var(--tag); color: var(--muted); pointer-events: none; }
.copy {
  padding: 8px 10px; border-radius: 8px; border: 1px solid var(--line);
  background: transparent; color: var(--muted); font-size: 13px; cursor: pointer; white-space: nowrap;
}
.copy:hover { color: var(--fg); border-color: var(--muted); }
.live {
  margin-top: 12px; padding-top: 6px; border-top: 1px dashed var(--line);
  display: flex; flex-direction: column; font-size: 13px; color: var(--muted);
}
.live-hint, .live-empty { padding: 6px 0; font-size: 12px; color: var(--muted); }
.hit {
  display: block; padding: 7px 8px; margin: 0 -8px; border-radius: 8px;
  color: inherit; text-decoration: none;
}
a.hit:hover { background: var(--tag); }
.hit-title {
  font-size: 13px; color: var(--fg); line-height: 1.45; word-break: break-all;
  display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
}
a.hit:hover .hit-title { color: var(--accent); }
.hit-meta { display: flex; flex-wrap: wrap; gap: 4px 8px; align-items: center; margin-top: 3px; font-size: 12px; color: var(--muted); }
.mi { white-space: nowrap; }
.empty { padding: 28px 0; text-align: center; color: var(--muted); font-size: 14px; }
footer {
  margin-top: 28px; padding-top: 14px; border-top: 1px solid var(--line);
  font-size: 12px; color: var(--faint); display: flex; justify-content: space-between; gap: 12px; flex-wrap: wrap;
}
@media (max-width: 560px) {
  .open { padding: 8px 12px; }
  .opt .hint { flex-basis: 100%; }
}
</style>
</head>
<body>
<div class="wrap">
  <header>
    <h1>cine-links</h1>
    <p class="sub">个人站点索引 · 输片名，页面内看结果，点开自己挑</p>
  </header>

  <div id="banner" class="banner" hidden></div>

  <section class="search">
    <input id="q" type="search" placeholder="片名（英文更准），或粘贴豆瓣链接" autofocus autocomplete="off" enterkeyhint="search">
    <div class="opt">
      <label>年 <input id="year" type="number" inputmode="numeric" min="1900" max="2100" placeholder="—"></label>
      <label>季 <input id="season" type="number" inputmode="numeric" min="0" max="99" placeholder="—"></label>
      <label>集 <input id="episode" type="number" inputmode="numeric" min="0" max="99" placeholder="—"></label>
      <label>清晰度
        <select id="quality">
          <option value="">不限</option>
          <option value="720p">720p</option>
          <option value="1080p">1080p</option>
          <option value="2160p">2160p</option>
        </select>
      </label>
      <span class="hint">年/清晰度拼进 TPB 查询词；填季或集切剧集模式（只填季 = S01）</span>
    </div>
  </section>

  <section id="results" class="list"></section>

  <footer>
    <span>数据：sites.json · 重新生成：python build.py</span>
    <span id="count"></span>
  </footer>
</div>

<script>
(function () {
  "use strict";
  const DATA = /*__DATA__*/{};
  const SITES = DATA.sites || [];
  const LIVE = DATA.live || {};
  const GBK_TABLE = /*__GBK__*/"";
  const KIND_LABEL = { movie: "电影", tv: "剧集", subtitle: "字幕" };
  const TPB_CATS = { 201: "电影", 202: "电影 DVD", 203: "MV", 204: "短片", 205: "剧集", 206: "手持", 207: "高清电影", 208: "高清剧集", 209: "3D", 211: "4K" };
  const Q_RANK = { "2160p": 4, "1080p": 3, "720p": 2, "3D": 1 };

  let gbkMap = null;
  let ctrl = null;

  function pad2(n) {
    return n === null || n === undefined ? null : String(n).padStart(2, "0");
  }

  function pct(bytes) {
    let out = "";
    for (let i = 0; i < bytes.length; i++) {
      const b = bytes[i];
      if ((b >= 48 && b <= 57) || (b >= 65 && b <= 90) || (b >= 97 && b <= 122) ||
          b === 45 || b === 46 || b === 95 || b === 126) {
        out += String.fromCharCode(b);
      } else {
        out += "%" + (b < 16 ? "0" : "") + b.toString(16).toUpperCase();
      }
    }
    return out;
  }

  function toGbkBytes(text) {
    if (!gbkMap) {
      gbkMap = new Map();
      for (let i = 0; i < GBK_TABLE.length; i++) {
        const ch = GBK_TABLE[i];
        if (!gbkMap.has(ch)) gbkMap.set(ch, i);
      }
    }
    const out = [];
    for (const ch of text) {
      const cp = ch.codePointAt(0);
      if (cp < 0x80) { out.push(cp); continue; }
      const idx = gbkMap.get(ch);
      if (idx === undefined) { out.push(0x3f); continue; }
      const hi = 0x81 + Math.floor(idx / 190);
      const lo0 = idx % 190;
      out.push(hi, lo0 < 63 ? 0x40 + lo0 : 0x41 + lo0);
    }
    return out;
  }

  function encodeQuery(text, encoding) {
    if ((encoding || "utf-8").toLowerCase() === "gbk") return pct(toGbkBytes(text));
    return pct(new TextEncoder().encode(text));
  }

  // 占位缺值就替换成空串并合并空格（和 scripts/url.py 的 render 同规则）：
  // "{q} {s}{e} {quality}" 只给季 → "片名 S01"
  function renderTpl(tpl, values) {
    const out = tpl.replace(/\{(\w+)\}/g, (m, k) => {
      const v = values[k];
      return v === null || v === undefined ? "" : String(v);
    });
    return out.replace(/\s+/g, " ").trim();
  }

  function buildQuery(site, title, year, season, episode, quality) {
    const mode = season !== null || episode !== null ? "tv" : "movie";
    const tpl = mode === "tv"
      ? (site.tv_query || site.movie_query || "{q}")
      : (site.movie_query || "{q}");
    return renderTpl(tpl, {
      q: title,
      year: year,
      quality: quality,
      season: pad2(season),
      episode: pad2(episode),
      s: season !== null ? "S" + pad2(season) : null,
      e: episode !== null ? "E" + pad2(episode) : null,
    }) || title;
  }

  function buildUrl(site, title, year, season, episode, quality) {
    return site.search.replace("{q}", encodeQuery(buildQuery(site, title, year, season, episode, quality), site.encoding));
  }

  function doubanIdFrom(text) {
    const m = String(text).match(/douban\.com\/subject\/(\d+)/);
    return m ? m[1] : null;
  }

  function selectSites(mode) {
    return SITES.filter((site) => {
      const kinds = site.kind || ["movie"];
      return kinds.includes(mode) || kinds.includes("subtitle");
    });
  }

  function tpbCat(code) {
    return TPB_CATS[String(code)] || "视频";
  }

  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function num(id) {
    const raw = document.getElementById(id).value.trim();
    if (raw === "") return null;
    const n = parseInt(raw, 10);
    return Number.isNaN(n) ? null : n;
  }

  function copyText(text, btn) {
    const done = () => {
      const old = btn.textContent;
      btn.textContent = "已复制";
      setTimeout(() => { btn.textContent = old; }, 1200);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, () => fallbackCopy(text, done));
    } else {
      fallbackCopy(text, done);
    }
  }

  function fallbackCopy(text, done) {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); done(); } catch (e) { /* 忽略 */ }
    document.body.removeChild(ta);
  }

  async function fetchJSON(url, signal) {
    const res = await fetch(url, { signal: signal, headers: { accept: "application/json" } });
    if (!res.ok) throw new Error("HTTP " + res.status);
    return res.json();
  }

  function renderHits(box, hits) {
    box.textContent = "";
    for (const h of hits) {
      const row = el(h.url ? "a" : "div", "hit");
      if (h.url) {
        row.href = h.url;
        row.target = "_blank";
        row.rel = "noopener noreferrer";
      }
      row.appendChild(el("div", "hit-title", h.title));
      const meta = el("div", "hit-meta");
      for (const t of h.tags || []) if (t) meta.appendChild(el("span", "tag", t));
      for (const s of h.meta || []) if (s) meta.appendChild(el("span", "mi", s));
      if (meta.childNodes.length) row.appendChild(meta);
      box.appendChild(row);
    }
  }

  // YTS：官方 JSON API（CORS 为 *），页面直接可请求
  async function loadYts(box, title, year, quality, signal) {
    const status = box.appendChild(el("div", "live-empty", "搜索中…"));
    try {
      const limit = year === null ? 12 : 50;
      const maxHits = 8;
      const qs = new URLSearchParams({ query_term: title, limit: String(limit), sort_by: "seeds", order_by: "desc" });
      if (quality) qs.set("quality", quality);
      const hits = [];
      for (let page = 1; hits.length < maxHits; page++) {
        qs.set("page", String(page));
        const j = await fetchJSON(LIVE.yts_api + "?" + qs.toString(), signal);
        const data = j?.data || {};
        const movies = Array.isArray(data.movies) ? data.movies : [];
        for (const m of movies) {
          if (year !== null && String(m.year) !== String(year)) continue;
          let torrents = Array.isArray(m.torrents) ? m.torrents : [];
          if (quality) torrents = torrents.filter((t) => t.quality === quality);
          if (quality && !torrents.length) continue;
          const best = torrents.slice().sort((a, b) =>
            ((+b.seeds || 0) - (+a.seeds || 0)) || ((Q_RANK[b.quality] || 0) - (Q_RANK[a.quality] || 0))
          )[0] || {};
          const url = typeof m.url === "string" && /^https:\/\//.test(m.url) ? m.url : null;
          hits.push({
            title: m.title_long || m.title || "?",
            url: url,
            tags: [best.quality, best.type],
            meta: [best.size,
              best.seeds !== undefined ? "S " + best.seeds : null,
              best.peers !== undefined ? "L " + best.peers : null],
          });
          if (hits.length === maxHits) break;
        }
        const pageSize = Number(data.limit) || limit;
        const total = Number(data.movie_count) || 0;
        if (!movies.length || page * pageSize >= total) break;
      }
      if (!hits.length) {
        status.textContent = year !== null || quality
          ? "没有匹配（试去掉年/清晰度，或用英文原名）"
          : "没有结果（YTS 用英文/原片名搜）";
        return;
      }
      renderHits(box, hits);
    } catch (e) {
      if (e.name === "AbortError") return;
      status.textContent = "没取到结果（可直接点右上「打开」去 YTS 搜）";
    }
  }

  // TPB：apibay 没 CORS，走 live.tpb_proxy 中转（worker/），中转抓 piratebay.live 搜索页并解析成 JSON
  async function loadTpb(box, query, signal) {
    const status = box.appendChild(el("div", "live-empty", "搜索中…"));
    try {
      const base = String(LIVE.tpb_proxy).replace(/\/+$/, "");
      const j = await fetchJSON(base + "?q=" + encodeURIComponent(query), signal);
      const items = (j && Array.isArray(j.items) ? j.items : []).filter((x) => x && /^\d+$/.test(String(x.id || "")));
      if (!items.length) {
        status.textContent = "没有结果（换英文/原名，或去掉年/清晰度试试）";
        return;
      }
      renderHits(box, items.slice(0, 10).map((x) => ({
        title: x.name,
        url: LIVE.tpb_detail ? LIVE.tpb_detail.replace("{id}", x.id) : null,
        tags: [tpbCat(x.cat)],
        meta: [x.size,
          x.seeds !== null && x.seeds !== undefined ? "S " + x.seeds : null,
          x.leechers !== null && x.leechers !== undefined ? "L " + x.leechers : null],
      })));
    } catch (e) {
      if (e.name === "AbortError") return;
      status.textContent = "没取到（中转未就绪或网络问题，可点右上「打开」去 TPB 搜）";
    }
  }

  function build() {
    const rawTitle = document.getElementById("q").value.trim();
    const year = num("year");
    const season = num("season");
    const episode = num("episode");
    const quality = document.getElementById("quality").value || null;
    const list = document.getElementById("results");

    if (ctrl) ctrl.abort();
    list.textContent = "";

    if (!SITES.length) {
      list.appendChild(el("div", "empty", "sites.json 里还没有站点。加几条然后重新运行 python build.py。"));
      return;
    }

    const doubanId = doubanIdFrom(rawTitle);
    const title = doubanId ? "" : rawTitle;
    const mode = season !== null || episode !== null ? "tv" : "movie";
    let sites = selectSites(mode);
    if (doubanId) sites = sites.filter((s) => s.detail && s.detail.includes("{douban}"));
    if (!sites.length) {
      list.appendChild(el("div", "empty", doubanId ? "没有带 detail 模板的站点，无法按豆瓣 ID 直达。" : "没有匹配的站点。"));
      return;
    }

    const token = new AbortController();
    ctrl = token;

    for (const site of sites) {
      const url = doubanId
        ? site.detail.replace("{douban}", doubanId)
        : (title ? buildUrl(site, title, year, season, episode, quality) : null);

      const block = el("div", "site");
      const head = el("div", "site-head");
      const meta = el("div", "meta");

      const nameLine = el("div", "name");
      nameLine.appendChild(document.createTextNode(site.name || site.id || "?"));
      for (const k of site.kind || []) nameLine.appendChild(el("span", "tag", KIND_LABEL[k] || k));
      if ((site.encoding || "utf-8").toLowerCase() === "gbk") nameLine.appendChild(el("span", "tag gbk", "GBK"));
      if (site.needs_login) nameLine.appendChild(el("span", "tag warn", "需登录"));
      meta.appendChild(nameLine);

      if (site.note) meta.appendChild(el("div", "note", site.note));
      if (url) {
        const u = el("div", "url", url);
        u.title = url;
        meta.appendChild(u);
      }
      head.appendChild(meta);

      const actions = el("div", "actions");
      const a = el(url ? "a" : "span", "open" + (url ? "" : " disabled"), "打开");
      if (url) {
        a.href = url;
        a.target = "_blank";
        a.rel = "noopener noreferrer";
      }
      actions.appendChild(a);
      if (url) {
        const b = el("button", "copy", "复制");
        b.type = "button";
        b.addEventListener("click", () => copyText(url, b));
        actions.appendChild(b);
      }
      head.appendChild(actions);
      block.appendChild(head);

      // 页面内结果（只在输入了片名时请求；豆瓣链接模式只出详情页链接）
      if (!doubanId && title && site.live) {
        const box = el("div", "live");
        block.appendChild(box);
        if (site.live === "yts") {
          if (LIVE.yts_api) loadYts(box, title, year, quality, token.signal);
          else box.appendChild(el("div", "live-hint", "未配置 live.yts_api。"));
        } else if (site.live === "tpb") {
          if (LIVE.tpb_proxy) {
            loadTpb(box, buildQuery(site, title, year, season, episode, quality), token.signal);
          } else {
            box.appendChild(el("div", "live-hint", "页面内展示 TPB 结果需要中转：部署 worker/ 后把地址填进 sites.json 的 live.tpb_proxy，再 python build.py。"));
          }
        }
      }

      list.appendChild(block);
    }
  }

  let timer = null;
  function schedule() {
    clearTimeout(timer);
    timer = setTimeout(build, 400);
  }

  const demoCount = SITES.filter((s) => String(s.id || "").startsWith("demo-")).length;
  if (demoCount) {
    const banner = document.getElementById("banner");
    banner.textContent = "sites.json 里还有 " + demoCount +
      " 条占位示例（demo-*），换成真实站点后运行 python build.py 重新生成。";
    banner.hidden = false;
  }
  document.getElementById("count").textContent = SITES.length + " 个站点";

  for (const id of ["q", "year", "season", "episode"]) {
    document.getElementById(id).addEventListener("input", schedule);
  }
  document.getElementById("quality").addEventListener("change", schedule);
  build();
})();
</script>
</body>
</html>

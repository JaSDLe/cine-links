/**
 * cine-links TPB 中转（Cloudflare Worker）
 *
 * 静态页面不能直接 fetch piratebay.live（跨域，对方没给 CORS 头）。
 * 这个 Worker 替页面抓 https://piratebay.live/search/{q}/1/99/0 的结果页，解析成 JSON 返回并带 CORS，
 * 供 index.html 在页面内展示 TPB 搜索结果（点条目跳 piratebay.live/torrent/{id}/）。
 *
 * 部署：
 *   cd worker
 *   npx wrangler deploy
 * 部署后把地址（https://cine-links-proxy.<你的子域>.workers.dev）填进
 * 仓库根目录 sites.json 的 live.tpb_proxy，再运行 python build.py。
 */
const TPB_ORIGIN = "https://piratebay.live";
const TPB_NO_HITS = /\bNo hits\.\s*Try adding an asterisk in your? search phrase\b/i;
const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36";

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, OPTIONS",
  "access-control-allow-headers": "content-type",
};

export default {
  async fetch(request) {
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
    if (request.method !== "GET") return json({ error: "method not allowed" }, 405);

    const url = new URL(request.url);
    const q = (url.searchParams.get("q") || "").trim().replace(/\s+/g, " ");
    if (!q || q.length > 100) return json({ error: "q required (1-100 chars)" }, 400);

    const target = TPB_ORIGIN + "/search/" + encodeURIComponent(q) + "/1/99/0";
    let res;
    try {
      res = await fetch(target, {
        headers: { "user-agent": UA, accept: "text/html" },
        cf: { cacheTtl: 120, cacheEverything: true },
      });
    } catch (e) {
      return json({ error: "upstream fetch failed" }, 502);
    }
    if (!res.ok) return json({ error: "upstream " + res.status }, 502);

    const html = await res.text();
    const items = parseSearch(html);
    if (!items.length && !TPB_NO_HITS.test(html)) {
      return json({ error: "parse_failed", sample: html.slice(0, 180) }, 502);
    }

    return new Response(JSON.stringify({ query: q, count: items.length, items }), {
      status: 200,
      headers: {
        ...CORS,
        "content-type": "application/json; charset=utf-8",
        "cache-control": "public, max-age=60",
      },
    });
  },
};

function json(obj, status) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { ...CORS, "content-type": "application/json; charset=utf-8" },
  });
}

function decodeEntities(s) {
  return String(s)
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(parseInt(d, 10)))
    .replace(/&quot;/g, '"')
    .replace(/&#039;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

/**
 * 从 piratebay.live 搜索结果页 HTML 提取条目（经典 TPB 模板）：
 * - 标题锚点：href 含 /torrent/{id}/ 且 title="Details for {name}"
 * - 每条切片里再取：分类 /browse/{cat}、Size x GiB、末两列 <td align="right">做种/下载
 * 解析不到做种/下载时填 null，页面照常显示条目。
 */
export function parseSearch(html) {
  const anchors = [];
  const re = /<a\b([^>]*)>/gi;
  let m;
  while ((m = re.exec(html))) {
    const attrs = m[1];
    const href = (attrs.match(/href="([^"]*)"/i) || [])[1] || "";
    const idm = /\/torrent\/(\d+)\//.exec(href);
    if (!idm) continue;
    const tm = /title="Details for ([^"]*)"/i.exec(attrs);
    if (!tm) continue;
    anchors.push({ at: m.index, id: idm[1], name: decodeEntities(tm[1]) });
  }

  const items = [];
  for (let i = 0; i < anchors.length; i++) {
    const a = anchors[i];
    // 以所在 <tr> 为行边界：分类链接（vertTh 列）在标题锚点之前，做种/下载两列在之后
    const trStart = html.lastIndexOf("<tr", a.at);
    const trEnd = html.indexOf("</tr>", a.at);
    const chunk = html.slice(trStart === -1 ? a.at : trStart, trEnd === -1 ? a.at + 6000 : trEnd + 5);

    const cats = [...chunk.matchAll(/\/browse\/(\d+)/g)].map((x) => x[1]);
    const cat = cats.find((c) => c !== "200") || cats[0] || "";

    const sm = chunk.match(/Size[\s\S]{0,40}?([\d.]+)(?:&nbsp;|\s)*([KMGT]?i?B)/i);
    const size = sm ? sm[1] + " " + sm[2] : "";

    const sl = chunk.match(
      /<td[^>]*align="right"[^>]*>[\s\S]{0,40}?(\d+)[\s\S]{0,40}?<\/td>\s*<td[^>]*align="right"[^>]*>[\s\S]{0,40}?(\d+)[\s\S]{0,40}?<\/td>/i
    );

    items.push({
      id: a.id,
      name: a.name,
      cat: cat,
      size: size,
      seeds: sl ? Number(sl[1]) : null,
      leechers: sl ? Number(sl[2]) : null,
    });
  }
  return items;
}

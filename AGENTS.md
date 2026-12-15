# cine-links（给 agent 的说明）

本仓库是个人用的影视 / 剧集 / 字幕站点索引，输出“直达搜索链接”，不下载、不抓取。

用户要“找某部电影 / 剧集 / 字幕的链接”时：

1. 读 `SKILL.md`，按其步骤用 `scripts/url.py` 生成链接表格并原样回复。
2. 规则速览：只给链接；不抓页面、不下载、不绕登录 / 付费 / DRM；不自己拼 URL；片名照抄用户原文。
3. 站点清单只在 `sites.json` 维护（`{q}` 为编码后的查询串，查询词模板支持 `{year}` `{quality}` `{season}` `{episode}` `{s}` `{e}`，缺值的占位会被去掉）。
   改完跑 `python build.py` 重新生成 `index.html`。
4. 加新站点或换域名：改 `sites.json`，并更新该条 `last_checked`。

# cine-links

个人用的影视 / 剧集 / 字幕站点索引：一份 `sites.json`，同时供几个出口使用——**agent 当场拼直达链接**（`SKILL.md`）、**浏览器输片名看结果**（`index.html`，YTS / TPB 结果直接在页面里列出）、**豆瓣链接直达 SubHD 详情页**。只给链接、不代下载、不绕登录 / 付费 / DRM。

## 文件

| 文件 | 作用 |
|---|---|
| `sites.json` | 唯一事实源：站点、查询模板、`live` 配置 |
| `SKILL.md` | 给支持 Agent Skills 的 agent 用（Claude Code / Codex / Cursor / WorkBuddy…） |
| `AGENTS.md` | 兜底：不认 skill、只读项目说明的 agent |
| `scripts/url.py` | 命令行拼链接，`SKILL.md` 调它（Python 标准库，无依赖） |
| `templates/index.html.tpl` | 网页模板 |
| `build.py` | 把 `sites.json` 内联进模板，生成 `index.html` 和 `cine-links.user.js` |
| `cine-links.user.js` | 油猴脚本，在豆瓣和 SubHD 详情页添加站点跳转 |
| `worker/` | 可选的 Cloudflare Worker：TPB 结果页中转（页面内展示 TPB 结果才需要） |
| `install.sh` / `install.ps1` | 把本目录链接到各家 agent 的 skills 目录 |

## 加 / 改站点

`sites.json` 里每条站点字段：

| 字段 | 必填 | 说明 |
|---|---|---|
| `id` | 是 | 唯一短名，小写连字符 |
| `name` | 是 | 显示名 |
| `kind` | 是 | `movie` / `tv` / `subtitle` 的数组 |
| `lang` | 否 | `zh` / `en` |
| `search` | 是 | 搜索 URL，必须含 `{q}`（会替换为编码后的查询词） |
| `detail` | 否 | 详情页模板，占位 `{douban}`（豆瓣 subject ID）；SubHD：`https://www.subhd.tv/d/{douban}` |
| `userscript_hosts` | 否 | 油猴脚本额外内置匹配的 HTTPS 域名列表，用于同站镜像 |
| `movie_query` | 否 | 电影模式查询词模板，默认 `{q}` |
| `tv_query` | 否 | 剧集模式查询词模板，默认退回 `movie_query` |
| `live` | 否 | `yts` 或 `tpb`：该站在页面内展示结果时用哪个加载器 |
| `encoding` | 否 | `utf-8`（默认）或 `gbk` |
| `needs_login` | 否 | `true` 时在备注里标“需登录” |
| `note` | 否 | 任意备注 |
| `last_checked` | 否 | `YYYY-MM-DD`，换域名时顺手更新 |

查询词模板可用变量：`{q}` 片名、`{year}`、`{quality}`、`{season}`（两位补零）、`{episode}`（两位补零）、`{s}`（`S01`）、`{e}`（`E01`）。
**缺值的占位直接去掉并合并空格**：`{q} {s}{e} {quality}` 只给季 → `avatar S01`；季+集+清晰度 → `avatar S01E13 1080p`；`{q} {year} {quality}` 只给年 → `dune 2021`。所以模板里别把可选占位粘在中文词中间。

顶层配置：

```jsonc
"live": {
  "yts_api": "https://yts.pw/api/v2/list_movies.json",   // YTS 页面内结果：官方 API，有 CORS，直接可请求
  "tpb_proxy": "",                                        // TPB 页面内结果的中转地址；留空 = 只给搜索链接
  "tpb_detail": "https://piratebay.live/torrent/{id}/"    // TPB 结果条目点名后跳去的详情页
}
```

**换域名**：改该条 `search` / `tpb_detail` 的主机名，`last_checked` 更新为当天，提交。没有自动探测。

## 命令行

```sh
python scripts/url.py "dune" --year 2021 --quality 1080p
python scripts/url.py "avatar" --season 1                      # 剧集，只限季 → avatar S01
python scripts/url.py "avatar" --season 1 --episode 13 --quality 1080p
python scripts/url.py "沙丘" --kind subtitle
python scripts/url.py --douban 1292052                          # 豆瓣 ID → SubHD /d/{豆瓣ID} 详情页
python scripts/url.py "https://movie.douban.com/subject/1292052/"  # 豆瓣链接贴片名位置也认
python scripts/url.py "肖申克的救赎" --douban 1292052           # 同时给：SubHD 走详情页，其余站走搜索
python scripts/url.py --list
python scripts/url.py "沙丘" --json
```

输出一张 Markdown 表格（站点 / 类型 / 直达链接 / 备注），`--json` 给机器读。

不传 `--kind` 时按模式自动筛站：填了 `--season/--episode` 只列 `tv` + `subtitle` 站（剧集模式），否则只列 `movie` + `subtitle` 站（电影模式）；显式 `--kind` / `--id` 覆盖自动筛选。

## 当前站点（2026-12-15 实测）

| 站点 | kind | 搜索模板 / 查询词 | 说明 |
|---|---|---|---|
| SubHD | subtitle | `https://www.subhd.tv/search/{q}` | 中英文片名都能搜；`detail: https://www.subhd.tv/d/{douban}` 按豆瓣 subject ID 直达详情页（实测 1292052→肖申克的救赎、3001114→沙丘、3808604→危情三日） |
| YTS | movie | `.../browse-movies/{q}/all/all/0/featured/0/all` | 仅有电影；只认英文/原片名。`live: yts` 走官方 API v2（传片名和清晰度，客户端翻页筛年份） |
| The Pirate Bay | movie, tv | `.../search/{q}/1/99/0` | `movie_query: {q} {year} {quality}`、`tv_query: {q} {s}{e} {quality}`；`live: tpb` 经 `live.tpb_proxy` 抓 `piratebay.live` 搜索页解析 |

（YTS 另有 `https://yts.pw/ajax/search?query=...` 返回 JSON，是接口不是可读页；apibay.org 的 `q.php` 无 CORS 且实测对 `matrix`、`inception` 等单语返回 0，都未采用。）

## 页面内搜索结果

`index.html` 在站点卡片里直接列出结果条目（名称、分类、大小、S/L），点条目去详情页；卡片右上“打开”仍是完整搜索页链接。筛选字段：**年**（电影）、**季 / 集**（剧集；只填季 = `S01`）、**清晰度**（720p / 1080p / 2160p）。

- **YTS**：浏览器直接调官方 JSON API（`access-control-allow-origin: *`），零后端，本地双击 `index.html` 就能用。
- **TPB**：`piratebay.live` 不给 CORS，`curl` 在普通环境也常被 502，静态页无法直连，需要一个中转。仓库自带 `worker/`（一个 ~100 行的 Cloudflare Worker：抓 `https://piratebay.live/search/{q}/1/99/0` → 正则解析成 JSON → 加 CORS 返回）：

  ```sh
  cd worker
  npx wrangler deploy        # 首次会要求 wrangler login
  # 把输出里的 https://cine-links-proxy.<子域>.workers.dev 填进 sites.json → live.tpb_proxy
  python build.py
  ```

  中转未配置时，TPB 卡片只显示“需要中转”的提示和搜索链接，其它功能不受影响。Worker 识别到站点的无结果提示时返回空列表。无法识别页面时返回 `{"error":"parse_failed", sample}`，把 sample 发我即可修选择器。

## 生成网页

```sh
python build.py     # 生成 index.html（单文件，离线可用，手机也行）
```

`index.html` 已提交进仓库——GitHub Pages 直接开：Settings → Pages → Deploy from a branch → `main` / `/ (root)`，之后任何设备访问 `https://<你的用户名>.github.io/cine-links/`。

网页对 `encoding: gbk` 的站点也做 GBK 编码（GBK 表由 `build.py` 生成时内嵌，不联网）；输入豆瓣链接时只列带 `detail` 模板的站（SubHD）并直接给 `/d/{豆瓣ID}`。

## 安装油猴脚本

在 Tampermonkey 里新建脚本，把 [`cine-links.user.js`](cine-links.user.js) 的内容粘贴进去并保存，然后刷新详情页。在四个站点的页面导航附近可以打开「cine-links 设置」。TPB 首页的入口位于快捷导航下方，SubHD 窄屏入口位于站点菜单内。找不到导航区域时，入口会出现在页面内容上方。Tampermonkey 菜单也有同名入口。SubHD、YTS 和 TPB 可分别填写域名和开关，关闭后保留域名。升级会沿用已配置的域名。

配置后，豆瓣页提供「SubHD 字幕」直达链接。豆瓣和 SubHD 的电影页提供 YTS 和 TPB 搜索，剧集页提供 TPB 搜索。搜索优先使用页面上的英文或原片名。

配置并开启 SubHD 后，设置里会出现「SubHD 字幕增强」。「字幕排序」用「排序依据」选择下载次数、上传时间、评论数或点赞数，再用「排序方向」选择从多到少或从少到多，上传时间则用最新到最早或最早到最新。也可切回原顺序。列表缺失的计数排在末尾，同值沿用原顺序。「分集排序」控制剧集的分组顺序，提供集数正序、倒序和合集置顶。两组可分别关闭和记忆，电影页只显示字幕排序。

字幕筛选默认展开，可临时折叠，或在设置中修改默认状态。筛选项包括片源清晰度、格式、语言、双语标记、字幕来源和字幕组，可分别关闭。清晰度、格式、语言和来源可以在「管理筛选选项」里调整顺序，也可以设为「直接显示」「更多」或「隐藏」。双语标记可单选不限、已标注或未标注。字幕组的标记状态和具体组名可以组合筛选，同时保留只看带组名标记或未标注字幕组的方式。字幕语言支持匹配任一项或同时包含所选语言。排序和筛选均只处理本页已加载的字幕。「记住筛选」开启后会在其他详情页恢复已选条件。

SubHD 的「界面优化」可调整左侧排序与筛选面板的位置和尺寸。左侧空间足够时直接显示工具栏，空间较窄时点左下角「排序与筛选」展开。工具栏可以直接在「悬浮到左侧」和「固定在列表上方」之间切换，切换后会记住偏好。面板的最大高度可以留空，使用视口内可用高度。

「页面工具」的「回到顶部」适用于豆瓣电影、SubHD、YTS 和 TPB。页面向下滚动后，右下角出现按钮。可滚动的页面较短时，按钮也会更早出现。四个站点共用开关、位置和尺寸。

跳转用的域名随时可在脚本设置里改。脚本已内置匹配 YTS 的 `yts.pw`、`yts.gg`、`yts.bz`、`yts.lt`、`yts.am`、`yts.ag`，以及 TPB 的 `piratebay.live`、`piratebay.party`。使用脚本尚未声明的 SubHD、YTS 或 TPB 镜像时，在脚本中填写该域名，并在 Tampermonkey 设置里加一条「用户匹配」，格式为 `https://新域名/*`。已有的 `/d/*` 匹配范围仅覆盖详情页。站点路径仍在 `sites.json` 维护，运行 `python3.12 build.py` 可重新生成油猴脚本和网页。

发布到 Greasy Fork 时，使用生成的 `cine-links.user.js`，并在中文说明中列明页面按钮、三个可配置的目标站和首次配置步骤。只有点击链接时，目标站才会收到作为链接参数的作品 ID 或片名。保留 The Pirate Bay 搜索入口的版本，建议在发布表单勾选「成人内容」。[Greasy Fork 代码规则](https://greasyfork.org/zh-CN/help/code-rules)

## 装进各家 agent

**macOS / Linux**

```sh
sh install.sh          # 只链到检测到的那几家
sh install.sh --all    # 强制给所有家都建
```

**Windows（PowerShell）**

```powershell
.\install.ps1
.\install.ps1 -All
```

脚本会创建目录联接（junction，不需要管理员权限），把 `cine-links` 链到：

- `~/.agents/skills/cine-links`（Codex / Cursor / Gemini CLI / Antigravity / OpenCode 等共读）
- 检测到对应配置目录时：`~/.claude/skills/`、`~/.codex/skills/`、`~/.workbuddy/skills/`、`~/.cursor/skills/`、`~/.copilot/skills/`、`~/.gemini/skills/`、`~/.config/opencode/skills/`

已存在且不是指向本仓库的目录会跳过、不覆盖；想换位置就手动删掉那条链接再跑。也可以不用脚本：把整个 `cine-links` 目录复制/软链到上面任意 skills 目录（文件夹名保持 `cine-links`）即可。

## 边界

只给链接，不提供磁力/种子文件、不代下载、不绕登录 / 付费 / DRM。网页会请求 YTS 官方 API 和你的 TPB 中转来在页面内展示结果（`worker/` 只做搜索页抓取与转发，不做下载）；站点可用性以你点开为准。

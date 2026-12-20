// ==UserScript==
// @name         cine-links 影视跳转
// @name:zh-CN   cine-links 影视跳转
// @namespace    https://github.com/JaSDLe/cine-links
// @version      1.11.2
// @description  豆瓣和 SubHD 影视跳转，SubHD 字幕排序与筛选，豆瓣、SubHD、YTS 和 TPB 悬浮回到顶部。
// @description:zh-CN 豆瓣和 SubHD 影视跳转，SubHD 字幕排序与筛选，豆瓣、SubHD、YTS 和 TPB 悬浮回到顶部。
// @match        https://movie.douban.com/*
// @match        https://*.subhd.me/*
// @match        https://*.subhd.one/*
// @match        https://*.subhdtw.com/*
// @match        https://*.subhd.tv/*
// @match        https://*.yts.pw/*
// @match        https://*.yts.gg/*
// @match        https://*.yts.bz/*
// @match        https://*.yts.lt/*
// @match        https://*.yts.am/*
// @match        https://*.yts.ag/*
// @match        https://*.piratebay.live/*
// @match        https://*.piratebay.party/*
// @noframes
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
// @run-at       document-end
// ==/UserScript==

(function () {
  "use strict";

  const routes = {"subhd": {"hostnames": ["subhd.tv"], "search": "/search/{q}", "detail": "/d/{douban}"}, "yts": {"hostnames": ["yts.pw", "yts.gg", "yts.bz", "yts.lt", "yts.am", "yts.ag"], "search": "/browse-movies/{q}/all/all/0/featured/0/all"}, "piratebay": {"hostnames": ["piratebay.live", "piratebay.party"], "search": "/search/{q}/1/99/0"}};
  const siteLabels = { subhd: "SubHD", yts: "YTS", piratebay: "TPB" };
  const settingsKey = "cineLinksSettings";
  const sortKey = "subtitleOrder";
  const filterKey = "subtitleFilters";
  const sortModes = {
    original: "原顺序", downloads: "下载次数", uploaded: "上传时间", comments: "评论数", likes: "点赞数",
  };
  const filterGroups = {
    quality: "片源清晰度", format: "字幕格式", language: "字幕语言",
    bilingual: "双语标记", source: "字幕来源", team: "字幕组",
  };
  const markedTeam = ":with-team";
  const unmarkedTeam = ":without-team";
  const teamStates = { "": "不限字幕组", [markedTeam]: "只看字幕组", [unmarkedTeam]: "未标注字幕组" };
  const filterNames = { "2160p": "2160p / 4K", "4320p": "4320p / 8K", "2k": "2K", unknown: "未注明" };
  const optionPlacements = { direct: "直接显示", more: "更多", hidden: "隐藏" };
  const filterCatalog = {
    quality: {
      direct: ["2160p", "1080p", "unknown"],
      more: ["4320p", "2k", "1440p", "720p", "576p", "540p", "480p", "360p"],
    },
    format: {
      direct: ["ASS", "SRT", "SUP", "unknown"],
      more: ["SSA", "SUB", "VTT", "IDX", "SMI", "TTML", "SCC", "SBV", "LRC"],
    },
    language: {
      direct: ["简体中文", "英语", "unknown"],
      more: ["繁体中文", "日语", "韩语", "法语", "德语", "俄语", "西班牙语", "阿拉伯语", "葡萄牙语",
        "意大利语", "荷兰语", "土耳其语", "波兰语", "瑞典语", "其它"],
    },
    source: {
      direct: ["精选推荐", "原创翻译", "官方字幕", "其他来源", "AI 校对"],
      more: ["机器翻译", "unknown"],
    },
  };
  const floatingFields = {
    tools: {
      title: "左侧排序与筛选", reset: "恢复面板默认", fields: {
        left: ["距左", 24, 8, 120], top: ["距顶", 150, 16, 200],
        width: ["宽度", 248, 180, 480], height: ["最大高度", null, 100, 900],
      },
    },
    top: {
      title: "右下角回到顶部", reset: "恢复按钮默认", fields: {
        right: ["距右", 70, 8, 120], bottom: ["距底", 100, 8, 120],
        width: ["宽度", 112, 100, 240], height: ["高度", 44, 44, 120],
      },
    },
  };
  const episodeOrders = { original: "原顺序", ascending: "集数正序", descending: "集数倒序" };
  const isDouban = location.hostname === "movie.douban.com";
  const subject = location.pathname.match(isDouban ? /^\/subject\/(\d+)\/?$/ : /^\/d\/(\d+)\/?$/);
  const heading = subject && document.querySelector(isDouban ? "#content h1" : "h1.view-text");

  const titleNode = heading?.querySelector(isDouban ? '[property="v:itemreviewed"]' : "a[href]") || heading;
  const title = titleNode?.textContent.replace(/\s+/g, " ").trim().replace(/\s*[（(]\d{4}[）)]$/, "") || "";
  const cjk = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u;
  const latin = /\p{Script=Latin}/u;

  function searchTitle() {
    const words = title.split(" ");
    const lastLocalizedWord = words.findLastIndex((word) => cjk.test(word));
    if (lastLocalizedWord === -1) return title;

    const original = words.slice(lastLocalizedWord + 1).join(" ");
    if (latin.test(original) || /^\d+$/.test(original)) return original;

    const labels = document.querySelectorAll(isDouban ? "#info .pl" : "b");
    const aliasLabel = Array.from(labels).find((label) => /^又名\s*[:：]?$/.test(label.textContent.trim()));
    const aliases = (aliasLabel?.nextSibling?.textContent || "")
      .replace(/^\s*[:：]/, "")
      .split(/\s+\/\s+/)
      .map((name) => name.trim())
      .filter((name) => latin.test(name) && !cjk.test(name));
    return aliases.find((name) => /^[\x20-\x7e]+$/.test(name)) || aliases[0] || title;
  }

  const doubanInfo = document.getElementById("info")?.textContent || "";
  const ogType = document.querySelector('meta[property="og:type"]')?.content || "";
  const subhdType = heading?.nextElementSibling?.querySelector(".rounded-pill")?.textContent.trim() || "";
  const isSeries = isDouban
    ? /(?:首播|集数|单集片长)\s*[:：]/.test(doubanInfo) || ogType === "video.tv_show"
    : /^(?:电视|電視|剧集|劇集|电视剧|電視劇|影集)$/.test(subhdType);

  const query = title ? searchTitle() : "";
  const encoded = encodeURIComponent(query).replace(/[!'()*]/g, (char) =>
    "%" + char.charCodeAt(0).toString(16).toUpperCase()
  );

  function normalizeOrigin(input) {
    const value = typeof input === "string" ? input.trim() : "";
    if (!value) return "";
    try {
      const url = new URL(value.includes("://") ? value : `https://${value}`);
      if (url.protocol === "https:" && !url.username && !url.password &&
          url.pathname === "/" && !url.search && !url.hash) {
        return url.origin;
      }
    } catch {
      return null;
    }
    return null;
  }

  function normalizeFloatingLayout(widget, stored) {
    return Object.fromEntries(Object.entries(floatingFields[widget].fields).map(([key, [, fallback, min, max]]) => {
      const value = stored?.[key];
      return [key, Number.isInteger(value) ? Math.max(min, Math.min(max, value)) : fallback];
    }));
  }

  const savedSettings = GM_getValue(settingsKey, {});
  const legacyOrigins = GM_getValue("siteOrigins", {});
  const savedFilters = GM_getValue(filterKey, {});
  let settings = {
    sites: Object.fromEntries(Object.keys(siteLabels).map((site) => {
      const previous = savedSettings?.sites?.[site];
      const origin = normalizeOrigin(previous?.origin ?? legacyOrigins?.[site]) || "";
      return [site, { origin, enabled: previous?.enabled ?? Boolean(origin) }];
    })),
    subtitles: {
      sortEnabled: savedSettings?.subtitles?.sortEnabled !== false,
      modes: Object.fromEntries(Object.keys(sortModes).map((mode) => [
        mode, savedSettings?.subtitles?.modes?.[mode] !== false,
      ])),
      episodeSortEnabled: savedSettings?.subtitles?.episodeSortEnabled ??
        (savedSettings?.subtitles?.sortEnabled !== false && savedSettings?.subtitles?.episodeSort !== false),
      rememberOrder: savedSettings?.subtitles?.rememberOrder === true,
      rememberEpisodeOrder: savedSettings?.subtitles?.rememberEpisodeOrder ??
        (savedSettings?.subtitles?.rememberOrder === true),
      filterEnabled: savedSettings?.subtitles?.filterEnabled !== false,
      groups: Object.fromEntries(Object.keys(filterGroups).map((key) => [
        key, savedSettings?.subtitles?.groups?.[key] !== false,
      ])),
      rememberFilters: savedSettings?.subtitles?.rememberFilters ?? (savedFilters?.rememberSelection === true),
      filterCollapsed: savedSettings?.subtitles?.filterCollapsed === true,
      floatingTools: savedSettings?.subtitles?.floatingTools !== false,
      filterLayout: savedSettings?.subtitles?.filterLayout || {},
      floatingLayout: { tools: normalizeFloatingLayout("tools", savedSettings?.subtitles?.floatingLayout?.tools) },
    },
    pageTools: {
      backToTop: (savedSettings?.pageTools?.backToTop ?? savedSettings?.subtitles?.backToTop) !== false,
      top: normalizeFloatingLayout("top", savedSettings?.pageTools?.top ?? savedSettings?.subtitles?.floatingLayout?.top),
    },
  };

  function siteOnPage() {
    if (isDouban) return "douban";
    const { hostname, port } = location;
    const isDomain = (domain) => domain && (hostname === domain || hostname.endsWith("." + domain));
    if (["subhd.me", "subhd.one", "subhdtw.com"].some(isDomain)) return "subhd";
    const known = Object.keys(routes).find((key) => routes[key].hostnames.some(isDomain));
    if (known) return known;
    return Object.keys(settings.sites).find((key) => {
      const origin = settings.sites[key].origin;
      if (!origin) return false;
      const configured = new URL(origin);
      return port === configured.port && hostname.replace(/^www\./, "") === configured.hostname.replace(/^www\./, "");
    });
  }

  const currentSite = siteOnPage();
  if (!currentSite || document.getElementById("cine-links-style")) return;
  const isDetailPage = Boolean(heading && (isDouban || currentSite === "subhd"));
  const pageRoot = document.documentElement;
  const navigationSlots = {
    douban: [
      ".TalionNav .header-bar", ".TalionNav .nav-wrap", "#db-global-nav .top-nav-info",
      "#db-nav-movie .nav-items ul", "#db-global-nav .global-nav-items ul",
    ],
    subhd: ["nav.navbar #navbar .navbar-nav", "nav.navbar .navbar-nav"],
    yts: [
      "header.nav-bar .nav-links.nav-link-guest", "header.nav-bar .nav-links",
      "#main-navigation .nav-links", "#main-navigation ul", "#main-navigation",
      "#header .nav-links", ".navbar-collapse .navbar-nav", "header.nav-bar",
    ],
    piratebay: ["#navlinks", ".navlinks", "#header nav ul", "#topnav", "#top-nav"],
  };
  const genericHeaderSlots = ["header nav ul", "header nav", '[role="banner"] [role="navigation"]', "body > nav[aria-label]"];
  let subtitleController;

  function makeElement(tag, content) {
    const element = document.createElement(tag);
    if (content !== undefined) element.textContent = content;
    return element;
  }

  function checkbox(text, checked) {
    const input = makeElement("input");
    input.type = "checkbox";
    input.checked = checked;
    const label = makeElement("label");
    label.append(input, " ", text);
    return { label, input };
  }

  function selectElement(choices) {
    const select = makeElement("select");
    for (const [value, text] of Object.entries(choices)) {
      const option = makeElement("option", text);
      option.value = value;
      select.append(option);
    }
    return select;
  }

  function groupBox(title) {
    const fieldset = makeElement("fieldset");
    fieldset.append(makeElement("legend", title));
    return fieldset;
  }

  function subhdEnabled(configuration) {
    return configuration.sites.subhd.enabled && Boolean(configuration.sites.subhd.origin);
  }

  function filterOptionsFor(key, observed, layout) {
    const defaults = filterCatalog[key];
    const saved = layout[key];
    const used = new Set();
    const parts = Object.fromEntries(Object.keys(optionPlacements).map((place) => {
      const values = (saved || defaults)[place];
      return [place, Array.isArray(values) ? values.filter((value) => {
        if (typeof value !== "string" || !value || used.has(value)) return false;
        used.add(value);
        return true;
      }) : []];
    }));
    for (const value of new Set([...defaults.direct, ...defaults.more, ...observed])) {
      if (!used.has(value)) parts.more.push(value);
    }
    return parts;
  }

  function validFilterSelection(key, values, preferences) {
    if (!preferences.groups[key] || !Array.isArray(values)) return [];
    const hidden = preferences.filterLayout[key]?.hidden;
    const kept = [...new Set(values)].filter((value) =>
      typeof value === "string" && value && !(Array.isArray(hidden) && hidden.includes(value))
    );
    if (key === "bilingual") {
      const choices = kept.filter((value) => value === "yes" || value === "no");
      return choices.length === 1 ? choices : [];
    }
    if (key === "team") {
      const { state, name } = teamFilters(kept);
      return [state, name].filter(Boolean);
    }
    return kept;
  }

  function teamFilters(values) {
    return {
      state: values.find((value) => Object.hasOwn(teamStates, value)) || "",
      name: values.find((value) => !Object.hasOwn(teamStates, value)) || "",
    };
  }

  function clearHiddenRememberedFilters() {
    const stored = GM_getValue(filterKey, {});
    if (!settings.subtitles.rememberFilters) {
      GM_setValue(filterKey, { rememberSelection: false });
    } else if (stored?.rememberSelection === true) {
      const included = Object.fromEntries(Object.keys(filterGroups).map((key) => [
        key, validFilterSelection(key, stored[key], settings.subtitles),
      ]));
      GM_setValue(filterKey, { ...stored, ...included });
    }
  }

  function storeRememberedOrder(changes) {
    const order = { ...GM_getValue(sortKey, {}), ...changes };
    const { modes, rememberOrder, rememberEpisodeOrder } = settings.subtitles;
    const remembered = {};
    if (rememberOrder && Object.hasOwn(sortModes, order.item)) {
      remembered.item = modes[order.item] ? order.item : "original";
      remembered.direction = order.direction === "ascending" ? "ascending" : "descending";
    }
    if (rememberEpisodeOrder) {
      if (Object.hasOwn(episodeOrders, order.episode)) remembered.episode = order.episode;
      if (order.pinCollection === true) remembered.pinCollection = true;
    }
    GM_setValue(sortKey, remembered);
  }

  const nav = document.createElement("nav");
  nav.id = "cine-links-jumps";
  nav.setAttribute("aria-label", "影视站点跳转");
  function addJump(site, label, path, token, value) {
    const { origin, enabled } = settings.sites[site];
    if (!enabled || !origin || !path || !value) return;
    const link = document.createElement("a");
    link.href = origin + path.replaceAll(token, value);
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = label;
    if (token === "{q}") link.title = "搜索：" + query;
    nav.appendChild(link);
  }

  function renderLinks() {
    if (!isDetailPage) return;
    nav.replaceChildren();
    if (isDouban) addJump("subhd", "SubHD 字幕", routes.subhd?.detail, "{douban}", subject[1]);
    if (!isSeries) addJump("yts", "YTS", routes.yts?.search, "{q}", encoded);
    addJump("piratebay", "TPB", routes.piratebay?.search, "{q}", encoded);
    nav.hidden = !nav.childElementCount;
  }

  function subhdAccountLink() {
    if (window.innerWidth < 992 && document.querySelector("nav.navbar #navbar .navbar-nav")) return null;
    const accountLinks = [...document.querySelectorAll("a")].filter((link) =>
      /^(设置|設定)$/.test(link.textContent.trim()) &&
      (!heading || link.compareDocumentPosition(heading) & Node.DOCUMENT_POSITION_FOLLOWING)
    );
    return accountLinks.find((link) => {
      const region = link.closest("table") || link.parentElement?.parentElement;
      return region && region !== document.body && [...region.querySelectorAll("a")].some((neighbor) =>
        /^(退出|登出|注销|登出登录|退出登录|退出登入|登出登入|登出帳號|注销登录)$/.test(neighbor.textContent.trim())
      );
    }) || document.querySelector('.bg-dark .float-end a[href="/set/reg"]');
  }

  function settingsMount() {
    const account = currentSite === "subhd" ? subhdAccountLink() : null;
    if (account) return { after: account, reference: account };
    const container = [...navigationSlots[currentSite], ...genericHeaderSlots]
      .flatMap((selector) => [...document.querySelectorAll(selector)])
      .find((item) => {
        if (item === nav || item.closest("[hidden]")) return false;
        if (currentSite === "subhd") return true;
        for (let node = item; node && node !== document.body; node = node.parentElement) {
          if (getComputedStyle(node).display === "none") return false;
        }
        return true;
      });
    if (container) {
      if (currentSite === "piratebay" && container.matches("#navlinks, .navlinks")) {
        return { below: container };
      }
      const reference = [...container.querySelectorAll("a[href]")].find((link) => link.textContent.trim());
      return { container, reference };
    }
    const content = heading || document.querySelector("main h1, #content h1, main, #content");
    return { fallback: content || document.body };
  }

  function addSettingsButton() {
    const button = makeElement("button");
    button.id = "cine-links-settings-button";
    button.type = "button";
    button.setAttribute("aria-label", "cine-links 设置");
    button.setAttribute("aria-haspopup", "dialog");
    const wordmark = makeElement("span", "cine-links");
    wordmark.className = "cine-links-settings-wordmark";
    button.append(wordmark, " 设置");
    button.addEventListener("click", showSettings);
    const item = makeElement("li");
    item.className = "cine-links-settings-item";
    const row = makeElement("div");
    row.className = "cine-links-settings-row";
    let mountedAt;
    let usingFallback = false;

    function placeButton() {
      const { after, below, container, reference, fallback } = settingsMount();
      const target = after || below || container || fallback;
      const color = reference && getComputedStyle(reference).color;
      if (color) button.style.setProperty("--cine-header-text", color);
      else button.style.removeProperty("--cine-header-text");
      if (button.isConnected && target === mountedAt) return;
      const restoreFocus = button === document.activeElement;
      mountedAt = target;
      usingFallback = Boolean(fallback);
      item.remove();
      row.remove();
      button.classList.toggle("cine-links-settings-inline", Boolean(after || container));
      row.classList.toggle("cine-links-settings-below-nav", Boolean(below));

      if (after) {
        after.after(button);
      } else if (below) {
        row.append(button);
        below.after(row);
      } else if (container?.matches("ul, ol")) {
        item.append(button);
        container.append(item);
      } else if (container) container.append(button);
      else {
        row.append(button);
        if (fallback === document.body) fallback.prepend(row);
        else if (fallback.matches("main, #content")) fallback.prepend(row);
        else fallback.before(row);
      }
      if (restoreFocus) button.focus({ preventScroll: true });
    }

    placeButton();
    const refreshTheme = () => {
      syncSiteTheme();
      placeButton();
    };
    window.addEventListener("load", refreshTheme, { once: true });
    window.addEventListener("resize", placeButton, { passive: true });
    const themeObserver = new MutationObserver(refreshTheme);
    for (const element of [pageRoot, document.body]) {
      themeObserver.observe(element, { attributes: true, attributeFilter: ["class", "data-bs-theme", "data-theme", "style"] });
    }
    let queued = false;
    const observer = new MutationObserver(() => {
      if (queued || (button.isConnected && !usingFallback)) return;
      queued = true;
      window.requestAnimationFrame(() => {
        queued = false;
        placeButton();
      });
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }

  function syncSiteTheme() {
    if (currentSite === "subhd" && isDetailPage) {
      nav.style.setProperty("--cine-jump-color", getComputedStyle(heading).color);
    }
    for (const element of [document.body, pageRoot]) {
      const theme = element.dataset.bsTheme || element.dataset.theme;
      if (theme === "dark" || theme === "light") {
        pageRoot.dataset.cineLinksTheme = theme;
        return;
      }
      if (element.classList.contains("dark") || element.classList.contains("dark-mode") ||
          element.classList.contains("theme-dark")) {
        pageRoot.dataset.cineLinksTheme = "dark";
        return;
      }
    }
    for (const element of [document.body, pageRoot]) {
      const channels = getComputedStyle(element).backgroundColor.match(/[\d.]+/g)?.map(Number);
      if (!channels || channels.length < 3 || (channels[3] ?? 1) < 0.9) continue;
      const [red, green, blue] = channels;
      pageRoot.dataset.cineLinksTheme = red * 0.2126 + green * 0.7152 + blue * 0.0722 < 126 ? "dark" : "light";
      return;
    }
    pageRoot.dataset.cineLinksTheme = "auto";
  }

  function makeFilterLayoutEditor() {
    const draft = { ...settings.subtitles.filterLayout };
    const panel = makeElement("details");
    const category = selectElement(Object.fromEntries(
      Object.keys(filterCatalog).map((key) => [key, filterGroups[key]])
    ));
    const categoryLabel = makeElement("label");
    categoryLabel.append("筛选分类 ", category);
    const reset = makeElement("button", "恢复本组默认");
    reset.type = "button";
    const controls = makeElement("div");
    controls.className = "cine-links-settings-options";
    controls.append(categoryLabel, reset);
    const list = makeElement("div");
    list.className = "cine-links-option-editor";
    panel.append(makeElement("summary", "管理筛选选项"), controls, list);
    const status = makeElement("output");
    status.setAttribute("aria-live", "polite");
    status.className = "cine-links-option-status";
    panel.append(status);

    function render(focus) {
      const key = category.value;
      const observed = subtitleController?.available?.[key] || [];
      const groups = filterOptionsFor(key, observed, draft);
      list.replaceChildren();
      let focusTarget;
      for (const [place, values] of Object.entries(groups)) {
        if (!values.length) continue;
        const rows = makeElement("div");
        rows.append(makeElement("strong", optionPlacements[place]));
        for (const [index, value] of values.entries()) {
          const name = filterNames[value] || value;
          const row = makeElement("div");
          row.className = "cine-links-option-row";
          const location = selectElement(optionPlacements);
          location.setAttribute("aria-label", `${name}的显示位置`);
          location.value = place;
          location.addEventListener("change", () => {
            values.splice(index, 1);
            groups[location.value].push(value);
            draft[key] = groups;
            status.textContent = `${name}已移到${optionPlacements[location.value]}`;
            render(value);
          });
          row.append(makeElement("span", name), location);
          if (place !== "hidden") {
            for (const [offset, symbol, text] of [[-1, "↑", "上移"], [1, "↓", "下移"]]) {
              const button = makeElement("button", symbol);
              button.type = "button";
              button.setAttribute("aria-label", `${text}${name}`);
              const target = index + offset;
              button.disabled = target < 0 || target >= values.length;
              button.addEventListener("click", () => {
                [values[index], values[target]] = [values[target], values[index]];
                draft[key] = groups;
                status.textContent = `${name}已${text}`;
                render(value);
              });
              row.append(button);
            }
          }
          rows.append(row);
          if (focus === value) focusTarget = location;
        }
        list.append(rows);
      }
      focusTarget?.focus();
      reset.disabled = !Object.hasOwn(draft, key);
    }

    panel.addEventListener("toggle", () => { if (panel.open) render(); });
    category.addEventListener("change", () => render());
    reset.addEventListener("click", () => {
      delete draft[category.value];
      render();
      status.textContent = "已恢复本组默认";
      category.focus();
    });
    return { panel, draft };
  }

  function makeFloatingLayoutEditor(widget, values) {
    const { title, reset: resetText, fields } = floatingFields[widget];
    const panel = makeElement("details");
    const grid = makeElement("div");
    grid.className = "cine-links-pixel-fields";
    const inputs = Object.fromEntries(Object.entries(fields).map(([key, [name, fallback, min, max]]) => {
      const label = makeElement("label", `${name}（px）`);
      const input = makeElement("input");
      input.type = "number";
      input.min = min;
      input.max = max;
      input.step = 1;
      input.value = values[key] ?? "";
      input.placeholder = fallback ?? "自动";
      input.addEventListener("invalid", () => { panel.open = true; });
      label.append(input);
      grid.append(label);
      return [key, input];
    }));
    const reset = makeElement("button", resetText);
    reset.type = "button";
    reset.addEventListener("click", () => {
      for (const [key, [, fallback]] of Object.entries(fields)) inputs[key].value = fallback ?? "";
    });
    panel.append(makeElement("summary", title), grid, reset);
    return { panel, read: () => Object.fromEntries(Object.entries(inputs).map(([key, input]) => [
      key, input.value === "" ? fields[key][1] : input.valueAsNumber,
    ])) };
  }

  function showSettings() {
    if (document.getElementById("cine-links-settings-dialog")) return;
    const dialog = makeElement("dialog");
    dialog.id = "cine-links-settings-dialog";
    const title = makeElement("h2", "cine-links 设置");
    title.id = "cine-links-settings-title";
    dialog.setAttribute("aria-labelledby", title.id);
    const form = makeElement("form");
    const sites = groupBox("站点与域名");
    sites.append(makeElement("p", "豆瓣使用固定域名。关闭站点时保留已填写的域名。"));
    const siteFields = Object.fromEntries(Object.entries(siteLabels).map(([site, name]) => {
      const { label, input: enabled } = checkbox(name, settings.sites[site].enabled);
      const origin = makeElement("input");
      origin.type = "text";
      origin.value = settings.sites[site].origin.replace(/^https:\/\//, "");
      origin.placeholder = "域名或 HTTPS 地址";
      origin.setAttribute("aria-label", `${name} 域名`);
      origin.autocomplete = "off";
      origin.spellcheck = false;
      const row = makeElement("div");
      row.className = "cine-links-site-row";
      row.append(label, origin);
      sites.append(row);
      return [site, { enabled, origin }];
    }));

    const subtitles = makeElement("details");
    subtitles.open = currentSite === "subhd";
    subtitles.append(makeElement("summary", "SubHD 字幕增强"));
    const sort = groupBox("字幕排序");
    const sortEnabled = checkbox("显示字幕排序", settings.subtitles.sortEnabled);
    const sortOptions = makeElement("div");
    sortOptions.className = "cine-links-settings-options";
    const modes = Object.fromEntries(Object.entries(sortModes).map(([value, name]) => {
      const field = checkbox(name, settings.subtitles.modes[value]);
      sortOptions.append(field.label);
      return [value, field.input];
    }));
    const rememberOrder = checkbox("记住字幕排序", settings.subtitles.rememberOrder);
    sort.append(sortEnabled.label, sortOptions, rememberOrder.label);

    const episodeSorting = groupBox("分集排序");
    const episodeSort = checkbox("显示分集排序与合集置顶", settings.subtitles.episodeSortEnabled);
    const rememberEpisodeOrder = checkbox("记住分集排序与合集置顶", settings.subtitles.rememberEpisodeOrder);
    episodeSorting.append(makeElement("p", "用于调整剧集的分组顺序。"), episodeSort.label, rememberEpisodeOrder.label);

    const filtering = groupBox("字幕筛选");
    const filterEnabled = checkbox("显示字幕筛选", settings.subtitles.filterEnabled);
    const filterOptions = makeElement("div");
    filterOptions.className = "cine-links-settings-options";
    const groups = Object.fromEntries(Object.entries(filterGroups).map(([key, name]) => {
      const field = checkbox(name, settings.subtitles.groups[key]);
      filterOptions.append(field.label);
      return [key, field.input];
    }));
    const rememberFilters = checkbox("记住筛选", settings.subtitles.rememberFilters);
    const filterCollapsed = checkbox("默认折叠筛选区", settings.subtitles.filterCollapsed);
    const filterLayout = makeFilterLayoutEditor();
    filtering.append(filterEnabled.label, filterOptions, rememberFilters.label, filterCollapsed.label, filterLayout.panel);
    const layout = groupBox("界面优化");
    const floatingTools = checkbox("左侧悬浮排序与筛选", settings.subtitles.floatingTools);
    const toolsLayout = makeFloatingLayoutEditor("tools", settings.subtitles.floatingLayout.tools);
    layout.append(floatingTools.label, toolsLayout.panel);
    subtitles.append(sort, episodeSorting, filtering, layout);

    const pageTools = groupBox("页面工具");
    const backToTop = checkbox("显示回到顶部", settings.pageTools.backToTop);
    const topLayout = makeFloatingLayoutEditor("top", settings.pageTools.top);
    pageTools.append(backToTop.label, topLayout.panel);

    function updateSettingsFields() {
      const subhd = siteFields.subhd;
      subtitles.hidden = !subhd.enabled.checked || !normalizeOrigin(subhd.origin.value);
      for (const input of Object.values(modes)) input.disabled = !sortEnabled.input.checked;
      rememberOrder.input.disabled = !sortEnabled.input.checked ||
        !Object.values(modes).some((input) => input.checked);
      rememberEpisodeOrder.input.disabled = !episodeSort.input.checked;
      for (const input of Object.values(groups)) input.disabled = !filterEnabled.input.checked;
      const canFilter = filterEnabled.input.checked && Object.values(groups).some((input) => input.checked);
      rememberFilters.input.disabled = !canFilter;
      filterCollapsed.input.disabled = !canFilter;
    }

    const actions = makeElement("div");
    actions.className = "cine-links-settings-actions";
    const cancel = makeElement("button", "取消");
    cancel.type = "button";
    cancel.addEventListener("click", () => dialog.close());
    const save = makeElement("button", "保存设置");
    save.type = "submit";
    actions.append(cancel, save);
    form.append(title, sites, pageTools, subtitles, actions);
    form.addEventListener("input", (event) => {
      event.target.setCustomValidity?.("");
      updateSettingsFields();
    });
    form.addEventListener("change", updateSettingsFields);
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const chosenSites = {};
      for (const [site, fields] of Object.entries(siteFields)) {
        const origin = normalizeOrigin(fields.origin.value);
        if (origin === null || (fields.enabled.checked && !origin)) {
          fields.origin.setCustomValidity("请填写域名或不含路径的 HTTPS 地址。");
          fields.origin.reportValidity();
          return;
        }
        chosenSites[site] = { origin, enabled: fields.enabled.checked };
      }
      const previous = settings;
      settings = {
        sites: chosenSites,
        subtitles: {
          sortEnabled: sortEnabled.input.checked,
          modes: Object.fromEntries(Object.entries(modes).map(([key, input]) => [key, input.checked])),
          episodeSortEnabled: episodeSort.input.checked,
          rememberOrder: rememberOrder.input.checked,
          rememberEpisodeOrder: rememberEpisodeOrder.input.checked,
          filterEnabled: filterEnabled.input.checked,
          groups: Object.fromEntries(Object.entries(groups).map(([key, input]) => [key, input.checked])),
          rememberFilters: rememberFilters.input.checked,
          filterCollapsed: filterCollapsed.input.checked,
          floatingTools: floatingTools.input.checked,
          filterLayout: filterLayout.draft,
          floatingLayout: { tools: toolsLayout.read() },
        },
        pageTools: { backToTop: backToTop.input.checked, top: topLayout.read() },
      };
      GM_setValue(settingsKey, settings);
      storeRememberedOrder();
      clearHiddenRememberedFilters();
      dialog.close();
      renderLinks();
      syncBackToTop();
      syncSubtitles(previous);
    });
    dialog.addEventListener("close", () => dialog.remove(), { once: true });
    dialog.append(form);
    document.body.append(dialog);
    updateSettingsFields();
    dialog.showModal();
  }

  function addStyles() {
    const style = makeElement("style");
    style.id = "cine-links-style";
    style.textContent = `
      :root[data-cine-links-site] {
        --cine-accent-light: #1754a0;
        --cine-accent-dark: #a8ccff;
        --cine-ui-accent: var(--cine-accent-light);
        --cine-ui-on-accent: #fff;
        --cine-ui-scheme: light dark;
      }
      :root[data-cine-links-site="douban"] { --cine-accent-light: #316488; --cine-accent-dark: #a5c9e6; }
      :root[data-cine-links-site="yts"] { --cine-accent-light: #406c18; --cine-accent-dark: #bee28d; }
      :root[data-cine-links-site="piratebay"] { --cine-accent-light: #49437b; --cine-accent-dark: #c4bef2; }
      :root[data-cine-links-theme="light"] { --cine-ui-scheme: light; }
      :root[data-cine-links-theme="dark"] {
        --cine-ui-scheme: dark;
        --cine-ui-accent: var(--cine-accent-dark);
        --cine-ui-on-accent: #141b25;
      }
      @media (prefers-color-scheme: dark) {
        :root[data-cine-links-theme="auto"] {
          --cine-ui-accent: var(--cine-accent-dark);
          --cine-ui-on-accent: #141b25;
        }
      }
      :is(#cine-links-settings-button, #cine-links-settings-dialog, #cine-links-subtitle-tools,
          #cine-links-tools-toggle, #cine-links-back-to-top, #cine-links-jumps) {
        color-scheme: var(--cine-ui-scheme);
        --cine-ui-border: color-mix(in srgb, CanvasText 24%, Canvas);
        --cine-ui-tint: color-mix(in srgb, var(--cine-ui-accent) 12%, Canvas);
      }
      [data-cine-links-hidden], #cine-links-jumps[hidden], #cine-links-subtitle-tools[hidden],
      #cine-links-tools-toggle[hidden], #cine-links-back-to-top[hidden],
      #cine-links-settings-dialog [hidden] { display: none !important; }
      #cine-links-settings-button {
        display: inline-flex; align-items: center; gap: 4px; min-height: 24px; padding: 3px 7px;
        border: 1px solid var(--cine-ui-border); border-radius: 6px; color: var(--cine-ui-accent);
        background: Canvas; font: inherit; font-size: .92em; line-height: 1.45;
        white-space: nowrap; cursor: pointer;
      }
      #cine-links-settings-button.cine-links-settings-inline {
        margin-inline-start: 4px; color: var(--cine-header-text, inherit); border-color: transparent;
        background: transparent;
      }
      #cine-links-settings-button:hover { background: var(--cine-ui-tint); }
      #cine-links-settings-button.cine-links-settings-inline:hover {
        background: color-mix(in srgb, currentColor 12%, transparent);
      }
      .cine-links-settings-item { list-style: none; align-self: center; }
      .cine-links-settings-row { display: flex; justify-content: flex-end; margin-block: 4px; padding-inline: 8px; }
      .cine-links-settings-below-nav { justify-content: center; }
      #cine-links-jumps { display: flex; flex-wrap: wrap; gap: 6px; margin: 6px 0 10px; font-size: 13px; }
      #cine-links-jumps > a {
        padding: 2px 7px; border: 1px solid transparent; border-radius: 5px;
        color: var(--cine-ui-accent); line-height: 1.55; text-decoration: none;
      }
      #cine-links-jumps > a:hover { background: var(--cine-ui-tint); }
      :root[data-cine-links-site="subhd"] #cine-links-jumps > a {
        color: var(--cine-jump-color, CanvasText); border-color: color-mix(in srgb, currentColor 55%, transparent);
      }
      :root[data-cine-links-site="subhd"] #cine-links-jumps > a:hover {
        background: color-mix(in srgb, currentColor 12%, transparent);
      }
      :is(#cine-links-settings-button, #cine-links-tools-toggle, #cine-links-back-to-top,
          #cine-links-jumps > a):focus-visible {
        outline: 2px solid currentColor; outline-offset: 2px;
      }
      #cine-links-settings-dialog {
        width: min(540px, 92vw); max-height: 90vh; padding: 16px; border: 1px solid var(--cine-ui-border);
        border-radius: 12px; overflow: auto; background: Canvas; color: CanvasText;
        font: inherit; font-size: 14px; line-height: 1.5;
      }
      #cine-links-settings-dialog::backdrop { background: rgb(0 0 0 / 38%); }
      #cine-links-settings-dialog form { display: grid; gap: 10px; margin: 0; }
      #cine-links-settings-dialog h2 { margin: 0; font-size: 20px; }
      #cine-links-settings-dialog fieldset,
      #cine-links-subtitle-tools fieldset { min-width: 0; margin: 0; padding: 0; border: 0; }
      #cine-links-settings-dialog fieldset {
        display: grid; gap: 7px; padding: 8px 0; border-bottom: 1px solid color-mix(in srgb, CanvasText 20%, Canvas);
      }
      #cine-links-settings-dialog legend, #cine-links-subtitle-tools legend {
        float: none; width: auto; margin: 0; padding: 0; font: inherit; font-weight: 650;
      }
      #cine-links-settings-dialog p { margin: 0; font-size: 12px; }
      #cine-links-settings-dialog summary { font-weight: 650; cursor: pointer; }
      #cine-links-settings-dialog input[type="checkbox"], #cine-links-subtitle-tools input { margin: 0; vertical-align: middle; }
      #cine-links-settings-dialog input[type="text"], #cine-links-settings-dialog input[type="number"],
      #cine-links-settings-dialog select, #cine-links-subtitle-tools select {
        min-width: 0; padding: 3px 6px; border: 1px solid var(--cine-ui-border); border-radius: 5px;
        background: Canvas; color: CanvasText; font: inherit;
      }
      #cine-links-settings-dialog .cine-links-site-row {
        display: grid; grid-template-columns: 6.5em minmax(0, 1fr); gap: 8px; align-items: center;
      }
      #cine-links-settings-dialog .cine-links-settings-options,
      #cine-links-settings-dialog .cine-links-settings-actions,
      #cine-links-subtitle-tools .cine-links-controls {
        display: flex; align-items: center; flex-wrap: wrap; gap: 6px 10px;
      }
      #cine-links-settings-dialog .cine-links-settings-options { padding-inline-start: 12px; }
      #cine-links-settings-dialog .cine-links-pixel-fields {
        display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px 10px; margin: 6px 0;
      }
      #cine-links-settings-dialog .cine-links-pixel-fields label { display: grid; gap: 3px; }
      #cine-links-settings-dialog .cine-links-option-editor, #cine-links-settings-dialog .cine-links-option-status {
        display: grid; gap: 4px; margin-top: 5px;
      }
      #cine-links-settings-dialog .cine-links-option-row {
        display: grid; align-items: center; grid-template-columns: minmax(0, 1fr) auto auto auto; gap: 4px;
        margin-top: 3px;
      }
      #cine-links-settings-dialog .cine-links-option-row span { overflow-wrap: anywhere; }
      #cine-links-settings-dialog .cine-links-option-row button { padding-inline: 5px; }
      #cine-links-settings-dialog .cine-links-settings-actions { justify-content: flex-end; }
      #cine-links-settings-dialog button {
        padding: 4px 10px; border: 1px solid var(--cine-ui-border); border-radius: 5px; font: inherit;
        background: Canvas; color: CanvasText;
      }
      #cine-links-settings-dialog button[type="submit"] {
        background: var(--cine-ui-accent); border-color: var(--cine-ui-accent); color: var(--cine-ui-on-accent);
      }
      #cine-links-subtitle-tools { display: grid; gap: 8px; margin: 0 0 12px; font-size: 13px; }
      #cine-links-subtitle-tools .cine-links-switch-dock { justify-self: end; }
      #cine-links-subtitle-tools.cine-links-floating-tools {
        position: fixed; z-index: 1025; margin: 0; padding: 10px;
        box-sizing: border-box; left: max(var(--cine-tools-left), env(safe-area-inset-left));
        width: min(var(--cine-tools-width), calc(100vw - max(var(--cine-tools-left), env(safe-area-inset-left)) - 12px));
        bottom: calc(var(--cine-tools-bottom, 12px) + 50px + env(safe-area-inset-bottom));
        max-height: min(var(--cine-tools-height, 100dvh), calc(100dvh - var(--cine-tools-bottom, 12px) - 62px - env(safe-area-inset-bottom) - env(safe-area-inset-top)));
        overflow-y: auto; overscroll-behavior-y: contain;
        border: 1px solid var(--cine-ui-border); border-radius: 10px; background: Canvas; color: CanvasText;
        box-shadow: 0 4px 18px rgb(0 0 0 / 16%);
      }
      #cine-links-subtitle-tools.cine-links-wide-tools {
        top: max(var(--cine-tools-top), env(safe-area-inset-top)); bottom: auto;
        max-height: min(var(--cine-tools-height, 100dvh), calc(100dvh - max(var(--cine-tools-top), env(safe-area-inset-top)) - 12px));
      }
      #cine-links-tools-toggle, #cine-links-back-to-top {
        position: fixed; z-index: 1026; bottom: max(12px, env(safe-area-inset-bottom));
        min-height: 42px; padding: 6px 11px; border: 1px solid var(--cine-ui-border); border-radius: 8px;
        background: Canvas; color: var(--cine-ui-accent); font: inherit; font-size: 13px; font-weight: 600;
        line-height: 1.4; cursor: pointer;
        box-shadow: 0 3px 12px rgb(0 0 0 / 14%);
      }
      :is(#cine-links-tools-toggle, #cine-links-back-to-top):hover { background: var(--cine-ui-tint); }
      #cine-links-tools-toggle {
        left: max(var(--cine-tools-left), env(safe-area-inset-left));
        bottom: max(var(--cine-tools-bottom, 12px), env(safe-area-inset-bottom));
      }
      #cine-links-back-to-top {
        box-sizing: border-box; right: max(var(--cine-top-right), env(safe-area-inset-right));
        bottom: max(var(--cine-top-bottom), env(safe-area-inset-bottom));
        width: min(var(--cine-top-width), calc(100vw - max(var(--cine-top-right), env(safe-area-inset-right)) - 12px));
        height: var(--cine-top-height);
      }
      #cine-links-subtitle-tools summary { width: fit-content; cursor: pointer; font-weight: 650; }
      #cine-links-subtitle-tools .cine-links-filter-fields { display: grid; gap: 8px; margin-block: 5px; }
      #cine-links-subtitle-tools .cine-links-filter-options label {
        display: inline-flex; align-items: center; gap: 5px; padding: 2px 7px;
        border: 1px solid #a4adb8; border-radius: 4px; cursor: pointer;
      }
      #cine-links-subtitle-tools .cine-links-filter-options label:has(input:checked) {
        border-color: var(--cine-ui-accent); background: var(--cine-ui-tint);
      }
    `;
    document.head.append(style);
  }

  const hiddenAttribute = "data-cine-links-hidden";

  let backToTopButton;

  function updateBackToTopVisibility() {
    if (!backToTopButton) return;
    const scroller = document.scrollingElement || pageRoot;
    const scrollRange = scroller.scrollHeight - scroller.clientHeight;
    const threshold = scrollRange > 0 ? Math.min(320, Math.max(1, Math.ceil(scrollRange / 2))) : 320;
    backToTopButton.hidden = window.scrollY < threshold;
  }

  function syncBackToTop() {
    if (!settings.pageTools.backToTop || !siteOnPage()) {
      backToTopButton?.remove();
      backToTopButton = undefined;
      return;
    }
    if (!backToTopButton) {
      backToTopButton = makeElement("button", "↑ 回到顶部");
      backToTopButton.id = "cine-links-back-to-top";
      backToTopButton.type = "button";
      backToTopButton.setAttribute("aria-label", "回到顶部");
      backToTopButton.addEventListener("click", () => {
        const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        window.scrollTo({ top: 0, behavior: reduceMotion ? "instant" : "smooth" });
      });
      document.body.append(backToTopButton);
    }
    for (const [key, value] of Object.entries(settings.pageTools.top)) {
      backToTopButton.style.setProperty(`--cine-top-${key}`, `${value}px`);
    }
    updateBackToTopVisibility();
  }

  function identifyEpisode(heading) {
    const text = heading?.textContent.normalize("NFKC").replace(/\s+/g, " ").trim() || "";
    if (/^(?:第\s*\d+\s*季\s*)?(?:合集|全季)(?:字幕)?$/.test(text)) return { collection: true };
    const match = text.match(/^(?:第\s*(\d+)\s*季\s*)?第\s*(\d+)\s*集$/);
    return match ? { season: Number(match[1] || 0), episode: Number(match[2]) } : null;
  }

  function uploadTimestamp(row, now) {
    const cell = row.children[2];
    const time = cell?.querySelector("time[datetime]");
    const stamp = cell?.querySelector(".text-black-50");
    for (const label of [
      time?.dateTime, stamp?.getAttribute("datetime"), stamp?.getAttribute("title"),
      stamp?.getAttribute("data-bs-original-title"), stamp?.getAttribute("data-bs-title"), stamp?.textContent,
    ]) {
      const full = label?.trim();
      if (/^\d{4}-\d{2}-\d{2}/.test(full || "")) {
        const timestamp = Date.parse(full);
        if (Number.isFinite(timestamp)) return timestamp;
      }
      const short = full?.match(/^(\d{2})-(\d{2})\s+(\d{2}):(\d{2})$/);
      if (!short) continue;
      const [month, day, hours, minutes] = short.slice(1).map(Number);
      const beijingOffset = 8 * 60 * 60 * 1000;
      const year = new Date(now + beijingOffset).getUTCFullYear();
      for (const candidate of [year, year - 1]) {
        const local = new Date(Date.UTC(candidate, month - 1, day, hours, minutes));
        if (local.getUTCMonth() !== month - 1 || local.getUTCDate() !== day || hours > 23 || minutes > 59) continue;
        const timestamp = local.getTime() - beijingOffset;
        if (timestamp <= now) return timestamp;
      }
    }
    return null;
  }

  function readCount(text) {
    const digits = text?.replace(/[\s,，]/g, "");
    if (!/^\d+$/.test(digits || "")) return null;
    const value = Number(digits);
    return Number.isSafeInteger(value) ? value : null;
  }

  function createSubtitleController() {
    const rowLink = '.view-text > a[href^="/a/"]';
    const list = [...document.querySelectorAll(".bg-white.shadow-sm.rounded-3.mb-5")].find((candidate) =>
      [...candidate.children].some((child) => child.classList.contains("row") && child.querySelector(rowLink))
    );
    if (!list) return null;

    const resolutions = /\b(?:(?:360|480|540|576|720|1080|1440|2160|4320)[pi]|[248]k)\b/gi;
    const formats = /\b(?:SRT|ASS|SSA|SUB|SUP|VTT|IDX|SMI|TTML|SCC|SBV|LRC)\b/gi;
    const bilingualTag = /^(?:双语|雙語)$/;
    const languageAliases = new Map([
      ["简体", "简体中文"], ["簡體", "简体中文"], ["簡體中文", "简体中文"],
      ["繁体", "繁体中文"], ["繁體", "繁体中文"], ["繁體中文", "繁体中文"],
      ["英文", "英语"], ["英語", "英语"], ["日語", "日语"], ["韓語", "韩语"],
      ["法語", "法语"], ["德語", "德语"], ["俄語", "俄语"], ["西班牙語", "西班牙语"],
      ["阿拉伯語", "阿拉伯语"], ["葡萄牙語", "葡萄牙语"], ["意大利語", "意大利语"],
      ["義大利語", "意大利语"], ["荷蘭語", "荷兰语"], ["土耳其語", "土耳其语"],
      ["波蘭語", "波兰语"], ["瑞典語", "瑞典语"], ["其他", "其它"],
    ]);
    const sourceAliases = new Map([
      ["其他来源", "其他来源"], ["其它来源", "其他来源"], ["其他來源", "其他来源"],
      ["官方字幕", "官方字幕"], ["官方译本", "官方字幕"], ["官方譯本", "官方字幕"],
      ["机器翻译", "机器翻译"], ["機器翻譯", "机器翻译"],
      ["AI校对", "AI 校对"], ["AI校對", "AI 校对"],
      ["精选推荐", "精选推荐"], ["精選推薦", "精选推荐"],
      ["原创翻译", "原创翻译"], ["原創翻譯", "原创翻译"],
    ]);
    const sourceName = (text) => sourceAliases.get(text.replace(/\s+/g, "").toUpperCase());
    const children = [...list.children];
    const entries = [];
    const blocks = [];
    const starts = new Map();
    const managedNodes = new Set();
    const now = Date.now();
    let block;

    for (const row of children) {
      if (row === entries.at(-1)?.divider) continue;
      const title = row.classList.contains("row") ? row.querySelector(rowLink) : null;
      if (!title) {
        block = null;
        continue;
      }
      if (!block) {
        const previous = row.previousElementSibling;
        const episode = identifyEpisode(previous);
        const header = episode ? previous : null;
        block = { header, episode, entries: [] };
        blocks.push(block);
        starts.set(header || row, block);
        if (header) managedNodes.add(header);
      }

      const tags = row.querySelector(".f11");
      const languageTags = [...(tags?.querySelectorAll(".fw-bold") || [])].map((tag) => tag.textContent.trim());
      const qualities = (title.textContent.toLowerCase().match(resolutions) || [])
        .map((value) => ({ "4k": "2160p", "8k": "4320p" })[value] || value);
      const subtitleFormats = [...(tags?.querySelectorAll(".text-secondary") || [])]
        .flatMap((tag) => tag.textContent.toUpperCase().match(formats) || []);
      const sourceBadges = [...(tags?.querySelectorAll(":scope > .rounded.text-white, :scope > .badge") || [])];
      const sources = [...new Set([
        ...sourceBadges.map((tag) => sourceName(tag.textContent) || tag.textContent.trim()),
        ...[...(tags?.querySelectorAll("span, a") || [])].map((tag) => sourceName(tag.textContent)),
      ].filter(Boolean))];
      const languages = languageTags
        .filter((tag) => tag && !bilingualTag.test(tag) && !sourceName(tag) && !sources.includes(tag))
        .map((tag) => languageAliases.get(tag) || tag);
      const teamLinks = [...(title.parentElement?.querySelectorAll('a[href^="/zu/"]') || [])];
      const teamNames = [...new Set(teamLinks.map((link) => link.textContent.trim()).filter(Boolean))];
      const downloadText = row.querySelector(":scope > :nth-child(2) .text-secondary")?.textContent;
      const comments = tags?.querySelector("svg.bi-chat, svg.bi-chat-dots");
      const likes = tags?.querySelector(":scope > .text-danger > svg, svg.bi-hand-thumbs-up");
      const divider = row.nextElementSibling?.tagName === "HR" ? row.nextElementSibling : null;
      const entry = {
        row, divider, index: entries.length, downloads: readCount(downloadText),
        uploaded: uploadTimestamp(row, now),
        comments: readCount(comments?.parentElement?.textContent), likes: readCount(likes?.parentElement?.textContent),
        hasTeam: teamLinks.length > 0,
        tags: {
          quality: qualities, format: subtitleFormats, language: languages, source: sources, team: teamNames,
          bilingual: [languageTags.some((tag) => bilingualTag.test(tag)) ? "yes" : "no"],
        },
      };
      managedNodes.add(row);
      if (divider) managedNodes.add(divider);
      entries.push(entry);
      block.entries.push(entry);
    }

    const layout = children.flatMap((node) =>
      starts.has(node) ? [starts.get(node)] : managedNodes.has(node) ? [] : [node]
    );
    const episodeBlocks = blocks.filter((group) => group.episode);
    const hasMultipleEpisodes = episodeBlocks.filter((group) => !group.episode.collection).length > 1;
    const hasCollection = episodeBlocks.length > 1 && episodeBlocks.some((group) => group.episode.collection);
    const hasSortableSubtitles = blocks.some((group) => group.entries.length > 1);
    const available = Object.fromEntries(Object.keys(filterGroups).map((key) => [
      key, new Set(entries.flatMap(({ tags }) => tags[key].length ? tags[key] : ["unknown"])),
    ]));
    const hasTeams = entries.some((entry) => entry.hasTeam);
    const hasUnmarkedTeams = entries.some((entry) => !entry.hasTeam);
    const storedFilters = GM_getValue(filterKey, {});
    const storedOrder = GM_getValue(sortKey, {});
    const rememberFilters = settings.subtitles.rememberFilters && storedFilters?.rememberSelection === true;
    const selected = Object.fromEntries(Object.keys(filterGroups).map((key) => [
      key, rememberFilters ? validFilterSelection(key, storedFilters[key], settings.subtitles) : [],
    ]));
    const order = {
      item: settings.subtitles.rememberOrder && Object.hasOwn(sortModes, storedOrder?.item) ? storedOrder.item : "original",
      direction: settings.subtitles.rememberOrder && storedOrder?.direction === "ascending" ? "ascending" : "descending",
      episode: settings.subtitles.rememberEpisodeOrder && Object.hasOwn(episodeOrders, storedOrder?.episode)
        ? storedOrder.episode : "original",
      pinCollection: settings.subtitles.rememberEpisodeOrder && storedOrder?.pinCollection === true,
    };
    let languageMode = rememberFilters && storedFilters?.languageMode === "all" ? "all" : "any";
    let filterExpanded = !settings.subtitles.filterCollapsed;
    let toolbar;
    let active = false;
    let toolsDrawerOpen = false;
    const dockSwitch = makeElement("button");
    dockSwitch.type = "button";
    dockSwitch.className = "btn btn-sm btn-outline-secondary cine-links-switch-dock";
    dockSwitch.addEventListener("click", () => {
      const floatingTools = !settings.subtitles.floatingTools;
      toolsDrawerOpen = floatingTools;
      settings.subtitles.floatingTools = floatingTools;
      const stored = GM_getValue(settingsKey, {});
      GM_setValue(settingsKey, { ...stored, subtitles: { ...stored?.subtitles, floatingTools } });
      updateToolsDock();
      if (!floatingTools) toolbar.scrollIntoView?.({ block: "nearest" });
    });
    const toolsToggle = makeElement("button");
    toolsToggle.id = "cine-links-tools-toggle";
    toolsToggle.type = "button";
    toolsToggle.setAttribute("aria-controls", "cine-links-subtitle-tools");
    toolsToggle.addEventListener("click", () => {
      toolsDrawerOpen = !toolsDrawerOpen;
      updateToolsDock();
    });
    window.addEventListener("resize", updateToolsDock);
    if (typeof ResizeObserver === "function") new ResizeObserver(updateToolsDock).observe(list);

    function updateToolsDock() {
      if (!toolbar?.isConnected) return;
      const { floatingTools: floating, floatingLayout: { tools } } = settings.subtitles;
      const { backToTop, top } = settings.pageTools;
      const railWidth = Math.min(tools.width, Math.floor(list.getBoundingClientRect().left) - tools.left - 12);
      const wide = floating && railWidth >= Math.min(210, tools.width);
      const drawer = floating && !wide;
      dockSwitch.textContent = floating ? "固定在列表上方" : "悬浮到左侧";
      toolbar.classList.toggle("cine-links-floating-tools", floating);
      toolbar.classList.toggle("cine-links-wide-tools", wide);
      toolbar.style.setProperty("--cine-tools-width", `${wide ? railWidth : tools.width}px`);
      toolbar.style.setProperty("--cine-tools-left", `${tools.left}px`);
      toolbar.style.setProperty("--cine-tools-top", `${tools.top}px`);
      if (tools.height === null) toolbar.style.removeProperty("--cine-tools-height");
      else toolbar.style.setProperty("--cine-tools-height", `${tools.height}px`);
      const expanded = drawer && toolsDrawerOpen;
      toolbar.hidden = drawer && !expanded;
      toolsToggle.hidden = !drawer;
      toolsToggle.setAttribute("aria-expanded", String(expanded));
      toolsToggle.textContent = expanded ? "收起排序与筛选" : "排序与筛选";
      toolsToggle.style.setProperty("--cine-tools-left", `${tools.left}px`);
      const wouldOverlap = drawer && backToTop &&
        tools.left + toolsToggle.offsetWidth + top.right + top.width + 8 > window.innerWidth;
      const bottom = `${wouldOverlap ? top.bottom + top.height + 8 : 12}px`;
      toolbar.style.setProperty("--cine-tools-bottom", bottom);
      toolsToggle.style.setProperty("--cine-tools-bottom", bottom);
    }

    function saveEpisodeOrder() {
      if (settings.subtitles.rememberEpisodeOrder) {
        storeRememberedOrder({ episode: order.episode, pinCollection: order.pinCollection });
      }
    }

    function saveFilters() {
      if (settings.subtitles.rememberFilters) {
        GM_setValue(filterKey, { rememberSelection: true, ...selected, languageMode });
      }
    }

    function arrangeRows() {
      const preferences = settings.subtitles;
      const itemOrder = active && preferences.sortEnabled && preferences.modes[order.item] ? order.item : "original";
      const episodeOrder = active && preferences.episodeSortEnabled ? order.episode : "original";
      const pin = active && preferences.episodeSortEnabled && order.pinCollection;
      const movableEpisodes = episodeBlocks.filter((group) => !group.episode.collection);
      if (episodeOrder !== "original") {
        const direction = episodeOrder === "ascending" ? 1 : -1;
        movableEpisodes.sort((a, b) => direction * (
          a.episode.season - b.episode.season || a.episode.episode - b.episode.episode
        ));
      }
      const collections = episodeBlocks.filter((group) => group.episode.collection);
      let episodeIndex = 0;
      const reordered = pin ? [...collections, ...movableEpisodes] : episodeBlocks.map((group) =>
        group.episode.collection ? group : movableEpisodes[episodeIndex++]
      );
      let groupIndex = 0;
      const desired = layout.flatMap((part) => {
        if (part instanceof Element) return [part];
        const group = part.episode ? reordered[groupIndex++] : part;
        const direction = order.direction === "ascending" ? 1 : -1;
        const items = itemOrder === "original" ? group.entries : group.entries.slice().sort((a, b) => {
          const left = a[itemOrder];
          const right = b[itemOrder];
          if (left === right) return a.index - b.index;
          if (left === null) return 1;
          if (right === null) return -1;
          return direction * (left - right);
        });
        const rows = items.flatMap(({ row, divider }) => divider ? [row, divider] : [row]);
        return group.header ? [group.header, ...rows] : rows;
      });
      let anchor = null;
      for (const node of desired.reverse()) {
        if (node.parentNode !== list) continue;
        if (managedNodes.has(node) && node.nextElementSibling !== anchor) list.insertBefore(node, anchor);
        anchor = node;
      }
    }

    function applyFilters() {
      const filter = active && settings.subtitles.filterEnabled;
      const { state, name: teamName } = teamFilters(selected.team);
      const criteria = Object.entries(selected)
        .filter(([key, values]) => filter && settings.subtitles.groups[key] && values.length)
        .map(([key, values]) => [key, key === "team" && state === unmarkedTeam ? [unmarkedTeam] : values]);
      let visible = 0;
      for (const group of blocks) {
        let groupVisible = 0;
        for (const entry of group.entries) {
          const show = criteria.every(([key, values]) => {
            if (key === "team") {
              if (state === unmarkedTeam) return !entry.hasTeam;
              return (state !== markedTeam || entry.hasTeam) && (!teamName || entry.tags.team.includes(teamName));
            }
            const tags = entry.tags[key];
            const contains = (value) => value === "unknown" ? !tags.length : tags.includes(value);
            return key === "language" && languageMode === "all" ? values.every(contains) : values.some(contains);
          });
          entry.row.toggleAttribute(hiddenAttribute, !show);
          entry.divider?.toggleAttribute(hiddenAttribute, !show);
          if (show) groupVisible++;
        }
        group.header?.toggleAttribute(hiddenAttribute, !groupVisible);
        visible += groupVisible;
      }
      return { visible, count: criteria.reduce((total, [, values]) => total + values.length, 0) };
    }

    function addOrderControls() {
      const preferences = settings.subtitles;
      const enabledModes = Object.fromEntries(Object.entries(sortModes).filter(([key]) => preferences.modes[key]));
      if (preferences.sortEnabled && hasSortableSubtitles && Object.keys(enabledModes).length) {
        const choices = preferences.modes.original ? enabledModes : { "": "选择排序", ...enabledModes };
        const select = selectElement(choices);
        select.value = Object.hasOwn(choices, order.item) ? order.item : "";
        const direction = makeElement("select");
        function updateDirectionOptions() {
          const dateSort = order.item === "uploaded";
          direction.disabled = order.item === "original";
          const choices = direction.disabled ? { "": "沿用原顺序" } : {
            descending: dateSort ? "最新到最早" : "从多到少",
            ascending: dateSort ? "最早到最新" : "从少到多",
          };
          direction.replaceChildren(...Object.entries(choices).map(([value, text]) => new Option(text, value)));
          direction.value = direction.disabled ? "" : order.direction;
        }
        const applyOrder = () => {
          arrangeRows();
          if (preferences.rememberOrder) storeRememberedOrder({ item: order.item, direction: order.direction });
        };
        select.addEventListener("change", () => {
          order.item = select.value || "original";
          updateDirectionOptions();
          applyOrder();
        });
        direction.addEventListener("change", () => {
          order.direction = direction.value;
          applyOrder();
        });
        updateDirectionOptions();
        const group = groupBox("字幕排序");
        const controls = makeElement("div");
        controls.className = "cine-links-controls";
        const fieldLabel = makeElement("label");
        const directionLabel = makeElement("label");
        fieldLabel.append("排序依据 ", select);
        directionLabel.append("排序方向 ", direction);
        controls.append(fieldLabel, directionLabel);
        group.append(controls);
        toolbar.append(group);
      }

      if (preferences.episodeSortEnabled && (hasMultipleEpisodes || hasCollection)) {
        const group = groupBox("分集排序");
        const controls = makeElement("div");
        controls.className = "cine-links-controls";
        if (hasMultipleEpisodes) {
          const select = selectElement(episodeOrders);
          select.setAttribute("aria-label", "分集顺序");
          select.value = order.episode;
          select.addEventListener("change", () => {
            order.episode = select.value;
            arrangeRows();
            saveEpisodeOrder();
          });
          controls.append(select);
        }
        if (hasCollection) {
          const { label, input } = checkbox("合集置顶", order.pinCollection);
          input.addEventListener("change", () => {
            order.pinCollection = input.checked;
            arrangeRows();
            saveEpisodeOrder();
          });
          controls.append(label);
        }
        group.append(controls);
        toolbar.append(group);
      }
    }

    function addFilterControls() {
      const groups = Object.keys(filterGroups).filter((key) => settings.subtitles.groups[key] &&
        (key !== "source" || selected.source.length || [...available.source].some((value) => value !== "unknown")) &&
        (key !== "team" || selected.team.length || hasTeams)
      );
      if (!settings.subtitles.filterEnabled || !groups.length) return;
      const details = makeElement("details");
      details.open = filterExpanded;
      const summary = makeElement("summary", "字幕筛选");
      details.addEventListener("toggle", () => {
        if (details.isConnected) filterExpanded = details.open;
      });
      const fields = makeElement("div");
      fields.className = "cine-links-filter-fields";
      const resetControls = [];
      const actions = makeElement("div");
      actions.className = "cine-links-controls";
      const count = makeElement("output");
      count.setAttribute("aria-live", "polite");
      const reset = makeElement("button", "清除筛选");
      reset.type = "button";
      reset.className = "btn btn-sm btn-outline-secondary";
      const empty = makeElement("p", "本页没有符合条件的字幕。");
      const update = () => {
        const result = applyFilters();
        summary.textContent = result.count ? `字幕筛选（${result.count} 个已选条件）` : "字幕筛选";
        count.textContent = `符合 ${result.visible} / ${entries.length} 条`;
        reset.disabled = !result.count;
        empty.toggleAttribute(hiddenAttribute, result.visible > 0);
      };

      for (const key of groups) {
        if (key === "bilingual") {
          const fieldset = groupBox(filterGroups[key]);
          const controls = makeElement("div");
          controls.className = "cine-links-controls cine-links-filter-options";
          for (const [value, name] of [["", "不限"], ["yes", "已标注"], ["no", "未标注"]]) {
            const { label, input } = checkbox(name, (selected.bilingual[0] || "") === value);
            input.type = "radio";
            input.name = "cine-links-bilingual";
            input.value = value;
            input.disabled = Boolean(value && !available.bilingual.has(value) && !input.checked);
            input.addEventListener("change", () => {
              if (!input.checked) return;
              selected.bilingual = value ? [value] : [];
              update();
              saveFilters();
            });
            if (!value) resetControls.push(() => { input.checked = true; });
            controls.append(label);
          }
          fieldset.append(controls);
          fields.append(fieldset);
          continue;
        }

        if (key === "team") {
          const fieldset = groupBox(filterGroups[key]);
          const { state, name } = teamFilters(selected.team);
          const presence = selectElement(teamStates);
          presence.value = state;
          const byName = selectElement({ "": "不限组名" });
          const actualNames = new Set([...available.team].filter((value) => value !== "unknown"));
          if (name && !actualNames.has(name)) {
            byName.append(new Option(`${name}（本页无）`, name));
          }
          for (const value of actualNames) byName.append(new Option(value, value));
          byName.value = name;
          const syncControls = () => {
            presence.options[1].disabled = !hasTeams && presence.value !== markedTeam;
            presence.options[2].disabled = !hasUnmarkedTeams && presence.value !== unmarkedTeam;
            byName.disabled = presence.value === unmarkedTeam || byName.options.length < 2;
          };
          const changeTeamFilters = () => {
            selected.team = [presence.value, byName.value].filter(Boolean);
            syncControls();
            update();
            saveFilters();
          };
          presence.addEventListener("change", changeTeamFilters);
          byName.addEventListener("change", changeTeamFilters);
          resetControls.push(() => {
            presence.value = "";
            byName.value = "";
            syncControls();
          });
          syncControls();
          const controls = makeElement("div");
          controls.className = "cine-links-controls";
          const presenceLabel = makeElement("label");
          presenceLabel.append("字幕组标记 ", presence);
          const nameLabel = makeElement("label");
          nameLabel.append("具体字幕组 ", byName);
          controls.append(presenceLabel, nameLabel);
          fieldset.append(controls);
          fields.append(fieldset);
          continue;
        }

        const fieldset = groupBox(filterGroups[key]);
        const options = makeElement("div");
        options.className = "cine-links-controls cine-links-filter-options";
        const values = new Set([...available[key], ...selected[key]]);
        const placements = filterOptionsFor(key, values, settings.subtitles.filterLayout);
        if (key === "language") {
          const modeLabel = makeElement("label");
          const select = selectElement({ any: "任一语言", all: "同时包含所选语言" });
          select.value = languageMode;
          select.addEventListener("change", () => {
            languageMode = select.value;
            update();
            saveFilters();
          });
          modeLabel.append("语言匹配 ", select);
          fieldset.append(modeLabel);
        }
        const more = makeElement("details");
        const otherOptions = makeElement("div");
        otherOptions.className = options.className;
        more.append(makeElement("summary", key === "language" ? "更多语言" : "更多选项"), otherOptions);
        for (const [place, container] of [["direct", options], ["more", otherOptions]]) {
          for (const value of placements[place]) {
            if (!values.has(value)) continue;
            const name = filterNames[value] || value;
            const { label, input } = checkbox(available[key].has(value) ? name : `${name}（本页无）`,
              selected[key].includes(value));
            resetControls.push(() => { input.checked = false; });
            input.addEventListener("change", () => {
              selected[key] = input.checked ? [...selected[key], value] : selected[key].filter((item) => item !== value);
              update();
              saveFilters();
            });
            container.append(label);
            if (place === "more" && input.checked) more.open = true;
          }
        }
        if (!options.childElementCount && !otherOptions.childElementCount) continue;
        fieldset.append(options);
        if (otherOptions.childElementCount) fieldset.append(more);
        fields.append(fieldset);
      }
      reset.addEventListener("click", () => {
        for (const key of groups) selected[key] = [];
        for (const resetControl of resetControls) resetControl();
        update();
        saveFilters();
      });
      details.append(summary, fields);
      actions.append(count, reset);
      toolbar.append(details, actions, empty);
      update();
    }

    return {
      available,
      sync(previous) {
        const preferences = settings.subtitles;
        active = subhdEnabled(settings);
        toolsToggle.remove();
        if (toolbar) {
          toolbar.remove();
          toolbar = null;
        }
        if (previous && previous.subtitles.filterCollapsed !== preferences.filterCollapsed) {
          filterExpanded = !preferences.filterCollapsed;
        }
        if (!preferences.modes[order.item]) order.item = "original";
        for (const key of Object.keys(filterGroups)) {
          selected[key] = validFilterSelection(key, selected[key], preferences);
        }
        arrangeRows();
        applyFilters();
        if (!active) {
          toolsDrawerOpen = false;
          return;
        }

        if (previous) {
          if (preferences.rememberOrder && !previous.subtitles.rememberOrder) {
            storeRememberedOrder({ item: order.item, direction: order.direction });
          }
          if (preferences.rememberEpisodeOrder && !previous.subtitles.rememberEpisodeOrder) saveEpisodeOrder();
          saveFilters();
        }
        toolbar = makeElement("section");
        toolbar.id = "cine-links-subtitle-tools";
        toolbar.setAttribute("aria-label", "cine-links 字幕工具");
        addOrderControls();
        addFilterControls();
        if (!toolbar.childElementCount) return;
        toolbar.prepend(dockSwitch);
        toolbar.addEventListener("keydown", (event) => {
          if (event.key !== "Escape" || toolbar.hidden || toolsToggle.hidden) return;
          event.preventDefault();
          toolsDrawerOpen = false;
          updateToolsDock();
          toolsToggle.focus();
        });
        list.before(toolsToggle, toolbar);
        updateToolsDock();
      },
    };
  }

  function syncSubtitles(previous) {
    if (currentSite !== "subhd" || !isDetailPage) return;
    if (!subtitleController && subhdEnabled(settings)) subtitleController = createSubtitleController();
    subtitleController?.sync(previous);
  }

  pageRoot.dataset.cineLinksSite = currentSite;
  addStyles();
  syncSiteTheme();
  GM_registerMenuCommand("cine-links 设置", showSettings);
  if (isDetailPage) {
    renderLinks();
    heading.after(nav);
  }
  addSettingsButton();
  window.addEventListener("scroll", updateBackToTopVisibility, { passive: true });
  window.addEventListener("resize", updateBackToTopVisibility, { passive: true });
  syncBackToTop();
  syncSubtitles();
})();

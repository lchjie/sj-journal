import { helpArticles, helpGroups, popularHelp } from "./help-content.js";

const esc = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (ch) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        ch
      ],
  );
const inline = (value) => esc(value).replace(/`([^`]+)`/g, "<code>$1</code>");
const mark = (name) => `<svg aria-hidden="true"><use href="#i-${name}"/></svg>`;
const normalize = (value) => value.normalize("NFKC").toLocaleLowerCase();
const groups = new Map(helpGroups.map((group) => [group.id, group]));
const articles = new Map(helpArticles.map((article) => [article.id, article]));
const searchable = helpArticles.map((article) => ({
  article,
  title: normalize(article.title),
  keywords: normalize(article.keywords),
  body: normalize(`${article.summary} ${JSON.stringify(article.sections)}`),
}));
let helpQuery = "";

export function searchHelp(value) {
  const words = normalize(value).trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const found = [];
  for (const { article, title, keywords, body } of searchable) {
    if (
      !words.every(
        (word) =>
          title.includes(word) ||
          keywords.includes(word) ||
          body.includes(word),
      )
    )
      continue;
    const score = words.reduce(
      (sum, word) =>
        sum + (title.includes(word) ? 6 : keywords.includes(word) ? 3 : 1),
      0,
    );
    found.push({ article, score });
  }
  return found.sort((a, b) => b.score - a.score).map(({ article }) => article);
}
function articleRow(article, groupLabel = false) {
  return `<a class="help-row" href="#help/${article.id}"><span><strong>${esc(article.title)}</strong><small>${groupLabel ? `${esc(groups.get(article.group).title)} · ` : ""}${esc(article.summary)}</small></span><span class="help-row-arrow">${mark("right")}</span></a>`;
}
function searchResults() {
  const found = searchHelp(helpQuery);
  if (!helpQuery.trim()) return "";
  return `<section class="panel help-search-results"><div class="panel-head"><h2>搜索结果</h2><span class="subtext" aria-live="polite">${found.length} 篇</span></div>${found.length ? found.map((article) => articleRow(article, true)).join("") : '<p class="empty">没有匹配的文章。试试 MLL、出金、快照或 CSV。</p>'}</section>`;
}
function home() {
  return `<div class="help-home"><form class="panel help-search" id="help-search-form" role="search"><label for="help-query">你想了解什么？</label><div class="help-search-box">${mark("search")}<input type="search" id="help-query" placeholder="搜索快照、出金、导入…" value="${esc(helpQuery)}" autocomplete="off" /><button class="button secondary" type="button" data-help-clear${helpQuery ? "" : " hidden"}>清空</button></div></form><div id="help-results">${searchResults()}</div><div id="help-browse"${helpQuery.trim() ? " hidden" : ""}><div class="help-category-grid">${helpGroups
    .map((group) => {
      const count = helpArticles.filter((a) => a.group === group.id).length;
      return `<a class="panel help-category" href="#help/group/${group.id}"><span class="help-category-icon">${mark(group.icon)}</span><strong>${esc(group.title)}</strong><span>${esc(group.intro)}</span><small>${count} 篇教程 ${mark("right")}</small></a>`;
    })
    .join(
      "",
    )}</div><section class="panel help-popular"><div class="panel-head"><h2>常用教程</h2></div><div class="help-topic-list">${popularHelp.map((id) => articleRow(articles.get(id))).join("")}</div></section></div></div>`;
}
function crumbs(group, title) {
  return `<nav class="help-crumbs" aria-label="帮助中心路径"><a href="#help">帮助中心</a>${group ? `${mark("right")}${title ? `<a href="#help/group/${group.id}">${esc(group.title)}</a>` : '<span aria-current="page">' + esc(group.title) + "</span>"}` : ""}${title ? `${mark("right")}<span aria-current="page">${esc(title)}</span>` : ""}</nav>`;
}
function articleView(article) {
  const group = groups.get(article.group);
  const sections = article.sections
    .map(
      ([title, ...blocks], index) =>
        `<section class="help-section" id="help-step-${index}" tabindex="-1"><h3>${esc(title)}</h3>${blocks
          .map((block) =>
            Array.isArray(block)
              ? `<ol>${block.map((item) => `<li>${inline(item)}</li>`).join("")}</ol>`
              : typeof block === "string"
                ? `<p>${inline(block)}</p>`
                : `<pre><code>${esc(block.code)}</code></pre>`,
          )
          .join("")}</section>`,
    )
    .join("");
  return `${crumbs(group, article.title)}<div class="help-article-layout"><article class="panel help-article" tabindex="-1"><header class="help-article-head"><h2>${esc(article.title)}</h2><p>${esc(article.summary)}</p><div class="help-article-tools">${article.action ? `<a class="button primary" href="${esc(article.action[1])}">${esc(article.action[0])}</a>` : ""}<button type="button" class="button secondary" data-help-copy>复制教程链接</button><span id="help-copy-state" class="subtext" role="status"></span></div></header>${sections}</article><aside class="help-article-side"><nav class="panel help-toc" aria-label="本篇目录"><h3>本篇目录</h3>${article.sections.map(([title], index) => `<button type="button" data-help-section="${index}">${esc(title)}</button>`).join("")}</nav><section class="panel help-related"><h3>相关文章</h3>${article.related.map((id) => articleRow(articles.get(id))).join("")}</section></aside></div>`;
}
export function renderHelp(route) {
  const [, type, id] = route.split("/");
  if (!type) return home();
  const group = type === "group" ? groups.get(id) : null;
  if (group) {
    return `${crumbs(group)}<section class="panel help-collection"><header><h2>${esc(group.title)}</h2><p>${esc(group.intro)}</p></header><div>${helpArticles
      .filter((a) => a.group === group.id)
      .map((article) => articleRow(article))
      .join("")}</div></section>`;
  }
  const article = articles.get(type);
  return article
    ? articleView(article)
    : `${crumbs()}<section class="panel"><div class="panel-head"><h2>找不到这篇教程</h2></div><a class="text-button" href="#help">返回帮助中心</a></section>`;
}
function setSearch(value) {
  helpQuery = value;
  document.querySelector("#help-results").innerHTML = searchResults();
  document.querySelector("#help-browse").hidden = Boolean(value.trim());
  document.querySelector("[data-help-clear]").hidden = !value;
}
export function bindHelp(content) {
  content.addEventListener("input", (e) => {
    if (e.target.id === "help-query") setSearch(e.target.value);
  });
  content.addEventListener("submit", (e) => {
    if (e.target.id !== "help-search-form") return;
    e.preventDefault();
    content.querySelector("#help-results a")?.click();
  });
  content.addEventListener("keydown", (e) => {
    if (e.target.id === "help-query" && e.key === "Escape") {
      e.target.value = "";
      setSearch("");
    }
  });
  content.addEventListener("click", async (e) => {
    const button = e.target.closest("button");
    if (!button) return;
    if (button.hasAttribute("data-help-clear")) {
      const input = content.querySelector("#help-query");
      input.value = "";
      setSearch("");
      input.focus();
    } else if (button.hasAttribute("data-help-copy")) {
      const status = content.querySelector("#help-copy-state");
      try {
        await navigator.clipboard.writeText(location.href);
        status.textContent = "链接已复制";
      } catch {
        status.textContent = "可从地址栏复制本篇链接";
      }
    } else if (button.hasAttribute("data-help-section")) {
      const section = content.querySelector(
        `#help-step-${button.dataset.helpSection}`,
      );
      section?.scrollIntoView({
        block: "start",
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "instant"
          : "smooth",
      });
      section?.focus({ preventScroll: true });
    }
  });
}

import { ruleTemplates } from "./prop-rules.js";
import { ruleDirectory } from "./prop-extra.js";
import { syncSelects } from "./select-ui.js";

const $ = (id) => document.getElementById(id);
const esc = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (ch) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        ch
      ],
  );
const patterns = [
  [
    "size",
    "账户规模",
    /account size|starting balance|starting capital|账户规模|起始资金/i,
  ],
  [
    "drawdown",
    "最大回撤 USD",
    /max(?:imum)? (?:drawdown|loss limit)|trailing drawdown|最大(?:亏损|回撤)/i,
  ],
  ["target", "考核盈利目标 USD", /profit (?:target|goal)|盈利目标|利润目标/i],
  ["dll", "日亏限制 USD", /daily (?:loss limit|drawdown|pause)|日亏|日内亏损/i],
  [
    "lockAt",
    "底线锁定值 USD",
    /(?:floor|threshold|mll) lock(?:s|ed)? at|threshold stop level|底线锁(?:定|在)/i,
  ],
  [
    "payoutReserve",
    "出金后留存余额 USD",
    /safety net|payout buffer|出金后最低留存/i,
  ],
  [
    "payoutMin",
    "最小申请额 USD",
    /minimum (?:payout|withdrawal)|最小(?:出金|申请|提款)/i,
  ],
  [
    "payoutCap",
    "单次申请上限 USD",
    /max(?:imum)? (?:payout|withdrawal)(?!s)|payout cap|最高(?:出金|提款)/i,
  ],
  [
    "payoutMinProfit",
    "最低周期利润 USD",
    /minimum profit \(current cycle\)|minimum (?:cycle |net )?profit|周期最低利润/i,
  ],
  [
    "payoutDaily",
    "合格日盈利门槛 USD",
    /minimum daily profit|winning day threshold|合格日最低|基准日净利/i,
  ],
  [
    "payoutDays",
    "合格日数",
    /benchmark days|winning days|qualifying trading days|合格(?:交易)?日/i,
    "days",
  ],
  ["minDays", "考核最少交易日", /minimum trading days|考核最少交易日/i, "days"],
  [
    "consistency",
    "一致性 %（考核）",
    /consistency (?:rule|target|objective)|一致性/i,
    "percent",
  ],
  [
    "payoutConsistency",
    "一致性 %（出金）",
    /consistency (?:rule|target|objective)|一致性/i,
    "percent",
  ],
  [
    "payoutShare",
    "交易者分成 %",
    /reward share|profit split|profit share|利润分成|出金分成/i,
    "percent",
  ],
];
export function extractRuleCandidates(text) {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  return patterns.flatMap(([key, label, pattern, unit]) => {
    const found = new Set();
    for (let index = 0; index < lines.length; index++) {
      const line = lines[index];
      if (!pattern.test(line)) continue;
      const tail = line.slice(line.search(pattern));
      const adjacent =
        /^[$\d]|^USD/i.test(lines[index + 1] ?? "") && tail.length < 56
          ? tail + " " + lines[index + 1]
          : tail;
      let values;
      if (unit === "percent") {
        values = [...adjacent.matchAll(/(\d+(?:\.\d+)?)\s*%/g)]
          .map((match) => Number(match[1]))
          .filter((n) => n > 0 && n <= 100);
      } else if (unit === "days") {
        values = [
          ...line.matchAll(
            /\b(\d{1,2})\s+(?:(?:benchmark|winning|qualifying|trading)\s+)*days\b|(?:合格(?:交易)?日)[：: ]*(\d{1,2})/gi,
          ),
        ]
          .map((match) => Number(match[1] ?? match[2]))
          .filter((n) => n > 0 && n <= 90);
      } else {
        values = [
          ...adjacent.matchAll(/(\$|\bUSD\s*)([\d,]+(?:\.\d+)?)([kK])?/g),
        ]
          .map(
            (match) =>
              Number(match[2].replaceAll(",", "")) * (match[3] ? 1_000 : 1),
          )
          .filter((n) => n > 0);
      }
      for (const value of values) if (Number.isFinite(value)) found.add(value);
    }
    const values = [...found].sort((a, b) => a - b).slice(0, 24);
    return values.length ? [{ key, label, values }] : [];
  });
}

let onApply;
let searchText = "";
function showCatalog() {
  const terms = searchText.toLowerCase().trim().split(/\s+/);
  const matches = (s) => terms.every((word) => s.toLowerCase().includes(word));
  const templates = Object.values(ruleTemplates).filter((r) =>
    matches(
      `${r.platform} ${r.program} ${r.size / 1000}k ${r.stage === "Challenge" ? "考核" : "资金"}`,
    ),
  );
  const sources = ruleDirectory.filter((r) => matches(r.name + " " + r.topic));
  const group = new Map();
  for (const row of templates)
    group.set(row.platform, [...(group.get(row.platform) ?? []), row]);
  $("rule-library-results").innerHTML =
    `<p class="subtext">${templates.length} 个计算模板 · ${sources.length} 个官方入口</p>` +
    [...group]
      .map(
        ([platform, rows]) =>
          `<details class="library-group"${searchText.trim() || group.size <= 2 ? " open" : ""}><summary>${esc(platform)} <span>${rows.length}</span></summary>${rows.map((r) => `<div class="library-row"><div><strong>${esc(r.program)} · ${r.size / 1000}K</strong><small>${r.stage === "Challenge" ? "考核" : "资金"} · ${r.reviewed}${r.requiresOfficialFloor ? " · 底线读取面板" : ""}</small></div><a href="${esc(r.sources[0])}" target="_blank" rel="noopener noreferrer" class="text-button">原文 ↗</a><button type="button" class="button secondary" data-use-preset="${esc(r.id)}">使用</button></div>`).join("")}</details>`,
      )
      .join("") +
    (sources.length
      ? `<details class="library-group"${!templates.length ? " open" : ""}><summary>官方规则入口</summary>${sources.map((r) => `<div class="library-row"><div><strong>${esc(r.name)}</strong><small>${esc(r.topic)}</small></div><a class="text-button" href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">原文 ↗</a><button type="button" class="button secondary" data-read-source="${esc(r.url)}">读取</button></div>`).join("")}</details>`
      : "");
}
export function openRuleLibrary(accept) {
  onApply = accept;
  showCatalog();
  $("rule-library").showModal();
  $("rule-library-query").focus();
}
function showCandidates(text) {
  const candidates = extractRuleCandidates(text);
  $("rule-candidates").innerHTML = candidates
    .map(
      ({ key, label, values }) =>
        `<label>${label}<select name="${key}"><option value="">不带入</option>${values.map((v) => `<option value="${v}">${v.toLocaleString("en-US")}</option>`).join("")}</select></label>`,
    )
    .join("");
  $("rule-document-status").textContent = candidates.length
    ? `找到 ${candidates.length} 个字段。请先核对产品、阶段与原文，再选择要带入的数值。`
    : "没有找到可确认的数值。可以继续创建自定义规则。";
  syncSelects($("rule-document-form"));
}
async function readOfficial() {
  const form = $("rule-document-form");
  const url = form.elements.ruleUrl.value.trim();
  if (!url) {
    form.elements.ruleUrl.focus();
    return;
  }
  $("rule-doc-panel").open = true;
  $("rule-document-status").textContent = "正在读取官方页面…";
  $("read-rule-doc").disabled = true;
  try {
    const response = await fetch(
      "/api/rule-document?url=" + encodeURIComponent(url),
      { signal: AbortSignal.timeout(10_000) },
    );
    const result = await response.json();
    if (!response.ok) throw new Error(result.error);
    form.elements.ruleUrl.value = result.url;
    form.elements.ruleText.value = result.text;
    showCandidates(result.text);
    $("rule-document-status").textContent += " 已读取官方页面。";
  } catch (error) {
    $("rule-document-status").textContent = error.message;
  } finally {
    $("read-rule-doc").disabled = false;
  }
}
$("rule-library-query").addEventListener("input", (e) => {
  searchText = e.target.value;
  showCatalog();
});
$("rule-document-form").addEventListener("submit", (e) => {
  e.preventDefault();
  showCandidates(e.target.elements.ruleText.value);
});
$("read-rule-doc").addEventListener("click", () => void readOfficial());
$("rule-library-results").addEventListener("click", (e) => {
  const button = e.target.closest("button");
  if (button?.dataset.usePreset) {
    $("rule-library").close();
    onApply({ ruleId: button.dataset.usePreset });
  } else if (button?.dataset.readSource) {
    $("rule-document-form").elements.ruleUrl.value = button.dataset.readSource;
    void readOfficial();
  }
});
$("apply-rule-candidates").addEventListener("click", () => {
  const form = $("rule-document-form");
  if (!form.reportValidity()) return;
  const { ruleText, ruleUrl, ...values } = Object.fromEntries(
    new FormData(form),
  );
  $("rule-library").close();
  onApply({ values, sourceUrl: ruleUrl.trim() });
});

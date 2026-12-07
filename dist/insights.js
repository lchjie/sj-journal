// Trade analysis: entry time, holding time, excursions, mistakes and rules.
// Local addition, see NT-SYNC.md.
import { newYork } from "./volumetrica.js";
import { POINT } from "./tradovate.js";

const SAME_ENTRY_SECONDS = 10;
const LONG_ENOUGH = 180;

// Defaults taken from the trader's own daily reviews; both lists are editable on the page.
export const defaultLists = {
  mistakes: [
    "追单",
    "没等 CISD/MSS 收盘",
    "只凭 SMT 进场",
    "中间位置入场",
    "止损放在结构里面",
    "目标不足 2R",
    "逆势加仓",
    "报复性交易",
    "新闻时段开仓",
    "浮盈变止损",
  ],
  rules: [
    "有明确的 DOL",
    "先扫流动性",
    "CISD/MSS 收盘确认",
    "在溢价/折价区入场",
    "止损在结构失效点外",
    "目标 ≥ 2R",
    "避开新闻时段",
  ],
};

// ---- times and fills kept on a trade: at = [entry, exit], fills = [[seconds, signed, price]]

function easternSeconds(day, time) {
  const base = Date.parse(`${day}T${time}Z`) / 1000;
  return [4, 5]
    .map((hours) => base + hours * 3600)
    .find((at) => {
      const local = newYork(at);
      return local.day === day && local.time === time;
    });
}
function previousDay(day) {
  const date = new Date(`${day}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() - 1);
  return date.toISOString().slice(0, 10);
}
// importers write "09:31:05 → 09:45:12 ET" into the note; evenings belong to the next trading day
export function timesFromNote({ note, date }) {
  const found = /(\d\d:\d\d:\d\d) → (\d\d:\d\d:\d\d) ET/.exec(note ?? "");
  if (!found) return null;
  const at = found
    .slice(1)
    .map((time) =>
      easternSeconds(time >= "18" ? previousDay(date) : date, time),
    );
  return at[0] && at[1] >= at[0] ? at : null;
}
export function cleanFills(input) {
  const list = Array.isArray(input)
    ? input
    : String(input ?? "")
        .split(";")
        .filter(Boolean)
        .map((part) => part.split(":").map(Number));
  return list.length > 1 &&
    list.every((f) => f?.length === 3 && f.every(Number.isFinite))
    ? list
    : null;
}
// one lot, or one Volumetrica row, has exactly one entry and one exit
export function tradeFills(r) {
  if (r.fills) return r.fills;
  if (!r.at || r.entry == null || r.exit == null) return null;
  if (r.quantity !== 1 && !r.id.startsWith("vol-")) return null;
  const signed = r.side === "long" ? r.quantity : -r.quantity;
  return [
    [r.at[0], signed, r.entry],
    [r.at[1], -signed, r.exit],
  ];
}

// ---- excursions

// Open plus realised result of the trade in dollars, from one-minute bars.
// mae / mfe: prices that were certainly traded while the position was open (fills, whole minutes
// inside the trade, the close of an entry minute, the open of an exit minute).
// maeMax / mfeMax: also the whole entry and exit minutes, part of which lies outside the trade.
export function excursion(fills, bars, point) {
  const byMinute = new Map(bars.map((bar) => [bar[0], bar]));
  const minute = (fill) => Math.floor(fill[0] / 60);
  for (const fill of fills) {
    const bar = byMinute.get(minute(fill));
    // wrong contract, back-adjusted history or missing data
    if (!bar || fill[2] > bar[2] + 1 || fill[2] < bar[3] - 1) return null;
  }
  const sure = [0];
  const possible = [0];
  let position = 0;
  let cash = 0;
  const value = (price) => (cash + position * price) * point;
  fills.forEach((fill, i) => {
    cash -= fill[1] * fill[2];
    position += fill[1];
    sure.push(value(fill[2]));
    const next = fills[i + 1];
    if (!next || !position) return;
    sure.push(value(next[2]));
    const from = minute(fill);
    const to = minute(next);
    for (const at of [from, to]) {
      const bar = byMinute.get(at);
      possible.push(value(bar[2]), value(bar[3]));
    }
    if (from === to) return;
    sure.push(value(byMinute.get(from)[4]), value(byMinute.get(to)[1]));
    for (let at = from + 1; at < to; at++) {
      const bar = byMinute.get(at);
      if (bar) sure.push(value(bar[2]), value(bar[3]));
    }
  });
  const round = (n) => Math.round(n * 100) / 100;
  return {
    mae: round(Math.min(...sure)),
    mfe: round(Math.max(...sure)),
    maeMax: round(Math.min(...sure, ...possible)),
    mfeMax: round(Math.max(...sure, ...possible)),
  };
}
// Returns Map(id -> excursion) for trades that have fills but no estimate yet.
export async function loadExcursions(trades) {
  const result = new Map();
  const bySymbol = new Map();
  for (const r of trades) {
    const fills = !r.ex && POINT[r.instrument] && tradeFills(r);
    if (!fills || !["MNQ", "NQ", "ES", "MES"].includes(r.instrument)) continue;
    bySymbol.set(r.instrument, [
      ...(bySymbol.get(r.instrument) ?? []),
      { id: r.id, fills },
    ]);
  }
  for (const [symbol, list] of bySymbol)
    for (let i = 0; i < list.length; i += 100) {
      const part = list.slice(i, i + 100);
      const ranges = part.map(({ fills }) =>
        [fills[0], fills.at(-1)].map((f) => Math.floor(f[0] / 60)).join("-"),
      );
      const response = await fetch(
        `/api/bars?symbol=${symbol}&ranges=${ranges.join(",")}`,
      );
      if (!response.ok) break;
      (await response.json()).forEach((bars, k) => {
        const ex = excursion(part[k].fills, bars, POINT[symbol]);
        if (ex) result.set(part[k].id, ex);
      });
    }
  return result;
}

// ---- copied trades for the lists: same contract and side, entered within 2 seconds

const COPY_LIST_SECONDS = 2;
export function copyGroups(rows) {
  const groups = [];
  const named = new Map();
  const second = (r) => Math.floor(r.at[0]);
  const owner = (r) => `${r.platform}|${r.account}`;
  for (const r of [...rows].sort((a, b) => (a.at?.[0] ?? 0) - (b.at?.[0] ?? 0))) {
    // trades typed in without a time can only share the group from the CSV template
    const key = !r.at && r.group && JSON.stringify([r.platform, r.group, r.date]);
    const found = r.at
      ? groups.findLast(
          ([first, ...more]) =>
            first.at &&
            first.date === r.date &&
            first.instrument === r.instrument &&
            first.side === r.side &&
            second(r) - second(first) <= COPY_LIST_SECONDS &&
            // one account twice is the same entry closed in parts, not a new trade
            [first, ...more].every(
              (t) => owner(t) !== owner(r) || t.at[0] === r.at[0],
            ),
        )
      : key && named.get(key);
    if (found) found.push(r);
    else {
      const group = [r];
      groups.push(group);
      if (key) named.set(key, group);
    }
  }
  return groups;
}

// ---- one decision = the same entry on every account and platform

export function decisions(rows) {
  const list = [];
  const named = new Map();
  for (const r of [...rows].sort(
    (a, b) => (a.at?.[0] ?? 0) - (b.at?.[0] ?? 0),
  )) {
    const account = `${r.platform}|${r.account}`;
    const key = r.group
      ? JSON.stringify([r.platform, r.group, r.date])
      : r.id;
    let found = named.get(key);
    if (!found && r.at)
      found = list.findLast(
        (d) =>
          d.at &&
          d.instrument === r.instrument &&
          d.side === r.side &&
          r.at[0] - d.at[0] <= SAME_ENTRY_SECONDS &&
          !d.accounts.has(account),
      );
    if (!found) {
      found = {
        at: r.at,
        date: r.date,
        instrument: r.instrument,
        side: r.side,
        accounts: new Set(),
        rows: [],
      };
      list.push(found);
    }
    named.set(key, found);
    found.accounts.add(account);
    found.rows.push(r);
  }
  return list;
}
export const sameDecision = (id, trades) =>
  decisions(trades)
    .find((d) => d.rows.some((r) => r.id === id))
    ?.rows.map((r) => r.id) ?? [id];

// ---- page

const holds = [
  [30, "30 秒以内"],
  [60, "30–60 秒"],
  [180, "1–3 分钟"],
  [600, "3–10 分钟"],
  [1800, "10–30 分钟"],
  [Infinity, "30 分钟以上"],
];
const weekdays = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];
function slot(at) {
  const [hour, minute] = newYork(at).time.split(":").map(Number);
  const from = hour * 60 + (minute < 30 ? 0 : 30);
  const label = (n) =>
    `${String(Math.floor(n / 60) % 24).padStart(2, "0")}:${String(n % 60).padStart(2, "0")}`;
  return [(from + 360) % 1440, `${label(from)}–${label(from + 30)}`];
}

export function insightsPage(rows, metric, lists, { esc, usd, signed, sign }) {
  const pnl = (r) => Math.round((metric === "净盈亏" ? r.net : r.gross) * 100);
  const all = decisions(rows).map((d) => ({
    ...d,
    total: d.rows.reduce((n, r) => n + pnl(r), 0),
    gross: d.rows.reduce((n, r) => n + r.gross, 0),
    hold: d.at ? d.rows[0].at[1] - d.rows[0].at[0] : null,
  }));
  if (!all.length)
    return '<section class="panel"><p class="empty">导入成交后查看交易分析</p></section>';
  const timed = all.filter((d) => d.at);

  const tally = (list) => {
    const total = list.reduce((n, d) => n + d.total, 0);
    const wins = list.filter((d) => d.total > 0).length;
    return { n: list.length, total, wins, mean: total / list.length };
  };
  const table = (title, hint, head, groups) => {
    const entries = groups.filter(([, list]) => list.length);
    const peak = Math.max(1, ...entries.map(([, l]) => Math.abs(tally(l).total)));
    return `<section class="panel"><div class="panel-head"><div><h2>${title}</h2><p class="subtext">${hint}</p></div></div>${
      entries.length
        ? `<div class="table-wrap" tabindex="0"><table class="trades-table insight-table"><thead><tr><th>${head}</th><th class="number-right">次数</th><th class="number-right">胜率</th><th class="number-right">平均每次</th><th class="number-right">合计${metric}</th><th aria-hidden="true"></th></tr></thead><tbody>${entries
            .map(([label, list]) => {
              const t = tally(list);
              return `<tr${t.n < 5 ? ' class="thin-sample"' : ""}><td>${esc(label)}</td><td class="number-right">${t.n}</td><td class="number-right">${Math.round((t.wins / t.n) * 100)}%</td><td class="number-right ${sign(t.mean)}">${signed(Math.round(t.mean))}</td><td class="number-right ${sign(t.total)}">${signed(t.total)}</td><td><span class="insight-bar ${sign(t.total)}" style="width:${Math.round((Math.abs(t.total) / peak) * 100)}%"></span></td></tr>`;
            })
            .join("")}</tbody></table></div>`
        : '<p class="empty">还没有数据</p>'
    }</section>`;
  };
  const groupBy = (list, pick) => {
    const groups = new Map();
    for (const d of list) {
      const [order, label] = pick(d);
      if (!groups.has(label)) groups.set(label, [order, []]);
      groups.get(label)[1].push(d);
    }
    return [...groups]
      .sort((a, b) => a[1][0] - b[1][0])
      .map(([label, [, items]]) => [label, items]);
  };

  // excursions
  const measured = timed.filter((d) => d.rows.every((r) => r.ex));
  const long = measured
    .filter((d) => d.hold >= LONG_ENOUGH)
    .map((d) => ({
      ...d,
      mae: d.rows.reduce((n, r) => n + r.ex.mae, 0),
      mfe: d.rows.reduce((n, r) => n + r.ex.mfe, 0),
    }));
  const won = long.filter((d) => d.gross > 0);
  const lost = long.filter((d) => d.gross < 0);
  const mean = (list, key) =>
    list.length
      ? usd(Math.round((list.reduce((n, d) => n + d[key], 0) / list.length) * 100))
      : "—";
  const kept = won.reduce((n, d) => n + d.mfe, 0);
  const fact = (label, value) =>
    `<div><span>${label}</span><strong class="number">${value}</strong></div>`;
  const given = long
    .filter((d) => d.mfe - d.gross >= 1)
    .sort((a, b) => b.mfe - b.gross - (a.mfe - a.gross))
    .slice(0, 6);
  const excursions = `<section class="panel"><div class="panel-head"><div><h2>最大浮亏与浮盈</h2><p class="subtext">持仓满 3 分钟的 ${long.length} 次 · 毛盈亏 · 按 1 分钟 K 线中确定到过的价格计算，所以都是「至少」。已算出 ${measured.length} / ${all.length} 次，更短的单误差太大，不计入。</p></div></div>${
    long.length
      ? `<div class="fact-list">${fact("盈利单平均最大浮亏", mean(won, "mae"))}${fact("亏损单平均最大浮亏", mean(lost, "mae"))}${fact("亏损单平均曾经浮盈", mean(lost, "mfe"))}${fact("盈利单拿到最大浮盈的比例", kept ? `最多 ${Math.round((won.reduce((n, d) => n + d.gross, 0) / kept) * 100)}%` : "—")}</div>${
          given.length
            ? `<div class="table-wrap" tabindex="0"><table class="trades-table"><thead><tr><th>回吐最多的单</th><th>进场</th><th class="number-right">最大浮亏</th><th class="number-right">最大浮盈</th><th class="number-right">最后毛盈亏</th></tr></thead><tbody>${given
                .map(
                  (d) =>
                    `<tr><td><button type="button" class="table-link" data-trade="${esc(d.rows[0].id)}">${d.date} ${esc(d.instrument)} ${d.side === "long" ? "多" : "空"}</button><span class="subtext">${d.accounts.size} 个账户</span></td><td>${newYork(d.at[0]).time}</td><td class="number-right">${usd(Math.round(d.mae * 100))}</td><td class="number-right">${usd(Math.round(d.mfe * 100))}</td><td class="number-right ${sign(d.gross)}">${signed(Math.round(d.gross * 100))}</td></tr>`,
                )
                .join("")}</tbody></table></div>`
            : ""
        }`
      : '<p class="empty">还没有持仓满 3 分钟且有 K 线的成交</p>'
  }</section>`;

  // mistakes and rules: a review is stored on every row of the decision
  const review = (d) => d.rows.find((r) => r.review)?.review;
  const reviewed = all.filter(review);
  const labels = (kind) => [
    ...new Set([
      ...lists[kind],
      ...reviewed.flatMap((d) => review(d)[kind] ?? []),
    ]),
  ];
  const mistakes = labels("mistakes")
    .map((name) => [
      name,
      reviewed.filter((d) => review(d).mistakes?.includes(name)),
    ])
    .sort((a, b) => tally(a[1]).total - tally(b[1]).total || 0);
  const clean = reviewed.filter((d) => !review(d).mistakes?.length);
  const ruled = reviewed.filter((d) => review(d).rules?.length);
  const rules = labels("rules").flatMap((name) => [
    [`✓ ${name}`, ruled.filter((d) => review(d).rules.includes(name))],
    [`✗ ${name}`, ruled.filter((d) => !review(d).rules.includes(name))],
  ]);
  const editor = `<section class="panel"><details class="backup list-editor"><summary>编辑标签和规则</summary><p>每行一个。删掉的名称不再出现在勾选框里，已经标过的成交会保留。</p><form id="review-lists"><label>错误标签<textarea name="mistakes" rows="10">${esc(lists.mistakes.join("\n"))}</textarea></label><label>规则清单<textarea name="rules" rows="10">${esc(lists.rules.join("\n"))}</textarea></label><div class="dialog-actions"><button type="submit" class="button primary">保存清单</button></div></form></details></section>`;

  return `<p class="insight-lead"><strong>${all.length}</strong> 次进场，来自 ${rows.length} 笔账户成交。10 秒内多个账户、多个平台的同向进场算一次。灰色行不足 5 次，只供参考。${timed.length < all.length ? ` ${all.length - timed.length} 次没有时间，未计入时段和持仓。` : ""}</p>
    <div class="insight-grid">${table(
      "按进场时段",
      "美东时间，每 30 分钟",
      "时段",
      groupBy(timed, (d) => slot(d.at[0])),
    )}${table(
      "按持仓时间",
      "从第一笔进场到全部平仓",
      "持仓",
      groupBy(timed, (d) => holds.find(([limit]) => d.hold < limit)),
    )}${table(
      "按星期",
      "美东交易日",
      "星期",
      groupBy(all, (d) => {
        const day = new Date(`${d.date}T12:00:00Z`).getUTCDay();
        return [day, weekdays[day]];
      }),
    )}</div>${excursions}
    <div class="insight-grid">${table(
      "错误标签",
      `已复盘 ${reviewed.length} / ${all.length} 次。点开任意一笔成交就能勾选`,
      "错误",
      [...mistakes, ["没有标错误", clean]],
    )}${table(
      "规则执行",
      `勾过规则的 ${ruled.length} 次，对比做到和没做到`,
      "规则",
      rules,
    )}</div>${editor}`;
}

// block for the trade dialog
export function reviewFields(r, lists, count, { esc, usd }) {
  const boxes = (kind) =>
    [...new Set([...lists[kind], ...(r.review?.[kind] ?? [])])]
      .map(
        (name) =>
          `<label class="tag-choice"><input type="checkbox" name="${kind}" value="${esc(name)}"${r.review?.[kind]?.includes(name) ? " checked" : ""}><span>${esc(name)}</span></label>`,
      )
      .join("");
  const money = (n) => usd(Math.round(n * 100));
  const range = (least, most) =>
    least === most ? money(least) : `至少 ${money(least)}，至多 ${money(most)}`;
  return `<div class="trade-review">${
    r.ex
      ? `<div class="detail-grid"><div><small>最大浮亏（估算）</small>${range(r.ex.mae, r.ex.maeMax)}</div><div><small>最大浮盈（估算）</small>${range(r.ex.mfe, r.ex.mfeMax)}</div></div>`
      : ""
  }<fieldset><legend>错误标签</legend><div class="tag-list">${boxes("mistakes")}</div></fieldset><fieldset><legend>做到了哪些规则</legend><div class="tag-list">${boxes("rules")}</div></fieldset>${
    count > 1
      ? `<p class="form-hint">标签和规则会同步到同一次进场的 ${count} 笔成交，备注只存在这一笔。</p>`
      : ""
  }</div>`;
}

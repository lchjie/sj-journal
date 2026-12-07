// Edge Score radar and daily P&L bars for the overview. Local addition, see NT-SYNC.md.
// Formula: LuxAlgo trade-journal, docs/edge-score.md, version 2 (MIT licence, © LuxAlgo Global, LLC).
import { decisions } from "./insights.js";

const WEIGHTS = {
  winRate: 15,
  profitFactor: 25,
  avgWinLoss: 20,
  drawdown: 15,
  recovery: 10,
  consistency: 15,
};
const LABELS = {
  winRate: "胜率",
  profitFactor: "盈利因子",
  avgWinLoss: "平均盈亏比",
  drawdown: "回撤",
  recovery: "恢复力",
  consistency: "一致性",
};
const clamp = (n) => Math.min(Math.max(n, 0), 1);
const total = (list) => list.reduce((a, b) => a + b, 0);

// results: P&L per decision in closing order; days: P&L per day; balance: starting balance or null
export function edgeScore(results, days, balance) {
  const wins = results.filter((n) => n > 0);
  const losses = results.filter((n) => n < 0);
  const won = total(wins);
  const lost = -total(losses);
  const net = won - lost;
  let equity = 0;
  let peak = 0;
  let drawdown = 0;
  let share = 0;
  for (const n of results) {
    equity += n;
    peak = Math.max(peak, equity);
    drawdown = Math.max(drawdown, peak - equity);
    if (balance) share = Math.max(share, (peak - equity) / (balance + peak));
  }
  const good = days.filter((n) => n > 0);
  const concentration = good.length ? Math.max(...good) / total(good) : null;
  const factor = lost ? won / lost : won ? 3 : 0;
  const payoff =
    wins.length && losses.length
      ? won / wins.length / (lost / losses.length)
      : 0;
  const parts = {
    winRate: clamp(wins.length / results.length / 0.6 || 0) * 100,
    profitFactor: clamp(factor / 3) * 100,
    avgWinLoss: clamp(payoff / 2.5) * 100,
    drawdown: balance ? (1 - clamp(share / 0.25)) * 100 : 50,
    recovery: drawdown
      ? clamp(net / drawdown / 3) * 100
      : net > 0
        ? 100
        : 0,
    consistency:
      concentration === null
        ? 0
        : (1 - clamp((concentration - 0.15) / 0.85)) * 100,
  };
  const score =
    total(Object.entries(WEIGHTS).map(([key, w]) => parts[key] * w)) / 100;
  return {
    parts,
    score: results.length >= 5 ? Math.round(score * 100) / 100 : null,
  };
}

function radar(parts) {
  const keys = Object.keys(LABELS);
  const point = (i, share) => {
    const angle = ((i * 60 - 90) * Math.PI) / 180;
    return [
      160 + Math.cos(angle) * 88 * share,
      122 + Math.sin(angle) * 88 * share,
    ].map((n) => n.toFixed(1));
  };
  const ring = (share) => keys.map((_, i) => point(i, share).join()).join(" ");
  const anchor = ["middle", "start", "start", "middle", "end", "end"];
  return `<svg class="edge-radar" viewBox="0 0 320 248" role="img" aria-label="${keys.map((k) => `${LABELS[k]} ${Math.round(parts[k])}`).join("，")}">${[0.25, 0.5, 0.75, 1].map((s) => `<polygon class="radar-ring" points="${ring(s)}"/>`).join("")}${keys.map((_, i) => `<line class="radar-ring" x1="160" y1="122" x2="${point(i, 1)[0]}" y2="${point(i, 1)[1]}"/>`).join("")}<polygon class="radar-shape" points="${keys.map((k, i) => point(i, parts[k] / 100).join()).join(" ")}"/>${keys
    .map((k, i) => {
      const [x, y] = point(i, 1.1);
      const dy = i === 0 ? -3 : i === 3 ? 13 : 4;
      return `<text x="${x}" y="${(Number(y) + dy).toFixed(1)}" text-anchor="${anchor[i]}">${LABELS[k]} <tspan>${Math.round(parts[k])}</tspan></text>`;
    })
    .join("")}</svg>`;
}

function step(span) {
  const raw = Math.max(span, 100) / 5;
  const power = 10 ** Math.floor(Math.log10(raw));
  return [1, 2, 5, 10].map((n) => n * power).find((n) => n >= raw);
}
// entries: [date, cents] in date order
function dailyBars(entries, signed) {
  const values = entries.map(([, n]) => n);
  const tick = step(Math.max(0, ...values) - Math.min(0, ...values));
  const top = Math.ceil(Math.max(0, ...values) / tick) * tick;
  const bottom = Math.floor(Math.min(0, ...values) / tick) * tick;
  const height = top - bottom || tick;
  const at = (n) => ((top - n) / height) * 100;
  const lines = [];
  for (let n = top; n >= bottom; n -= tick) lines.push(n);
  const last = entries.length - 1;
  const named = new Set([0, Math.round(last / 2), last]);
  const axis = (n) => `${n < 0 ? "-" : n ? "+" : ""}$${Math.abs(n / 100).toLocaleString("en-US")}`;
  return `<div class="day-chart"><div class="day-plot">${lines
    .map(
      (n) =>
        `<span class="day-line${n ? "" : " zero"}" style="top:${at(n)}%"><i>${axis(n)}</i></span>`,
    )
    .join("")}<div class="day-columns">${entries
    .map(([date, n]) => {
      const label = `${date} ${signed(n)}`;
      return `<button type="button" data-chart-day="${date}" aria-label="${label}，打开当日复盘" title="${label}"><span class="${n < 0 ? "loss" : "win"}" style="top:${at(Math.max(n, 0))}%;height:${(Math.abs(n) / height) * 100}%"></span></button>`;
    })
    .join("")}</div></div><div class="day-labels">${entries
    .map(([date], i) => `<span>${named.has(i) ? date.slice(5) : ""}</span>`)
    .join("")}</div></div>`;
}

export function scorePanels(rows, chartRows, metric, accounts, signed) {
  if (!rows.length) return "";
  const pnl = (r) => Math.round((metric === "净盈亏" ? r.net : r.gross) * 100);
  const byDay = (list) => {
    const days = new Map();
    for (const r of list) days.set(r.date, (days.get(r.date) ?? 0) + pnl(r));
    return [...days].sort(([a], [b]) => a.localeCompare(b));
  };
  const closed = decisions(rows)
    .map((d) => ({
      date: d.date,
      end: d.rows[0].at?.[1] ?? 0,
      n: total(d.rows.map(pnl)),
    }))
    .sort((a, b) => a.date.localeCompare(b.date) || a.end - b.end);
  // the percentage needs the size of every account in view
  const keys = new Set(
    rows.map((r) => JSON.stringify([r.platform, r.account, r.stage])),
  );
  const sizes = [...keys].map(
    (key) =>
      accounts.find(
        (a) => JSON.stringify([a.platform, a.account, a.stage]) === key,
      )?.size,
  );
  const balance = sizes.every((n) => n > 0) ? total(sizes) * 100 : null;
  const { score, parts } = edgeScore(
    closed.map((d) => d.n),
    byDay(rows).map(([, n]) => n),
    balance,
  );
  const days = byDay(chartRows);
  return `<div class="score-layout"><section class="panel"><div class="panel-head"><div><h2>Edge Score</h2><p class="subtext">${closed.length} 次进场 · ${metric}</p></div><strong class="edge-total number">${score === null ? "—" : score.toFixed(2)}<small>/100</small></strong></div>${radar(parts)}<p class="form-hint">${score === null ? "满 5 次进场才给总分。" : ""}${balance ? "回撤按账户名义规模计算，不代表离 Prop 回撤底线的距离。" : "有账号没填规模，回撤项按公式取中间值 50。"}</p></section><section class="panel"><div class="panel-head"><h2>每日${metric}</h2><span class="chart-value">${days.length} 个交易日</span></div>${dailyBars(days, signed)}</section></div>`;
}

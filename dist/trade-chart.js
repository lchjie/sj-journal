// Candles with entries and exits inside the trade dialog. Local addition, see NT-SYNC.md.
// Drawn with TradingView Lightweight Charts (Apache-2.0, lightweight-charts-LICENSE.txt).
import { newYork } from "./volumetrica.js";
import { tradeFills } from "./insights.js";

const FRAMES = [
  ["1m", "1 分"],
  ["5m", "5 分"],
  ["15m", "15 分"],
  ["1h", "1 小时"],
  ["4h", "4 小时"],
  ["1d", "日线"],
];
const KEY = "sj-journal.chart-frame";
const price = (n) => String(Math.round(n * 100) / 100);
let current;

export function closeTradeChart() {
  current?.chart?.remove();
  current = undefined;
}
// every fill with its New York time; fills of the same second and price are added up
function fillList(fills) {
  const rows = [];
  let position = 0;
  for (const [at, signed, value] of fills) {
    const opens = !position || Math.sign(position) === Math.sign(signed);
    position += signed;
    const { time } = newYork(at);
    const last = rows.at(-1);
    if (last?.time === time && last.value === value && last.opens === opens)
      last.signed += signed;
    else rows.push({ time, value, opens, signed });
  }
  return `<ol class="fill-list">${rows.map((f) => `<li><span>${f.opens ? "进" : "出"}</span> ${f.time} ${f.signed > 0 ? "买" : "卖"} ${Math.abs(f.signed)} @ ${price(f.value)}</li>`).join("")}</ol>`;
}
// fills, or one entry and one exit at the average prices when the single fills are unknown
function points(r) {
  const fills = tradeFills(r);
  if (fills) return fills;
  if (!r.at || r.entry == null || r.exit == null) return null;
  const signed = r.side === "long" ? r.quantity : -r.quantity;
  return [
    [r.at[0], signed, r.entry],
    [r.at[1], -signed, r.exit],
  ];
}
export function tradeChartMarkup(r) {
  if (!r.at) return "";
  const length = Math.round(r.at[1] - r.at[0]);
  const held = [
    length >= 3600 && `${Math.floor(length / 3600)} 小时`,
    length >= 60 && `${Math.floor(length / 60) % 60} 分`,
    `${length % 60} 秒`,
  ]
    .filter(Boolean)
    .join(" ");
  return `<section class="trade-chart" id="trade-chart"><div class="trade-chart-head"><span>进 <strong>${newYork(r.at[0]).time}</strong> → 出 <strong>${newYork(r.at[1]).time}</strong> ET · ${held}</span><div class="segmented" role="group" aria-label="K 线周期">${FRAMES.map(([key, label]) => `<button type="button" data-frame="${key}">${label}</button>`).join("")}</div></div><div class="trade-chart-plot"></div>${points(r) ? fillList(points(r)) : ""}<p class="form-hint" role="status"></p></section>`;
}
export function mountTradeChart(r) {
  closeTradeChart();
  const box = document.getElementById("trade-chart");
  if (!box) return;
  const status = box.querySelector("[role=status]");
  const fills = points(r);
  if (!fills || !["MNQ", "NQ", "ES", "MES"].includes(r.instrument)) {
    box.querySelector(".segmented").hidden = true;
    box.querySelector(".trade-chart-plot").hidden = true;
    status.textContent = fills
      ? `本机没有 ${r.instrument} 的 K 线，目前只有 MNQ/NQ 和 ES/MES。`
      : "这笔成交没有进出场价格，无法画图。";
    return;
  }
  const view = { r, box, status, fills };
  current = view;
  box.addEventListener("click", (e) => {
    const button = e.target.closest("button");
    if (button?.dataset.frame) {
      localStorage.setItem(KEY, button.dataset.frame);
      void show(view, button.dataset.frame);
    }
  });
  const saved = localStorage.getItem(KEY);
  void show(view, FRAMES.some(([key]) => key === saved) ? saved : "1m");
}

function marks(fills, bars, frame, colors) {
  const index = (seconds) => {
    if (frame === "1d") {
      const { day, hour } = newYork(seconds);
      const date = new Date(`${day}T12:00:00Z`);
      if (hour >= 18) date.setUTCDate(date.getUTCDate() + 1);
      const name = date.toISOString().slice(0, 10);
      return bars.findLastIndex((b) => b.time <= name);
    }
    return bars.findLastIndex((b) => b.time <= seconds);
  };
  const groups = new Map();
  let position = 0;
  for (const [at, signed, value] of fills) {
    const opens = !position || Math.sign(position) === Math.sign(signed);
    position += signed;
    const i = Math.max(0, index(at));
    const key = `${i}|${opens}`;
    const g = groups.get(key) ?? { i, opens, size: 0, sum: 0, buy: signed > 0 };
    g.size += Math.abs(signed);
    g.sum += Math.abs(signed) * value;
    groups.set(key, g);
  }
  return [...groups.values()]
    .sort((a, b) => a.i - b.i)
    .map((g) => ({
      ...g,
      time: bars[g.i].time,
      position: g.buy ? "belowBar" : "aboveBar",
      shape: g.buy ? "arrowUp" : "arrowDown",
      color: g.opens ? colors.entry : colors.exit,
      // with several fills the prices are in the list below the chart
      text: `${g.opens ? "进" : "出"} ${g.size}${groups.size > 2 ? "" : ` @${price(g.sum / g.size)}`}`,
    }));
}

async function show(view, frame) {
  const { r, box, status, fills } = view;
  view.frame = frame;
  for (const b of box.querySelectorAll("[data-frame]"))
    b.setAttribute("aria-pressed", String(b.dataset.frame === frame));
  status.textContent = "正在读取 K 线…";
  const stale = () => current !== view || view.frame !== frame;
  try {
    const [library, response] = await Promise.all([
      import("./lightweight-charts.js"),
      fetch(
        `/api/chart?${new URLSearchParams({ symbol: r.instrument, tf: frame, from: fills[0][0], to: fills.at(-1)[0], price: fills[0][2] })}`,
      ),
    ]);
    if (stale()) return;
    view.chart?.remove();
    view.chart = undefined;
    if (!response.ok)
      throw new Error("本机没有这段时间的 K 线。NinjaTrader 开着时会自动补最近的数据。");
    const data = await response.json();
    if (stale()) return;
    const bars = data.bars.map(([time, open, high, low, close]) => ({
      time, open, high, low, close,
    }));
    const style = getComputedStyle(document.documentElement);
    const color = (name) => style.getPropertyValue(name).trim();
    const up = color("--win-chart");
    const down = color("--loss-chart");
    const colors = { entry: color("--accent"), exit: color("--gold") || "#94621e" };
    const zone = (options) => {
      const format = new Intl.DateTimeFormat("zh-CN", {
        timeZone: "America/New_York",
        hourCycle: "h23",
        ...options,
      });
      return (time) =>
        typeof time === "number" ? format.format(new Date(time * 1000)) : time;
    };
    const clock = zone({ hour: "2-digit", minute: "2-digit" });
    const day = zone({ month: "2-digit", day: "2-digit" });
    const full = zone({ month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" });
    const daily = frame === "1d";
    const chart = library.createChart(box.querySelector(".trade-chart-plot"), {
      autoSize: true,
      layout: {
        background: { color: "transparent" },
        textColor: color("--muted"),
        fontSize: 11,
      },
      grid: {
        vertLines: { color: color("--edge") },
        horzLines: { color: color("--edge") },
      },
      rightPriceScale: { borderColor: color("--edge") },
      crosshair: { mode: library.CrosshairMode.Normal },
      localization: { timeFormatter: full },
      timeScale: {
        borderColor: color("--edge"),
        timeVisible: !daily,
        rightOffset: 3,
        ...(!daily && {
          tickMarkFormatter: (time) =>
            ["1h", "4h"].includes(frame) ? day(time) : clock(time),
        }),
      },
    });
    view.chart = chart;
    const candles = chart.addSeries(library.CandlestickSeries, {
      upColor: up,
      wickUpColor: up,
      borderUpColor: up,
      downColor: down,
      wickDownColor: down,
      borderDownColor: down,
      priceLineVisible: false,
      lastValueVisible: false,
      priceFormat: { type: "price", precision: 2, minMove: 0.25 },
    });
    candles.setData(bars);
    const found = marks(fills, bars, frame, colors);
    library.createSeriesMarkers(
      candles,
      found.map(({ time, position, shape, color, text }) => ({
        time, position, shape, color, text,
      })),
    );
    const average = (opens) => {
      const list = found.filter((g) => g.opens === opens);
      return (
        list.reduce((n, g) => n + g.sum, 0) / list.reduce((n, g) => n + g.size, 0)
      );
    };
    const [entry, exit] = [average(true), average(false)];
    for (const [value, title, line] of [
      [entry, "进", colors.entry],
      [exit, "出", colors.exit],
    ])
      candles.createPriceLine({
        price: value,
        title,
        color: line,
        lineWidth: 1,
        lineStyle: library.LineStyle.Dashed,
        axisLabelVisible: true,
      });
    const first = found[0].i;
    const last = found.at(-1).i;
    if (last > first)
      chart
        .addSeries(library.LineSeries, {
          color: r.gross >= 0 ? up : down,
          lineWidth: 2,
          lineStyle: library.LineStyle.Dotted,
          priceLineVisible: false,
          lastValueVisible: false,
          crosshairMarkerVisible: false,
        })
        .setData([
          { time: bars[first].time, value: entry },
          { time: bars[last].time, value: exit },
        ]);
    const margin = { "1m": 40, "5m": 45, "15m": 50 }[frame] ?? 40;
    chart.timeScale().setVisibleLogicalRange({
      from: Math.max(-2, first - margin),
      to: Math.min(bars.length + 3, last + margin),
    });
    status.textContent = `${data.match ? "" : "注意：进场价和本机 K 线对不上，图只供参考。"}${r.fills || r.quantity === 1 || r.id.startsWith("vol-") ? "" : "这笔没有逐笔成交，按均价标记。"}滚轮缩放，拖动看当天其他时间。时间为美东。`;
  } catch (error) {
    if (!stale()) status.textContent = error.message;
  }
}

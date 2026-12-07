// Local price bars for the trade chart and the excursion estimate. Local addition, see NT-SYNC.md.
//
// Source: the CSV files the NinjaTrader add-on ClaudeBarExporter keeps up to date. That history is
// back-adjusted (every contract roll shifts all older prices) and one-minute bars only reach back
// about two months. Finished days are therefore copied once into an archive, with the prices they
// had at the time. A day first archived after a later roll may already be shifted: its file carries
// "#offset=<shift>" and the trade's own entry price decides whether the shift applies.
import { mkdir, readFile, readdir, stat, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";

const directory =
  process.env.SJ_BARS_DIR ??
  join(homedir(), "Documents", "sj-journal-sync", "nt-live");
const archive =
  process.env.SJ_ARCHIVE_DIR ??
  join(homedir(), "Documents", "sj-journal-sync", "bars");
const files = { MNQ: "MNQ1", NQ: "MNQ1", ES: "ES1", MES: "ES1" };

// bar: { minute, et, o, h, l, c, v }. et = New York wall clock as seconds, only for grouping.
function parse(text) {
  return text
    .trim()
    .split(/\r?\n/)
    .filter((line) => /^\d{4}-/.test(line))
    .map((line) => {
      const [time, ...n] = line.split(",");
      const [o, h, l, c, v] = n.map(Number);
      return {
        line,
        day: time.slice(0, 10),
        minute: Date.parse(time) / 60000,
        et: Date.parse(`${time.slice(0, 10)}T${time.slice(11, 19) || "00:00:00"}Z`) / 1000,
        o, h, l, c, v,
      };
    });
}
const cache = new Map();
async function read(file) {
  const path = join(directory, file);
  const { mtimeMs } = await stat(path);
  const held = cache.get(file);
  if (held?.mtimeMs === mtimeMs) return held.bars;
  const bars = parse(await readFile(path, "utf8"));
  cache.set(file, { mtimeMs, bars });
  return bars;
}
// index of the first bar at or after a value
function seek(bars, key, value) {
  let low = 0;
  let high = bars.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (bars[middle][key] < value) low = middle + 1;
    else high = middle;
  }
  return low;
}

const stores = new Map();
async function archivedDays(name) {
  if (stores.has(name)) return stores.get(name);
  const days = new Map();
  for (const file of await readdir(join(archive, name)).catch(() => [])) {
    if (!/^\d{4}-\d\d-\d\d\.csv$/.test(file)) continue;
    const text = await readFile(join(archive, name, file), "utf8");
    days.set(file.slice(0, 10), {
      offset: Number(/^#offset=(-?[\d.]+)/.exec(text)?.[1] ?? 0),
      bars: parse(text),
    });
  }
  stores.set(name, days);
  return days;
}
const merged = new Map();
let queue = Promise.resolve();
// One-minute bars in original prices, oldest first; one reader at a time because it also archives.
function minutes(name) {
  const work = queue.then(() => buildMinutes(name));
  queue = work.catch(() => {});
  return work;
}
async function buildMinutes(name) {
  const live = await read(`${name}_1m.csv`).catch(() => []);
  const held = merged.get(name);
  if (held?.live === live && held.bars.length) return held.bars;
  const stored = await archivedDays(name);
  const days = new Map();
  for (const bar of live) {
    if (!days.has(bar.day)) days.set(bar.day, []);
    days.get(bar.day).push(bar);
  }
  // how far NinjaTrader has shifted its history since the newest archived day
  let offset = 0;
  const last = [...stored.keys()].sort().findLast((day) => days.has(day));
  if (last) {
    const bar = stored.get(last).bars.at(-1);
    const now = live[seek(live, "minute", bar.minute)];
    if (now?.minute === bar.minute && Math.abs(now.c - bar.c) > 0.01)
      offset = Math.round((now.c - bar.c) * 100) / 100;
  }
  const names = [...days.keys()].sort();
  for (const [i, day] of names.entries()) {
    if (stored.has(day)) continue;
    const bars = days.get(day);
    const current = i === names.length - 1;
    // the first day of the file is cut off and the last one is still running
    if (i === 0 || current) {
      days.set(day, { offset: current ? 0 : offset, bars });
      continue;
    }
    const entry = { offset, bars };
    stored.set(day, entry);
    await mkdir(join(archive, name), { recursive: true });
    await writeFile(
      join(archive, name, `${day}.csv`),
      `${offset ? `#offset=${offset}\n` : ""}time,open,high,low,close,Volume\n${bars.map((b) => b.line).join("\n")}\n`,
    );
  }
  const bars = [...new Set([...names, ...stored.keys()])]
    .sort()
    .flatMap((day) => {
      const entry = stored.get(day) ?? days.get(day);
      return entry.offset
        ? entry.bars.map((b) => ({ ...b, offset: entry.offset }))
        : entry.bars;
    });
  merged.set(name, { live, bars });
  return bars;
}
const moved = (b, by) =>
  by ? { ...b, o: b.o - by, h: b.h - by, l: b.l - by, c: b.c - by } : b;
const inside = (b, price) => price <= b.h + 1 && price >= b.l - 1;

// ranges: "fromMinute-toMinute,..." in Unix minutes. Answers one list of
// [minute, open, high, low, close] per range.
export async function barsPayload(symbol, ranges) {
  if (
    !Object.hasOwn(files, symbol) ||
    !/^\d{8}-\d{8}(,\d{8}-\d{8}){0,199}$/.test(ranges)
  )
    return { status: 400, body: { error: "Expected symbol and ranges" } };
  const bars = await minutes(files[symbol]);
  if (!bars.length) return { status: 404, body: { error: "No local bars" } };
  return {
    status: 200,
    body: ranges.split(",").map((range) => {
      const [from, to] = range.split("-").map(Number);
      const found = [];
      for (
        let i = seek(bars, "minute", from);
        i < bars.length && bars[i].minute <= to && found.length < 3000;
        i++
      )
        found.push([bars[i].minute, bars[i].o, bars[i].h, bars[i].l, bars[i].c]);
      return found;
    }),
  };
}

const DAY = 86400;
const EVENING = 18 * 3600;
const sessionStart = (et) =>
  Math.floor((et - EVENING) / DAY) * DAY + EVENING;
// seconds per bar, days before and after the trade, file for the higher timeframes
const frames = {
  "1m": { size: 60, before: 0 },
  "5m": { size: 300, before: 0 },
  "15m": { size: 900, before: 2 },
  "1h": { size: 3600, before: 10, after: 3, file: "1H" },
  "4h": { size: 14400, before: 45, after: 10, file: "1H" },
  "1d": { size: DAY, before: 200, after: 30, file: "1D" },
};
function bucket(frame, et) {
  if (frame === "1d") return (Math.floor((et - EVENING) / DAY) + 1) * DAY;
  // CME four-hour bars start at 18:00, 22:00, 02:00 ...
  const shift = frame === "4h" ? 7200 : 0;
  const { size } = frames[frame];
  return Math.floor((et - shift) / size) * size + shift;
}
function group(bars, frame) {
  const out = [];
  for (const b of bars) {
    const et = bucket(frame, b.et);
    const open = out.at(-1);
    if (open?.et !== et) out.push({ ...b, et });
    else {
      open.h = Math.max(open.h, b.h);
      open.l = Math.min(open.l, b.l);
      open.c = b.c;
      open.v += b.v;
    }
  }
  return out;
}

// Bars around one trade. from / to: Unix seconds of the first and last fill, price: the first fill.
export async function chartPayload(symbol, frame, from, to, price) {
  if (
    !Object.hasOwn(files, symbol) ||
    !Object.hasOwn(frames, frame) ||
    ![from, to, price].every((n) => Number.isFinite(n) && n > 0) ||
    to < from
  )
    return { status: 400, body: { error: "Expected symbol, tf, from, to, price" } };
  const name = files[symbol];
  const raw = await minutes(name);
  const at = raw[seek(raw, "minute", Math.floor(from / 60))];
  if (at?.minute !== Math.floor(from / 60))
    return { status: 404, body: { error: "No bars for this time" } };
  const shifted =
    at.offset && !inside(at, price) && inside(moved(at, at.offset), price);
  const original = (b) => moved(b, shifted && b.offset ? b.offset : 0);
  const entry = original(at);
  const { before, after, file } = frames[frame];
  let bars;
  if (!file) {
    const start = sessionStart(at.et) - before * DAY;
    const end = Math.max(sessionStart(at.et) + DAY, at.et + to - from + 3600);
    bars = group(
      raw.slice(seek(raw, "et", start), seek(raw, "et", end)).map(original),
      frame,
    );
  } else {
    const closed = await read(`${name}_${file}.csv`);
    const hours = await read(`${name}_1H.csv`);
    const live = await read(`${name}_1m.csv`);
    // shift between NinjaTrader's adjusted history and the original prices of this trade
    let shift = 0;
    for (let i = seek(hours, "et", at.et - 3599) - 1, n = 0; i >= 0 && n < 8; i--, n++) {
      const end = hours[i].minute + 59;
      const bar = raw[seek(raw, "minute", end)];
      if (bar?.minute !== end) continue;
      const gap = hours[i].c - original(bar).c;
      shift = Math.abs(gap) > 2 ? gap : 0;
      break;
    }
    // the files hold finished bars only; the running one comes from the minutes
    const next = closed.length
      ? closed.at(-1).et + (frame === "1d" ? EVENING : 3600)
      : 0;
    const all = [
      ...(frame === "4h" ? group(closed, frame) : closed),
    ];
    for (const b of group(live.slice(seek(live, "et", next)), frame)) {
      const open = all.at(-1);
      if (open?.et === b.et) {
        open.h = Math.max(open.h, b.h);
        open.l = Math.min(open.l, b.l);
        open.c = b.c;
      } else all.push(b);
    }
    bars = all
      .filter((b) => b.et >= at.et - before * DAY && b.et <= at.et + after * DAY)
      .map((b) => moved(b, shift));
  }
  const round = (n) => Math.round(n * 100) / 100;
  return {
    status: 200,
    body: {
      match: inside(entry, price),
      bars: bars.map((b) => [
        frame === "1d"
          ? new Date(b.et * 1000).toISOString().slice(0, 10)
          : b.minute * 60,
        round(b.o),
        round(b.h),
        round(b.l),
        round(b.c),
      ]),
    },
  };
}

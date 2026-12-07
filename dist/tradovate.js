// Reads Tradovate's Account Reports -> Fills CSV and returns rows in the SJ import template.
// Local addition, see NT-SYNC.md. Trades are built like the NinjaTrader add-on builds them
// (flat to flat per account and contract, a reversing fill is split), so both sources agree.
import { COLUMNS, newYork, owner } from "./volumetrica.js";

const COPY_SECONDS = 10;
export const POINT = {
  MNQ: 2,
  NQ: 20,
  MES: 5,
  ES: 50,
  M2K: 5,
  RTY: 50,
  MYM: 0.5,
  YM: 5,
  MGC: 10,
  GC: 100,
};
// All-in cost per contract and side. The report's commission column (0.39 for MNQ) leaves out
// exchange and clearing fees. These rates were
// worked out from account balances in December 2026; check them against your own account.
// Anything not listed uses the report's commission and says so in the note; once a rate is added
// here, importing the same file again corrects the saved net.
const SIDE_COST = { FundedNext: { MNQ: 0.94 }, "IQ Capital": { MNQ: 0.94 } };

export const isTradovateFills = (header) =>
  ["_timestamp", "_tradeDate", "_action", "_price", "Fill ID", "Product"].every(
    (name) => header?.includes(name),
  );

// The other tabs of Account Reports would count the same trades again, so only Fills is read.
export function otherTradovateReport(header) {
  const names = new Set(header?.map((name) => name.trim().toLowerCase()));
  const has = (...list) => list.some((name) => names.has(name));
  if (has("position id", "pair id")) return "Position History";
  if (has("buyfillid", "sellfillid")) return "Performance";
  if (has("cash change type", "transaction id")) return "Cash History";
  if (has("lastcommandid", "avg fill price")) return "Orders";
  return "";
}

const noteTimes = (note) => {
  const m = /(\d\d):(\d\d):(\d\d) → (\d\d):(\d\d):(\d\d) ET/.exec(note ?? "");
  if (!m) return null;
  const [a, b, c, d, e, f] = m.slice(1).map(Number);
  return [a * 3600 + b * 60 + c, d * 3600 + e * 60 + f];
};
const source = (id) => /^(nt|tv)-/.exec(id)?.[1];

// The same trade can arrive from the NinjaTrader add-on (nt-) and from this report (tv-).
export function otherSourceHas(row, trades) {
  const from = source(row.id);
  if (!from) return false;
  const times = noteTimes(row.note);
  return trades.some((other) => {
    const kind = source(other.id);
    if (!kind || kind === from) return false;
    if (other.id.slice(3) === row.id.slice(3)) return true;
    if (
      ["account", "date", "instrument", "side", "quantity"].some(
        (field) => other[field] !== row[field],
      ) ||
      // the add-on rounds an average such as 27457.125 down, this file rounds it up
      ["entry", "exit"].some(
        (field) => !(Math.abs(other[field] - row[field]) < 0.015),
      )
    )
      return false;
    // a note rewritten by hand has no times: then the prices decide
    const seen = noteTimes(other.note);
    return !seen || !times || seen.every((at, i) => Math.abs(at - times[i]) <= 2);
  });
}

// Flat-to-flat trades per account and contract; a reversing fill is split over two trades.
// A fill: { id, ms, price, signed, account, contract, active, commission }
function roundTrips(fills) {
  const books = new Map();
  for (const fill of fills
    .filter((f) => f.active)
    .sort((a, b) => a.ms - b.ms ||
        (a.order ?? Number(a.id)) - (b.order ?? Number(b.id)))) {
    const key = JSON.stringify([fill.account, fill.contract]);
    books.set(key, [...(books.get(key) ?? []), fill]);
  }
  const closed = [];
  for (const book of books.values()) {
    let position = 0;
    let open;
    for (const fill of book) {
      let left = fill.signed;
      while (left) {
        if (!position)
          open = { first: fill, long: left > 0, size: 0, paid: 0, got: 0, fees: 0, fills: [] };
        const adds = !position || Math.sign(left) === Math.sign(position);
        const take = adds
          ? Math.abs(left)
          : Math.min(Math.abs(left), Math.abs(position));
        if (adds) {
          open.size += take;
          open.paid += take * fill.price;
        } else open.got += take * fill.price;
        open.fills.push([fill, Math.sign(left) * take]);
        open.fees += (fill.commission * take) / Math.abs(fill.signed);
        position += Math.sign(left) * take;
        left -= Math.sign(left) * take;
        if (!position) closed.push({ ...open, last: fill });
      }
    }
  }
  return closed;
}
// Fills per add-on trade id, from the add-on's own executions.csv
export function executionFills(text) {
  const plain = (s) =>
    s.replace(/%(0D|0A|2C|25)/g, (code) => decodeURIComponent(code));
  const slug = (s) => s.replace(/[^\p{L}\p{Nd}_-]/gu, "_");
  const fills = text
    .trim()
    .split(/\r?\n/)
    .slice(1)
    .map((line) => line.split(","))
    .filter((c) => c.length >= 13)
    .map((c) => ({
      id: plain(c[3]),
      order: Number(c[12]),
      ms: Date.parse(c[5]),
      price: Number(c[10]),
      signed: Number(c[9]),
      account: plain(c[1]),
      contract: plain(c[6]),
      active: true,
      commission: 0,
    }));
  return new Map(
    roundTrips(fills).map((t) => [
      `nt-${slug(t.first.account)}-${slug(t.first.id)}`,
      t.fills.map(([f, signed]) => [f.ms / 1000, signed, f.price]),
    ]),
  );
}

export function tradovateRows([header, ...lines], accounts, trades) {
  const fills = lines.map((line, index) => {
    const f = Object.fromEntries(header.map((name, i) => [name, line[i]?.trim()]));
    const ms = Date.parse(f._timestamp?.replace(" ", "T"));
    const quantity = Number(f._qty);
    const price = Number(f._price);
    if (
      Number.isNaN(ms) ||
      !(quantity > 0) ||
      !(price > 0) ||
      !["0", "1"].includes(f._action)
    )
      throw new Error(`第 ${index + 2} 行：成交数据不完整`);
    if (!POINT[f.Product])
      throw new Error(`第 ${index + 2} 行：还不认识品种 ${f.Product}`);
    return {
      id: f["Fill ID"],
      ms,
      price,
      signed: f._action === "0" ? quantity : -quantity,
      day: f._tradeDate,
      account: f.Account,
      contract: f.Contract,
      product: f.Product,
      active: f._active !== "false",
      commission: Math.abs(Number(f.commission)) || 0,
    };
  });
  const closed = roundTrips(fills);
  const known = trades
    .filter((row) => source(row.id) && noteTimes(row.note))
    .map((row) => ({ ...row, at: noteTimes(row.note)[0] }));
  const rows = closed
    .sort((a, b) => a.first.ms - b.first.ms)
    .map(({ first, last, long, size, paid, got, fees, fills: parts }) => {
      const { platform, stage } = owner(first.account, accounts);
      const gross = (got - paid) * (long ? 1 : -1) * POINT[first.product];
      const rate = SIDE_COST[platform]?.[first.product];
      const cost = rate ? rate * size * 2 : fees;
      const note = `Tradovate · ${newYork(first.ms / 1000).time} → ${newYork(last.ms / 1000).time} ET`;
      const row = {
        id: `tv-${first.account}-${first.id}`,
        group: "",
        date: last.day,
        platform,
        account: first.account,
        stage,
        instrument: first.product,
        signal: "未分类",
        side: long ? "long" : "short",
        quantity: size,
        gross: gross.toFixed(2),
        net: cost ? (gross - cost).toFixed(2) : "",
        entry: (paid / size).toFixed(2),
        exit: (got / size).toFixed(2),
        note: rate
          ? note
          : `${note} · ${cost ? "手续费按报表，未核对" : "未含手续费"}`,
        at: noteTimes(note)[0],
        fills: parts
          .map(([f, signed]) => `${f.ms / 1000}:${signed}:${f.price}`)
          .join(";"),
      };
      // the same entry on another account within a few seconds is one signal
      const near = known.filter(
        (other) =>
          other.group &&
          other.platform === platform &&
          other.instrument === row.instrument &&
          other.side === row.side &&
          other.date === row.date &&
          Math.abs(other.at - row.at) <= COPY_SECONDS,
      );
      const match = near
        .filter(
          (other) =>
            !known.some(
              (r) => r.group === other.group && r.account === row.account,
            ),
        )
        .sort((a, b) => Math.abs(a.at - row.at) - Math.abs(b.at - row.at))[0];
      row.group = match?.group ?? row.id;
      known.push(row);
      return COLUMNS.map((column) => String(row[column]));
    });
  return [COLUMNS, ...rows];
}

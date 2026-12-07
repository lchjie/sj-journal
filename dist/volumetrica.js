// Reads the "trades_list_*.csv" export of Volumetrica / dxFeed Prop accounts (semicolon separated)
// and returns rows in the SJ import template. Local addition, see NT-SYNC.md.
//
// Times in the export are UTC: the prices of the 2026-12-03 and 12-04 trades match the one-minute
// MNQ bars five hours earlier on the New York clock.
const HEADER =
  "account;symbol;contract;entry date;entry price;exit date;exit price;side;quantity;gross p/l;net p/l";
const COPY_SECONDS = 5;
export const COLUMNS =
  "id,group,date,platform,account,stage,instrument,signal,side,quantity,gross,net,entry,exit,note,fills".split(
    ",",
  );
const eastern = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/New_York",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

export const isVolumetrica = (text) =>
  text.trimStart().split(/\r?\n/, 1)[0].trim().toLowerCase() === HEADER;

function utcSeconds(value) {
  const ms = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(value)
    ? Date.parse(value.replace(" ", "T") + "Z")
    : NaN;
  if (Number.isNaN(ms)) throw new Error(`时间格式无法识别：${value}`);
  return ms / 1000;
}
export function newYork(seconds) {
  const p = Object.fromEntries(
    eastern
      .formatToParts(new Date(seconds * 1000))
      .map((part) => [part.type, part.value]),
  );
  return {
    day: `${p.year}-${p.month}-${p.day}`,
    hour: Number(p.hour),
    time: `${p.hour}:${p.minute}:${p.second}`,
  };
}
// the CME session that opens at 18:00 New York time belongs to the next day
function tradingDay({ day, hour }) {
  if (hour < 18) return day;
  const next = new Date(`${day}T12:00:00Z`);
  next.setUTCDate(next.getUTCDate() + 1);
  return next.toISOString().slice(0, 10);
}
// A name saved in SJ decides platform and stage; P1 Instant, FundedNext challenge and Take
// Profit Trader accounts are recognised by name without that.
export function owner(name, accounts) {
  const saved = accounts.filter((row) => row.account === name);
  if (saved.length === 1) return saved[0];
  if (saved.length > 1)
    throw new Error(`SJ 里有多个叫 ${name} 的账号，请只保留一个阶段再导入`);
  if (/^VOL_Instant_/i.test(name))
    return { platform: "P1 Futures", stage: "Funded" };
  if (/^FNFTCH/.test(name))
    return { platform: "FundedNext", stage: "Challenge" };
  if (/^TAKEPROFIT(PRO)?\d/.test(name))
    return {
      platform: "Take Profit Trader",
      stage: name.startsWith("TAKEPROFITPRO") ? "Funded" : "Challenge",
    };
  throw new Error(`请先在「平台与账号」添加同名账号 ${name}，再导入`);
}

// Returns [columns, ...rows], the same shape as a parsed template CSV.
export function volumetricaRows(text, accounts, trades) {
  // every imported trade keeps its entry second in the id, so copies that arrive in another
  // file (one export per account) can still join the same signal
  const entries = trades.flatMap((row) => {
    const at = /^vol-.+-(\d{9,})-\d{9,}-[^-]*-[^-]*-\d+-\d+$/.exec(row.id);
    return at && row.group ? [{ ...row, at: Number(at[1]) }] : [];
  });
  const repeats = new Map();
  const rows = text
    .trim()
    .split(/\r?\n/)
    .slice(1)
    .filter((line) => line.trim())
    .map((line, index) => {
      try {
        const cell = line.split(";").map((value) => value.trim());
        if (cell.length !== 11) throw new Error("列数与表头不同");
        const [account, instrument, , inAt, entry, outAt, exit, way] = cell;
        const side = { BUY: "long", SELL: "short" }[way.toUpperCase()];
        if (!side) throw new Error(`方向无法识别：${way}`);
        const quantity = Math.abs(Number(cell[8]));
        const { platform, stage } = owner(account, accounts);
        const at = utcSeconds(inAt);
        const end = utcSeconds(outAt);
        const key = `vol-${account}-${at}-${end}-${entry}-${exit}-${quantity}`;
        const repeat = (repeats.get(key) ?? 0) + 1;
        repeats.set(key, repeat);
        const row = {
          id: `${key}-${repeat}`,
          platform,
          account,
          stage,
          instrument,
          signal: "未分类",
          side,
          quantity: String(quantity),
          gross: cell[9],
          net: cell[10],
          entry,
          exit,
          date: tradingDay(newYork(end)),
          note: `Volumetrica · ${newYork(at).time} → ${newYork(end).time} ET`,
          at,
        };
        // same signal: another account within a few seconds, or a partial exit of one entry
        const match = entries.find(
          (other) =>
            other.platform === platform &&
            other.instrument === instrument &&
            other.side === side &&
            other.date === row.date &&
            (other.account === account
              ? other.at === at
              : Math.abs(other.at - at) <= COPY_SECONDS),
        );
        row.group = match?.group ?? `vol-${at}-${instrument}-${side}`;
        entries.push(row);
        return COLUMNS.map((column) => row[column]);
      } catch (error) {
        throw new Error(`第 ${index + 2} 行：${error.message}`);
      }
    });
  return [COLUMNS, ...rows];
}

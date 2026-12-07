import { installExtraRules } from "./prop-extra.js";

const reviewed = "2026-12-05";
const fnRisk =
  "https://helpfutures.fundednext.com/en/articles/17230292-daily-loss-limit-and-maximum-loss-limit-at-fundednext-futures";
const fnEvaluation =
  "https://helpfutures.fundednext.com/en/articles/17229829-fundednext-futures-flex-challenge-all-rules";
const fnPayout =
  "https://helpfutures.fundednext.com/en/articles/17229848-fundednext-futures-flex-fundednext-account-all-rules";
const tsRisk =
  "https://help.topstep.com/en/articles/8284204-what-is-the-maximum-loss-limit";
const tsEvaluation =
  "https://help.topstep.com/en/articles/8284197-trading-combine-parameters";
const tsPayout =
  "https://help.topstep.com/en/articles/8284233-topstep-payout-policy";
const apexRisk =
  "https://apextraderfunding.com/help-center/additional-helpful-items/eod-drawdown-explained/";
const apexEvaluation =
  "https://apextraderfunding.com/help-center/eod-accounts/eod-evaluations/";
const apexPayout =
  "https://apextraderfunding.com/help-center/additional-helpful-items/eod-payouts/";
const lucidRisk =
  "https://support.lucidtrading.com/en/articles/12945815-lucidflex-drawdown";
const lucidPayout =
  "https://support.lucidtrading.com/en/articles/12945796-lucidflex-payouts";

export const ruleTemplates = Object.create(null);
function register(id, platform, program, size, stage, config) {
  ruleTemplates[id] = {
    id,
    platform,
    program,
    size,
    stage,
    mode: "eod",
    base: size,
    reviewed,
    ...config,
  };
}
for (const [size, drawdown, target, daily, cap] of [
  [50000, 1500, 2500, 200, 1500],
  [100000, 2500, 5000, 200, 2500],
  [150000, 4000, 8000, 250, 4000],
]) {
  register(
    `fn-flex-${size}-eval-202612`,
    "FundedNext",
    "Futures Flex",
    size,
    "Challenge",
    {
      drawdown,
      target,
      consistency: 40,
      lockAt: size + 100,
      sources: [fnEvaluation, fnRisk],
      timing: "美中 17:00 结算后更新底线。",
    },
  );
  register(
    `fn-flex-${size}-funded-202612`,
    "FundedNext",
    "Futures Flex",
    size,
    "Funded",
    {
      drawdown,
      lockAt: size + 100,
      locksAfterPayout: true,
      sources: [fnPayout, fnRisk],
      timing: "美中 17:00 结算后更新底线。首笔出金触发底线锁定。",
      payout: {
        days: 5,
        daily,
        minProfit: 500,
        min: 250,
        cap,
        basis: "cycle",
        percent: 50,
        share: 95,
        maxCount: 5,
      },
      payoutNote:
        "转入钱包需按平台当日窗口操作。当天开过新单时，平台可隐藏申请入口。",
    },
  );
}
for (const [size, drawdown, target, standard, consistent] of [
  [50000, 2000, 3000, 2000, 3000],
  [100000, 3000, 6000, 3000, 4000],
  [150000, 4500, 9000, 5000, 6000],
]) {
  register(
    `topstep-${size}-combine-202612`,
    "Topstep",
    "Trading Combine",
    size,
    "Challenge",
    {
      drawdown,
      target,
      consistency: 55,
      lockAt: size,
      sources: [tsEvaluation, tsRisk],
      timing: "依据已完成的 EOD 结算余额更新，锁在起始余额。",
    },
  );
  for (const [variant, days, daily, rate, cap] of [
    ["Standard", 5, 150, null, standard],
    ["Consistency", 3, 0, 40, consistent],
  ]) {
    register(
      `topstep-${size}-${variant.toLowerCase()}-202612`,
      "Topstep",
      `XFA ${variant}`,
      size,
      "Funded",
      {
        base: 0,
        drawdown,
        lockAt: 0,
        locksAfterPayout: true,
        sources: [tsPayout, tsRisk],
        timing: "按 EOD 结算余额跟踪；首笔出金后底线锁定为 $0。",
        payout: {
          days,
          daily,
          minProfitAfterFirst: variant === "Standard" ? 0.01 : 0,
          consistency: rate,
          min: 125,
          cap,
          basis: "balance",
          percent: 50,
          share: 90,
          capOverride: true,
        },
        payoutNote:
          "按标准上限与分成计算。旧版分成或促销上限以该账号的面板为准，可填写已核实的上限与分成。",
      },
    );
  }
}
for (const [size, drawdown, target, dll, daily, caps] of [
  [25000, 1000, 1500, 500, 100, [1000, 1000, 1000, 1000, 1000, 1000]],
  [50000, 2000, 3000, 1000, 250, [1500, 1500, 2000, 2500, 2500, 3000]],
  [100000, 3000, 6000, 1500, 300, [2000, 2500, 2500, 3000, 4000, 4000]],
  [150000, 4000, 9000, 2000, 350, [2500, 3000, 3000, 3000, 4000, 5000]],
]) {
  for (const vendor of ["Tradovate", "Rithmic / WealthCharts"]) {
    const locked = vendor !== "Tradovate";
    register(
      `apex-${size}-${locked ? "rithmic" : "tradovate"}-eod-202612`,
      "Apex",
      `EOD Evaluation · ${vendor}`,
      size,
      "Challenge",
      {
        drawdown,
        target,
        dll,
        lockAt: locked ? size + target : null,
        sources: [apexEvaluation, apexRisk],
        timing: locked
          ? "按最高已结算余额跟踪，底线锁于考核目标余额。"
          : "按最高已结算余额持续跟踪，底线无锁定上限。",
      },
    );
  }
  register(
    `apex-${size}-eod-pa-202612`,
    "Apex",
    "EOD Performance Account",
    size,
    "Funded",
    {
      drawdown,
      lockAt: size + 100,
      sources: [apexPayout, apexRisk],
      timing: "按最高已结算余额跟踪。日亏限制随档位变化，可填面板当前档位。",
      payout: {
        days: 5,
        daily,
        consistency: 50,
        strict: true,
        min: 500,
        caps,
        basis: "reserve",
        reserve: size + drawdown + 100,
        percent: 100,
        share: 100,
        maxCount: 6,
      },
    },
  );
}
for (const [size, drawdown, daily, cap] of [
  [25000, 1000, 100, 1000],
  [50000, 2000, 150, 2000],
  [100000, 3000, 200, 2500],
  [150000, 4500, 250, 3000],
]) {
  register(
    `lucid-flex-${size}-funded-202612`,
    "Lucid Trading",
    "LucidFlex",
    size,
    "Funded",
    {
      drawdown,
      lockAt: size + 100,
      locksAfterPayout: true,
      sources: [lucidPayout, lucidRisk],
      timing: "按最高已结算余额跟踪。首次申请出金会将底线提高至锁定金额。",
      payout: {
        days: 5,
        daily,
        minProfit: 0.01,
        min: 500,
        cap,
        basis: "accountProfit",
        percent: 50,
        share: 90,
        maxCount: 5,
      },
    },
  );
}

installExtraRules(register);

const cents = (value) => (value == null ? null : Math.round(value * 100));
const dollars = (value) => (value == null ? null : value / 100);
const room = (have, need) =>
  have == null || need == null ? null : Math.max(0, need - have);
function consistencyTarget(best, percent, strict = false) {
  if (percent == null) return 0;
  if (best == null) return null;
  if (best <= 0) return strict ? 1 : 0;
  return strict
    ? Math.floor((best * 100) / percent) + 1
    : Math.ceil((best * 100) / percent);
}
export function accountRules(account) {
  const template = ruleTemplates[account.ruleId];
  if (template)
    return { ...template, dll: account.dll ?? template.dll ?? null };
  const custom = account.rules ?? {};
  return {
    ...custom,
    base: custom.base ?? account.size ?? null,
    mode: account.mode,
    drawdown: account.drawdown,
    dll: account.dll,
    target: account.target,
  };
}
export function evaluateAccount(account) {
  const rules = accountRules(account);
  const snapshot = account.snapshot ?? {};
  const base = cents(rules.base);
  const drawdown = cents(rules.drawdown);
  const cap = cents(rules.lockAt);
  const reference = cents(
    rules.mode === "intraday" ? snapshot.intradayPeak : snapshot.eodPeak,
  );
  const balance = cents(snapshot.balance);
  const equity = cents(account.equity);
  const official = cents(account.floor);
  const payoutCount = snapshot.payoutCount ?? null;
  let computed = null;
  if (rules.locksAfterPayout && (payoutCount > 0 || snapshot.payoutLockApplied))
    computed = cap;
  else if (
    !rules.requiresOfficialFloor &&
    base !== null &&
    drawdown !== null &&
    (rules.mode === "static" || reference !== null)
  ) {
    const startFloor = Math.max(base, reference ?? base) - drawdown;
    computed =
      cap === null || rules.mode === "static"
        ? startFloor
        : Math.min(startFloor, cap);
  }
  const floor = official ?? computed;
  const available = equity === null || floor === null ? null : equity - floor;
  const dayStart = cents(account.dayStart);
  const dll = cents(rules.dll);
  const dailyAvailable =
    dayStart !== null && equity !== null && dll > 0
      ? equity - dayStart + dll
      : null;
  const risk = {
    floor: dollars(floor),
    available: dollars(available),
    dailyAvailable: dollars(dailyAvailable),
    computed: dollars(computed),
    official: dollars(official),
    mismatch: official !== null && computed !== null && official !== computed,
    capped: cap !== null && floor !== null && floor >= cap,
  };
  if (account.stage === "Challenge") {
    const profit = balance === null || base === null ? null : balance - base;
    const requirement = consistencyTarget(
      cents(snapshot.bestDay),
      rules.consistency,
    );
    const target = cents(rules.target);
    const needed =
      target === null || requirement === null
        ? null
        : Math.max(target, requirement);
    return {
      rules,
      risk,
      kind: "evaluation",
      profit: dollars(profit),
      target: dollars(target),
      required: dollars(needed),
      missing: dollars(room(profit, needed)),
      daysGap: rules.minDays ? room(snapshot.tradingDays, rules.minDays) : 0,
    };
  }
  const payout = rules.payout;
  if (!payout || !["Funded", "Live"].includes(account.stage))
    return { rules, risk, kind: "risk" };
  const cycle = cents(snapshot.cycleProfit);
  const countRequired =
    payout.maxCount != null ||
    payout.minProfitAfterFirst > 0 ||
    Array.isArray(payout.caps);
  const limitReached =
    payout.maxCount != null &&
    payoutCount != null &&
    payoutCount >= payout.maxCount;
  const capCents = cents(
    payout.capOverride
      ? (snapshot.verifiedCap ?? payout.cap)
      : payout.caps
        ? payout.caps[payoutCount]
        : payout.cap,
  );
  const share = payout.capOverride
    ? (snapshot.verifiedShare ?? payout.share)
    : payout.share;
  const minimum = cents(payout.min);
  const reserve = cents(payout.reserve);
  const reserveBalance = payout.useSettlement
    ? cents(snapshot.settledBalance)
    : balance;
  const basis =
    payout.basis === "cycle"
      ? cycle
      : payout.basis === "reserve"
        ? reserveBalance === null || reserve === null
          ? null
          : reserveBalance - reserve
        : payout.basis === "accountProfit"
          ? balance === null || base === null
            ? null
            : balance - base
          : balance;
  const netRequirement =
    payoutCount > 0
      ? cents(payout.minProfitAfterFirst ?? payout.minProfit ?? 0)
      : cents(payout.minProfit ?? 0);
  const dailyRequirement = consistencyTarget(
    cents(payout.bestDayEver ? snapshot.bestDayEver : snapshot.bestDay),
    payout.consistency,
    payout.strict,
  );
  const hasCycleGate = netRequirement > 0 || payout.consistency != null;
  const requiredCycle =
    dailyRequirement === null
      ? null
      : Math.max(netRequirement, dailyRequirement);
  const cycleGap = hasCycleGate ? room(cycle, requiredCycle) : 0;
  const baseNeeded =
    minimum === null ? null : Math.ceil((minimum * 100) / payout.percent);
  const amountGap = room(basis, baseNeeded);
  const daysGap =
    snapshot.eligibleDays == null
      ? payout.days === 0
        ? 0
        : null
      : room(snapshot.eligibleDays, payout.days);
  const ceiling =
    basis == null
      ? null
      : Math.max(
          0,
          Math.min(
            capCents ?? Infinity,
            Math.floor((basis * payout.percent) / 100),
          ),
        );
  const dataEnough =
    amountGap !== null &&
    cycleGap !== null &&
    daysGap !== null &&
    (!countRequired || payoutCount !== null);
  const payoutPossible =
    dataEnough &&
    !limitReached &&
    daysGap === 0 &&
    cycleGap === 0 &&
    amountGap === 0 &&
    ceiling >= minimum &&
    (available === null || available > 0);
  const request = payoutPossible ? ceiling : null;
  const afterFloor =
    rules.locksAfterPayout && cap !== null
      ? Math.max(floor ?? cap, cap)
      : floor;
  return {
    rules,
    risk,
    kind: "payout",
    daysGap,
    cycleGap: dollars(cycleGap),
    amountGap: dollars(amountGap),
    balanceGap: dollars(
      amountGap === null || cycleGap === null
        ? null
        : Math.max(amountGap, cycleGap),
    ),
    requiredCycle: dollars(requiredCycle),
    min: dollars(minimum),
    maxRequest: dollars(request),
    maxNet: dollars(
      request === null || share == null
        ? null
        : Math.round((request * share) / 100),
    ),
    afterReserve: dollars(
      request === null || equity === null || afterFloor === null
        ? null
        : equity - request - afterFloor,
    ),
    limitReached,
    dataEnough,
    payoutPossible,
    // what could be requested from today's balance once every condition is met
    potential: dollars(ceiling),
    potentialNet: dollars(
      ceiling === null || share == null
        ? null
        : Math.round((ceiling * share) / 100),
    ),
    ceiling: dollars(capCents),
    payoutCount,
  };
}

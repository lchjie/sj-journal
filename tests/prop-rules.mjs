import assert from "node:assert/strict";
import { evaluateAccount, ruleTemplates } from "../dist/prop-rules.js";
import { normalizeRuleFields } from "../dist/prop-input.js";

const evaluate = (ruleId, snapshot, values = {}) =>
  evaluateAccount({ ...ruleTemplates[ruleId], ruleId, snapshot, ...values });
const fnEval = "fn-flex-50000-eval-202612";
const fnFunded = "fn-flex-50000-funded-202612";
const tc = "topstep-50000-combine-202612";
const xfa = "topstep-50000-standard-202612";
const tradovate = "apex-50000-tradovate-eod-202612";
const rithmic = "apex-50000-rithmic-eod-202612";
const apex = "apex-50000-eod-pa-202612";
const direct = "fn-direct-50000-funded-202612";

let result = evaluate(
  fnEval,
  { balance: 52500, bestDay: 1500, eodPeak: 51000 },
  { equity: 53500 },
);
assert.equal(result.required, 3750);
assert.equal(result.missing, 1250);
assert.equal(result.risk.floor, 49500);
assert.equal(result.risk.available, 4000);
assert.equal(evaluate(fnEval, { balance: 52500, bestDay: 1000 }).missing, 0);
assert.equal(evaluate(fnEval, { balance: 52500 }).required, null);
assert.equal(
  evaluate(fnEval, { balance: 53500, bestDay: 1000 }, { equity: 53500 }).risk
    .floor,
  null,
);
assert.equal(
  evaluate(fnEval, { eodPeak: 54000 }, { floor: 50025 }).risk.mismatch,
  true,
);
assert.equal(
  evaluate(fnEval, { eodPeak: 54000 }, { floor: 50025 }).risk.floor,
  50025,
);

const fullCycle = {
  balance: 53000,
  cycleProfit: 3000,
  eligibleDays: 5,
  payoutCount: 0,
  eodPeak: 53000,
};
result = evaluate(fnFunded, fullCycle, { equity: 53000 });
assert.equal(result.maxRequest, 1500);
assert.equal(result.maxNet, 1425);
assert.equal(result.afterReserve, 1400);
assert.equal(
  evaluate(fnFunded, { ...fullCycle, payoutCount: 5 }).limitReached,
  true,
);
assert.equal(
  evaluate(fnFunded, { ...fullCycle, eligibleDays: 4 }).maxRequest,
  null,
);
assert.equal(
  evaluate(fnFunded, { ...fullCycle, cycleProfit: 420 }).balanceGap,
  80,
);
assert.equal(evaluate(fnFunded, { payoutCount: 1 }).risk.floor, 50100);
assert.equal(
  evaluate(fnFunded, { payoutCount: 0, payoutLockApplied: true }).risk.floor,
  50100,
);

const directCycle = {
  settledBalance: 53300,
  balance: 54000,
  eodPeak: 54000,
  bestDayEver: 600,
  bestDay: 200,
  cycleProfit: 2500,
  payoutCount: 1,
};
assert.equal(evaluate(direct, directCycle).balanceGap, 500);
assert.equal(
  evaluate(direct, { ...directCycle, cycleProfit: 3000 }).maxRequest,
  1200,
);
assert.equal(
  evaluate(direct, {
    ...directCycle,
    cycleProfit: 3000,
    settledBalance: 52899.99,
  }).balanceGap,
  0.01,
);
assert.equal(
  evaluate(direct, { ...directCycle, cycleProfit: 3000, settledBalance: null })
    .balanceGap,
  null,
);
assert.equal(
  evaluate("tradeify-select-50000-30-eval-202612", {
    balance: 53000,
    bestDay: 900,
    tradingDays: 3,
  }).daysGap,
  1,
);

assert.equal(evaluate(tc, { balance: 53000, bestDay: 1650 }).missing, 0);
assert.equal(evaluate(tc, { balance: 53000, bestDay: 1650.01 }).missing, 0.02);
result = evaluate(
  xfa,
  { balance: 3000, payoutCount: 0, eligibleDays: 5, eodPeak: 900 },
  { equity: 3000 },
);
assert.equal(result.risk.floor, -1100);
assert.equal(result.maxRequest, 1500);
assert.equal(
  evaluate(xfa, {
    balance: 4000,
    eodPeak: 700,
    payoutCount: 1,
    eligibleDays: 5,
    cycleProfit: 0,
  }).cycleGap,
  0.01,
);
assert.equal(evaluate(xfa, { payoutCount: 1 }).risk.floor, 0);
assert.equal(
  evaluate(xfa, {
    balance: 8000,
    payoutCount: 0,
    eligibleDays: 5,
    verifiedCap: 4000,
    verifiedShare: 100,
  }).maxNet,
  4000,
);

assert.equal(evaluate(tradovate, { eodPeak: 57000 }).risk.floor, 55000);
assert.equal(evaluate(rithmic, { eodPeak: 57000 }).risk.floor, 53000);
const apexCycle = {
  balance: 52600,
  bestDay: 750,
  cycleProfit: 1500,
  payoutCount: 0,
  eligibleDays: 5,
  eodPeak: 53000,
};
assert.equal(evaluate(apex, apexCycle).balanceGap, 0.01);
assert.equal(
  evaluate(apex, { ...apexCycle, cycleProfit: 1500.01 }).maxRequest,
  500,
);
assert.equal(
  evaluate(apex, { ...apexCycle, balance: 52599.99, cycleProfit: 1500.01 })
    .balanceGap,
  0.01,
);
assert.equal(
  evaluate(apex, {
    ...apexCycle,
    balance: 55000,
    cycleProfit: 2000,
    payoutCount: 5,
  }).maxRequest,
  2900,
);
assert.equal(
  evaluate(apex, { ...apexCycle, payoutCount: 6 }).limitReached,
  true,
);
result = evaluate("lucid-flex-50000-funded-202612", {
  balance: 52000,
  cycleProfit: 200,
  eligibleDays: 5,
  payoutCount: 0,
  payoutLockApplied: true,
});
assert.equal(result.maxRequest, 1000);
assert.equal(result.maxNet, 900);
assert.equal(result.risk.floor, 50100);

const funded = {
  stage: "Funded",
  mode: "intraday",
  size: 50000,
  drawdown: 2000,
  dll: 1000,
  equity: 51000,
  dayStart: 50900,
};
const custom = normalizeRuleFields(
  {
    lockAt: 50500,
    enablePayout: "on",
    payoutBasis: "cycle",
    payoutDays: 2,
    payoutDaily: 200,
    payoutMin: 300,
    payoutCap: 1000,
    payoutPercent: 30,
    payoutShare: 80,
    cycleProfit: 1100,
    eligibleDays: 2,
    intradayPeak: 52600,
  },
  funded,
);
result = evaluateAccount({ ...funded, ...custom });
assert.equal(result.risk.floor, 50500);
assert.equal(result.risk.available, 500);
assert.equal(result.risk.dailyAvailable, 1100);
assert.equal(result.maxRequest, 330);
assert.equal(result.maxNet, 264);
assert.equal(
  evaluateAccount({
    mode: "static",
    size: 50000,
    drawdown: 2000,
    equity: 48000,
  }).risk.available,
  0,
);
assert.throws(
  () =>
    normalizeRuleFields({ ruleId: fnFunded }, { ...funded, platform: "Apex" }),
  /不一致/,
);
assert.throws(
  () => normalizeRuleFields({ verifiedShare: 150 }, funded),
  /分成/,
);
console.log(
  "Account rules verified: FundedNext, Topstep, Apex vendor differences, LucidFlex, custom modes, and cent boundary checks.",
);

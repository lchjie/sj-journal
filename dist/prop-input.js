import { ruleTemplates } from "./prop-rules.js";

export const snapshotFields = {
  balance: "已实现余额 USD",
  settledBalance: "最新 EOD 结算余额 USD",
  eodPeak: "历史最高结算余额 USD",
  intradayPeak: "历史最高盘中权益 USD",
  bestDay: "本周期最佳交易日净利 USD",
  bestDayEver: "账户全程最佳交易日净利 USD",
  cycleProfit: "本出金周期净利润 USD",
  eligibleDays: "本周期已确认合格日数",
  tradingDays: "考核已确认交易日数",
  payoutCount: "已完成出金次数",
  verifiedCap: "面板核实的单次出金上限 USD",
  verifiedShare: "面板核实的分成 %",
};
const customFields = {
  base: "起始记账余额 USD",
  lockAt: "底线锁定值 USD",
  consistency: "考核一致性上限 %",
  minDays: "考核最少交易日数",
  payoutDays: "合格天数",
  payoutDaily: "合格日最低净利 USD",
  payoutMinProfit: "当期最低净利 USD",
  payoutConsistency: "出金一致性上限 %",
  payoutMin: "最小申请额 USD",
  payoutCap: "单次申请上限 USD",
  payoutReserve: "出金后最低留存余额 USD",
  payoutPercent: "可申请比例 %",
  payoutShare: "交易者分成 %",
  payoutMaxCount: "最多可申请次数",
};
const signedFields = new Set([
  "balance",
  "settledBalance",
  "eodPeak",
  "intradayPeak",
  "bestDay",
  "bestDayEver",
  "cycleProfit",
  "base",
  "lockAt",
  "payoutReserve",
]);
const integerFields = new Set([
  "eligibleDays",
  "tradingDays",
  "minDays",
  "payoutCount",
  "payoutDays",
  "payoutMaxCount",
]);
const percentFields = new Set([
  "consistency",
  "payoutConsistency",
  "payoutPercent",
  "payoutShare",
  "verifiedShare",
]);
const total = (value, field) => {
  if (value == null || value === "") return null;
  if (
    !["number", "string"].includes(typeof value) ||
    (typeof value === "string" && !value.trim())
  ) {
    throw new Error(
      `请检查 ${snapshotFields[field] ?? customFields[field] ?? field}`,
    );
  }
  const n = Number(value);
  if (
    !Number.isFinite(n) ||
    Math.abs(n) > 1e9 ||
    (!signedFields.has(field) && n < 0) ||
    (integerFields.has(field) && !Number.isInteger(n)) ||
    (percentFields.has(field) && (n <= 0 || n > 100))
  ) {
    throw new Error(
      `请检查 ${snapshotFields[field] ?? customFields[field] ?? field}`,
    );
  }
  return Math.round(n * 100) / 100;
};
export function validatedSnapshot(input) {
  const snapshot = Object.fromEntries(
    Object.keys(snapshotFields).map((key) => [key, total(input[key], key)]),
  );
  snapshot.payoutLockApplied =
    input.payoutLockApplied === true || input.payoutLockApplied === "on";
  if (input.at) {
    if (
      typeof input.at !== "string" ||
      !/(?:Z|[+-]\d{2}:\d{2})$/.test(input.at) ||
      !Number.isFinite(Date.parse(input.at))
    )
      throw new Error("快照时间必须带时区，例如 2026-12-04T23:00:00Z");
    snapshot.at = new Date(input.at).toISOString();
  }
  if (["manual", "file", "demo"].includes(input.source))
    snapshot.source = input.source;
  return snapshot;
}
export function normalizeRuleFields(input, identity) {
  const ruleId = String(input.ruleId ?? "");
  const template = ruleTemplates[ruleId];
  if (
    ruleId &&
    (!template ||
      template.platform !== identity.platform ||
      template.size !== identity.size ||
      template.stage !== identity.stage ||
      template.mode !== identity.mode)
  )
    throw new Error("规则模板与平台、规模、阶段或回撤模式不一致");
  const snapshot = validatedSnapshot(input.snapshot ?? input);
  if (template) return { ruleId, snapshot };
  const values = Object.fromEntries(
    Object.keys(customFields).map((key) => [key, total(input[key], key)]),
  );
  const saved = input.rules;
  const field = (key, value) => total(value ?? values[key], key);
  const rule = {
    base: field("base", saved?.base),
    lockAt: field("lockAt", saved?.lockAt),
    consistency: field("consistency", saved?.consistency),
    minDays: field("minDays", saved?.minDays),
    locksAfterPayout:
      saved?.locksAfterPayout === true || input.locksAfterPayout === "on",
  };
  const source = saved?.sourceUrl ?? input.customSource;
  if (source) {
    const url = new URL(source);
    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password ||
      url.href.length > 500
    )
      throw new Error("请填写公开 HTTPS 规则链接");
    rule.sourceUrl = url.href;
  }
  if (rule.locksAfterPayout && rule.lockAt === null)
    throw new Error("出金时锁定底线需要填写锁定值");
  if (saved?.payout || input.enablePayout === "on") {
    const payout = saved?.payout;
    const basis = payout?.basis ?? input.payoutBasis;
    if (!["cycle", "balance", "accountProfit", "reserve"].includes(basis))
      throw new Error("请选择出金金额的计算基数");
    rule.payout = {
      basis,
      days: field("payoutDays", payout?.days) ?? 0,
      daily: field("payoutDaily", payout?.daily) ?? 0,
      minProfit: field("payoutMinProfit", payout?.minProfit) ?? 0,
      consistency: field("payoutConsistency", payout?.consistency),
      min: field("payoutMin", payout?.min),
      cap: field("payoutCap", payout?.cap),
      reserve: field("payoutReserve", payout?.reserve),
      percent: field("payoutPercent", payout?.percent) ?? 100,
      share: field("payoutShare", payout?.share),
      maxCount: field("payoutMaxCount", payout?.maxCount),
      strict: payout?.strict === true || input.payoutStrict === "on",
      bestDayEver:
        payout?.bestDayEver === true || input.payoutBestEver === "on",
      useSettlement:
        payout?.useSettlement === true || input.payoutSettlement === "on",
    };
    if (rule.payout.min === null) throw new Error("请填写最小申请额");
    if (rule.payout.cap != null && rule.payout.cap < rule.payout.min)
      throw new Error("单次上限须大于或等于最小申请额");
    if (basis === "reserve" && rule.payout.reserve === null)
      throw new Error("请填写出金后最低留存余额");
  }
  return { ruleId: "", snapshot, rules: rule };
}
const numberInputs = (map) =>
  Object.entries(map)
    .map(
      ([name, label]) =>
        `<label>${label}<input type="number" name="${name}" step="${integerFields.has(name) ? "1" : ".01"}"${signedFields.has(name) ? "" : ' min="0"'}${percentFields.has(name) ? ' max="100"' : ""}></label>`,
    )
    .join("");
export function prepareRulesForm(form, account) {
  const selector = form.elements.ruleId;
  const groups = new Map();
  for (const [id, rule] of Object.entries(ruleTemplates)) {
    if (!groups.has(rule.platform))
      groups.set(rule.platform, document.createElement("optgroup"));
    const group = groups.get(rule.platform);
    group.label = rule.platform;
    group.append(
      new Option(
        `${rule.platform} ${rule.size / 1000}K · ${rule.program} · ${rule.stage === "Challenge" ? "考核" : "资金"}`,
        id,
      ),
    );
  }
  selector.replaceChildren(
    new Option("自定义 / 已有规则", ""),
    ...groups.values(),
  );
  selector.value = account?.ruleId ?? "";
  form.querySelector("#snapshot-extra").innerHTML =
    numberInputs(snapshotFields);
  form.querySelector("#custom-extra").innerHTML = numberInputs(customFields);
  const rules = account?.rules ?? {};
  const payout = rules.payout ?? {};
  const values = {
    ...account?.snapshot,
    base: rules.base,
    lockAt: rules.lockAt,
    consistency: rules.consistency,
    minDays: rules.minDays,
    payoutDays: payout.days,
    payoutDaily: payout.daily,
    payoutMinProfit: payout.minProfit,
    payoutConsistency: payout.consistency,
    payoutReserve: payout.reserve,
    payoutMin: payout.min,
    payoutCap: payout.cap,
    payoutPercent: payout.percent,
    payoutShare: payout.share,
    payoutMaxCount: payout.maxCount,
  };
  for (const [key, value] of Object.entries(values)) {
    if (
      (Object.hasOwn(snapshotFields, key) ||
        Object.hasOwn(customFields, key)) &&
      form.elements[key] &&
      value != null
    )
      form.elements[key].value = value;
  }
  form.elements.enablePayout.checked = Boolean(rules.payout);
  form.elements.payoutLockApplied.checked = Boolean(
    account?.snapshot?.payoutLockApplied,
  );
  form.elements.payoutStrict.checked = Boolean(payout.strict);
  form.elements.payoutBestEver.checked = Boolean(payout.bestDayEver);
  form.elements.payoutSettlement.checked = Boolean(payout.useSettlement);
  form.elements.locksAfterPayout.checked = Boolean(rules.locksAfterPayout);
  form.elements.payoutBasis.value = payout.basis ?? "cycle";
  form.elements.customSource.value = rules.sourceUrl ?? "";
  updateRulesForm(form);
}
export function updateRulesForm(form, selectTemplate = false) {
  const template = ruleTemplates[form.elements.ruleId.value];
  form.querySelector("#custom-rules").hidden = Boolean(template);
  form.querySelector("#known-rules").textContent = template
    ? `${template.platform} · ${template.program} · 规则核对 ${template.reviewed}`
    : "";
  if (!selectTemplate) return;
  for (const name of [
    "platform",
    "program",
    "stage",
    "mode",
    "size",
    "drawdown",
    "target",
    "dll",
  ]) {
    if (template) form.elements[name].value = template[name] ?? "";
  }
}

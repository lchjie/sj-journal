const links = {
  rapid:
    "https://helpfutures.fundednext.com/en/articles/18568699-fundednext-futures-rapid-pro",
  fnRisk:
    "https://helpfutures.fundednext.com/en/articles/17230292-daily-loss-limit-and-maximum-loss-limit-at-fundednext-futures",
  fnCycle:
    "https://helpfutures.fundednext.com/en/articles/17242064-how-can-i-withdraw-my-performance-reward",
  direct:
    "https://helpfutures.fundednext.com/en/articles/17430065-fundednext-futures-direct-account-all-rules",
  fnConsistency:
    "https://helpfutures.fundednext.com/en/articles/17230245-is-there-any-consistency-rule-to-be-followed-in-the-fundednext-futures-challenge-fundednext-account",
  tradeifyEval:
    "https://help.tradeify.co/en/articles/12853921-select-evaluation-accounts",
  tradeifyPayout:
    "https://help.tradeify.co/en/articles/12853966-select-flex-and-select-daily-payout-policies",
  mff: "https://help.myfundedfutures.com/en/articles/15072271-flex-plan-50-000-a-comprehensive-guide",
  alpha: "https://alpha-futures.com/",
  alphaConsistency:
    "https://help.alpha-futures.com/en/articles/9492048-consistency-rule",
  lucidEval:
    "https://support.lucidtrading.com/en/articles/12945790-lucidflex-evaluation-account",
  lucidConsistency:
    "https://support.lucidtrading.com/en/articles/12945805-lucidflex-consistency-percentage",
  lucidRisk:
    "https://support.lucidtrading.com/en/articles/12945815-lucidflex-drawdown",
  elite: "https://elitetraderfunding.app/help/how-the-end-of-day-plan-works",
  earn: "https://www.earn2trade.com/gauntlet-mini",
  earnRules:
    "https://help.earn2trade.com/en/articles/5941958-what-are-the-evaluation-rules",
  tpt: "https://takeprofittraderhelp.zendesk.com/hc/en-us/articles/40866438043037-EOD-Plan-Overview-Specifications",
};
export const ruleDirectory = [
  [
    "FundedNext",
    "Futures Flex、Rapid Pro／Daily、Direct、旧版规则",
    links.fnCycle,
  ],
  [
    "Topstep",
    "Trading Combine、XFA、Live 与出金路径",
    "https://help.topstep.com/en/articles/8284233-topstep-payout-policy",
  ],
  [
    "Apex",
    "EOD、Intraday、经纪商差异与 Performance Account",
    "https://apextraderfunding.com/help-center/additional-helpful-items/eod-drawdown-explained/",
  ],
  ["Lucid Trading", "LucidFlex 及 40%／50% 版本", links.lucidConsistency],
  ["Tradeify", "Select、Flex、Daily 与购买日期差异", links.tradeifyPayout],
  ["My Funded Futures", "Flex 与资金阶段", links.mff],
  [
    "My Funded Futures",
    "Builder 50K",
    "https://help.myfundedfutures.com/en/articles/14290805-builder-plan-50k-a-comprehensive-guide",
  ],
  [
    "Alpha Futures",
    "Zero、Standard、Advanced、Direct",
    "https://help.alpha-futures.com/en/articles/9492051-payout-policy",
  ],
  [
    "Take Profit Trader",
    "Classic、EOD、Intraday 与各阶段",
    "https://takeprofittraderhelp.zendesk.com/hc/en-us/articles/40739474201501-Classic-vs-EOD-vs-Intraday-Which-Plan-Is-Right-for-You",
  ],
  ["IQ Capital", "Core、Rapid、Flex、Instant", "https://www.iqcapital.io/"],
  [
    "TradeDay",
    "Fast Pass 与资金阶段",
    "https://tradeday.freshdesk.com/en/support/solutions/articles/103000405229",
  ],
  [
    "TradeDay",
    "EOD 与盘中底线",
    "https://tradeday.freshdesk.com/en/support/solutions/articles/103000008855-what-is-the-trailing-maximum-drawdown-rule-",
  ],
  ["Earn2Trade", "Gauntlet Mini、Trader Career Path、Access", links.earnRules],
  [
    "The Trading Pit",
    "Futures Prime、Instant",
    "https://www.thetradingpit.com/futures",
  ],
  ["Elite Trader Funding", "EOD 计划、活跃交易日、资金阶段", links.elite],
  [
    "Bulenox",
    "Qualification、Master、Fast Track",
    "https://bulenox.com/accounts-pricing",
  ],
  [
    "TickTickTrader",
    "50K Direct 条款",
    "https://app.tickticktrader.com/agreement/50K-Direct-Account-Agreement",
  ],
  [
    "Funded Futures Family",
    "Base 资金规则",
    "https://intercom.help/funded-futures-family/en/articles/17076299-base-plan-funded-account",
  ],
  [
    "OneUp Trader",
    "资金账户与回撤规则",
    "https://help.oneuptrader.com/article/372-funded-trader-rules",
  ],
  [
    "DayTraders.com",
    "Trail、Static、EOD、S2F、Live 的出金",
    "https://daytraders.com/help/articles/18688099-payout-rules-for-all-accounts",
  ],
  [
    "UProfit",
    "Day Accounts 规则",
    "https://uprofit.com/help/trading-parameters-for-our-day-accounts-38280041407892",
  ],
  [
    "Leeloo Trading",
    "官方活动和账户条款",
    "https://www.leelootrading.com/terms-conditions",
  ],
  [
    "Phidias",
    "Futures、Fundamental、Premium 与出金",
    "https://helpcenter.phidiaspropfirm.com/help/regles?locale=en",
  ],
  [
    "Trade The Pool",
    "股票计划与完整条款",
    "https://tradethepool.com/program-terms/",
  ],
  [
    "FTMO",
    "1-Step、2-Step 的 Trading Objectives",
    "https://ftmo.com/en/trading-objectives/",
  ],
  [
    "The5ers",
    "High Stakes 的回撤规则",
    "https://the5ers.com/faqs/what-is-the-drawdown-rule-for-high-stakes/",
  ],
  [
    "FundingPips",
    "不同阶段的风险参数",
    "https://help.fundingpips.com/hc/en-us/articles/47328410434065-Responsible-Trading-Policy",
  ],
].map(([name, topic, url]) => ({ name, topic, url }));

export function installExtraRules(register) {
  for (const [size, drawdown, dll, min, cap] of [
    [50000, 2000, 1000, 800, 1200],
    [100000, 3500, 2000, 1500, 2000],
    [150000, 5000, 3000, 2000, 2500],
  ]) {
    register(
      `fn-direct-${size}-funded-202612`,
      "FundedNext",
      "Futures Direct",
      size,
      "Funded",
      {
        drawdown,
        dll,
        lockAt: size + 100,
        locksAfterPayout: true,
        sources: [links.direct, links.fnConsistency, links.fnRisk],
        payout: {
          days: 0,
          daily: 0,
          min,
          cap,
          consistency: 20,
          bestDayEver: true,
          basis: "reserve",
          reserve: size + drawdown + 100,
          useSettlement: true,
          percent: 100,
          share: 90,
          maxCount: 5,
        },
        payoutNote:
          "按全程最佳日和当前出金周期计算一致性。安全垫用最新结算余额。每个交易周至少交易一次。",
      },
    );
  }
  for (const [size, target, drawdown, dll, first, later] of [
    [25000, 1500, 1000, 500, 600, 850],
    [50000, 3000, 2000, 1000, 1000, 1250],
    [100000, 5000, 2500, 1250, 2000, 2500],
  ]) {
    const caps = [first, first, first, later, later];
    const shared = { drawdown, lockAt: size + 100 };
    register(
      `fn-rapid-pro-${size}-eval-202612`,
      "FundedNext",
      "Rapid Pro",
      size,
      "Challenge",
      {
        ...shared,
        target,
        sources: [links.rapid, links.fnRisk],
        timing: "EOD 跟踪；已购买软日亏附加项的账号可填面板 DLL。",
      },
    );
    register(
      `fn-rapid-pro-${size}-funded-202612`,
      "FundedNext",
      "Rapid Pro",
      size,
      "Funded",
      {
        ...shared,
        locksAfterPayout: true,
        sources: [links.rapid, links.fnRisk],
        payout: {
          days: 0,
          daily: 0,
          minProfit: 500,
          min: 250,
          consistency: 40,
          basis: "cycle",
          percent: 100,
          caps,
          share: 90,
          maxCount: 5,
        },
        payoutNote:
          "40% 一致性通常至少需要三个盈利日。申请窗口及上一笔处理状态以面板为准。",
      },
    );
    register(
      `fn-rapid-daily-${size}-eval-202612`,
      "FundedNext",
      "Rapid Daily",
      size,
      "Challenge",
      {
        ...shared,
        target,
        dll,
        sources: [links.fnRisk, links.fnCycle],
        timing: "EOD 跟踪，DLL 为软限制。",
      },
    );
    register(
      `fn-rapid-daily-${size}-funded-202612`,
      "FundedNext",
      "Rapid Daily",
      size,
      "Funded",
      {
        ...shared,
        dll,
        locksAfterPayout: true,
        sources: [links.fnCycle, links.fnRisk],
        payout: {
          days: 0,
          daily: 0,
          minProfit: 500,
          min: 250,
          basis: "reserve",
          reserve: size + drawdown + 100,
          useSettlement: true,
          percent: 100,
          caps,
          share: 90,
          maxCount: 5,
        },
        payoutNote:
          "安全垫使用最新结算余额。申请窗口及上一笔处理状态以面板为准。",
      },
    );
  }
  for (const [size, target, drawdown, daily, capOld, capNew] of [
    [25000, 1500, 1000, 100, 1250, 1250],
    [50000, 3000, 2000, 150, 3000, 2500],
    [100000, 6000, 3000, 200, 4000, 3500],
    [150000, 9000, 4500, 250, 5000, 4500],
  ]) {
    for (const [rate, minDays] of [
      [30, 4],
      [40, 3],
      [50, 2],
    ]) {
      register(
        `tradeify-select-${size}-${rate}-eval-202612`,
        "Tradeify",
        `Select ${rate}% · 新版考核`,
        size,
        "Challenge",
        {
          target,
          drawdown,
          consistency: rate,
          minDays,
          lockAt: size + 100,
          sources: [links.tradeifyEval],
          timing:
            "选择与购买时一致的版本。旧版 50K $2,500 目标可用自定义规则。",
        },
      );
    }
    for (const [cap, version] of [
      [capNew, "2026-09-01 起"],
      [capOld, "2026-09-01 前"],
    ]) {
      register(
        `tradeify-select-flex-${size}-${version.endsWith("起") ? "new" : "old"}-202612`,
        "Tradeify",
        `Select Flex · ${version}`,
        size,
        "Funded",
        {
          drawdown,
          lockAt: size + 100,
          locksAfterPayout: true,
          sources: [links.tradeifyPayout],
          payout: {
            days: 5,
            daily,
            min: 250,
            basis: "accountProfit",
            percent: 50,
            cap,
            share: 90,
            minProfitAfterFirst: 0.01,
          },
          payoutNote: "第二笔起需要当期正收益。未处理的出金申请会影响新申请。",
        },
      );
    }
  }
  for (const [size, target, drawdown] of [
    [25000, 1250, 1000],
    [50000, 3000, 2000],
    [100000, 6000, 3000],
    [150000, 9000, 4500],
  ]) {
    register(
      `lucid-flex-${size}-eval-40-202612`,
      "Lucid Trading",
      "LucidFlex · 40% 标准",
      size,
      "Challenge",
      {
        target,
        drawdown,
        lockAt: size + 100,
        consistency: 40,
        sources: [links.lucidConsistency, links.lucidRisk, links.lucidEval],
        timing: "50% 附加项有单独的容差条款。选择与你购买计划一致的版本。",
      },
    );
  }
  register(
    "mff-flex-50000-eval-202612",
    "My Funded Futures",
    "Flex · 当前版",
    50000,
    "Challenge",
    {
      target: 3000,
      drawdown: 2000,
      consistency: 50,
      minDays: 2,
      requiresOfficialFloor: true,
      sources: [links.mff],
      timing: "EOD 上移，以面板提供的当前底线为准；DLL 是可选附加项。",
    },
  );
  register(
    "mff-flex-50000-funded-202612",
    "My Funded Futures",
    "Flex · 当前版",
    50000,
    "Funded",
    {
      base: 0,
      drawdown: 2000,
      lockAt: 100,
      locksAfterPayout: true,
      requiresOfficialFloor: true,
      sources: [links.mff],
      payout: {
        days: 5,
        daily: 150,
        minProfit: 500,
        min: 500,
        basis: "accountProfit",
        percent: 50,
        cap: 2000,
        share: 80,
        maxCount: 5,
      },
      timing: "首笔出金前以面板底线为准，首笔后锁定 $100。",
    },
  );
  for (const [size, target, drawdown] of [
    [50000, 4000, 1750],
    [100000, 8000, 3500],
    [150000, 12000, 5250],
  ]) {
    register(
      `alpha-advanced-${size}-eval-202612`,
      "Alpha Futures",
      "Advanced",
      size,
      "Challenge",
      {
        target,
        drawdown,
        consistency: 40,
        minDays: 3,
        requiresOfficialFloor: true,
        sources: [links.alpha, links.alphaConsistency],
        timing: "EOD 跟踪，读取面板底线。",
      },
    );
  }
  register(
    "elite-eod-50000-eval-202612",
    "Elite Trader Funding",
    "EOD Evaluation",
    50000,
    "Challenge",
    {
      target: 3000,
      drawdown: 2000,
      dll: 1100,
      requiresOfficialFloor: true,
      sources: [links.elite],
      timing: "EOD 按结算余额更新；活跃交易日、窗口与其它条款见官方。",
    },
  );
  register(
    "earn-gauntlet-50000-eval-202612",
    "Earn2Trade",
    "Gauntlet Mini",
    50000,
    "Challenge",
    {
      target: 3000,
      drawdown: 2000,
      dll: 1100,
      consistency: 30,
      minDays: 4,
      requiresOfficialFloor: true,
      sources: [links.earn, links.earnRules],
      timing: "日亏触线属于硬失败；平台面板记录为准。",
    },
  );
  for (const [size, target, drawdown, dll] of [
    [25000, 1500, 1000, 500],
    [50000, 3000, 2000, 1000],
    [150000, 9000, 4500, 2500],
  ]) {
    register(
      `tpt-eod-${size}-test-202612`,
      "Take Profit Trader",
      "EOD Test · 11/23 起",
      size,
      "Challenge",
      {
        target,
        drawdown,
        dll,
        consistency: 50,
        minDays: 3,
        requiresOfficialFloor: true,
        sources: [links.tpt],
        timing: "EOD 跟踪，由面板提供当前底线。",
      },
    );
  }
}

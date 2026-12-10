export const helpGroups = [
  {
    id: "start",
    title: "快速开始",
    intro: "第一次使用、示例账本和日常工作流程",
    icon: "grid",
  },
  {
    id: "trades",
    title: "成交、导入与导出",
    intro: "记一笔、导入 CSV、复制交易和导出范围",
    icon: "orders",
  },
  {
    id: "accounts",
    title: "账号与平台规则",
    intro: "添加账号、选择模板、自定义考核和出金参数",
    icon: "building",
  },
  {
    id: "snapshots",
    title: "账户快照与同步",
    intro: "手录、JSON 格式、导入和跟随本机文件",
    icon: "download",
  },
  {
    id: "review",
    title: "分析、复盘与日历",
    intro: "读懂指标、盈亏曲线、策略表现和经济日程",
    icon: "calendar",
  },
  {
    id: "support",
    title: "备份、隐私与排错",
    intro: "迁移账本、键盘操作、本机运行与常见错误",
    icon: "cards",
  },
];

// Each section is a heading followed by paragraphs, an ordered list, or a worked example.
export const helpArticles = [
  {
    id: "first-session",
    group: "start",
    title: "第一次使用 SJ Journal",
    summary: "从空账本到第一笔日结复盘，按这四步走。",
    keywords: "新手 入门 快速开始 setup onboarding 怎么使用",
    action: ["进入交易总览", "#overview"],
    related: ["add-account", "log-trade", "workspace-data"],
    sections: [
      [
        "先建立账号",
        "从左侧打开「平台与账号」，点「添加账号」。给平台、账号和阶段起稳定的名字。已知产品可直接选规则模板，自定义账号也能先保存，后补完整规则。",
      ],
      [
        "再录一份快照",
        "打开账号的「编辑规则 / 快照」。从 Prop Firm 面板填已实现余额、带浮盈亏的净值，以及面板当前 MLL。资金号再填当前周期利润和合格日。保存后卡片会用这份快照计算进度。",
      ],
      [
        "记入已平仓的交易",
        "只有几笔时，用顶部「记一笔」。有一整批成交时，点「导入」下载 CSV 模板。模板中平台、账号和阶段的拼写要与账号页一致。",
      ],
      [
        "从总览进入复盘",
        "筛选一个账号或阶段，查看收益走势。点某个日期，再开其中一笔成交，记录当时的决策和执行。定期用「导入 → 工作区备份」保存 JSON。",
      ],
    ],
  },
  {
    id: "demo-workspace",
    group: "start",
    title: "如何使用示例工作区",
    summary: "先练习筛选、看规则和导入，随后切回自己的账本。",
    keywords: "demo 示例 测试 模拟数据 空账本",
    related: ["first-session", "backup-restore"],
    sections: [
      [
        "打开示例",
        "在浏览器地址后面加上 ?demo 打开示例，例如 http://127.0.0.1:8765/?demo 。示例成交和账户快照是虚构的，经济日历仍使用真实美国发布日程。可以自由打开交易、修改备注或练习导入。",
      ],
      [
        "返回个人工作区",
        "点「示例 · 返回工作区」。两个工作区保存在不同的本地账本。想把练习内容带过去时，可在示例下载备份，再在个人工作区合并。",
      ],
    ],
  },
  {
    id: "two-kinds-of-data",
    group: "start",
    title: "成交记录、账户快照和完整备份有什么区别",
    summary: "分清 CSV 交易、账户状态 JSON 和整个工作区 JSON。",
    keywords: "区别 CSV 快照 snapshot backup JSON 文件 格式 头寸",
    related: ["import-csv", "import-snapshot", "backup-restore"],
    sections: [
      [
        "成交记录用于统计已平仓交易",
        "一笔已平仓记录包含交易日、品种、方向、手数和盈亏。它会改变日历、策略和已实现盈亏的统计。",
      ],
      [
        "账户快照用于计算门槛",
        "快照是某个账号在观测时点的余额、净值、底线与出金周期状态。它用于计算 MLL 余量、考核进度和出金条件。",
      ],
      [
        "完整备份用于复制工作区",
        "工作区备份包含成交、备注、账号配置、已保存的快照和个人事件。CSV 适合提取一批交易；快照 JSON 适合更新账号；完整备份适合迁移或恢复账本。",
      ],
    ],
  },
  {
    id: "log-trade",
    group: "trades",
    title: "手动记一笔已平仓交易",
    summary: "录完交易，再从逐笔成交打开复盘备注。",
    keywords: "手动 记一笔 平仓 gross net 手数 佣金",
    related: ["import-csv", "review-trade", "pnl-metrics"],
    sections: [
      [
        "录入流程",
        [
          "点右上角「记一笔」，也可以在盈亏日历的「当日复盘」点「记一笔」。",
          "选择或输入平台、账号、阶段。录入平台所用的美东交易日、品种、策略、方向和手数。",
          "录入毛盈亏。有核对过的净盈亏时也填净额，入场价、出场价、复制组和复盘备注按需要填写。点「保存记录」。",
        ],
      ],
      [
        "例子",
        "两手 MNQ 的毛盈亏是 100 美元，扣除实际手续费后是 95 美元。毛盈亏填 100，净盈亏填 95。亏损用负数。",
      ],
      [
        "补写复盘",
        "在「逐笔成交」点击该行策略名称，进入右侧详情，填写并保存备注。",
      ],
    ],
  },
  {
    id: "import-csv",
    group: "trades",
    title: "用 CSV 批量导入成交",
    summary: "包含完整字段、日期和阶段格式，以及常见报错的处理。",
    keywords:
      "CSV Excel NinjaTrader Tradovate 导入 文件 模板 报错 表头 UTF8 gross",
    related: ["copy-trades", "export-trades", "import-errors"],
    sections: [
      [
        "从模板开始",
        [
          "点「导入 → 下载 CSV 模板」。",
          "把原始报告映射成每行一笔已平仓的账户交易。使用逗号分隔的 UTF-8 CSV，文件最多 8 MB。",
          "用「导入文件」提交，核对新增笔数。出错时，提示会指出表头问题或第一条出错的行。",
        ],
      ],
      [
        "最低必填表头",
        {
          code: "date,platform,account,stage,instrument,signal,side,quantity,gross\n2026-12-04,FundedNext,练习账号,Challenge,MNQ,开盘回踩,long,2,100",
        },
      ],
      [
        "字段要求",
        "`date` 使用美东交易日 `YYYY-MM-DD`。阶段填 `Challenge`、`Funded`、`Live` 或 `Sim`，方向填 `long` 或 `short`。手数用正整数，金额用 USD 数字。券商的执行明细应先整理成已平仓记录。",
      ],
      [
        "可选字段和去重",
        "`net` 用于实际净额，`entry`、`exit` 用于进出价格，`note` 用于备注，`group` 用于同信号组。可以提供稳定的 `id`。重新导入同一批、身份一致的行，会跳过已存在的记录。真正独立但字段相同的成交，建议给不同的稳定 ID。",
      ],
    ],
  },
  {
    id: "copy-trades",
    group: "trades",
    title: "复制交易如何计入盈亏和胜率",
    summary: "同一信号的每个账号保留一行，统计时归到一个组。",
    keywords: "copy trade copytrade 多号 group 独立信号 胜率 复制",
    related: ["import-csv", "pnl-metrics", "strategy-review"],
    sections: [
      [
        "怎样填写",
        "为每个账号各写一行。同一平台、同一交易日、同一次信号使用同一个 `group`。该组的所有记录尽量使用同一个策略名。下一次独立信号使用新的组号。",
      ],
      [
        "例子",
        "同一信号在 A 号净赚 95 美元，在 B 号净亏 20 美元。全选这两个号时，账本是两笔账户成交、净赚 75 美元，信号统计是一个盈利信号。只选 B 号时，保留 B 号的数据和分组口径。",
      ],
      [
        "跨平台与未分组交易",
        "分组键包含平台、组号和交易日。不同平台分别计数。没有组号时，每行算一个独立信号。",
      ],
    ],
  },
  {
    id: "export-trades",
    group: "trades",
    title: "导出某个账号或某段日期的成交",
    summary: "掌握页面筛选、CSV 导出和全工作区备份的范围。",
    keywords: "导出 下载 csv 全部 某个账号 筛选 自定义日期",
    action: ["打开逐笔成交", "#trades"],
    related: ["backup-restore", "two-kinds-of-data"],
    sections: [
      [
        "检查导出范围",
        "先到「逐笔成交」，用顶部平台、账号、阶段、策略和日期范围筛选。点「导出」会下载当前条件下的 CSV。要全选，先点「重置」再导出。",
      ],
      [
        "选择历史日期",
        "「最近 30／90 个自然日」以当前美东日期回推。复盘旧月份时改用自定义起止日期，开始日与结束日均包含在内。",
      ],
      [
        "需要保留账号规则和备注时",
        "CSV 带成交行上的备注。账号配置、当前快照和个人经济事件通过「工作区备份」的 JSON 迁移。",
      ],
    ],
  },
  {
    id: "account-buttons",
    group: "accounts",
    title: "账号页五个按钮怎么用",
    summary: "先添加账号，再按需要使用规则库、快照格式、导入或跟随。",
    keywords:
      "五个按钮 平台规则库 导入快照 跟随本机快照 快照格式 添加账号 截图",
    action: ["打开平台与账号", "#accounts"],
    related: [
      "add-account",
      "rule-library",
      "snapshot-format",
      "import-snapshot",
      "follow-snapshot",
    ],
    sections: [
      [
        "添加账号",
        "创建一个账号及其阶段。后续成交和快照都按相同的平台、账号、阶段匹配。先添加，再同步。",
      ],
      [
        "平台规则库",
        "已收录计划可搜索模板并打开官方来源。其他计划可用公开条款生成草稿，核对后带入自定义设置。",
      ],
      [
        "快照格式",
        "下载 JSON 模板，交给自己的账户数据导出程序，或者手动填写收到的状态。它是格式示例。",
      ],
      [
        "导入快照",
        "手动选择一次完整的快照 JSON，适合每日结算后对账或手机更新。",
      ],
      [
        "跟随本机快照",
        "让浏览器在页面可见时定期读取指定文件。由你的本地 Bot 或导出程序写文件。",
      ],
    ],
  },
  {
    id: "add-account",
    group: "accounts",
    title: "添加账号与区分考核、资金阶段",
    summary: "什么时候选模板，什么时候建独立阶段和重置后的账号。",
    keywords: "添加账号 平台 资金 funded challenge Live Sim 50K reset 重置",
    action: ["打开平台与账号", "#accounts"],
    related: ["rule-library", "custom-rules", "snapshot-values"],
    sections: [
      [
        "创建账号",
        [
          "打开「平台与账号 → 添加账号」。从「平台规则模板」选与你的公司、计划、规模、阶段、版本和接入商一致的模板，或选「自定义」。",
          "填写账号名。填写当前阶段确认的规则与快照，点击「保存账号规则」。",
          "返回账号卡确认模板、阶段、当前 MLL 和来源。导入成交时使用相同的平台、账号和阶段。",
        ],
      ],
      [
        "何时建立另一个条目",
        "过考后建立资金阶段条目，并使用资金阶段实际起点和底线。重置或重开后，为新周期用独立账号名。这样能保留旧阶段的成交、规则和快照。",
      ],
      [
        "账户规模和余额",
        "50K 可以指该产品的模拟规模或购买力。例如模板可能按 50K 定档，但记账余额从 $0 起。录入官方面板的余额基准后，考核目标和回撤才会用正确的基数。",
      ],
    ],
  },
  {
    id: "rule-library",
    group: "accounts",
    title: "平台规则库怎么用",
    summary: "搜索已核对的计算模板，打开官方来源，再应用到账户。",
    keywords:
      "平台规则库 模板 FundedNext Topstep Apex Tradeify Lucid 规则版本 新旧 Tradovate Rithmic",
    action: ["打开平台与账号", "#accounts"],
    related: ["read-official-rules", "custom-rules", "mll-floor"],
    sections: [
      [
        "搜索并核对",
        [
          "从账号页点「平台规则库」。搜索词可以组合，例如 FundedNext Direct 50K。",
          "展开公司条目，核对适用的阶段、购买版本和接入商，点「原文」查看官方页。",
          "点「使用」打开添加账号，填账号名及最新快照，再保存。已有账号可在「编辑规则 / 快照」里选择适用模板。",
        ],
      ],
      [
        "怎样读两类入口",
        "计算模板已有结构化参数。官方入口可用于查条款或生成草稿。部分产品对底线采用面板输入，模板会标出相应要求。",
      ],
      [
        "规则变更时",
        "优先看账号购买时条款和当前面板。对已经归档的旧账号保留原有版本。新账号按新的适用版本录入。",
      ],
    ],
  },
  {
    id: "read-official-rules",
    group: "accounts",
    title: "从官方网页或原文提取规则",
    summary: "适用于加入新产品、对比多个金额，或处理待审核的条款。",
    keywords: "读取官方 页面 URL 日亏 一致性 提取草稿 粘贴 原文 读规则",
    related: ["rule-library", "custom-rules"],
    sections: [
      [
        "读取公开页面",
        "打开「平台规则库」，展开「官方规则入口」选择「读取」，或在「从官方规则读取或粘贴条款」填公开的网址。读取成功后会展示原文和候选字段。",
      ],
      [
        "选择使用的数字",
        "每个字段先显示「不带入」。同一页有多个规模或阶段时，先在官方原文中定位准确条款，再选对应候选值。点「带入自定义规则」后，核对账户规模、阶段、计算基数和模式，填完才保存。",
      ],
      [
        "页面无法读取时",
        "可复制该计划的官方段落到「规则原文」，点「提取数值草稿」。带条件的条款，例如促销额、首次和后续出金不同的上限、旧协议的计时方式，仍需逐项核对。",
      ],
    ],
  },
  {
    id: "custom-rules",
    group: "accounts",
    title: "手动配置回撤、考核与出金条款",
    summary: "为未收录的计划录入固定、EOD 或盘中跟踪规则。",
    keywords: "自定义 规则 硬性 软性 DLL 结算 EOD 盘中 固定 止追 小于 分成",
    related: ["mll-floor", "challenge-progress", "payout-progress"],
    sections: [
      [
        "设置风险与考核",
        "模板选「自定义 / 已有规则」。先填平台、阶段、规模、回撤模式、最大回撤、日亏和盈利目标。展开自定义条款，补起始记账余额、底线锁定值、考核一致性和最低交易日。可保存公开规则来源。",
      ],
      [
        "设置资金号出金",
        "勾选「使用自定义出金规则」。选定出金基数，填最小申请额、单次上限、分成、允许比例、合格日和当期利润条件。若官方要求一致性严格低于上限，勾选对应项。",
      ],
      [
        "四种出金基数",
        "可以用本周期净利、当前余额、当前余额减起始金额，或超出安全垫的部分。按平台定义选择。安全垫可以按最新结算余额计算。需要沿用全程最佳日时，可勾选对应设置。",
      ],
      [
        "保存前检查",
        "录入真实快照，核对底线、余量和出金门槛的预览。起始快照或某个锁定条件不清楚时，优先录入面板显示的官方底线。",
      ],
    ],
  },
  {
    id: "mll-floor",
    group: "accounts",
    title: "Maximum Loss Limit 底线与剩余空间",
    summary: "区分底线、允许回撤、盘中净值和日亏余量。",
    keywords: "MLL maximum loss limit drawdown 底线 可用回撤 盘中 EOD DLL 跟踪",
    related: ["snapshot-values", "challenge-progress", "payout-progress"],
    sections: [
      [
        "读卡片上的三个金额",
        "「最大回撤参数」是计划设定的额度。「当前 MLL 底线」是账户的触线金额。「距 Maximum Loss Limit」等于当前净值减当前底线。净值包含浮盈亏。",
      ],
      [
        "底线什么时候上移",
        "固定底线由规则确定。EOD 使用已确认的历史最高结算余额，盘中跟踪使用已确认的历史最高盘中权益。模板还可设锁定值和首次出金后锁定。所需峰值未知时，填面板底线即可。",
      ],
      [
        "例子",
        "假设 EOD 最高结算余额是 51,600 美元，可回撤 2,000 美元，且未到锁定值，底线为 49,600 美元。当净值回到 50,900 美元，离 MLL 还有 1,300 美元。",
      ],
      [
        "优先核对面板",
        "同时填了面板底线和峰值时，页面显示面板值。若规则推算不同，会一并提示。日亏余量按当日开盘权益、当前净值和日亏额度单独计算。",
      ],
    ],
  },
  {
    id: "challenge-progress",
    group: "accounts",
    title: "如何看距离通过考核还有多少",
    summary: "看余额、基础目标、一致性调整和最少交易日。",
    keywords: "考核 pass profit target 一致性 consistency 最佳日 提高目标",
    related: ["mll-floor", "payout-progress", "snapshot-values"],
    sections: [
      [
        "填对进度数据",
        "选择正确的考核模板。快照填已实现余额、最佳净利日和已确认交易日，另外记录当前净值与 MLL。",
      ],
      [
        "一致性会改变所需利润",
        "如果规则为最佳日不得超过总利润的 40%，最佳日赚 1,500 美元，就需要至少 3,750 美元总利润。基础目标为 2,500 美元、当前盈利 2,500 美元时，还差 1,250 美元。",
      ],
      [
        "天数与金额分别看",
        "账号页还会显示适用的最低交易日。检查金额差额、交易日和风险状态。是否正式过考、能否激活资金号，以平台记载的状态为准。",
      ],
    ],
  },
  {
    id: "payout-progress",
    group: "accounts",
    title: "如何看距离出金、可申请额和出金后余量",
    summary: "按当前周期和账号规则核对金额、天数、比例和安全垫。",
    keywords: "出金 payout 提款 首款 最高可申请 提满 分成 benchmark 安全垫",
    related: ["snapshot-values", "mll-floor", "custom-rules"],
    sections: [
      [
        "录入当前周期",
        "在资金号的快照填写当前周期净利、已确认合格日、已完成出金次数和一致性所需的最佳日。需要 EOD 安全垫的计划填最新结算余额。每次出金后以平台新周期的计数为准。",
      ],
      [
        "怎么看不同数字",
        "「距最低出金」是金额差额。「尚需合格日」是天数条件。「最高可申请」是申请的账面金额；「按当前分成到账」按已填分成估算；「按上限申请后距底线」还会考虑出金触发的锁底线。",
      ],
      [
        "例子",
        "若规则允许申请利润的 50%、最高 1,500 美元、分成 95%，且满足其他门槛，周期净利 3,000 美元时，申请额估算为 1,500 美元，按分成估算到账 1,425 美元。",
      ],
      [
        "最终申请",
        "在平台面板确认可申请窗口、合规、实名验证、历史提款以及最终金额。页面显示的金额是账户快照上的测算，申请需要在平台完成。",
      ],
    ],
  },
  {
    id: "snapshot-values",
    group: "snapshots",
    title: "账户快照每个常用字段怎么填",
    summary: "余额、净值、最高结算值、合格日和最佳日分别从哪里取。",
    keywords:
      "快照 快照时间 当前净值 余额 eodPeak intradayPeak bestDayEver settledBalance",
    action: ["打开平台与账号", "#accounts"],
    related: ["snapshot-format", "import-snapshot", "mll-floor"],
    sections: [
      [
        "余额与风险",
        "已实现余额来自账户余额或已结算盈利。当前净值含浮盈亏。官方面板 MLL 是平台此刻展示的底线。当日开盘权益是当日亏损计算起点。",
      ],
      [
        "结算与峰值",
        "最新 EOD 结算余额是最新结算日的余额。历史最高结算余额取该阶段已确认的最大 EOD 值。盘中峰值包括浮盈，只在盘中跟踪模板需要。",
      ],
      [
        "出金与天数",
        "本周期最佳日和全程最佳日按模板分别填写。周期净利、合格日、已完成出金次数应来自同一个周期。确认平台因出金锁定底线后，可勾选对应项。",
      ],
      [
        "空值和时间",
        "未知值留空，已确认没有的金额或天数可以填 0。手动修改数值后，账号卡显示录入快照时间。文件快照使用数据源实际观测时间。",
      ],
    ],
  },
  {
    id: "snapshot-format",
    group: "snapshots",
    title: "「快照格式」怎么用，JSON 里每个字段是什么",
    summary: "下载账户状态模板。包含可直接照着映射的文件示例。",
    keywords:
      "快照格式 schema sample JSON API version at balance eodPeak 官方 csv 时间 ISO",
    related: ["snapshot-values", "import-snapshot", "follow-snapshot"],
    sections: [
      [
        "下载并填写",
        "在「平台与账号」点「快照格式」，下载 `sj-account-snapshot.json`。文件使用 `version: 1` 与 `accounts` 数组。金额是绝对 USD 数值，未知字段填 `null`。同一份文件里每个账号阶段一行，最多 200 个条目，文件不超过 1 MB。",
      ],
      [
        "示例 JSON",
        {
          code: `{
  "version": 1,
  "accounts": [
    {
      "platform": "FundedNext",
      "account": "练习账号",
      "stage": "Funded",
      "at": "2026-12-04T23:00:00Z",
      "equity": 53125.5,
      "balance": 53000,
      "floor": 50100,
      "dayStart": 52700,
      "eodPeak": 53000,
      "cycleProfit": 3000,
      "bestDay": 700,
      "eligibleDays": 5,
      "payoutCount": 0
    }
  ]
}`,
        },
      ],
      [
        "匹配与时间格式",
        "`platform`、`account`、`stage` 必须与已经保存的账号同名同阶段。`at` 是带时区的观测时间，可用 UTC 的 `Z` 或带偏移的 ISO 格式。至少提供 `equity` 或 `balance`。试导时改为当前真实的观测时间。",
      ],
      [
        "按规则补字段",
        "`settledBalance` 是最新结算余额；`intradayPeak` 是盘中最高权益；`bestDayEver` 是全程最佳日；`tradingDays` 是考核已确认交易日；`payoutLockApplied` 表示平台已确认锁定。`verifiedCap` 和 `verifiedShare` 用于支持覆盖的模板。",
      ],
    ],
  },
  {
    id: "import-snapshot",
    group: "snapshots",
    title: "「导入快照」如何批量刷新账号",
    summary: "一次读取本机 JSON，看到新快照和未匹配账号提示。",
    keywords: "导入快照 snapshot 一次性 JSON 导入失败 0 个 未匹配",
    action: ["打开平台与账号", "#accounts"],
    related: ["snapshot-format", "follow-snapshot", "snapshot-errors"],
    sections: [
      [
        "导入步骤",
        [
          "先建立并保存相应账号及阶段。",
          "点「导入快照」，选择填写好的快照 JSON。",
          "核对状态栏中的新快照条数与未匹配账号数。打开账号卡，查看新观测时间和 MLL、考核或出金进度。",
        ],
      ],
      [
        "更新口径",
        "系统按平台、账号和阶段精确匹配。只有观测时间更新的快照才应用。上传相同或更早的观测时间时，原有状态会保留。",
      ],
      [
        "完整快照",
        "一次更新会使用这份文件中的完整状态，遗漏的数值会显示为未知。导入前保留要继续使用的余额、净值、官方底线和所需周期字段。",
      ],
    ],
  },
  {
    id: "follow-snapshot",
    group: "snapshots",
    title: "「跟随本机快照」如何自动刷新",
    summary: "让平台适配器或 Bot 更新文件，Journal 自动重读。包含失败排查。",
    keywords:
      "跟随本机快照 实时 自动 同步 NinjaTrader Tradovate Bot 5秒 文件 权限",
    action: ["打开平台与账号", "#accounts"],
    related: ["snapshot-format", "snapshot-errors", "workspace-data"],
    sections: [
      [
        "先让数据源写文件",
        "使用你控制的只读导出程序或 Bot，按快照格式写入本机的 JSON，每次实际观察到新状态时更新观测时间。导出程序应写全一份快照，然后完成文件更新。",
      ],
      [
        "在浏览器里跟随",
        [
          "在支持文件选择器的浏览器打开账号页，点「跟随本机快照」，确认要读取的 JSON。",
          "页面可见时约每 5 秒读取选中的文件，重新切回页面时也会检查。新观测时间会触发重新计算。",
          "点「停止跟随快照」后会保留最近一份状态。整页刷新后重新选择文件即可恢复跟随。",
        ],
      ],
      [
        "如果按钮没出现",
        "文件选择能力取决于浏览器和页面环境。可使用「导入快照」手动更新。跟随读取的是你选中的文件，文件的更新频率和准确性由导出端决定。",
      ],
    ],
  },
  {
    id: "snapshot-errors",
    group: "snapshots",
    title: "快照提示未匹配、没更新或底线为空",
    summary: "按账号身份、观察时间、数据来源依次排查。",
    keywords: "显示0 没更新 不变 MLL — 未匹配 观测时间 旧过期",
    related: ["snapshot-values", "snapshot-format", "follow-snapshot"],
    sections: [
      [
        "显示未匹配",
        "先检查该账号已保存。对比文件中的平台名、账号名和阶段，确保完全一致。考核号的快照填到资金阶段会被当作另一个账号条目。",
      ],
      [
        "读取了但新增为 0",
        "检查文件观测时间是否晚于卡片时间，并确认导出端正在更新这份 JSON。已选中文件被移走或浏览器文件权限失效时，停止跟随后重新选择。",
      ],
      [
        "底线或出金字段显示短横",
        "底线需要官方值，或者规则所需的峰值。余量还需要当前净值。出金需要周期净利、已确认日数以及适用的结算或次数信息。只知道账本盈亏时，可留空等待面板确认。",
      ],
    ],
  },
  {
    id: "pnl-metrics",
    group: "review",
    title: "净盈亏、信号胜率、盈利因子和平均盈亏比",
    summary: "认识首页五项指标的分母，弄清统计为什么会变化。",
    keywords: "胜率 winrate 盈利因子 PF expectancy 盈亏比 payoff 指标 交易总览",
    action: ["进入交易总览", "#overview"],
    related: ["copy-trades", "performance-chart", "strategy-review"],
    sections: [
      [
        "总盈亏与样本",
        "当前筛选内，每笔账户成交都参与金额汇总。所有行都有净盈亏时显示净额；有行缺少净额时，统一使用毛额，标题会对应变化。",
      ],
      [
        "五项指标",
        [
          "净盈亏或毛盈亏是当前范围内的账户成交合计。",
          "信号胜率等于盈利信号数除以独立信号数，盈亏为零的信号仍在分母。",
          "盈利因子等于盈利信号的盈利总额除以亏损信号的亏损总额。",
          "盈利日占比等于总盈亏为正的交易日除以有成交的交易日。",
          "平均盈亏比等于平均盈利额除以平均亏损额。",
        ],
      ],
      [
        "查看明细",
        "点指标卡会打开右侧明细。筛选改变后，分母和指标随范围变化。盈利因子需要有亏损样本，平均盈亏比需要正负两类样本。",
      ],
    ],
  },
  {
    id: "performance-chart",
    group: "review",
    title: "怎么看收益走势和已实现回撤",
    summary: "切换盈亏、回撤和 7D／30D，直接跳到对应交易日。",
    keywords: "走势 equity 曲线 drawdown 已实现回撤 图表 7D 30D",
    related: ["pnl-metrics", "review-trade", "mll-floor"],
    sections: [
      [
        "图表范围",
        "上方的「7D」「30D」「全部」仅调整图表范围，以当前筛选内最新一笔交易的日期为锚。全页的指标与成交表由顶部筛选决定。",
      ],
      [
        "已实现回撤的读法",
        "图里的回撤按选中区间内每日已平仓盈亏累计，计算当时比累计高点低多少。它衡量这段历史的表现。Prop Firm 的风控余量在账号卡上按快照与规则计算。",
      ],
      [
        "从走势进入复盘",
        "在曲线上移动可看日期和金额。点数据点进入对应日期。键盘焦点进图表后用左右方向键，按 Enter 打开复盘。",
      ],
    ],
  },
  {
    id: "review-trade",
    group: "review",
    title: "按天复盘和查看逐笔成交",
    summary: "从月历、总览或逐笔页定位交易，写下执行和改进。",
    keywords: "复盘 交易笔记 日历 周盈亏 详情 交易信号 备注",
    action: ["打开盈亏日历", "#calendar"],
    related: ["strategy-review", "economic-events", "export-trades"],
    sections: [
      [
        "先选日期",
        "打开「盈亏日历」。翻月后点击日期，右侧或手机下方会更新当日复盘。格子用不同底色显示盈亏，周汇总在宽屏显示。选中日期有深色边框。",
      ],
      [
        "再点成交",
        "点击当日交易，或在「逐笔成交」点击策略名。右侧详情显示金额、方向、手数、账号、阶段及已保存的价格。输入并保存复盘备注。",
      ],
      [
        "把市场背景附上",
        "重要经济发布会标在月历。有已读取的同日发布时，逐笔详情和当天复盘会显示事件时间与来源。使用「查看日程」可跳到这一天。",
      ],
    ],
  },
  {
    id: "strategy-review",
    group: "review",
    title: "按策略分组查看表现",
    summary: "找出有哪些信号、样本数多少，再下钻到成交。",
    keywords: "策略 表现 样本 信号 分组 独立策略",
    action: ["打开策略表现", "#strategies"],
    related: ["copy-trades", "pnl-metrics", "review-trade"],
    sections: [
      [
        "统一策略名称",
        "记账和导入时使用稳定的策略名。例如让所有同类开盘回踩都使用同一个名。复制交易的命名和组号要对应同一次信号。",
      ],
      [
        "下钻样本",
        "打开「策略表现」，先筛平台、账号、阶段或日期，再比对独立信号数、胜率、盈利因子和盈亏。点某个策略名，页面跳到已套用策略筛选的逐笔成交。",
      ],
    ],
  },
  {
    id: "economic-events",
    group: "review",
    title: "怎么查非农、CPI、FOMC 和自己的经济事件",
    summary: "从官方来源筛选计划时间，并认清更新状态和时区。",
    keywords: "经济日历 FRED BEA 非农 NFP CPI FOMC PCE 新闻 美东 ET 高影响",
    action: ["打开经济日历", "#economy"],
    related: ["review-trade", "import-errors"],
    sections: [
      [
        "查官方发布",
        "打开「经济日历」，切换月份，搜索 CPI、非农、FOMC 或发布机构。可按重要度和来源过滤。页面统一使用纽约时间。点击事件名称可打开来源。",
      ],
      [
        "读同步状态",
        "页面标明上次成功读取时间。部分来源暂时不可用时，会说明未响应的项；有历史快照时可显示缓存。当前提供公开日程的计划时间，重要度由 SJ Journal 标注。",
      ],
      [
        "加入个人事件",
        "用右侧「添加个人事件」填日期、美东时间、名称和重要度。保存后可按「手动记录」来源找回。",
      ],
    ],
  },
  {
    id: "backup-restore",
    group: "support",
    title: "备份、迁移与恢复整个工作区",
    summary: "继承成交、备注、规则与快照，并理解合并行为。",
    keywords: "备份 restore 工作区 合并 换电脑 清空 浏览器 JSON 下载",
    related: ["workspace-data", "export-trades", "two-kinds-of-data"],
    sections: [
      [
        "导出完整备份",
        "点「导入」，展开「工作区备份」，选择「下载 JSON」。备份包含全部已保存成交、备注、账号规则与状态和个人事件。",
      ],
      [
        "在新浏览器恢复",
        "打开相同的个人工作区或示例工作区，点「导入 → 工作区备份 → 合并备份」。选择 JSON，核对新增记录数。工作区备份文件最多 8 MB。",
      ],
      [
        "合并行为",
        "同一成交 ID、同一平台＋账号＋阶段、同一日期＋时间＋事件名的现有记录会保留。想迁移一个干净副本时，在新的浏览器工作区里合并。",
      ],
    ],
  },
  {
    id: "workspace-data",
    group: "support",
    title: "我的数据保存在哪里",
    summary: "理解浏览器本地账本、示例隔离和公开来源的访问。",
    keywords: "隐私 安全 localStorage API key 密钥 本地 存储 数据 跨设备",
    related: ["backup-restore", "self-host", "follow-snapshot"],
    sections: [
      [
        "工作区位置",
        "已保存的成交、快照、规则和个人事件存放在当前浏览器的站点存储。不同浏览器、设备、域名和示例工作区有各自的数据。清理站点数据前先导出 JSON。",
      ],
      [
        "公开请求",
        "经济日历向公共来源查询；规则阅读功能把你选择的公开规则网址交给服务读取。规则网址应为公开文档链接。",
      ],
      [
        "账号和文件",
        "规则数据和文件快照由你保管。只把计算需要的账户数值交给快照。券商登录信息、API 密钥和验证码留在负责连接的程序中。",
      ],
    ],
  },
  {
    id: "import-errors",
    group: "support",
    title: "常见问题与报错怎么处理",
    summary: "覆盖导入、空账本、数字不一致、官方资料和浏览器权限。",
    keywords: "报错 空白 没数据 显示不对 不匹配 文件 CSV JSON 官方读取 失败",
    related: ["import-csv", "snapshot-errors", "workspace-data"],
    sections: [
      [
        "表头不匹配或列数不同",
        "下载全新模板复制表头。将原始交易行转为一笔已经平仓的记录，检查逗号和带逗号备注的引号。按错误提示里的行号查第一条问题。",
      ],
      [
        "有数据但总览为空",
        "确认处在正确工作区。点「重置」清除筛选，再核对美东交易日、阶段和账号。确认金额口径是毛额还是净额。",
      ],
      [
        "官方文档或经济来源没读到",
        "核对官方链接是否公开。规则文档可改用粘贴条款。经济日历检查来源状态，稍后刷新。",
      ],
      [
        "快照按钮没出现",
        "用支持文件选择器的浏览器访问 HTTPS 或本机预览。也可直接通过「导入快照」读取同样的 JSON。",
      ],
    ],
  },
  {
    id: "keyboard-mobile",
    group: "support",
    title: "手机、键盘和深色模式",
    summary: "找到移动端导航与帮助入口，学会图表和菜单的快捷操作。",
    keywords: "手机 移动端 快捷键 Tab Escape 深色 夜间 主题 辅助功能",
    related: ["performance-chart", "first-session"],
    sections: [
      [
        "导航位置",
        "桌面帮助入口在左下角，手机在底部导航栏。相邻主题按钮可切换浅色或深色。",
      ],
      [
        "键盘操作",
        "按 Tab 在控件间移动。打开下拉后可用方向键、Home 或 End，按 Enter 选择，用 Escape 关闭。图表中用左右键选数据点，再用 Enter 复盘。",
      ],
      [
        "手机与跟随文件",
        "日历在窄屏使用紧凑金额，详细数据可从当日面板查看。浏览器支持文件选择时可以跟随本机快照，其余可手动导入。",
      ],
    ],
  },
  {
    id: "self-host",
    group: "support",
    title: "下载源码与本机运行",
    summary: "在本地保留账本，也可运行官方日历和规则读取。",
    keywords: "开源 源码 MIT 自部署 Node Python self host worker localhost",
    action: ["下载开源源码", "sj-journal-source.zip"],
    related: ["workspace-data", "backup-restore"],
    sections: [
      [
        "准备和启动",
        "从页脚下载源码 ZIP，解压。安装 Node.js 24 或更高版本和 Python。Windows 可双击 `Start-Journal.cmd`，或在项目目录运行下面两行。",
      ],
      [
        "命令",
        {
          code: "python package_source.py\nnode --use-env-proxy scripts/preview.mjs",
        },
      ],
      [
        "访问与部署",
        "浏览器打开 `http://127.0.0.1:8765/`。出现空账本时可合并此前的备份。Worker 部署可运行 `node scripts/build-worker.mjs`。静态部署的官方日历与公开规则读取需要对应的同源接口。",
      ],
    ],
  },
];

export const popularHelp = [
  "first-session",
  "account-buttons",
  "rule-library",
  "import-snapshot",
  "follow-snapshot",
  "snapshot-format",
];

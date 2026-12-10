# NinjaTrader → SJ Journal 自动同步

本文说明修改版比原版多出来的部分。两个插件的安装步骤见 [README](README.md)。

## 第一次使用

1. 打开 NinjaTrader → 新建 → NinjaScript 编辑器，按 **F5** 编译。底部没有红色错误即可。
2. 连接你的账户。插件会在 `文档\sj-journal-sync\` 生成文件。
3. 用 Excel 或记事本打开 `accounts.csv`，每个 NT 账户一行：
   - `include`：`yes` 同步，`no` 不同步（模拟账户 Sim101 默认 `no`）。
   - `platform`、`account`、`stage`：要和 SJ「平台与账号」里的**完全一致**，阶段写 `Challenge`、`Funded`、`Live` 或 `Sim`。
   - `commission_rt`：每手往返手续费（美元）。连接本身回报手续费时以连接为准。
   - `signal`：默认策略名，之后可以在 SJ 里逐笔改。
   - 用 Excel 保存时选「CSV UTF-8」。普通「CSV」也能读，插件会自动识别中文编码。
   - **在第一笔成交导入 SJ 之前把映射填好。** 已导入的成交不会因为之后改映射而改名。
4. 在 Chrome 打开 http://127.0.0.1:8765 → 「导入」→「NinjaTrader 自动同步」→「选择同步文件夹」→ 选 `文档\sj-journal-sync`。
   之后右上角显示「● NT 同步中」。刷新页面后如果显示「恢复 NT 同步」，点一下并允许读取。

## 会同步什么

- **成交**：每个账户每个合约从空仓到空仓算一笔；反手拆成两笔；同一平台不同账户 5 秒内同向同品种的进场归为同一个跟单组。平仓 15 秒后才写出。备注里有进出场的美东时间。
- **账户**：余额、净值、当天起始余额（插件在当天第一笔成交前看到的余额；当天已经有成交才启动 NT 时为空）、当天最高净值。
- **不会改动**你在 SJ 里手填的官方底线、最高结算余额、出金次数等。当天最高净值只会把已有的「历史最高盘中权益」往上抬。

## 限制

- 交易时 NinjaTrader 要开着并连接：NT 只提供当前交易时段的成交，插件靠自己的 `executions.csv` 保存历史。
- 回撤底线、合格日、出金周期以 Prop Firm 官方面板为准。
- 插件只读，不下单、不改仓位。

## Volumetrica / dxFeed 账户（P1 Instant）

本机新增 `dist/volumetrica.js`，「导入」可直接选 `trades_list_*.csv`，一次可选多个账户的文件。

- 文件时间是 UTC，导入时换成美东时间；美东 18:00 后算下一个交易日。
- 不同账户 5 秒内同品种、同方向的进场归为一个跟单信号；同一笔进场分批出场也归为一个信号。
- 平台和阶段取 SJ 里同名账号的设置。没有同名账号时，`VOL_Instant_` 开头的算 `P1 Futures` 资金号，其他名称会提示先添加账号。
- 重复导入会跳过已有成交。

## Tradovate Fills 报表（补历史成交）

本机新增 `dist/tradovate.js`。Tradovate → Account Reports → **Fills** → 选账户和日期 → **先点 Go** → Download CSV，然后在 SJ「导入」里直接选，可一次选多个账户。

- 按空仓到空仓配对，交易日用报表里的 trade date。
- 报表的 commission 列不含交易所等费用。FundedNext 和 IQ Capital 的 MNQ 按每手每边 $0.94（往返 $1.88）计算，由账户余额反推，请用自己的账户核对。其他平台和品种（含 TPT）先用报表的 commission 列，备注注明「手续费按报表，未核对」。在 `tradovate.js` 的 `SIDE_COST` 补上费率后，重新导入同一文件会更正净利。
- 两个账户 10 秒内同方向进场归为一个信号。
- 和 NinjaTrader 自动同步的同一笔成交会互相识别，不重复入账。
- 自动识别 FundedNext 考核号（FNFTCH）、TPT 考核号（TAKEPROFIT+数字）和 TPT PRO（TAKEPROFITPRO+数字，算资金号）。其他账户先在 SJ 添加同名账号。
- 选错报表（Position History、Orders 等）会提示改用 Fills。

## 考核 / 出金切换

标题右侧的「考核账号」「出金账号」按钮（`index.html`、`journal.js`、`journal.css`）：点一下只看该阶段，再点一下看全部。

## 交易分析、Edge Score、复盘标签

新增 `dist/insights.js`、`dist/score.js`、`server/bars.mjs`，并改动 `scripts/preview.mjs`、`index.html`、`journal.js`、`journal.css`、`tradovate.js`、`volumetrica.js`。

- 「交易分析」按一次进场统计：10 秒内多个账户、多个平台的同向进场算一次。
- 最大浮亏/浮盈用 NinjaTrader 导出的 1 分钟 K 线（`文档\sj-journal-sync\nt-live`，可用环境变量 `SJ_BARS_DIR` 改）。只支持 MNQ/NQ/ES/MES。价格和 K 线对不上时不计算。换月后旧 K 线会被调整，所以结果在导入时算好并存进账本。
- 多手的 Tradovate 成交需要逐笔数据：旧记录重新导入一次 Fills 就会补上。
- Edge Score 用 LuxAlgo trade-journal 的公开公式 v2（MIT）。
- 错误标签和规则存在成交和工作区备份里，CSV 导出不含。

## 成交详情里的 K 线

- 新增 `dist/trade-chart.js`、`dist/lightweight-charts.js`（TradingView Lightweight Charts 5.3.0，Apache-2.0），`server/bars.mjs` 增加 `/api/chart`。
- 数据来自 NinjaTrader 导出的 MNQ/ES K 线。打开 SJ 后，已结束的日子会按原始价格存进 `文档\sj-journal-sync\bars`，换月和 2 个月限制都不影响老单。不要删这个文件夹。


## 账号截止日期和日终峰值

- 账号表单可填「考核截止日期」，卡片显示剩余天数，7 天内变成警告色。
- 自动同步时，新交易日的起始余额会抬高「历史最高结算余额」，日终跟踪的底线随之更新。面板底线（floor）留空才会按规则计算。
- 备份文件带 `replaceAccounts: true` 时，合并会覆盖同名账号的规则。

## 成交列表

- 已同步但没有净利的 nt- 成交，填好 commission_rt 后自动补净利。
- 同步成交后立即重画页面；连续两次读取失败时右上角显示「⚠ NT 同步出错」。
- 多个 SJ 标签页共用最新账本，旧标签页不再覆盖新数据。
- 点盈亏日历里有成交的日期，右侧弹出当天交易；同一天按进场时间倒序。
- 「合并复制单 / 展开复制单」：同品种、同方向、2 秒内进场的成交合成一行（`insights.js` 的 `copyGroups`），只影响显示，不改账本和统计。

## 界面

- 去掉了标题旁的「查看示例」按钮。示例仍可用地址后加 `?demo` 打开，示例里保留「返回工作区」。
- `dist/screen.css`（最后加载）：考核 / 出金按钮更大，选中时填充颜色；窗口宽度 1900px 以上时放大按钮、筛选框和侧边导航，适配 4K 大屏。
- 「合并复制单 / 展开复制单」改成带边框的按钮，大屏上更大。
- `scripts/preview.mjs` 给页面文件加了 `Cache-Control: no-cache`，改完 `dist/` 按 F5 就能看到，不会沿用旧样式。
- 宽度 1900px 以上时，表格、日历、说明文字、成交详情和经济日历的字号都放大约 2px（`screen.css`）。

## 导入后整理「下载」文件夹

- `server/downloads.mjs` + `scripts/preview.mjs` 的 `/api/archive-downloads`：导入成交 CSV、合并备份或手动导入账户快照成功后，网页把文件名、大小和 SHA-256 发给本机服务。只有「下载」文件夹里名字、大小、内容完全一致的文件才会移到 `文档\SJ Journal 导入\<平台或类型>\<下载日期>\`，同名时加 (2)，不删除、不覆盖。
- 只接受本页（127.0.0.1 / localhost 同端口）发来的 JSON 请求，其他网站调用会被拒绝。
- 导入窗口里的勾选项可以关掉，记在浏览器里。环境变量 `SJ_DOWNLOADS_DIR`、`SJ_IMPORTS_DIR` 可改两个文件夹。

## 账号详情

- 「平台与账号」里点账号卡片（或卡片底部「详情 →」）打开右侧详情，可切全屏。
- 规则进度条：距 MLL 底线、今日 DLL 余量、考核目标、一致性最佳日上限、交易天数；资金号显示出金合格日、本周期利润和可申请金额。数据来自 `prop-rules.js` 的 `evaluateAccount`，快照缺的项目用账本补并注明「按账本」。
- 曲线：账户规模加账本每日净盈亏，虚线标出当前底线和考核目标。
- 统计、按天分组的成交（最近 10 天，可合并复制单），点成交看 K 线后可「返回账号」，「查看全部 →」跳到逐笔成交并筛选该账号。
- LuxAlgo trade-journal 只有 Prop 现金账（费用、出金），没有单账号的 DLL / 目标进度，所以这部分是本机自己写的。

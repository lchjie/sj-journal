# SJ Journal + NinjaTrader Sync

面向 Prop Firm 期货交易者的本地交易日志。本仓库是 [xxomega2077xx/sj-journal](https://github.com/xxomega2077xx/sj-journal) 的修改版，增加了 NinjaTrader 8 自动同步、Tradovate 和 Volumetrica 报表导入、K 线复盘和交易分析。

> **English:** A modified version of [SJ Journal](https://github.com/xxomega2077xx/sj-journal) by [@xxomega2077xx](https://github.com/xxomega2077xx) (MIT). It adds two read-only NinjaTrader 8 add-ons for automatic trade sync, importers for Tradovate and Volumetrica reports, candle charts inside each trade, and trade analytics. The interface is in Chinese.

![SJ Journal 原版的交易总览，演示数据](docs/overview.png)

截图来自原版，成交为虚构数据。

## 原作者

**SJ Journal 由 [@xxomega2077xx](https://github.com/xxomega2077xx) 创建并开源。** 账本、盈亏日历、考核与出金规则、规则库、经济日历、帮助中心和界面设计都来自原项目。喜欢这个工具，请先给[原仓库](https://github.com/xxomega2077xx/sj-journal)点 Star。

这里的修改不是原作者发布的。修改版的问题请在本仓库反馈。

## 比原版多了什么

| 功能 | 说明 |
| --- | --- |
| NinjaTrader 自动同步 | 平仓后自动入账，同时更新账户余额和净值 |
| 报表导入 | 直接导入 Tradovate 的 Fills 报表和 Volumetrica / dxFeed 的 `trades_list_*.csv`，可一次选多个文件 |
| 成交里的 K 线 | 1 分、5 分、15 分、1 小时、4 小时和日线，标出进出场 |
| 交易分析 | 按进场时段、持仓时间和星期统计，估算最大浮亏和浮盈，可加错误标签和规则 |
| Edge Score | 六项指标的雷达图，加每日净盈亏柱状图 |
| 当天交易 | 点盈亏日历里的日期，查看当天所有成交，最后进场的在最前 |
| 合并复制单 | 同品种、同方向、2 秒内进场的成交合成一行，可随时展开 |
| 考核 / 出金切换 | 一键只看考核账号或出金账号 |
| 账号规则 | 考核截止日期，以及条件达标后可申请的出金金额 |

## 安装

1. 安装 [Node.js 24 LTS](https://nodejs.org/en/download)。
2. 在本页选择 **Code → Download ZIP**，解压到本机。
3. Windows 双击 `Open-Journal.cmd`，它会启动本机服务并打开 Chrome。

macOS 或 Linux 在解压目录里运行：

```sh
node --use-env-proxy scripts/preview.mjs
```

然后打开 <http://127.0.0.1:8765/>。想先看演示数据，打开 <http://127.0.0.1:8765/?demo#overview>。

NinjaTrader 同步要用 Chrome 或 Edge，因为需要浏览器支持选择文件夹。

## NinjaTrader 8 插件

两个插件都在 `ninjatrader/` 里。它们**只读取数据，不下单，也不改仓位**。

| 文件 | 作用 |
| --- | --- |
| `ClaudeJournalExporter.cs` | 写出已平仓成交和账户余额，自动同步需要它 |
| `ClaudeBarExporter.cs` | 写出 MNQ 和 ES 的 K 线，K 线图和浮亏浮盈估算需要它 |

1. **先确认没有持仓和挂单。** 编译会重启 NinjaTrader 里的所有插件。
2. 把 `.cs` 文件复制到 `文档\NinjaTrader 8\bin\Custom\AddOns\`。
3. 在 NinjaTrader 打开 **New → NinjaScript Editor**，按 **F5** 编译。
4. 打开 `文档\sj-journal-sync\accounts.csv`，填好每个账户的平台、阶段和往返手续费。
5. 在 SJ Journal 点 **导入 → NinjaTrader 自动同步 → 选择同步文件夹**，选 `文档\sj-journal-sync`。

右上角显示「● NT 同步中」就可以了。详细说明见 [NT-SYNC.md](NT-SYNC.md)。

## 使用前要知道

- K 线功能目前只支持 MNQ、NQ、ES 和 MES，并且电脑时区要设为美东时间。
- 交易时 NinjaTrader 要开着并保持连接，否则可能漏掉成交。
- 账本存在当前浏览器里。清理浏览器数据或换电脑之前，请在 **导入 → 工作区备份** 下载 JSON。
- `文档\sj-journal-sync` 里有你的账号和成交，不要上传到 GitHub。
- 回撤底线、合格日和可出金额以 Prop Firm 官方面板为准。
- 本项目只用于记录和复盘，不构成投资建议。

## 开发

- `dist/`：浏览器直接使用的文件，改完刷新页面即可。
- `server/`、`scripts/`：本机服务，改完需要重启。
- `node tests/prop-rules.mjs`：运行账户规则测试。
- `python package_source.py`：重新生成站内「下载源码」的 ZIP。

## 致谢与许可证

- [SJ Journal](https://github.com/xxomega2077xx/sj-journal)，作者 [@xxomega2077xx](https://github.com/xxomega2077xx)，MIT。原版权声明保留在 [LICENSE](LICENSE)。
- [LuxAlgo trade-journal](https://github.com/LuxAlgo/trade-journal)，Edge Score 的计算公式，MIT，© LuxAlgo Global, LLC。
- [TradingView Lightweight Charts™](https://github.com/tradingview/lightweight-charts)，K 线图，Apache-2.0，© TradingView, Inc. <https://www.tradingview.com/>
- 随附字体采用 SIL Open Font License 1.1，许可文件在 `dist/` 中。

新增部分由 Claude 协助编写，同样采用 MIT。NinjaTrader、Tradovate、Volumetrica 和各 Prop Firm 的名称属于各自所有者，本项目与它们没有关联。

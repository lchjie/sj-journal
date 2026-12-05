# SJ Journal

面向 Prop Firm 期货交易者的开源交易日志。在一个工作区复盘成交、查看多个账号的考核与出金进度，并把经济数据发布时间与交易日放在一起看。

[在线体验](https://sj-journal.kolo111.chatgpt.site/?demo#overview) · [完整使用教程](https://sj-journal.kolo111.chatgpt.site/?demo#help) · [账号和快照教程](https://sj-journal.kolo111.chatgpt.site/?demo#help/account-buttons)

![SJ Journal 交易总览，展示演示账本的统计、收益曲线和盈亏日历](docs/overview.png)

## 安装与启动

先安装最新版 [Node.js 24 LTS](https://nodejs.org/en/download)。第一次使用也可以先打开上面的在线体验，演示成交为虚构数据。

### Windows

1. 在 GitHub 仓库页面选择 **Code → Download ZIP**，解压到本机。
2. 打开解压后的文件夹，双击 `Start-Journal.cmd`。
3. 在浏览器打开 [127.0.0.1:8765](http://127.0.0.1:8765/)；使用期间保持启动窗口打开。

### Windows PowerShell、macOS 或 Linux

安装 Git 后在终端运行以下命令。已经下载 ZIP 的用户，在解压目录内运行最后一行即可。

```sh
git clone https://github.com/xxomega2077xx/sj-journal.git
cd sj-journal
node --use-env-proxy scripts/preview.mjs
```

打开 [本机工作区](http://127.0.0.1:8765/) 或 [本机演示](http://127.0.0.1:8765/?demo#overview)。按 Ctrl+C 关闭服务。普通使用只需要 Node.js。遇到 `EADDRINUSE` 时，请先关闭已启动的实例，或通过 `SJ_JOURNAL_PORT` 指定另一个端口。不同端口的浏览器存储独立，迁移时请先导出备份。

## 第一次记账

1. 进入 **平台与账号 → 添加账号**。从规则库选好公司、计划、规模和阶段，也可以手动填写规则。
2. 点击 **记一笔**，或在 **导入** 里下载 CSV 模板，把已有的已平仓成交导进来。
3. 录入官方面板的账户快照，查看离考核目标、回撤底线和出金门槛还有多少。详情会按保存的规则和已录入的数据计算。
4. 在盈亏日历选择某天，回看成交和复盘笔记。左下角的 **帮助中心** 可搜索完整使用教程。

## 功能与数据

| 功能 | 使用方式 |
| --- | --- |
| 成交与复盘 | 手动记账、导入通用 CSV、逐笔笔记、盈亏日历、胜率、Profit Factor 和复制单统计 |
| Prop Firm 账号 | 按平台、计划和阶段分开记录。支持自定义规则及 EOD、盘中追踪和静态回撤 |
| 考核与出金 | 结合余额、净值、回撤底线及出金周期快照，展示目标差额、合格日和一致性 |
| 账户快照 | 手动录入或导入 JSON。支持文件选择器的浏览器可跟随一个由本机外部程序更新的快照文件 |
| 经济日历 | 本地预览服务读取 FRED、美联储、BEA 和美国人口普查局的发布日程，统一显示纽约时间 |
| 数据迁移 | 导出筛选后的成交 CSV，或将整个工作区备份成 JSON |

成交导入使用模板列名，第三方报表需要先映射列。每行是一笔已平仓的账户成交。最低必填列为 `date,platform,account,stage,instrument,signal,side,quantity,gross`。日期使用纽约交易日 `YYYY-MM-DD`，阶段使用 `Challenge`、`Funded`、`Live` 或 `Sim`，方向使用 `long` 或 `short`，金额单位为 USD。同一平台同一天使用相同 `group` 的成交可作为一个复制交易信号统计。

快照格式可在账号页下载。它以 `platform + account + stage` 匹配账号，旧快照会跳过。读取本机快照时，外部适配器须自行取得授权并更新文件。账户合规和可申请金额以 Prop Firm 官方面板为准。

账本保存在当前浏览器的本地存储，无需输入券商密码或交易 API 密钥。换浏览器或设备前，请导出完整备份。应用用于记录和查看，交易执行在券商或 Prop Firm 平台完成。

## 开发与自托管

- `dist/` 存放浏览器直接使用的 HTML、CSS、JavaScript 和字体。
- `server/` 包含经济日历、官方规则页读取和 Worker 入口。
- `node tests/prop-rules.mjs` 运行回撤与账户规则测试。
- `node scripts/build-worker.mjs` 生成 `dist/server/index.js`。直接托管静态资源也能记账，官方经济日历和规则页读取需要同源 API。
- `python package_source.py` 生成站内「下载源码」用的 ZIP。此步骤只需要 Python 3，日常记账无需执行。

欢迎用 [GitHub Issues](https://github.com/xxomega2077xx/sj-journal/issues) 提交反馈。复现实例请使用虚构账号和成交。[产品评审](docs/PRODUCT-REVIEW.md)列出了后续方向。

## 许可证

代码采用 [MIT](LICENSE)。随附字体采用 SIL Open Font License 1.1，各字体许可文件在 `dist/` 中一起分发。

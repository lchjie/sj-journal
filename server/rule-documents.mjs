const ruleSites = {
  "helpfutures.fundednext.com": ["/en/articles/"],
  "help.topstep.com": ["/en/articles/"],
  "apextraderfunding.com": ["/help-center/"],
  "support.lucidtrading.com": ["/en/articles/"],
  "help.tradeify.co": ["/en/articles/"],
  "help.myfundedfutures.com": ["/en/articles/"],
  "help.alpha-futures.com": ["/en/articles/"],
  "alpha-futures.com": ["/", "/posts/"],
  "takeprofittraderhelp.zendesk.com": ["/hc/en-us/articles/"],
  "www.iqcapital.io": ["/", "/futures", "/help"],
  "tradeday.freshdesk.com": ["/en/support/solutions/"],
  "help.earn2trade.com": ["/en/articles/"],
  "www.earn2trade.com": ["/gauntlet-mini", "/trader-career-path"],
  "www.thetradingpit.com": ["/futures", "/faq"],
  "elitetraderfunding.app": ["/help/", "/end-of-day-evaluation"],
  "bulenox.com": ["/help-center/", "/accounts-pricing"],
  "app.tickticktrader.com": ["/agreement/"],
  "intercom.help": ["/funded-futures-family/en/articles/"],
  "help.oneuptrader.com": ["/article/"],
  "daytraders.com": ["/help/articles/"],
  "uprofit.com": ["/help/"],
  "www.leelootrading.com": ["/terms-conditions"],
  "helpcenter.phidiaspropfirm.com": ["/help/"],
  "tradethepool.com": ["/program-terms/"],
  "ftmo.com": ["/en/trading-objectives/"],
  "the5ers.com": ["/faqs/"],
  "help.fundingpips.com": ["/hc/en-us/articles/"],
};
const ruleDocumentCache = new Map();
function checkedRuleUrl(value) {
  const url = new URL(value);
  const allowed = Object.hasOwn(ruleSites, url.hostname)
    ? ruleSites[url.hostname]
    : [];
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.port ||
    !allowed.some((path) =>
      path.endsWith("/") && path !== "/"
        ? url.pathname.startsWith(path)
        : url.pathname === path,
    )
  ) {
    throw new Error("Unsupported public rule URL");
  }
  const locale =
    url.hostname === "helpcenter.phidiaspropfirm.com" &&
    url.searchParams.get("locale") === "en";
  url.search = locale ? "?locale=en" : "";
  url.hash = "";
  return url;
}
function rulePlainText(html) {
  const main =
    html.match(
      /<(?:main|article)\b[^>]*>([\s\S]*?)<\/(?:main|article)>/i,
    )?.[1] ?? html;
  return main
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(
      /<(script|style|noscript|svg|nav|header|footer)\b[^>]*>[\s\S]*?<\/\1>/gi,
      " ",
    )
    .replace(/<\/(?:td|th)>/gi, " | ")
    .replace(/<(?:br|\/p|\/div|\/tr|\/li|\/h[1-6])\b[^>]*>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&(?:nbsp|#160);/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&#(?:36|x24);/gi, "$")
    .replace(/&(?:ndash|mdash);/gi, " – ")
    .split(/\r?\n/)
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .slice(0, 600)
    .join("\n")
    .slice(0, 32_000);
}
export async function readOfficialRuleDocument(value) {
  let url;
  try {
    url = checkedRuleUrl(value);
  } catch {
    return Response.json(
      { error: "请选择规则库中的公开官方链接，或在页面粘贴条款原文。" },
      { status: 400 },
    );
  }
  const key = url.href;
  const cached = ruleDocumentCache.get(key);
  if (cached && Date.now() - Date.parse(cached.fetchedAt) < 600_000)
    return Response.json(cached);
  try {
    const options = {
      redirect: "manual",
      signal: AbortSignal.timeout(6500),
      headers: { accept: "text/html, text/plain" },
    };
    let response = await fetch(key, options);
    if ([301, 302, 303, 307, 308].includes(response.status)) {
      url = checkedRuleUrl(new URL(response.headers.get("location"), url).href);
      response = await fetch(url.href, options);
    }
    const type = response.headers.get("content-type") ?? "";
    if (!response.ok || !/text\/(?:html|plain)/i.test(type))
      throw new Error("Unavailable");
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let total = 0;
    let html = "";
    while (total < 650_000) {
      const chunk = await reader.read();
      if (chunk.done) break;
      total += chunk.value.byteLength;
      html += decoder.decode(chunk.value, { stream: true });
    }
    if (total >= 650_000) await reader.cancel();
    const text = rulePlainText(html + decoder.decode());
    if (text.length < 70) throw new Error("Unavailable");
    const payload = {
      url: url.href,
      fetchedAt: new Date().toISOString(),
      text,
    };
    ruleDocumentCache.set(key, payload);
    if (ruleDocumentCache.size > 24)
      ruleDocumentCache.delete(ruleDocumentCache.keys().next().value);
    return Response.json(payload, {
      headers: { "cache-control": "public, max-age=180" },
    });
  } catch {
    return Response.json(
      { error: "官方页面暂时无法读取。仍可粘贴原文生成规则草稿。" },
      { status: 502 },
    );
  }
}

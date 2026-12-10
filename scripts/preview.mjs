import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { barsPayload, chartPayload } from "../server/bars.mjs";
import { calendarPayload } from "../server/calendar.mjs";
import { archiveDownloads } from "../server/downloads.mjs";
import { readOfficialRuleDocument } from "../server/rule-documents.mjs";

const directory = fileURLToPath(new URL("../dist/", import.meta.url));
const mime = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".woff2": "font/woff2",
  ".svg": "image/svg+xml",
  ".zip": "application/zip",
};
const port = Number(process.env.SJ_JOURNAL_PORT ?? 8765);
createServer(async (req, res) => {
  const url = new URL(req.url, "http://127.0.0.1");
  if (url.pathname === "/api/archive-downloads") {
    // only this page may move files: other sites send another Origin, and the JSON body
    // makes the browser ask first, which this server never allows
    const own = [`http://127.0.0.1:${port}`, `http://localhost:${port}`];
    if (
      req.method !== "POST" ||
      !own.includes(req.headers.origin) ||
      !String(req.headers["content-type"]).startsWith("application/json")
    ) {
      res.writeHead(403).end();
      return;
    }
    let body = "";
    for await (const chunk of req) {
      body += chunk;
      if (body.length > 100_000) {
        res.writeHead(413).end();
        return;
      }
    }
    try {
      const answer = await archiveDownloads(JSON.parse(body).files);
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify(answer));
    } catch {
      res.writeHead(400).end();
    }
    return;
  }
  if (url.pathname === "/api/calendar") {
    const month = url.searchParams.get("month") ?? "";
    if (!/^20\d{2}-(0[1-9]|1[0-2])$/.test(month)) {
      res.writeHead(400).end();
      return;
    }
    const data = await calendarPayload(month);
    res.writeHead(data.sources.some((source) => source.ok) ? 200 : 502, {
      "content-type": "application/json",
    });
    res.end(JSON.stringify(data));
    return;
  }
  if (url.pathname === "/api/bars") {
    const { status, body } = await barsPayload(
      url.searchParams.get("symbol") ?? "",
      url.searchParams.get("ranges") ?? "",
    );
    res.writeHead(status, { "content-type": "application/json" });
    res.end(JSON.stringify(body));
    return;
  }
  if (url.pathname === "/api/chart") {
    const get = (key) => url.searchParams.get(key) ?? "";
    const { status, body } = await chartPayload(
      get("symbol"),
      get("tf"),
      Number(get("from")),
      Number(get("to")),
      Number(get("price")),
    ).catch(() => ({ status: 404, body: { error: "No local bars" } }));
    res.writeHead(status, { "content-type": "application/json" });
    res.end(JSON.stringify(body));
    return;
  }
  if (url.pathname === "/api/rule-document") {
    const response = await readOfficialRuleDocument(
      url.searchParams.get("url"),
    );
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(await response.text());
    return;
  }
  const name = url.pathname === "/" ? "index.html" : url.pathname.slice(1);
  if (!/^[A-Za-z0-9_.-]+$/.test(name) || !Object.hasOwn(mime, extname(name))) {
    res.writeHead(404).end();
    return;
  }
  try {
    const file = await readFile(resolve(directory, name));
    // no-cache: the browser may keep the file but asks again on every load, so edits show after F5
    res
      .writeHead(200, {
        "content-type": mime[extname(name)],
        "cache-control": "no-cache",
      })
      .end(file);
  } catch {
    res.writeHead(404).end();
  }
}).listen(port, "127.0.0.1", () =>
  console.log(`SJ Journal: http://127.0.0.1:${port}/`),
);

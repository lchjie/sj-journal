// Moves report files out of the Downloads folder once SJ Journal has imported them.
// Local addition, see NT-SYNC.md.
//
// The page sends name, size and SHA-256 of every file it imported. Only a file directly in
// Downloads with exactly that name, size and content is moved, into
//   Documents\SJ Journal 导入\<platform or kind>\<download date>\<name>
// Nothing is deleted or overwritten: a name already taken gets " (2)", " (3)" ...
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFile, mkdir, readFile, rename, stat, unlink } from "node:fs/promises";
import { homedir } from "node:os";
import { basename, extname, join } from "node:path";

// Windows keeps the real Downloads location in the registry; it can be moved to another drive.
function findDownloads() {
  if (process.env.SJ_DOWNLOADS_DIR) return process.env.SJ_DOWNLOADS_DIR;
  if (process.platform === "win32")
    try {
      const out = execFileSync(
        "reg",
        [
          "query",
          "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\User Shell Folders",
          "/v",
          "{374DE290-123F-4565-9164-39C4925E467B}",
        ],
        { encoding: "utf8", windowsHide: true },
      );
      const raw = /REG_(?:EXPAND_)?SZ\s+(.+)/.exec(out)?.[1]?.trim();
      if (raw)
        return raw.replace(/%([^%]+)%/g, (all, name) => process.env[name] ?? all);
    } catch {
      // fall back to the default location
    }
  return join(homedir(), "Downloads");
}
const downloads = findDownloads();
export const importsDir =
  process.env.SJ_IMPORTS_DIR ?? join(homedir(), "Documents", "SJ Journal 导入");

const folderName = (text) =>
  String(text ?? "")
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, "")
    .replace(/^[.\s]+|[.\s]+$/g, "")
    .slice(0, 60) || "其他";
const localDay = (ms) => {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
async function freeName(dir, name) {
  const ext = extname(name);
  const stem = name.slice(0, name.length - ext.length);
  for (let n = 1; n < 1000; n++) {
    const path = join(dir, n === 1 ? name : `${stem} (${n})${ext}`);
    if (!(await stat(path).catch(() => null))) return path;
  }
  throw new Error("too many files with this name");
}
async function move(from, to) {
  try {
    await rename(from, to);
  } catch (error) {
    // another drive: copy, check, then remove the original
    if (error.code !== "EXDEV") throw error;
    await copyFile(from, to);
    if ((await stat(to)).size !== (await stat(from)).size)
      throw new Error("copy is incomplete");
    await unlink(from);
  }
}

// files: [{ name, size, sha256, folder }]. Answers one result per file.
export async function archiveDownloads(files) {
  const results = [];
  for (const item of Array.isArray(files) ? files.slice(0, 50) : []) {
    const name = String(item?.name ?? "");
    const result = { name, moved: false };
    results.push(result);
    if (basename(name) !== name || !/\.(csv|json)$/i.test(name)) {
      result.reason = "not a report file";
      continue;
    }
    const from = join(downloads, name);
    try {
      const info = await stat(from).catch(() => null);
      if (!info?.isFile() || info.size !== item.size) {
        result.reason = "not in Downloads";
        continue;
      }
      const hash = createHash("sha256").update(await readFile(from)).digest("hex");
      if (hash !== String(item.sha256).toLowerCase()) {
        result.reason = "different content";
        continue;
      }
      const dir = join(importsDir, folderName(item.folder), localDay(info.mtimeMs));
      await mkdir(dir, { recursive: true });
      const to = await freeName(dir, name);
      await move(from, to);
      Object.assign(result, { moved: true, to });
    } catch (error) {
      result.reason = error.message;
    }
  }
  return { downloads, importsDir, results };
}

import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";

const files = execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard", "*.md", "*.mdx"], { encoding: "utf8" })
  .split(/\r?\n/)
  .filter(Boolean);
const allowedOutsideDocs = new Set(["README.md", "apps/driver/AGENTS.md"]);
const misplaced = files.filter((file) => !file.startsWith("docs/") && !allowedOutsideDocs.has(file));
const failures = [];
const repositoryRoot = process.cwd();

function hasExactCase(path) {
  const repositoryPath = relative(repositoryRoot, path);
  if (repositoryPath.startsWith("..")) return true;
  let cursor = repositoryRoot;
  for (const segment of repositoryPath.split(/[\\/]/).filter(Boolean)) {
    if (!readdirSync(cursor).includes(segment)) return false;
    cursor = resolve(cursor, segment);
  }
  return true;
}

for (const file of files) {
  const content = readFileSync(file, "utf8");
  const withoutFences = content.replace(/```[\s\S]*?```/g, "");
  for (const match of withoutFences.matchAll(/\[[^\]]*\]\(([^)]+)\)/g)) {
    let target = match[1].trim();
    if (target.startsWith("<") && target.endsWith(">")) target = target.slice(1, -1);
    if (!target || /^(?:https?:|mailto:|tel:|#|file:)/i.test(target)) continue;
    target = target.split(/[?#]/, 1)[0];
    try { target = decodeURIComponent(target); } catch { /* report the literal path */ }
    const path = resolve(dirname(file), target);
    if (!existsSync(path)) failures.push(`${file}: missing link target ${match[1]}`);
    else if (!hasExactCase(path)) failures.push(`${file}: link target has incorrect casing ${match[1]}`);
    else if (target.endsWith("/") && !statSync(path).isDirectory()) {
      failures.push(`${file}: expected directory link ${match[1]}`);
    }
  }
}

for (const file of misplaced) failures.push(`${file}: maintained documentation must live under docs/`);

if (failures.length) {
  console.error(failures.join("\n"));
  process.exitCode = 1;
} else {
  console.log(`Documentation check passed for ${files.length} Markdown files`);
}

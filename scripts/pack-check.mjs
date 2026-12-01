#!/usr/bin/env node
/**
 * 发布前体检：这个包能不能原样发出去。
 *
 * 查四件事，任何一条不过就 exit 1：
 *
 *   1. 元数据齐：name / version / license / files / `pi.skills`，且 `pi.skills` 真能解析到目录。
 *   2. 每个技能自洽：`skills/<dir>/SKILL.md` 存在，frontmatter 有 name 与 description，name 与目录名一致。
 *   3. 不带脏东西：没有绝对路径（`E:\`、`C:\Users`、`/home/`）、没有密钥形态的字符串。
 *   4. `npm pack` 真的把它们装进去：用 `--dry-run --json` 拿文件清单，逐个核对，
 *      并确认 `scripts/` 之类仓库侧的东西没混进包里。
 *
 * 为什么要第 4 条：`files` 写错时前三条全绿，`npm pack` 出来的 tgz 里却没有技能文件——
 * 装的人会得到「装上了但什么都没有」。
 */
import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = dirname(fileURLToPath(import.meta.url));
const PKG_ROOT = dirname(ROOT);

const problems = [];
const fail = (text) => problems.push(text);

// ── 1. 元数据 ────────────────────────────────────────────────────────────────
const pkg = JSON.parse(readFileSync(join(PKG_ROOT, "package.json"), "utf8"));
for (const key of ["name", "version", "description", "license"]) {
	if (typeof pkg[key] !== "string" || pkg[key].trim() === "") fail(`package.json 缺 ${key}`);
}
if (!Array.isArray(pkg.files) || pkg.files.length === 0) fail("package.json 的 files 是空的");
const declared = pkg.pi?.skills;
if (!Array.isArray(declared) || declared.length === 0) fail("package.json 没有 pi.skills");

const skillRoots = (declared ?? []).map((entry) => join(PKG_ROOT, entry));
for (const root of skillRoots) {
	try {
		if (!statSync(root).isDirectory()) fail(`pi.skills 指向的不是目录：${relative(PKG_ROOT, root)}`);
	} catch {
		fail(`pi.skills 指向的目录不存在：${relative(PKG_ROOT, root)}`);
	}
}

// ── 2. 技能自洽 ──────────────────────────────────────────────────────────────
const skillFiles = [];
for (const root of skillRoots) {
	let entries = [];
	try {
		entries = readdirSync(root);
	} catch {
		continue;
	}
	for (const entry of entries) {
		const dir = join(root, entry);
		if (!statSync(dir).isDirectory()) continue;
		const file = join(dir, "SKILL.md");
		let source;
		try {
			source = readFileSync(file, "utf8");
		} catch {
			fail(`${relative(PKG_ROOT, dir)} 没有 SKILL.md`);
			continue;
		}
		skillFiles.push(file);
		const front = /^---\r?\n([\s\S]*?)\r?\n---/.exec(source)?.[1];
		if (front === undefined) {
			fail(`${relative(PKG_ROOT, file)} 没有 frontmatter`);
			continue;
		}
		const name = /^name:\s*(.+)$/m.exec(front)?.[1]?.trim();
		const description = /^description:\s*(.+)$/m.exec(front)?.[1]?.trim();
		if (name === undefined || name === "") fail(`${relative(PKG_ROOT, file)} 缺 name`);
		else if (name !== entry) fail(`${relative(PKG_ROOT, file)} 的 name=${name} 与目录名 ${entry} 不一致`);
		if (description === undefined || description === "") fail(`${relative(PKG_ROOT, file)} 缺 description`);
	}
}

// ── 3. 不带脏东西 ────────────────────────────────────────────────────────────
const TEXT = /\.(md|mjs|js|ts|json|txt|sh)$/i;
const DIRT = [
	[/[A-Za-z]:\\Users\\/, "绝对路径（C:\\Users）"],
	[/[A-Za-z]:\\(?!Users\\|Program)/, "盘符绝对路径"],
	[/\/home\/[a-z]/i, "绝对路径（/home）"],
	[/gh[pousr]_[A-Za-z0-9]{16,}/, "GitHub 令牌"],
	[/sk-[A-Za-z0-9]{20,}/, "API key"],
	[/-----BEGIN [A-Z ]*PRIVATE KEY-----/, "私钥"],
];

function walk(dir, out = []) {
	for (const entry of readdirSync(dir, { withFileTypes: true })) {
		if (entry.name === ".git" || entry.name === "node_modules" || entry.name === "scripts") continue;
		const full = join(dir, entry.name);
		if (entry.isDirectory()) walk(full, out);
		else out.push(full);
	}
	return out;
}

// 只扫真会发出去的文件（`scripts/` 是仓库侧的，不进包，也就不该管它里面写什么）。
for (const file of walk(PKG_ROOT).filter((path) => TEXT.test(path))) {
	const text = readFileSync(file, "utf8");
	for (const [pattern, label] of DIRT) {
		if (pattern.test(text)) fail(`${relative(PKG_ROOT, file)} 含${label}`);
	}
}

// ── 4. npm pack 的清单 ───────────────────────────────────────────────────────
let packed;
try {
	const npm = process.platform === "win32" ? "npm.cmd" : "npm";
	const raw = execFileSync(npm, ["pack", "--dry-run", "--json"], { cwd: PKG_ROOT, encoding: "utf8", shell: process.platform === "win32" });
	packed = JSON.parse(raw)[0]?.files?.map((entry) => entry.path) ?? [];
} catch (error) {
	fail(`npm pack --dry-run 失败：${error instanceof Error ? error.message : String(error)}`);
	packed = [];
}

for (const file of skillFiles) {
	const rel = relative(PKG_ROOT, file).replace(/\\/g, "/");
	if (!packed.includes(rel)) fail(`npm pack 里没有 ${rel}（检查 package.json 的 files）`);
}
for (const path of packed) {
	if (path.startsWith("scripts/") || path.startsWith("test/") || path.startsWith("node_modules/")) {
		fail(`npm pack 里混进了不该发布的 ${path}`);
	}
}

// ── 汇总 ────────────────────────────────────────────────────────────────────
if (problems.length > 0) {
	console.error("PACK CHECK FAILED");
	for (const text of problems) console.error("  - " + text);
	process.exit(1);
}

const names = skillFiles.map((file) => relative(PKG_ROOT, file).replace(/\\/g, "/"));
console.log(`package: ${pkg.name}@${pkg.version}`);
console.log(`skills: ${names.length}`);
for (const name of names) console.log("  " + name);
console.log(`packed: ${packed.length} 个文件`);
console.log("PACK CHECK OK");

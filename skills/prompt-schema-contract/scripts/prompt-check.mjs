#!/usr/bin/env node
/**
 * 范例副本：`pi-manager` 仓 `local/scripts/prompt-check.mjs` 的快照，作为
 * prompt-schema-contract skill 的「完整参考实现」。两边独立演化：
 * 改仓内闸门改原件，改 skill 范例改这里；换项目时按
 * `../references/adapt-to-project.md` 改造（哪些通用、哪些项目绑定）。
 *
 * 搬走之后：找不到本仓的 `local/extensions/subagent/contract.ts` 不是错误——
 * 脚本会只扫它自己目录下的 Markdown，输出 `0 surfaces` 并 exit 0。
 */
/**
 * prompt-check：把 skill 里那几条「提示词/schema 工程约束」变成可执行断言，
 * 而不是靠人记着去做（要么落地成断言，要么消失）。
 *
 * 规则：
 *   r1 dup-field        字段描述别复述兄弟字段（读了 description 就知道这个字段干什么，不必再读 schema）  warn
 *   r2 schema-repeat    结构已经表达的要求（required / optional）别写进文案                              warn
 *   r3 countable-number 文案里别出现可数上限（「最多 500 字符」会过期；换成裁决信号）                      warn
 *   r4 dup-sentence     同一句话别在多个 surface 里重复（改一处必忘另一处）                                warn
 *   r5 near-duplicate   同源内近似重复句（Jaccard ≥ 阈值；同源包含/完全重复由 r5 报，跨源整句重复归 r4） warn
 *   r6 orphan-reference references/ 下的文件在 SKILL.md 正文里没有一处提到 —— 没有路由行，读者到不了   warn
 *
 *   r5 的豁免（故意的重复，不要"修"）：分角色分发的文案，每个子代理只加载自己的 schema/提示词段，
 *   同一句要求在 explorer/reviewer/worker 各带一份是分发机制的必要代价（例如两处 not_covered 描述只差
 *   search/review 一词）。跨角色的重复用本地配置的 nearDuplicate.rolePrefixes 豁免，缺省为空。
 *
 *   r5 的阈值可调：闸门自己的 local/prompt-check.json 的 nearDuplicate: { enabled, minChars, threshold }，
 *   缺省 { enabled: true, minChars: 30, threshold: 0.85 }。放在闸门自己的文件里，不占 prompt-diet.json
 *   （那份文件的字段由 prompt-diet/index.ts 的 schema 卡死，加外部键会被判 unsupported field，`audited` 除外）。
 *
 * 扫描面：local/extensions/subagent/contract.ts 的导出（字符串常量 + schema 字段）与其
 *         生成提示词文本的纯函数的调用输出（collectPromptFnOutputs：§4a 预检拒因、
 *         §8 回执族）、local/extensions/prompt-diet/prompt-diet.json、
 *         以及 local/ 下的 *.md（skill / 扩展 AGENTS / 根 md）。todo/index.ts 与 ask/ 的 schema 内联在
 *         Type.Object 且模块 import pi，需要 stub 才加载，故列在「未覆盖」里只提示、不扫描。
 *
 * 用法（路径按本文件实际位置写；下面按它放在本仓 skill 目录下为例，换项目时替换）：
 *   node local/skills/prompt-schema-contract/scripts/prompt-check.mjs                    # 全跑，--fail-on none（只看命中）
 *   node local/skills/prompt-schema-contract/scripts/prompt-check.mjs --fail-on error
 *   node local/skills/prompt-schema-contract/scripts/prompt-check.mjs --only r1,r4 --json
 */

import fs from "node:fs";
import path from "node:path";
import { registerHooks } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

/** 从本文件位置上溯找第一个含 local/extensions/subagent/contract.ts 的祖先；找不到就报错，不猜根。 */
function findProjectRoot(start) {
	let dir = start;
	for (let i = 0; i < 8; i++) {
		if (fs.existsSync(path.join(dir, "local", "extensions", "subagent", "contract.ts"))) return dir;
		const up = path.dirname(dir);
		if (up === dir) break;
		dir = up;
	}
	// 找不到不是错：这份脚本会随技能搬到别的仓，那里根本没有 contract.ts。
	// 缺的是「扫描面」，不是「脚本坏了」——返回 null，由调用方输出 0 surfaces 并 exit 0。
	return null;
}
export const ROOT = findProjectRoot(path.dirname(fileURLToPath(import.meta.url)));
/** 没有项目根时，除了手头的 Markdown 什么都收不了；照常退出 0，不吓唬人。 */
export const NO_PROJECT = ROOT === null;

/** 规则表：severity 是「默认该不该拦」。
 * error 只留给机器能确证的事实；需要人裁「作者是不是故意」的，一律 warn（本范例五条规则全是 warn）。 */
export const RULES = {
	r1: { name: "dup-field", severity: "warn", title: "字段描述复述了兄弟字段" },
	r2: { name: "schema-repeat", severity: "warn", title: "结构已表达的要求写进了文案" },
	r3: { name: "countable-number", severity: "warn", title: "文案里出现可数上限" },
	r4: { name: "dup-sentence", severity: "warn", title: "同一句话跨 surface 重复" },
	r5: { name: "near-duplicate", severity: "warn", title: "同源内近似重复句（r4 抓整句，r5 抓近似）" },
	r6: { name: "orphan-reference", severity: "warn", title: "references/ 下的文件在 SKILL.md 可达的正文里没有路由" },
};

/** 未覆盖的扫描面：不是「没时间」，是「加载需要 stub」，留着让读者知道边界在哪。 */
const UNCOVERED = [
	"local/extensions/todo/index.ts 参数（schema 内联在 Type.Object，模块 import pi）",
	"local/extensions/ask/index.ts 参数（同上）",
	"宿主 ACP 工具（codemode / subagent / compress 等，schema 在 pi 包里）",
];

// ---------------------------------------------------------------- 加载 contract.ts

/** pi 在运行期用 jiti 把 typebox 指到自己的副本；脚本里手动指一次，抄 tests/todo.test.mjs。 */
function typeboxEntry() {
	if (process.env.PI_TYPEBOX_ENTRY) return process.env.PI_TYPEBOX_ENTRY;
	const floatBases = [
		process.env.PI_RELEASES,
		ROOT === null ? undefined : path.join(ROOT, "..", "pi-clean", "releases"),
		ROOT === null ? undefined : path.join(ROOT, "releases"),
		path.join(process.env.USERPROFILE ?? "", ".pi", "releases"),
	].filter(Boolean);
	const bases = floatBases;
	const found = [];
	for (const base of bases) {
		if (!fs.existsSync(base)) continue;
		for (const version of fs.readdirSync(base)) {
			const candidate = path.join(base, version, "node_modules", "typebox", "build", "index.mjs");
			if (fs.existsSync(candidate)) found.push(candidate);
		}
	}
	if (found.length === 0) return null;
	found.sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs);
	return found[0];
}

/** 直接 import .ts：Node 22.19 原生擦除类型（相对导入里的 .js 由下面 hook 映射到 .ts）。 */
export async function loadContract() {
	if (ROOT === null) return null;
	const entry = typeboxEntry();
	if (!entry) {
		throw new Error(
			[
				"typebox 未找到，无法加载 contract.ts。",
				"  设置 PI_TYPEBOX_ENTRY 指向 <release>/node_modules/typebox/build/index.mjs 后重跑。",
				`  已尝试：PI_RELEASES、${ROOT === null ? "-" : path.join(ROOT, "..", "pi-clean", "releases")}、${ROOT === null ? "-" : path.join(ROOT, "releases")}、~/.pi/releases`,
			].join("\n"),
		);
	}
	registerHooks({
		resolve(specifier, context, nextResolve) {
			if (specifier === "typebox" || specifier === "typebox/value") {
				const target =
					specifier === "typebox" ? entry : path.join(path.dirname(entry), "value", "index.mjs");
				return { url: pathToFileURL(target).href, shortCircuit: true };
			}
			// TS 源码里按 NodeNext 写的是 ./git.js（运行时映射到 git.ts）；Node 的类型擦除不管这层映射
			if (specifier.startsWith(".") && specifier.endsWith(".js") && context.parentURL) {
				const asTs = fileURLToPath(new URL(specifier.replace(/\.js$/, ".ts"), context.parentURL));
				if (fs.existsSync(asTs)) return { url: pathToFileURL(asTs).href, shortCircuit: true };
			}
			return nextResolve(specifier, context);
		},
	});
	const url = pathToFileURL(path.join(ROOT, "local", "extensions", "subagent", "contract.ts")).href;
	return import(url);
}

// ---------------------------------------------------------------- 采集 surface

/**
 * @typedef {object} Surface
 * @property {string} source   surface 名，如 "contract.ts" / "prompt-diet.json" / "md:skills/prompt-schema/SKILL.md"
 * @property {string} where    该 surface 内的位置，如 "taskBriefSchema.properties.goal" / "compress.content"
 * @property {string} text     被检查的文案（空串表示该处没有文案，只用来占位做兄弟判定）
 * @property {"field"|"prose"} kind
 * @property {string[]} [siblings]  同层兄弟字段名（仅 kind=field）
 * @property {boolean} [required]   结构上是否在 required 里
 * @property {string[]} [enums]     枚举值
 */

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** 把一个 typebox/JSON schema 展开成 Surface 列表；嵌套 properties/items/anyOf 都走一遍。 */
export function collectSchema(source, node, out, at = "") {
	if (!node || typeof node !== "object" || Array.isArray(node)) return out;
	const props = node.properties;
	if (props && typeof props === "object") {
		const names = Object.keys(props);
		const required = new Set(Array.isArray(node.required) ? node.required : []);
		for (const key of names) {
			const child = props[key] ?? {};
			const where = at ? `${at}.properties.${key}` : `properties.${key}`;
			out.push({
				source,
				where,
				kind: "field",
				text: typeof child.description === "string" ? child.description : "",
				siblings: names.filter((n) => n !== key),
				required: required.has(key),
				enums: enumValues(child),
			});
			collectSchema(source, child, out, where);
		}
	}
	if (node.items && typeof node.items === "object") {
		collectSchema(source, node.items, out, at ? `${at}.items` : "items");
	}
	for (const key of ["anyOf", "oneOf", "allOf"]) {
		const list = node[key];
		if (Array.isArray(list)) list.forEach((v, i) => collectSchema(source, v, out, `${at}.${key}[${i}]`));
	}
	return out;
}

function enumValues(node) {
	const own = Array.isArray(node.enum) ? node.enum : [];
	const union = Array.isArray(node.anyOf) ? node.anyOf.map((v) => v?.const).filter((v) => v !== undefined) : [];
	return [...own, ...union].map(String);
}

/** 判断一个导出值是不是 schema 根：有 properties / items / 顶层 type。 */
const isSchema = (v) =>
	v && typeof v === "object" && !Array.isArray(v) && (v.properties || v.items || typeof v.type === "string");

/** contract.ts 的导出 → Surface：字符串常量算 prose（PARAM_*），schema 对象展开成字段。 */
export function collectContractExports(mod) {
	const out = [];
	for (const [name, value] of Object.entries(mod)) {
		if (typeof value === "string") {
			out.push({ source: "contract.ts", where: name, kind: "prose", text: value });
			continue;
		}
		if (isSchema(value)) collectSchema("contract.ts", value, out, name);
	}
	return out;
}

/**
 * 生成提示词文本的纯函数：其输出只在运行期到主会话 / 子代理，不是导出的字符串常量，
 * collectContractExports 抓不到（STOP_REASON_PREFIX 这类字符串导出已被收走）。用固定实参调用、
 * 只收确定性结果；分支选点要盖住各条措辞。给 contract.ts 新增文案函数时，这里加一行。
 * startEntryPath 输出是纯路径（非提示词文本）不入面；其文档注释属代码，闸门不查注释。
 */
export function collectPromptFnOutputs(mod) {
	const out = [];
	const add = (where, text) => out.push({ source: "contract.ts", where, kind: "prose", text: String(text) });
	const fakeRoot = "E:/no-such-repo"; // 必然不存在 → checkBriefPaths 恒走拒收分支
	const sha = ["0123456789abcdef", "abcdef0123456789"];

	// §4a 派发预检拒因：每条措辞分支各一次（default 分支对应 initialized/already）
	add("repoProblem[autoGit=false]", mod.repoProblem({ action: "initialized" }, fakeRoot, false));
	add("repoProblem[denied]", mod.repoProblem({ action: "denied" }, fakeRoot, true));
	add("repoProblem[no-git]", mod.repoProblem({ action: "no-git" }, fakeRoot, true));
	add("repoProblem[failed]", mod.repoProblem({ action: "failed" }, fakeRoot, true));
	add("repoProblem[missing]", mod.repoProblem({ action: "missing" }, fakeRoot, true));
	add("repoProblem[default]", mod.repoProblem({ action: "initialized" }, fakeRoot, true));
	add("checkBriefPaths[missing]", mod.checkBriefPaths({ start: ["no-such-file.ts"] }, fakeRoot));

	// §8 掐停回执 / 迟到答复 / 合并撞车回执：各一次，分支选点盖住全部措辞
	add("stopReason[queued]", mod.stopReason("queued"));
	add("stopReason[running]", mod.stopReason("running"));
	add("timedOutReply[example]", mod.timedOutReply("task-1", 1, "keep the diff scoped?"));
	add("baselineDriftNotice[example]", mod.baselineDriftNotice(sha[0], sha[1]));
	add(
		"upstreamConflicts[fold]", // 4 文件交集，盖住 `+N more` 折叠与复数
		mod.upstreamConflicts(["src/a.ts", "src/b.ts", "src/c.ts", "src/d.ts", "src/e.ts"], ["src/b.ts", "src/c.ts", "src/d.ts", "src/e.ts", "src/f.ts"]).notice,
	);
	add("worktreeClashNotice[singular]", mod.worktreeClashNotice(["src/b.ts", "src/x.ts"], ["src/b.ts"])); // 单文件，盖住单数
	add("overlapNotice[example]", mod.overlapNotice("task-2", [["src/a.ts", "src/a.ts"], ["src", "src/b.ts"]]));
	// seedInheritedNotice / dirtySeedWarning 不入面：它们渲染的是本次派发的实际字节数，扫描得到的是数值（r3「512 bytes」），
	// 那是数据不是文案；措辞由 tests/prompt-contract.test.mjs 直接钉住。

	// §6/§7/§8 旧族（W1 归口进来的文案函数）：同样按调用输出收口，闸门盖住全文件
	add("fallbackPromptSuffix[2,parent-model]", mod.fallbackPromptSuffix(2, 7, "parent-model"));
	add("reviveBaselineNotice[example]", mod.reviveBaselineNotice(sha[0], sha[1]));
	add("composeAskingInjection[example]", mod.composeAskingInjection("task-1", "worker", "3m 12s", "keep the diff scoped?"));
	add("crashStreakRedispatchText[2]", mod.crashStreakRedispatchText(2));
	add("reviveStillActiveText[running]", mod.reviveStillActiveText("running"));
	add("resumeNote[interrupted-by-caller]", mod.resumeNote({ taskId: "task-1", reason: "interrupted by the caller" }));
	add("resumeNote[interrupted]", mod.resumeNote({ taskId: "task-1", reason: "interrupted" }));
	add("resumeNote[crash-streak]", mod.resumeNote({ taskId: "task-1", reason: "crashed", crashStreak: 2 }));
	return out;
}

/** prompt-diet.json：snippet / guideline / description 是 prose，参数描述按 tool 分组算兄弟。 */
export function collectPromptDiet(json) {
	const out = [];
	const source = "prompt-diet.json";
	for (const [tool, text] of Object.entries(json.toolSnippets ?? {})) {
		out.push({ source, where: `toolSnippets.${tool}`, kind: "prose", text: String(text) });
	}
	for (const [tool, text] of Object.entries(json.toolDescriptions ?? {})) {
		out.push({ source, where: `toolDescriptions.${tool}`, kind: "prose", text: String(text) });
	}
	for (const [tool, list] of Object.entries(json.toolGuidelines ?? {})) {
		(Array.isArray(list) ? list : []).forEach((text, i) => {
			out.push({ source, where: `toolGuidelines.${tool}[${i}]`, kind: "prose", text: String(text) });
		});
	}
	const params = json.toolParameterDescriptions ?? {};
	const byTool = new Map();
	for (const key of Object.keys(params)) {
		const tool = key.split(".")[0];
		if (!byTool.has(tool)) byTool.set(tool, []);
		byTool.get(tool).push(key.split(".").slice(1).join("."));
	}
	for (const [key, text] of Object.entries(params)) {
		const tool = key.split(".")[0];
		const leaf = key.split(".").slice(1).join(".");
		if (typeof text !== "string") continue;
		out.push({
			source,
			where: key,
			kind: "field",
			text,
			siblings: (byTool.get(tool) ?? []).filter((n) => n !== leaf),
		});
	}
	return out;
}

/** 只扫「入口文案」：SKILL.md、AGENTS.md、agents/*.md、local 根下的 md。references/ 是资料库，不是提示词面。 */
const isEntryMd = (rel) => {
	const base = rel.split("/").pop() ?? "";
	if (base === "SKILL.md" || base === "AGENTS.md") return true;
	if (/^agents\/[^/]+\.md$/.test(rel)) return true;
	return rel.split("/").length === 1; // local/*.md
};

/** 入口 md 当 prose；references/ 等附件不进扫描面（那里面的数字是资料，不是预算）。 */
export function collectMarkdown(dir = ROOT === null ? process.cwd() : path.join(ROOT, "local")) {
	const out = [];
	const walk = (current) => {
		for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
			// `skills-inbox/` 是从技能扫描范围移出的第三方 payload（Pi 不加载）：
			// 它的文案既不在预算里，也不该把跨技能重复算进本仓库的 findings。
			if (entry.name === "node_modules" || entry.name === "skills-inbox" || entry.name.startsWith(".")) continue;
			const full = path.join(current, entry.name);
			if (entry.isDirectory()) {
				walk(full);
			} else if (entry.name.endsWith(".md")) {
				const rel = path.relative(dir, full).replace(/\\/g, "/");
				if (!isEntryMd(rel)) continue;
				out.push({ source: `md:${rel}`, where: "全文", kind: "prose", text: fs.readFileSync(full, "utf8") });
			}
		}
	};
	walk(dir);
	return out;
}

/** r6：references/ 下的文件在 SKILL.md 可达的正文里没有被点名 —— 没有路由行，读者到不了。
 * 路由可以是链：SKILL.md 点 procedure.md，procedure.md 再点 examples.md，读者照样到得了，
 * 所以从 SKILL.md 起沿「被点名」逐层展开，最终没被任何可达文件点到的才算孤儿。
 * 只认「文件名出现」这一件事：该不该提（有些文件故意留作内部资料）要人判，所以 warn。
 * references 不在 isEntryMd 的扫描面里，所以按 skill 目录配对、直接从文件系统取，不从 surfaces 推。 */
export function orphanReference(root = ROOT) {
	if (root === null) return [];
	const findings = [];
	const skillsDir = path.join(root, "local", "skills");
	if (!fs.existsSync(skillsDir)) return findings;
	for (const entry of fs.readdirSync(skillsDir, { withFileTypes: true })) {
		if (!entry.isDirectory() || entry.name.startsWith(".")) continue;
		const skillMd = path.join(skillsDir, entry.name, "SKILL.md");
		const refDir = path.join(skillsDir, entry.name, "references");
		if (!fs.existsSync(skillMd) || !fs.existsSync(refDir)) continue;
		const files = [];
		const walkRefs = (dir) => {
			for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
				if (item.name.startsWith(".")) continue;
				const full = path.join(dir, item.name);
				if (item.isDirectory()) walkRefs(full);
				else if (item.isFile() && item.name.endsWith(".md")) files.push(full);
			}
		};
		walkRefs(refDir);
		const reachable = new Set();
		let frontier = [fs.readFileSync(skillMd, "utf8")];
		while (frontier.length > 0) {
			const next = [];
			for (const text of frontier) {
				for (const full of files) {
					if (reachable.has(full) || !text.includes(path.basename(full))) continue;
					reachable.add(full);
					next.push(fs.readFileSync(full, "utf8"));
				}
			}
			frontier = next;
		}
		for (const full of files) {
			if (reachable.has(full)) continue;
			const where = `references/${path.relative(refDir, full).replace(/\\/g, "/")}`;
			findings.push({
				rule: "r6",
				severity: RULES.r6.severity,
				source: `md:skills/${entry.name}/SKILL.md`,
				where,
				message: `orphan-reference: md:skills/${entry.name}/SKILL.md 的可达正文没有提到 ${where} —— 没有路由行，读者到不了这个文件`,
			});
		}
	}
	return findings;
}

// ---------------------------------------------------------------- 规则（纯函数）

/** 指针式提法是允许的：「见 `cwd`」「`paths` 的描述」这类是在指路，不是在复述。
 * 划界/路由句也算正当指针：「缺口放进 `not_covered`」「不是 `caveats` 那种疑问」——两个字段结构完全一样时，
 * 单靠 schema 分不开，这句是唯一的分界线，删掉反而让人猜。所以认 in/into/that is/而非 这类标记。 */
const POINTER_BEFORE = /(?:\bsee\b|\b(?:in|into)\b|that is|i\.e\.|同上|见|同|即|也就是|而非|不是|\boverrides?\b|\bsame as\b|\buse\b)\s*[`"']?$/i;
const POINTER_AFTER = /^[`"']?\s*(?:的(?:描述|值|格式|含义)|description|field\b)/i;

/** r1：字段描述里用反引号点名了兄弟字段，且不是指路。
 * 只认反引号：裸词（`paths` 这个英文词、`tests` 这个复数）在句子里常是另一个含义，认它全是假阳。
 * 自己名字提自己不算（那是身份，不是复述），所以只遍历 siblings（已排除自身）。 */
export function dupField(surface) {
	if (surface.kind !== "field" || !surface.text || !surface.siblings?.length) return [];
	const findings = [];
	for (const sibling of surface.siblings) {
		const pattern = new RegExp("`" + escapeRe(sibling) + "`", "gi");
		let m;
		while ((m = pattern.exec(surface.text)) !== null) {
			const start = m.index + 1;
			const before = surface.text.slice(Math.max(0, start - 20), start);
			const after = surface.text.slice(start + sibling.length, start + sibling.length + 16);
			if (POINTER_BEFORE.test(before.replace(/`$/, "")) || POINTER_AFTER.test(after.replace(/^`/, ""))) continue;
			findings.push({
				rule: "r1",
				severity: RULES.r1.severity,
				source: surface.source,
				where: surface.where,
				message: `描述里点到了兄弟字段 \`${sibling}\`：换成含义（谁能改、何时变），或写成 「见 ${sibling}」/「放进 ${sibling}」`,
			});
			break;
		}
	}
	return findings;
}

const OPTIONAL_WORDS = /\boptional\b|可选|不是必填|可以不填/i;
const REQUIRED_WORDS = /\brequired\b|必填|必须提供/i;

/** r2：结构（required / 不在 required）已经说明了必填性，文案再讲一遍就是第二份真源。 */
export function schemaRepeat(surface) {
	if (surface.kind !== "field" || !surface.text) return [];
	const text = surface.text;
	if (surface.required === false && OPTIONAL_WORDS.test(text)) {
		// 结构是 Type.Optional + 不在 required 里：说明只有一个真源，文案可以删掉这句
		return [
			{
				rule: "r2",
				severity: RULES.r2.severity,
				source: surface.source,
				where: surface.where,
				message: "结构已把它排除在 required 之外，文案再写 optional 就是第二份真源：删掉这句",
			},
		];
	}
	if (surface.required === true && REQUIRED_WORDS.test(text)) {
		return [
			{
				rule: "r2",
				severity: RULES.r2.severity,
				source: surface.source,
				where: surface.where,
				message: "required 已由结构表达，文案里的「必填」可以省",
			},
		];
	}
	return [];
}

const COUNTABLE =
	/(?<![\dA-Za-z])(\d+)\s*(characters?|chars?|lines?|tokens?|words?|bytes?|字节|个?字|字符)/gi;
const LIMIT_CUE =
	/(?:at most|maximum|max\.?|up to|no more than|under|below|within|不超过|最多|至多|上限|留在|控制在|少于|小于)\s*$/i;

/** r3：可数上限写进文案会过期（数字改了注释不跟着改），该换成裁决信号。 */
export function countableNumber(surface) {
	if (!surface.text) return [];
	const findings = [];
	COUNTABLE.lastIndex = 0;
	let m;
	while ((m = COUNTABLE.exec(surface.text)) !== null) {
		const numeric = m[1];
		const unit = m[2];
		const before = surface.text.slice(Math.max(0, m.index - 20), m.index);
		// 字符/字节这种天然是预算的，一律提；其它单位要有限定语（最多/at most）才算上限
		const budget = /^(characters?|chars?|字|字符|bytes?|字节)$/i.test(unit);
		if (!budget && !LIMIT_CUE.test(before)) continue;
		findings.push({
			rule: "r3",
			severity: RULES.r3.severity,
			source: surface.source,
			where: surface.where,
			message: `「${numeric} ${unit}」是可数上限：换成裁决信号（如「曲解检查：算不算成功」），数字不进文案`,
		});
		break;
	}
	return findings;
}

const stripCode = (text) => text.replace(/```[\s\S]*?```/g, " ").replace(/`[^`\n]*`/g, " ");

const splitSentences = (text) =>
	stripCode(text)
		.replace(/[ \t]+/g, " ")
		.split(/(?<=[.!?。])\s+|\n{2,}/)
		.map((s) => s.trim())
		.filter(Boolean);

const normalizeSentence = (s) =>
	s
		.replace(/[`*_#>]/g, "")
		.replace(/[.!?。；;]+$/g, "")
		.replace(/\s+/g, " ")
		.trim()
		.toLowerCase();

/** r4：同一句话出现在两个以上 surface —— 改一处必忘另一处。 */
export function dupSentence(surfaces) {
	const seen = new Map();
	for (const surface of surfaces) {
		for (const raw of splitSentences(surface.text ?? "")) {
			const key = normalizeSentence(raw);
			if (key.length < 16) continue;
			if (!seen.has(key)) seen.set(key, { text: raw.trim(), at: [] });
			const entry = seen.get(key);
			if (!entry.at.some((a) => a.source === surface.source)) {
				entry.at.push({ source: surface.source, where: surface.where });
			}
		}
	}
	const findings = [];
	for (const { text, at } of seen.values()) {
		const sources = new Set(at.map((a) => a.source));
		if (sources.size < 2) continue;
		findings.push({
			rule: "r4",
			severity: RULES.r4.severity,
			source: [...sources].join(" + "),
			where: at.map((a) => `${a.source}#${a.where}`).join(" | "),
			message: `这句话在 ${sources.size} 处重复：${text.length > 72 ? `${text.slice(0, 72)}…` : text}`,
		});
	}
	return findings;
}

/** r5 的缺省配置：local/prompt-check.json 的 nearDuplicate 键缺省/坏值时回落到这里。 */
export const NEAR_DUP_DEFAULTS = { enabled: true, minChars: 30, threshold: 0.85, rolePrefixes: [] };

/** 闸门自己的配置：local/prompt-check.json（可选）。缺文件或坏 JSON 都回落到 NEAR_DUP_DEFAULTS，不阻断扫描。 */
export function readGateConfig(root = ROOT) {
	if (root === null) return { enabled: true, minChars: 30, threshold: 0.85 };
	const file = path.join(root, "local", "prompt-check.json");
	if (!fs.existsSync(file)) return {};
	try {
		return JSON.parse(fs.readFileSync(file, "utf8"));
	} catch (error) {
		console.error(`prompt-check: 读不动 ${file}（${error.message}），r5 用默认阈值`);
		return {};
	}
}

/** 字母/数字串当一个 token（CJK 连写算一个 token：改写整句时中文近重基本报不到，闸门以英文文案为主，已知边界）。 */
const tokenize = (s) => s.match(/[\p{L}\p{N}]+/gu) ?? [];

/** token shingle 包（1-shingle，即词袋）：2-gram 的话单词改写要 ~30 词才够 0.85，太严拓不到复述；
 * 词袋对「同词序打乱、个别词替换」的近似副本正好是 1.0 / 0.89 这种高值。 */
const shinglesOf = (s) => new Set(tokenize(s));

const jaccard = (a, b) => {
	if (a.size === 0 || b.size === 0) return 0;
	let inter = 0;
	for (const x of a) if (b.has(x)) inter += 1;
	return inter / (a.size + b.size - inter);
};

const shortText = (t) => (t.length > 60 ? `${t.slice(0, 60)}…` : t);

/** r5：同源内（同一 surface source）的近似重复句。句子先归一化（normalizeSentence：去 markdown 符号 / 小写 / 压空白），
 * 归一化后长度 ≥ minChars 才入列；两条不同句子间做 token shingle Jaccard，≥ threshold 报 warn。
 * 整句完全包含（短句整句嵌在长句里，含完全相等）也在这里报：r4 只跨 source，同源包含没有别的规则覆盖。 */
export function nearDuplicate(surfaces, config = {}) {
	const cfg = { ...NEAR_DUP_DEFAULTS, ...(config ?? {}) };
	if (cfg.enabled === false) return [];
	const minChars = Number.isFinite(Number(cfg.minChars)) && Number(cfg.minChars) > 0 ? Number(cfg.minChars) : NEAR_DUP_DEFAULTS.minChars;
	const threshold = Number.isFinite(Number(cfg.threshold)) && Number(cfg.threshold) > 0 ? Number(cfg.threshold) : NEAR_DUP_DEFAULTS.threshold;
	const rolePrefixes = Array.isArray(cfg.rolePrefixes) ? cfg.rolePrefixes.map(String) : [];
	const roleOf = (where) => rolePrefixes.find((p) => {
		if (!where.startsWith(p)) return false;
		const next = where[p.length];
		return next === undefined || next === "." || next === "[" || /[A-Z]/.test(next);
	});

	// 按 source 分组：归一化去重成句子条目（同键合并不是 pair，只累积 where），预建 shingle 包
	const bySource = new Map();
	for (const surface of surfaces) {
		for (const raw of splitSentences(surface.text ?? "")) {
			const key = normalizeSentence(raw);
			if (key.length < minChars) continue;
			const group = bySource.get(surface.source) ?? new Map();
			const entry = group.get(key);
			if (entry) {
				entry.where.push(surface.where);
				entry.repeated = true;
			} else {
				group.set(key, { key, text: raw.trim(), where: [surface.where], bag: shinglesOf(key), repeated: false });
				bySource.set(surface.source, group);
			}
		}
	}

	const findings = [];
	for (const [source, group] of bySource) {
		const entries = [...group.values()];
		for (const entry of entries) {
			if (!entry.repeated) continue;
			const roles = new Set(entry.where.map(roleOf).filter(Boolean));
			if (roles.size > 1) continue; // 分角色分发：每个子代理各带一份，不是重复
			const where = entry.where.join(" | ");
			findings.push({
				rule: "r5",
				severity: RULES.r5.severity,
				source,
				where,
				message: "near-duplicate 1.00: " + source + "#" + where + " 完全重复（“" + shortText(entry.text) + "”）",
			});
		}
		for (let i = 0; i < entries.length; i += 1) {
			for (let j = i + 1; j < entries.length; j += 1) {
				const a = entries[i], b = entries[j];
				const ra = roleOf(a.where[0]);
				const rb = roleOf(b.where[0]);
				if (ra && rb && ra !== rb) continue;
				const contained = a.key.includes(b.key) || b.key.includes(a.key);
				const sim = jaccard(a.bag, b.bag);
				if (!contained && sim < threshold) continue;
				const relation = contained ? "（包含关系）" : "";
				const wa = a.where.join(" | ");
				const wb = b.where.join(" | ");
				findings.push({
					rule: "r5",
					severity: RULES.r5.severity,
					source,
					where: `${wa} ≈ ${wb}`,
					message: `near-duplicate ${sim.toFixed(2)}: ${source}#${wa} ≈ ${source}#${wb}（“${shortText(a.text)}” ≈ “${shortText(b.text)}”）${relation}`,
				});
			}
		}
	}
	return findings;
}

/** 全量跑一遍：给 surfaces，返回按规则排好的 findings。config.nearDuplicate 从 local/prompt-check.json 读。 */
export function runRules(surfaces, rules = Object.keys(RULES), config = {}) {
	const findings = [];
	if (rules.includes("r1")) findings.push(...surfaces.flatMap(dupField));
	if (rules.includes("r2")) findings.push(...surfaces.flatMap(schemaRepeat));
	if (rules.includes("r3")) findings.push(...surfaces.flatMap(countableNumber));
	if (rules.includes("r4")) findings.push(...dupSentence(surfaces));
	if (rules.includes("r5")) findings.push(...nearDuplicate(surfaces, config.nearDuplicate));
	if (rules.includes("r6")) findings.push(...orphanReference());
	return findings;
}

// ---------------------------------------------------------------- CLI

/** 把 md:<path> 聚成一块，标题行只报「哪几类面 + 各多少」，不然 40 个 skill 刷屏。 */
export function describeSources(sources) {
	const md = Object.entries(sources).filter(([s]) => s.startsWith("md:"));
	const rest = Object.entries(sources)
		.filter(([s]) => !s.startsWith("md:"))
		.sort((a, b) => b[1] - a[1]);
	const parts = rest.map(([s, n]) => `${s} ${n}`);
	if (md.length > 0) parts.push(`md ${md.reduce((sum, [, n]) => sum + n, 0)}`);
	return parts.join(" · ");
}

function parseArgs(argv) {
	const opts = { json: false, only: null, failOn: "none" };
	for (let i = 0; i < argv.length; i++) {
		const arg = argv[i];
		const [flag, inline] = arg.includes("=") ? [arg.slice(0, arg.indexOf("=")), arg.slice(arg.indexOf("=") + 1)] : [arg, null];
		const next = () => inline ?? argv[++i];
		if (flag === "--json") opts.json = true;
		else if (flag === "--only") opts.only = String(next()).split(",").map((s) => s.trim()).filter(Boolean);
		else if (flag === "--fail-on") opts.failOn = String(next());
		else if (flag === "--help" || flag === "-h") opts.help = true;
		else throw new Error(`不认识的参数：${arg}`);
	}
	if (!["error", "warn", "none"].includes(opts.failOn)) throw new Error(`--fail-on 只认 error|warn|none，收到 ${opts.failOn}`);
	for (const r of opts.only ?? []) if (!RULES[r]) throw new Error(`--only 只认 ${Object.keys(RULES).join(",")}，收到 ${r}`);
	return opts;
}

export async function main(argv = process.argv.slice(2)) {
	const opts = parseArgs(argv);
	if (opts.help) {
		console.log("用法：node scripts/prompt-check.mjs [--json] [--only r1,r2] [--fail-on error|warn|none]");
		return 0;
	}

	const surfaces = [];
	const sources = {};
	const add = (list) => {
		for (const surface of list) {
			surfaces.push(surface);
			sources[surface.source] = (sources[surface.source] ?? 0) + 1;
		}
	};

	const mod = NO_PROJECT ? null : await loadContract();
	if (mod !== null) {
		add(collectContractExports(mod));
		add(collectPromptFnOutputs(mod));
	}
	if (ROOT !== null) {
		// 生效中的配置：仓库本地覆盖 > 用户自己的 > 随包示例（三级都可能不存在 → 空对象，不加 surface）。
		const dietDir = path.join(ROOT, "local", "extensions", "prompt-diet");
		const dietPath = ["prompt-diet.local.json", "prompt-diet.json", "prompt-diet.example.json"]
			.map((name) => path.join(dietDir, name))
			.find((file) => fs.existsSync(file));
		const diet = dietPath === undefined ? {} : JSON.parse(fs.readFileSync(dietPath, "utf8"));
		add(collectPromptDiet(diet));
	}
	// Markdown 始终能扫：本目录下的 SKILL.md 就是这份脚本自己的宿主。
	add(collectMarkdown(ROOT === null ? path.dirname(path.dirname(fileURLToPath(import.meta.url))) : path.join(ROOT, "local")));

	const rules = opts.only ?? Object.keys(RULES);
	const findings = runRules(surfaces, rules, { nearDuplicate: readGateConfig().nearDuplicate });
	const counts = { error: 0, warn: 0 };
	for (const f of findings) counts[f.severity] = (counts[f.severity] ?? 0) + 1;

	// 文本模式第一行是扫描面 + 未覆盖：标题行能让人一眼看出这次查了什么、没查什么；--json 时同一份数据在 surfaces 里
	const surfaceLine = `prompt-check: ${surfaces.length} surfaces（${describeSources(sources)}）`;

	if (opts.json) {
		console.log(
			JSON.stringify(
				{
					surfaces: { total: surfaces.length, bySource: sources, uncovered: UNCOVERED },
					rules,
					counts,
					findings,
				},
				null,
				2,
			),
		);
	} else {
		console.log(surfaceLine);
		if (!NO_PROJECT) console.log(`未覆盖：${UNCOVERED.join("；")}`);
		console.log("");
		for (const f of findings) {
			console.log(`${f.rule} ${f.severity.padEnd(5)} ${f.source}#${f.where}`);
			console.log(`   ${f.message}`);
		}
		if (findings.length === 0) console.log("（无命中）");
		console.log("");
		console.log(`${findings.length} findings（${counts.error ?? 0} error, ${counts.warn ?? 0} warn）· --fail-on ${opts.failOn}`);
	}

	const fail = opts.failOn === "error" ? (counts.error ?? 0) > 0 : opts.failOn === "warn" ? findings.length > 0 : false;
	return fail ? 1 : 0;
}

const invokedDirectly =
	process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1]);
if (invokedDirectly) {
	main().then(
		(code) => {
			process.exitCode = code;
		},
		(error) => {
			console.error(`prompt-check 失败：${error instanceof Error ? error.message : String(error)}`);
			process.exitCode = 2;
		},
	);
}

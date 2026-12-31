/**
 * 组装结果的读取、描述与裁剪。
 *
 * 关键事实（决定了为什么这么做）：
 *   - `system-prompt/assemble` 是 waterfall，监听器拿到 (assembly, context, next)，
 *     `await next()` 之后拿到的就是**最终**要发出去的文本；在这里删段/改段有效。
 *   - `context.agent` 就是这个请求所属的会话（agent.id 即 SessionId），
 *     所以同一份装配结果可以按会话记下来，左栏页面据此显示「这个会话实际会发什么」。
 *   - 工具定义在 `assembled.tools` 里，可以照 dsh-remote 的写法一并过滤；
 *     另外宿主侧还会用 `tools.restrict` 做兜底（见 index.js）。
 */
import { estimateTokens, previewOf } from "./tokens.js";

/** 段落归组：界面上的「系统内容 / 技能 / 注入 / 工具说明」。 */
export function groupOfSection(name) {
  const value = String(name ?? "").toLowerCase();
  if (/skill|capabilit/.test(value)) return "skills";
  if (/tool|mcp|toolbox/.test(value)) return "tools";
  if (/memor|hindsight|inject|context|recall|knowledge/.test(value)) return "inject";
  return "system";
}

export function groupOfContext(name) {
  const value = String(name ?? "").toLowerCase();
  if (/memor|hindsight|recall|knowledge/.test(value)) return "inject";
  return "contexts";
}

/**
 * DSH 0.4.1-alpha.1 起，Web/Desktop 默认是 Agent Mode（PTC）：
 * 模型直接能调用的工具只有 `run_code`，其它工具（bash / read / …）不再是独立的
 * tool schema，而是作为 SDK 绑定写进系统提示的 `tools:sdk` 段，形如：
 *
 *   Available `run_code` tool `bash`:
 *   ...
 *
 * 这一段把「工具说明 + 工具定义」打包成一段文本，逐项开关与统计就无从下手。
 * 解析成「序言 + 逐条工具」之后，界面与投影照旧按工具列表工作；只改快照的展示
 * 形态，不改变真正发出去的文本。
 */
const PTC_TOOL_HEAD = /^Available `run_code` tool `([^`\r\n]+)`:/gm;

export function parsePtcToolDeclarations(text) {
  const source = typeof text === "string" ? text : "";
  const heads = [...source.matchAll(PTC_TOOL_HEAD)];
  if (heads.length === 0) return { preamble: source, tools: [] };
  const preamble = source.slice(0, heads[0].index ?? 0);
  const tools = [];
  for (let i = 0; i < heads.length; i += 1) {
    const match = heads[i];
    const start = match.index ?? 0;
    const end = i + 1 < heads.length ? heads[i + 1].index ?? source.length : source.length;
    const block = source.slice(start, end);
    const name = String(match[1] ?? "").trim();
    if (!name) continue;
    const body = block.slice(match[0].length).trim();
    const tool = {
      name,
      description: previewOf(body, 160),
      tokens: estimateTokens(block),
      group: "tools",
      source: "ptcSdk",
    };
    // 原文块只用于裁剪时重建 tools:sdk 段，不跟着接口返回（非枚举）。
    Object.defineProperty(tool, "block", { value: block, enumerable: false });
    tools.push(tool);
  }
  return { preamble, tools };
}

export const GROUP_LABELS = {
  system: "系统内容",
  skills: "技能",
  tools: "工具",
  inject: "注入",
  contexts: "运行时注入",
  conversation: "会话上下文",
};

/**
 * 工具定义的 token 体量：名字 + 描述 + 参数 schema 一起算，这才是真正发出去的东西。
 *
 * 与宿主 `estimateToolsTokens(header)` 同形：`ceil(JSON.stringify(tool).length / 4)`。
 * 不给每项加 BLOCK_OVERHEAD——逐项 +4 会比整包估价高 1.7%，而逐项不加只差 0.03%。
 */
export function toolTokens(tool) {
  return estimateTokens(
    JSON.stringify({
      name: tool?.name ?? "",
      description: tool?.description ?? "",
      parameters: tool?.parameters ?? {},
    }),
  );
}

/** 一整张工具表的体量：与宿主 `estimateToolsTokens` 完全同形（整包 JSON / 4 + 4）。 */
export function toolsTokens(tools) {
  const list = Array.isArray(tools) ? tools : [];
  if (list.length === 0) return 0;
  try {
    return Math.ceil(JSON.stringify(list).length / 4) + 4;
  } catch {
    return list.reduce((sum, tool) => sum + toolTokens(tool), 0);
  }
}

/** 把一次装配结果整理成界面数据结构（不裁剪，保留原文供编辑）。 */
export function describeAssembly(assembled) {
  const sections = (assembled?.sections ?? []).map((section) => {
    const text = typeof section.text === "string" ? section.text : "";
    return {
      name: String(section.name ?? ""),
      text,
      tokens: estimateTokens(text),
      preview: previewOf(text),
      group: groupOfSection(section.name),
    };
  });

  const contexts = (assembled?.contexts ?? []).map((context) => {
    const text = typeof context.text === "string" ? context.text : "";
    return {
      name: String(context.name ?? ""),
      text,
      tokens: estimateTokens(text),
      preview: previewOf(text),
      group: groupOfContext(context.name),
    };
  });

  const tools = (assembled?.tools ?? []).map((tool) => ({
    name: String(tool?.name ?? ""),
    description: String(tool?.description ?? ""),
    // 宿主既然给了 tokens 就用它：只按 schema 重算会漏掉工具说明里的长文本。
    tokens: Number(tool?.tokens) > 0 ? Number(tool.tokens) : toolTokens(tool),
    group: "tools",
  }));

  // PTC 模式：把 tools:sdk 段拆成「序言段 + 逐条工具」，总数基本不变。
  let ptcTools = 0;
  const sdkIndex = sections.findIndex((section) => section.name === "tools:sdk");
  if (sdkIndex >= 0) {
    const parsed = parsePtcToolDeclarations(sections[sdkIndex].text);
    if (parsed.tools.length > 0) {
      ptcTools = parsed.tools.length;
      sections[sdkIndex] = {
        ...sections[sdkIndex],
        text: parsed.preamble,
        tokens: estimateTokens(parsed.preamble),
        preview: previewOf(parsed.preamble),
      };
      const seen = new Set(tools.map((tool) => tool.name));
      for (const tool of parsed.tools) {
        if (seen.has(tool.name)) continue;
        seen.add(tool.name);
        tools.push(tool);
      }
    }
  }

  const total =
    sections.reduce((sum, item) => sum + item.tokens, 0) +
    contexts.reduce((sum, item) => sum + item.tokens, 0) +
    tools.reduce((sum, item) => sum + item.tokens, 0);

  return { at: Date.now(), sections, contexts, tools, total, ptcTools };
}

/**
 * 按规则表裁剪一份装配结果。
 * 返回新的对象（不原地改），并带回被摘掉的模块名，方便界面/日志核对。
 */
export function applyRules(assembled, rules) {
  const sectionRules = rules?.sections ?? {};
  const contextRules = rules?.contexts ?? {};
  const toolRules = rules?.tools ?? {};

  const removed = { sections: [], contexts: [], tools: [] };
  const edited = { sections: [], contexts: [] };

  const sections = [];
  for (const section of assembled?.sections ?? []) {
    const rule = sectionRules[section.name];
    if (rule?.enabled === false) {
      removed.sections.push(section.name);
      continue;
    }
    if (typeof rule?.text === "string") {
      edited.sections.push(section.name);
      sections.push({ ...section, text: rule.text });
      continue;
    }
    // PTC（0.4.1-alpha.1 默认）：逐项工具不在 assembled.tools 里，而是写在
    // tools:sdk 段的 `Available \`run_code\` tool \`name\`:` 块里。
    // 这里按工具规则把块摘掉，否则按钮动了、真正发出去的文本没动。
    if (section.name === "tools:sdk" && typeof section.text === "string") {
      const parsed = parsePtcToolDeclarations(section.text);
      if (parsed.tools.length > 0) {
        const kept = [];
        let dropped = false;
        for (const tool of parsed.tools) {
          if (toolRules[tool.name]?.enabled === false) {
            removed.tools.push(tool.name);
            dropped = true;
          } else {
            kept.push(tool);
          }
        }
        if (dropped) {
          const text = parsed.preamble + kept.map((tool) => tool.block).join("");
          sections.push({ ...section, text });
          continue;
        }
      }
    }
    sections.push(section);
  }

  const contexts = [];
  for (const context of assembled?.contexts ?? []) {
    const rule = contextRules[context.name];
    if (rule?.enabled === false) {
      removed.contexts.push(context.name);
      continue;
    }
    if (typeof rule?.text === "string") {
      edited.contexts.push(context.name);
      contexts.push({ ...context, text: rule.text });
      continue;
    }
    contexts.push(context);
  }

  const tools = [];
  for (const tool of assembled?.tools ?? []) {
    const rule = toolRules[tool?.name];
    if (rule?.enabled === false) {
      removed.tools.push(tool.name);
      continue;
    }
    tools.push(tool);
  }

  return { assembly: { ...assembled, sections, contexts, tools }, removed, edited };
}

/** 规则表是否「什么都没改」——是的话直接把原样返回，省掉一次重建。 */
export function rulesAreNoop(rules) {
  for (const kind of ["sections", "contexts", "tools"]) {
    if (Object.keys(rules?.[kind] ?? {}).length > 0) return false;
  }
  return true;
}

/**
 * 最近几次装配的快照：会话 -> 数据结构。
 * 只留最新的一份，按时间淘汰，避免长期占内存。
 */
export class SnapshotMemory {
  constructor(limit = 24) {
    this.limit = limit;
    this.byAgent = new Map();
    this.global = null;
  }

  remember(agentId, described) {
    const entry = { ...described, agentId: agentId ?? null };
    if (!agentId) {
      this.global = entry;
      return entry;
    }
    this.byAgent.delete(agentId);
    this.byAgent.set(agentId, entry);
    while (this.byAgent.size > this.limit) {
      const oldest = this.byAgent.keys().next().value;
      if (oldest === undefined) break;
      this.byAgent.delete(oldest);
    }
    return entry;
  }

  get(agentId) {
    if (!agentId) return null;
    return this.byAgent.get(agentId) ?? null;
  }

  latest() {
    let winner = this.global;
    for (const entry of this.byAgent.values()) {
      if (!winner || entry.at > winner.at) winner = entry;
    }
    return winner;
  }

  sessions() {
    return [...this.byAgent.values()]
      .sort((a, b) => b.at - a.at)
      .map((entry) => ({ id: entry.agentId, at: entry.at, total: entry.total }));
  }
}

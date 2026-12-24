/**
 * DSH 0.2.2 / 0.3.0 工具注册表契约兼容层。
 *
 * 0.2.2：`tools.schemas(scope?, toolSet?)` 返回工具定义数组；`tools.view(agent)` 可查
 *        restrictable / visible 集合。
 * 0.3.0：移除 `schemas()` / `definitions()` / `view()` / `resolve()` /
 *        `executable()` / `selectExecutor()` / `setExecutor()`；改由 `getAll(scope?)`
 *        列出 root 条目（PTC root 下只返回 `run_code`，未挂 root 抛
 *        ToolRegistryUnavailableError、冲突抛 ToolCompositionError）；编译产物里还有
 *        运行时方法 `names(scope)` → `{restrictable, known}`，但 TS private，只作尽力而为。
 *        `system-prompt/assemble` 的 context 传 `toolStep`（`{agent, declarations}`），
 *        不再传 `toolSet`。
 *
 * 这里只放纯逻辑（不依赖 Cordis ctx），方便单测直接覆盖三种形态。
 */

/** `run_code` 是 Code Mode 的保留传输名，两个版本的 `tools.restrict()` 都禁止点名它。 */
export const RESERVED_TOOL_NAMES = ["run_code"];

/** 是否保留名（restrict 不允许出现在 allow/deny 里）。 */
export function isReservedToolName(name) {
  return RESERVED_TOOL_NAMES.includes(String(name ?? ""));
}

/** 宿主工具注册表契约形态：legacy(0.2.2) / modern(0.3.0) / unknown。 */
export function toolsContract(service) {
  if (!service) return "unknown";
  if (typeof service.schemas === "function") return "legacy";
  if (typeof service.getAll === "function" || typeof service.names === "function") return "modern";
  return "unknown";
}

/** 0.3.0 注册表自身的「root 未挂 / 组合冲突」错误：只是没就绪，不该报成读取失败。 */
export function isRegistryUnavailable(err) {
  const name = String(err?.name ?? err?.constructor?.name ?? "");
  return name === "ToolRegistryUnavailableError" || name === "ToolCompositionError";
}

/**
 * 0.2.2 路径：`schemas(scope?, toolSet?)`。
 * 没有该方法、或调用抛错时返回 null，由调用方退回其它来源。
 */
export function schemasOf(service, scope, toolSet) {
  if (typeof service?.schemas !== "function") return null;
  try {
    const list = toolSet === undefined ? service.schemas(scope) : service.schemas(scope, toolSet);
    return Array.isArray(list) ? list : null;
  } catch {
    return null;
  }
}

/**
 * 0.3.0 路径：`getAll(scope?)`（只列 root 条目）。
 * 未挂 root / 组合冲突 / 没有该方法时返回 null。
 */
export function getAllOf(service, scope) {
  if (typeof service?.getAll !== "function") return null;
  try {
    const list = scope === undefined ? service.getAll() : service.getAll(scope);
    return Array.isArray(list) ? list : null;
  } catch {
    return null;
  }
}

/** 0.3.0 的 ToolStep（`system-prompt/assemble` context.toolStep）→ declarations 数组。 */
export function declarationsOf(value) {
  if (value && Array.isArray(value.declarations)) return value.declarations;
  return null;
}

/** 值是否是 0.3.0 的 ToolStep（`{agent, declarations}`）。 */
export function isToolStep(value) {
  return Boolean(value && Array.isArray(value.declarations));
}

/**
 * 全局工具目录：0.2.2 走 `schemas()`，0.3.0 走 `getAll()`。
 * 同时返回错误，供调用方区分「注册表未就绪」与真正的读取失败。
 * @returns {{tools: object[] | null, source: string | null, error: unknown}}
 */
export function readToolDefinitions(service) {
  if (typeof service?.schemas === "function") {
    try {
      const list = service.schemas();
      if (Array.isArray(list)) return { tools: list, source: "schemas", error: null };
    } catch (error) {
      return { tools: null, source: "schemas", error };
    }
  }
  if (typeof service?.getAll === "function") {
    try {
      const list = service.getAll();
      if (Array.isArray(list)) return { tools: list, source: "getAll", error: null };
    } catch (error) {
      return { tools: null, source: "getAll", error };
    }
  }
  return { tools: null, source: null, error: null };
}

/** 全局工具定义列表：0.2.2 → schemas()；0.3.0 → getAll()；拿不到返回 null。 */
export function listToolDefinitions(service) {
  return readToolDefinitions(service).tools;
}

/**
 * 当前已知（可点名）的工具名集合。
 * 优先 0.3.0 运行时的 `names()`（含 `known`，比 root-only 的 getAll 全），
 * 其次 `getAll()`，最后才回退 0.2.2 的 `schemas()`。全部 try/catch，拿不到返回 null。
 */
export function listToolNames(service) {
  try {
    if (typeof service?.names === "function") {
      const result = service.names();
      const known = result?.known;
      if (known && typeof known[Symbol.iterator] === "function") {
        const set = known instanceof Set ? known : new Set(known);
        if (set.size > 0) return set;
      }
    }
  } catch {
    /* private 运行时方法，调用失败就继续走公开 API */
  }
  const root = getAllOf(service);
  if (root) {
    const set = new Set(root.map((tool) => tool?.name).filter(Boolean));
    if (set.size > 0) return set;
  }
  const legacy = schemasOf(service);
  if (legacy) {
    return new Set(legacy.map((tool) => tool?.name).filter(Boolean));
  }
  return null;
}

/**
 * 某个 agent 可见的工具定义：
 * 0.2.2 → `schemas(agent, toolSet)` 或 `schemas(agent)`；0.3.0 → `getAll(agent)`。
 */
export function agentToolDefinitions(service, agent, toolSet) {
  const legacy = schemasOf(service, agent, toolSet);
  if (legacy) return legacy;
  return getAllOf(service, agent);
}

/** 0.2.2 的 `view(agent)` 诊断；0.3.0 已移除，返回 null。 */
export function viewOf(service, agent) {
  if (typeof service?.view !== "function") return null;
  try {
    return service.view(agent) ?? null;
  } catch {
    return null;
  }
}

/**
 * 把请求 deny 的名单对齐到宿主 restrict 可接受的集合。
 *
 * - legacy(0.2.2)：`restrict()` 对未知全局名整条抛错，必须按实时 `schemas()` 过滤；
 * - modern(0.3.0)：`restrict()` 的 deny 接受任何名字；`getAll()` 只列 root 条目
 *   （PTC root 下只有 `run_code`），不能当校验集，直接透传；
 * - unknown：无法判断版本，按 modern 透传（0.3.0 不会误过滤；0.2.2 服务缺失时由
 *   restrict 自己报错）。
 *
 * 两个版本都禁止 `run_code`，这里最后统一剔除。
 * @returns {{deny: string[], unknown: number}}
 */
export function restrictableDeny(deny, { service = null, known = null } = {}) {
  const names = (deny ?? []).map((name) => String(name ?? "")).filter(Boolean);
  let safe = names;
  let unknown = 0;
  if (toolsContract(service) === "legacy") {
    const set = known ?? listToolNames(service);
    if (set) {
      safe = names.filter((name) => set.has(name));
      unknown = names.length - safe.length;
    }
  }
  safe = safe.filter((name) => !isReservedToolName(name));
  return { deny: safe, unknown };
}

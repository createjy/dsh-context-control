import assert from "node:assert/strict";
import test from "node:test";
import {
  RESERVED_TOOL_NAMES,
  agentToolDefinitions,
  declarationsOf,
  getAllOf,
  isRegistryUnavailable,
  isReservedToolName,
  isToolStep,
  listToolDefinitions,
  listToolNames,
  readToolDefinitions,
  restrictableDeny,
  schemasOf,
  toolsContract,
  viewOf,
} from "../lib/tools-compat.js";

const defs = (...names) => names.map((name) => ({ name, description: `${name} tool` }));

test("旧形态 svc（只有 schemas）走 schemas", () => {
  const calls = [];
  const legacy = {
    schemas(scope, toolSet) {
      calls.push({ scope, toolSet });
      return scope ? defs("compress") : defs("compress", "github");
    },
  };
  assert.equal(toolsContract(legacy), "legacy");
  assert.deepEqual(listToolDefinitions(legacy).map((tool) => tool.name), ["compress", "github"]);
  assert.deepEqual([...listToolNames(legacy)], ["compress", "github"]);
  assert.equal(schemasOf(legacy)?.length, 2);
  const agent = { id: "agent-1" };
  assert.deepEqual(agentToolDefinitions(legacy, agent).map((tool) => tool.name), ["compress"]);
  const scoped = agentToolDefinitions(legacy, agent, ["compress"]);
  assert.deepEqual(scoped.map((tool) => tool.name), ["compress"]);
  assert.ok(calls.some((call) => call.scope === agent && call.toolSet === undefined));
  assert.ok(calls.some((call) => call.scope === agent && Array.isArray(call.toolSet)));
});

test("0.3.0 形态 svc（只有 getAll）走 getAll", () => {
  const modern = {
    getAll(scope) {
      return scope ? defs("compress", "decompress") : defs("run_code");
    },
  };
  assert.equal(toolsContract(modern), "modern");
  assert.deepEqual(listToolDefinitions(modern).map((tool) => tool.name), ["run_code"]);
  const agent = { id: "agent-1" };
  assert.deepEqual(agentToolDefinitions(modern, agent).map((tool) => tool.name), ["compress", "decompress"]);
  assert.deepEqual(getAllOf(modern, agent).map((tool) => tool.name), ["compress", "decompress"]);
  assert.deepEqual([...listToolNames(modern)], ["run_code"]);
  assert.equal(schemasOf(modern), null);
});

test("0.3.0 的 names() 提供 known 集合时优先于 root-only 的 getAll", () => {
  const modern = {
    names() {
      return {
        restrictable: new Set(["compress"]),
        known: new Set(["compress", "github_search", "run_code"]),
      };
    },
    getAll() {
      return defs("run_code");
    },
  };
  assert.deepEqual([...listToolNames(modern)].sort(), ["compress", "github_search", "run_code"]);
});

test("names() 抛错时回退 getAll 或 schemas，不崩", () => {
  const modern = {
    names() {
      throw new Error("private runtime API changed");
    },
    getAll() {
      return defs("github_search");
    },
  };
  assert.deepEqual([...listToolNames(modern)], ["github_search"]);

  const legacy = {
    names() {
      throw new Error("not available");
    },
    schemas() {
      return defs("compress");
    },
  };
  assert.deepEqual([...listToolNames(legacy)], ["compress"]);
});

test("ToolStep（{agent, declarations}）取 declarations，旧 toolSet 不会被误判", () => {
  const step = { agent: { id: "agent-1" }, declarations: defs("compress", "decompress") };
  assert.equal(isToolStep(step), true);
  assert.deepEqual(declarationsOf(step).map((tool) => tool.name), ["compress", "decompress"]);
  assert.equal(isToolStep(["compress", "decompress"]), false);
  assert.equal(declarationsOf(["compress"]), null);
  assert.equal(declarationsOf(undefined), null);
});

test("0.3.0 下 toolStep.declarations 优先于 root-only 的 getAll(agent)", () => {
  const step = { agent: { id: "agent-1" }, declarations: defs("compress", "decompress") };
  const modern = {
    getAll() {
      return defs("run_code");
    },
  };
  assert.deepEqual(declarationsOf(step).map((tool) => tool.name), ["compress", "decompress"]);
  assert.deepEqual(agentToolDefinitions(modern, step.agent).map((tool) => tool.name), ["run_code"]);
});

test("getAll 抛 ToolRegistryUnavailableError / ToolCompositionError 时返回 null 不崩", () => {
  const unavailable = Object.assign(new Error("tool registry root is not mounted"), {
    name: "ToolRegistryUnavailableError",
  });
  const modern = {
    getAll() {
      throw unavailable;
    },
  };
  assert.equal(listToolDefinitions(modern), null);
  assert.equal(agentToolDefinitions(modern, { id: "agent-1" }), null);
  assert.equal(listToolNames(modern), null);
  const read = readToolDefinitions(modern);
  assert.equal(read.tools, null);
  assert.equal(read.error, unavailable);
  assert.equal(read.source, "getAll");
  assert.equal(isRegistryUnavailable(unavailable), true);

  const composition = Object.assign(new Error("conflicting roots"), { name: "ToolCompositionError" });
  assert.equal(isRegistryUnavailable(composition), true);
  assert.equal(isRegistryUnavailable(new Error("boom")), false);
});

test("0.3.0 的合法 deny 不会被 root-only 的 getAll 误过滤", () => {
  const rootOnly = {
    getAll() {
      return defs("run_code");
    },
  };
  const result = restrictableDeny(["compress", "github_search", "run_code"], { service: rootOnly });
  assert.deepEqual(result.deny, ["compress", "github_search"]);
  assert.equal(result.unknown, 0);
  assert.equal(result.deny.includes("run_code"), false);
});

test("0.2.2 仍按实时工具表过滤未知名字，且剔除 run_code", () => {
  const legacy = {
    schemas() {
      return defs("compress");
    },
  };
  const result = restrictableDeny(["compress", "removed_tool", "run_code"], { service: legacy });
  assert.deepEqual(result.deny, ["compress"]);
  assert.equal(result.unknown, 2);
  assert.equal(result.deny.includes("run_code"), false);

  const withCatalog = restrictableDeny(["compress", "removed_tool"], {
    service: legacy,
    known: new Set(["compress", "removed_tool"]),
  });
  assert.deepEqual(withCatalog.deny, ["compress", "removed_tool"]);
  assert.equal(withCatalog.unknown, 0);
});

test("无法判断版本时不误过滤（仅剔除 run_code）", () => {
  const result = restrictableDeny(["compress", "run_code"], { service: null });
  assert.deepEqual(result.deny, ["compress"]);
  assert.equal(result.unknown, 0);
  assert.deepEqual(RESERVED_TOOL_NAMES, ["run_code"]);
  assert.equal(isReservedToolName("run_code"), true);
  assert.equal(isReservedToolName("compress"), false);
});

test("view() 只在旧宿主存在时调用，0.3.0 返回 null", () => {
  const view = { restrictableNames: new Set(["compress"]), visible: new Map() };
  const legacy = {
    schemas() {
      return [];
    },
    view() {
      return view;
    },
  };
  assert.equal(viewOf(legacy, { id: "agent-1" }), view);
  assert.equal(viewOf({ getAll: () => [] }, { id: "agent-1" }), null);
  assert.equal(
    viewOf(
      {
        view() {
          throw new Error("boom");
        },
      },
      {},
    ),
    null,
  );
});

import assert from "node:assert/strict";
import test from "node:test";
import { rebindLiveAgents, syncAgentRestriction } from "../lib/index.js";

// 0.4.0 起宿主在 preStep 里先 ToolStep.capture(tools.getAll(agent)) 再发
// system-prompt/assemble：只在装配时重挂限制已经来不及影响本步的工具表，
// 所以规则一变（或插件重载后）就必须当场给活着的 agent 重挂。
// 另外 clear / compaction / resume 会用同一个 id 重新 announce 新实例，
// 旧实例上的限制不会跟过去，缓存不能只看 id。

function fakeRuntime(agents = []) {
  const restrictCalls = [];
  const tools = {
    getAll: () => [{ name: "bash" }, { name: "read" }],
    names: () => ({ restrictable: new Set(["bash", "read"]), known: new Set(["bash", "read"]) }),
  };
  const agentsService = { list: () => agents, get: (id) => agents.find((agent) => agent.id === id) };
  const runtime = {
    ctx: {
      get: (name) => (name === "tools" ? tools : name === "agents" ? agentsService : undefined),
      tools,
      agents: agentsService,
    },
    store: { activeRules: () => ({ tools: { bash: { enabled: false } } }) },
  };
  const agent = (id) => {
    const a = { id };
    a.ctx = {
      tools: {
        restrict: (filter) => {
          restrictCalls.push({ id, ...filter });
          return () => {};
        },
      },
    };
    return a;
  };
  return { runtime, agent, restrictCalls };
}

test("同一个 agent 实例规则没变时不重复改限制", () => {
  const { runtime, agent, restrictCalls } = fakeRuntime();
  const a = agent("s1");
  syncAgentRestriction(runtime, a, []);
  syncAgentRestriction(runtime, a, []);
  assert.equal(restrictCalls.length, 1);
  assert.deepEqual(restrictCalls[0].deny, ["bash"]);
});

test("同一 id 换了新的 agent 实例会重新挂上限制（clear / compaction / resume）", () => {
  const { runtime, agent, restrictCalls } = fakeRuntime();
  syncAgentRestriction(runtime, agent("s1"), []);
  syncAgentRestriction(runtime, agent("s1"), []);
  assert.equal(restrictCalls.length, 2);
});

test("rebindLiveAgents 给所有活着的 agent 重挂限制", () => {
  const live = [{ id: "a" }, { id: "b" }];
  const { runtime } = fakeRuntime(live);
  const seen = [];
  rebindLiveAgents(runtime, (rt, agent) => {
    assert.equal(rt, runtime);
    seen.push(agent.id);
  });
  assert.deepEqual(seen, ["a", "b"]);
});

test("rebindLiveAgents 单个 agent 失败不影响其他 agent", () => {
  const live = [{ id: "a" }, { id: "b" }];
  const { runtime } = fakeRuntime(live);
  const seen = [];
  rebindLiveAgents(runtime, (rt, agent) => {
    if (agent.id === "a") throw new Error("boom");
    seen.push(agent.id);
  });
  assert.deepEqual(seen, ["b"]);
});

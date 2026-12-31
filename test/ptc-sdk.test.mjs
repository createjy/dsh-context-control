import assert from "node:assert/strict";
import test from "node:test";
import { describeAssembly, parsePtcToolDeclarations, applyRules } from "../lib/prompt.js";

const PTC_SDK_TEXT = [
  "## Writing code for run_code",
  "",
  "`run_code` takes two required arguments: `code` and `description`.",
  "Declared names are SDK bindings; only `run_code` is a directly callable tool.",
  "",
  "Available `run_code` tool `bash`:",
  "",
  "Run shell commands.",
  "```ts",
  "tools.bash: (args: { command: string }) => Promise<{ stdout: string }>",
  "```",
  "",
  "Available `run_code` tool `read`:",
  "",
  "Read a file from disk.",
  "```ts",
  "tools.read: (args: { path: string }) => Promise<{ content: string }>",
  "```",
].join("\n");

test("parsePtcToolDeclarations 把 tools:sdk 拆成序言与逐条工具", () => {
  const parsed = parsePtcToolDeclarations(PTC_SDK_TEXT);
  assert.equal(parsed.tools.length, 2);
  assert.deepEqual(parsed.tools.map((tool) => tool.name), ["bash", "read"]);
  assert.equal(parsed.tools[0].source, "ptcSdk");
  assert.ok(parsed.tools[0].tokens > 0);
  assert.ok(parsed.preamble.startsWith("## Writing code for run_code"));
  assert.equal(parsed.preamble.includes("Available `run_code` tool"), false);
  const rebuilt = parsed.preamble + PTC_SDK_TEXT.slice(parsed.preamble.length);
  assert.equal(rebuilt, PTC_SDK_TEXT);
});

test("describeAssembly 在 PTC 模式下把 SDK 工具并回工具表，总数基本守恒", () => {
  const described = describeAssembly({
    sections: [
      { name: "harness:identity", text: "You are DSH." },
      { name: "tools:sdk", text: PTC_SDK_TEXT },
      { name: "tools:ptc-only", text: "Only run_code is direct." },
    ],
    contexts: [],
    tools: [],
  });
  assert.equal(described.ptcTools, 2);
  assert.deepEqual(described.tools.map((tool) => tool.name), ["bash", "read"]);
  const sdk = described.sections.find((section) => section.name === "tools:sdk");
  assert.equal(sdk.text, parsePtcToolDeclarations(PTC_SDK_TEXT).preamble);
  const sum = [...described.sections, ...described.tools].reduce((n, item) => n + item.tokens, 0);
  assert.equal(described.total, sum);
});

test("PTC 解析出的工具也能被工具规则逐项关掉", () => {
  const described = describeAssembly({
    sections: [{ name: "tools:sdk", text: PTC_SDK_TEXT }],
    contexts: [],
    tools: [],
  });
  const result = applyRules(described, { tools: { bash: { enabled: false } } });
  assert.equal(result.removed.tools.includes("bash"), true);
  assert.deepEqual(result.assembly.tools.map((tool) => tool.name), ["read"]);
});

test("没有 tools:sdk 段时 ptcTools 为 0，原有工具表不动", () => {
  const described = describeAssembly({
    sections: [{ name: "harness:identity", text: "hi" }],
    contexts: [],
    tools: [{ name: "bash", description: "shell", tokens: 12 }],
  });
  assert.equal(described.ptcTools, 0);
  assert.deepEqual(described.tools.map((tool) => tool.name), ["bash"]);
  const parsed = parsePtcToolDeclarations("no declarations here");
  assert.deepEqual(parsed.tools, []);
  assert.equal(parsed.preamble, "no declarations here");
});

test("工具规则会真的从 tools:sdk 段里摘掉对应块（宿主原样的装配）", () => {
  const assembled = {
    sections: [{ name: "tools:sdk", text: PTC_SDK_TEXT, order: 10100 }],
    contexts: [],
    tools: [{ name: "run_code", description: "run code", tokens: 50 }],
  };
  const { assembly, removed } = applyRules(assembled, { tools: { bash: { enabled: false } } });
  const sdk = assembly.sections.find((section) => section.name === "tools:sdk");
  assert.equal(sdk.text.includes("tools.bash"), false);
  assert.equal(sdk.text.includes("tools.read"), true);
  assert.equal(sdk.order, 10100);
  assert.deepEqual(removed.tools, ["bash"]);
  assert.deepEqual(assembly.tools.map((tool) => tool.name), ["run_code"]);
});

test("全部 PTC 工具被关时 tools:sdk 只剩序言", () => {
  const assembled = {
    sections: [{ name: "tools:sdk", text: PTC_SDK_TEXT }],
    contexts: [],
    tools: [],
  };
  const { assembly, removed } = applyRules(assembled, {
    tools: { bash: { enabled: false }, read: { enabled: false } },
  });
  const sdk = assembly.sections.find((section) => section.name === "tools:sdk");
  assert.equal(sdk.text, parsePtcToolDeclarations(PTC_SDK_TEXT).preamble);
  assert.deepEqual(removed.tools.sort(), ["bash", "read"]);
});

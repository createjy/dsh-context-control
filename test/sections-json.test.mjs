import assert from "node:assert/strict";
import test from "node:test";
import { APPEND_SECTION_ORDER, withBrief, withNote } from "../lib/index.js";

/** 宿主 0.3.0 会把 section.order 写进 system/message 事件并做无损 JSON 快照。 */
function assertLosslessJson(value) {
  assert.deepEqual(JSON.parse(JSON.stringify(value)), value);
}

test("withBrief 追加的段带有限 order，能无损 JSON 往返", () => {
  const next = withBrief({ sections: [] }, [{ label: "技能 x", detail: "说明", tokens: 12 }]);
  const section = next.sections.at(-1);
  assert.equal(section.name, "context-control:brief");
  assert.equal(section.order, APPEND_SECTION_ORDER);
  assert.equal(Number.isFinite(section.order), true);
  assert.ok(section.order > 10200, "追加段应排在内置段（最大 10200）之后");
  assertLosslessJson(next.sections);
});

test("withNote 追加的段带有限 order，能无损 JSON 往返", () => {
  const next = withNote({ sections: [] }, { text: "每次回答前先复述状态" }, {});
  const section = next.sections.at(-1);
  assert.equal(section.name, "context-control:note");
  assert.equal(section.order, APPEND_SECTION_ORDER);
  assert.equal(Number.isFinite(section.order), true);
  assertLosslessJson(next.sections);
});

test("已有段缺 order 时不会把 undefined 复制进新数组", () => {
  const existing = { name: "harness:identity", order: 100, text: "x" };
  const next = withBrief({ sections: [existing] }, [{ label: "技能 x", tokens: 1 }]);
  assert.equal(next.sections[0], existing);
  assertLosslessJson(next.sections);
});

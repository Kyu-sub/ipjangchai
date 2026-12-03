// Claude Code 설정 점검: 서브에이전트가 비싼 모델로 새지 않게 모델이 정해져 있는지, 설정 파일이 맞는 꼴인지 본다.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const agentsDir = path.join(root, ".claude", "agents");
const front = f => (readFileSync(f, "utf8").match(/^---\n([\s\S]*?)\n---/) || [])[1] || "";

test("settings.json: 서브에이전트 기본 모델이 정해져 있다", () => {
  const s = JSON.parse(readFileSync(path.join(root, ".claude", "settings.json"), "utf8"));
  assert.match(s.env?.CLAUDE_CODE_SUBAGENT_MODEL ?? "", /^(haiku|sonnet)$/);
  assert.ok(Array.isArray(s.permissions?.deny) && s.permissions.deny.length > 0, "금지 규칙 유지");
});

for (const f of readdirSync(agentsDir).filter(f => f.endsWith(".md"))) {
  test(`agents/${f}: 모델이 haiku·sonnet 으로 정해져 있다`, () => {
    const fm = front(path.join(agentsDir, f));
    assert.match(fm, /^name: \S+/m);
    assert.match(fm, /^model: (haiku|sonnet)$/m);
  });
}

test("Explore 가 Haiku 로 덮어써져 있다", () => {
  assert.match(front(path.join(agentsDir, "Explore.md")), /^model: haiku$/m);
});

test("contact-sheet.sh 가 실행 가능하다", { skip: process.platform === "win32" && "윈도우는 실행 비트가 없음" }, () => {
  assert.ok(statSync(path.join(root, "scripts", "contact-sheet.sh")).mode & 0o111);
});

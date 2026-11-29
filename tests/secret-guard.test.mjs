// 키 노출 막기 훅(.claude/hooks/secret-guard.mjs)
import { test } from "node:test";
import assert from "node:assert/strict";
import { findSecrets, commandProblem, decide } from "../.claude/hooks/secret-guard.mjs";

const FAKE_G = "AIza" + "B".repeat(35), FAKE_A = "sk-ant-" + "x".repeat(30);

test("키 파일 출력 명령은 막고 .env.example·일반 명령은 둔다", () => {
  for (const c of ["cat .env.local", "type site\\.env.local", "Get-Content .env", "head -5 .env.production", "grep KEY .env.local"]) assert.ok(commandProblem(c), c);
  for (const c of ["cat .env.example", "node --env-file=.env.local scripts/link-report.mjs x", "npm test", "cat README.md", "ls -a"]) assert.equal(commandProblem(c), null, c);
});

test("키 환경변수 값 출력은 막고, 있는지 확인은 둔다", () => {
  assert.ok(commandProblem("echo $GOOGLE_API_KEY"));
  assert.ok(commandProblem("Write-Host $env:ANTHROPIC_API_KEY"));
  assert.equal(commandProblem('test -n "$GOOGLE_API_KEY" && echo 있음'), null);
});

test("추가된 줄의 키 모양만 잡는다", () => {
  assert.deepEqual(findSecrets(`+const k = "${FAKE_G}";\n-old ${FAKE_A}\n`), ["구글 API 키"]);
  assert.deepEqual(findSecrets(`+++ b/${FAKE_G}\n+보통 줄\n`), []);
});

test("커밋 변경분에 키가 있으면 막는다", () => {
  const git = a => (a.includes("--cached") ? `+x=${FAKE_A}\n` : "");
  const out = decide({ tool_input: { command: 'git commit -m "x"' } }, git);
  assert.equal(out.hookSpecificOutput.permissionDecision, "deny");
  assert.equal(decide({ tool_input: { command: 'git commit -m "x"' } }, () => "+보통 줄\n"), null);
});

test("push 할 커밋에 키가 있으면 막는다(upstream 없으면 origin/main 기준)", () => {
  const git = a => (a.includes("@{upstream}...HEAD") ? "" : `+${FAKE_G}\n`);
  assert.equal(decide({ tool_input: { command: "git push -u origin b" } }, git).hookSpecificOutput.permissionDecision, "deny");
});

test("프로젝트 규칙의 비밀 파일 출력은 막는다", () => {
  for (const c of ["cat _mgrtoken.txt", "type site\\관리자비밀번호.txt", "Get-Content 메모_API_열쇠_예시.txt", "head _설정백업/profile.ps1"]) assert.ok(commandProblem(c), c);
  assert.equal(commandProblem("ls _설정백업"), null);
});

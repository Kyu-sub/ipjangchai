// Stop 훅(.claude/hooks/verify-on-stop.mjs): 코드가 바뀐 턴만 시험, 실패 시 종료 코드 2, 무한 반복 방지
import { test } from "node:test";
import assert from "node:assert/strict";
import { changedCodeFiles, decide } from "../.claude/hooks/verify-on-stop.mjs";

test("사이트·코드 파일만 골라낸다(문서·이름 바꾸기 처리)", () => {
  const st = " M index.html\n?? docs/a.md\nR  old.css -> style.css\n M package.json\n?? tests/new.test.mjs\n M CLAUDE.md\n";
  assert.deepEqual(changedCodeFiles(st), ["index.html", "style.css", "package.json", "tests/new.test.mjs"]);
});

test("문서만 바뀌면 시험을 돌리지 않는다", () => {
  let ran = false;
  const d = decide({ files: [], stopHookActive: false, lastPass: "", fingerprint: "f", run: () => { ran = true; return { ok: true, out: "" }; } });
  assert.equal(d.code, 0); assert.equal(ran, false);
});

test("같은 내용으로 이미 통과했으면 다시 안 돌린다", () => {
  const d = decide({ files: ["index.html"], stopHookActive: false, lastPass: "f", fingerprint: "f", run: () => { throw new Error("돌면 안 됨"); } });
  assert.equal(d.code, 0);
});

test("실패하면 종료 코드 2 와 실패 줄을 돌려준다", () => {
  const d = decide({ files: ["index.html"], stopHookActive: false, lastPass: "", fingerprint: "f", run: () => ({ ok: false, out: "ok 1 - a\nnot ok 2 - 합계가 맞지 않음\n" }) });
  assert.equal(d.code, 2); assert.match(d.msg, /not ok 2 - 합계가 맞지 않음/);
});

test("이미 한 번 되돌려 보낸 뒤에는 막지 않는다(무한 반복 방지)", () => {
  const d = decide({ files: ["index.html"], stopHookActive: true, lastPass: "", fingerprint: "f", run: () => ({ ok: false, out: "not ok 1 - x" }) });
  assert.equal(d.code, 0); assert.match(d.msg, /not ok/);
});

test("통과하면 지문을 남긴다", () => {
  const d = decide({ files: ["index.html"], stopHookActive: false, lastPass: "", fingerprint: "abc", run: () => ({ ok: true, out: "" }) });
  assert.equal(d.code, 0); assert.equal(d.pass, "abc");
});

test("시험이 시간 초과로 끝나면 막지 않고 알리기만(루프·예약 작업 보호)", () => {
  const d = decide({ files: ["index.html"], stopHookActive: false, lastPass: "", fingerprint: "f", run: () => ({ ok: false, timedOut: true, out: "" }) });
  assert.equal(d.code, 0); assert.match(d.msg, /시간 초과/); assert.equal(d.pass, undefined);
});

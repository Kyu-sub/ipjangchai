#!/usr/bin/env node
// 「끝났다」고 하기 전에 사이트 점검 시험을 자동으로 돌린다 (Stop 훅) — 지으미(archipipe) PR #125·#126 에서 가져와 입장차이 정적 사이트에 맞춤
// 근거: Lydia Hallie(Anthropic) 「Rethinking Claude Code Best Practices」(AI Engineer Code 2026) ④ 검사 장치,
//       공식 문서 https://code.claude.com/docs/en/hooks (Stop 훅이 종료 코드 2 → Claude 가 멈추지 않고 이어서 고침)
// - 사이트·코드(*.html·*.css·*.js·*.mjs·tests·scripts·package.json)가 바뀐 턴에만 `npm test` 를 돌린다. 문서(.md)만 바뀌면 건너뛴다.
// - 실패하면 종료 코드 2 + 실패 끝부분을 stderr 로 → Claude 가 고친다. (1 로 끝나면 그냥 완료로 넘어가 버린다)
// - 같은 내용으로 이미 통과했으면 다시 돌리지 않는다(.claude/.verify-pass 에 내용 지문 저장, git 에는 안 올라감).
// - 이미 한 번 되돌려 보낸 뒤(stop_hook_active)에도 실패하면 막지 않고 알리기만 한다(무한 반복 방지).
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

export const CODE_RE = /(^(tests|scripts|\.claude\/hooks)\/|\.(html|css|js|mjs)$|^package\.json$)/;

export function changedCodeFiles(statusText) {
  return statusText.split("\n").map(l => l.slice(3).trim().replace(/^"|"$/g, "")).map(f => f.includes(" -> ") ? f.split(" -> ")[1] : f).filter(f => f && CODE_RE.test(f));
}

export function decide({ files, stopHookActive, lastPass, fingerprint, run }) {
  if (!files.length) return { code: 0, why: "코드 변경 없음" };
  if (lastPass === fingerprint) return { code: 0, why: "같은 내용으로 이미 통과" };
  const r = run();
  if (r.ok) return { code: 0, why: "npm test 통과", pass: fingerprint };
  // 보완(2026-11-29): 시험이 시간 초과·실행 불가로 끝난 것은 코드 실패가 아니다 → 루프·예약 작업을 막지 않고 알리기만
  if (r.timedOut || r.spawnError) return { code: 0, why: "npm test 실행 못 함", msg: `npm test 를 끝까지 돌리지 못했습니다(${r.timedOut ? "시간 초과" : r.spawnError}). 손으로 한 번 돌려 확인하세요.` };
  const tail = r.out.split("\n").filter(l => /not ok|fail|Error|expected|actual/i.test(l)).slice(-25).join("\n") || r.out.slice(-2000);
  if (stopHookActive) return { code: 0, why: "npm test 실패(이미 한 번 되돌림 — 사람에게 보고 필요)", msg: tail };
  return { code: 2, msg: `npm test 가 실패했습니다. 끝내기 전에 고치세요(시험을 지우거나 기대값을 바꾸지 말 것 — CLAUDE.md 검증 규칙).\n${tail}` };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) { // 윈도우 경로도 맞게
  let raw = "";
  process.stdin.on("data", c => (raw += c));
  process.stdin.on("end", () => {
    let input = {}; try { input = JSON.parse(raw || "{}"); } catch {}
    const root = process.env.CLAUDE_PROJECT_DIR || process.cwd();
    let status = "";
    try { status = execFileSync("git", ["status", "--porcelain", "--untracked-files=all"], { cwd: root, encoding: "utf8" }); } catch { process.exit(0); }
    const files = existsSync(path.join(root, "package.json")) ? changedCodeFiles(status) : []; // 의존성 없음(node 내장 시험만). package.json 이 없으면 건너뜀
    const h = createHash("sha256");
    for (const f of files.sort()) { h.update(f); const p = path.join(root, f); if (existsSync(p)) try { h.update(readFileSync(p)); } catch {} }
    const fingerprint = h.digest("hex"), mark = path.join(root, ".claude", ".verify-pass");
    const lastPass = existsSync(mark) ? readFileSync(mark, "utf8").trim() : "";
    const d = decide({ files, stopHookActive: !!input.stop_hook_active, lastPass, fingerprint, run: () => {
      const r = spawnSync("npm", ["test", "--silent"], { cwd: root, encoding: "utf8", timeout: 170000, shell: process.platform === "win32" });
      return { ok: r.status === 0, timedOut: r.error?.code === "ETIMEDOUT" || r.signal === "SIGTERM", spawnError: r.error && r.error.code !== "ETIMEDOUT" ? r.error.code || String(r.error) : null, out: (r.stdout || "") + (r.stderr || "") };
    } });
    if (d.pass) try { writeFileSync(mark, d.pass); } catch {}
    if (d.msg) process.stderr.write(d.msg + "\n");
    process.exit(d.code);
  });
}

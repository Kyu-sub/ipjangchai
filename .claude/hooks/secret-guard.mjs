#!/usr/bin/env node
// 키 노출 막기 (PreToolUse 훅, Bash) — 지으미(archipipe) PR #126 에서 가져와 입장차이에 맞춤
// 근거: Lydia Hallie(Anthropic) ③ "되돌릴 수 없는 일은 판단이 아니라 규칙으로 막는다". 키가 대화 기록·깃 기록에 한 번 들어가면 되돌릴 수 없다.
// 1) 키 파일을 화면에 출력하는 명령(cat/type/Get-Content/head/tail .env…)과 키 환경변수 출력(echo $..._KEY)을 막는다. .env.example 은 허용.
// 2) git commit / git push 직전에 올라갈 변경분에서 키 모양(구글·Anthropic·OpenAI·깃허브·AWS·슬랙·개인키)을 찾으면 막는다.
// CI 모드: node .claude/hooks/secret-guard.mjs --range origin/main...HEAD  → 찾으면 종료 코드 1 (PR 시험에서 사용)
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";

export const KEY_PATTERNS = [
  ["구글 API 키", /AIza[0-9A-Za-z_-]{35}/],
  ["Anthropic 키", /sk-ant-[A-Za-z0-9_-]{20,}/],
  ["OpenAI 키", /sk-(?:proj-)?[A-Za-z0-9]{32,}/],
  ["깃허브 토큰", /\b(?:ghp|gho|ghs|ghu)_[A-Za-z0-9]{36}\b|github_pat_[A-Za-z0-9_]{40,}/],
  ["AWS 키", /\bAKIA[0-9A-Z]{16}\b/],
  ["슬랙 토큰", /\bxox[abpr]-[A-Za-z0-9-]{10,}/],
  ["개인키", /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
];

const PRINT_ENV_FILE = /(?:^|[\s;&|(])(?:cat|type|more|less|head|tail|bat|nl|Get-Content|gc|sed|awk|grep|rg|xxd|od|strings|base64)\b[^;&|]*?(?:^|[\s"'\/\\])\.env(?!\.example\b)(?:\.[\w-]+)?(?=$|[\s"';&|])/i;
const PRINT_SECRET_VAR = /\b(?:echo|printf|Write-Output|Write-Host)\b[^;&|]*(?:\$\{?|\$env:|%)[A-Z0-9_]*(?:KEY|TOKEN|SECRET|PASSWORD)\b/i;

export function findSecrets(diffText) {
  const hits = [];
  for (const line of diffText.split("\n")) {
    if (!line.startsWith("+") || line.startsWith("+++")) continue;
    for (const [name, re] of KEY_PATTERNS) if (re.test(line)) hits.push(name);
  }
  return [...new Set(hits)];
}

// 입장차이 프로젝트 규칙에 적힌 비밀 파일 이름(값은 저장소에 없음). 이름을 담은 명령을 출력 계열로 쓰면 막는다.
const PRINT_NAMED_SECRET = /(?:^|[\s;&|(])(?:cat|type|more|less|head|tail|bat|nl|Get-Content|gc|sed|awk|grep|rg|xxd|od|strings|base64)\b[^;&|]*(?:_mgrtoken\.txt|관리자비밀번호\.txt|API_열쇠[^\s"';&|]*\.txt|_설정백업[\\/][^\s"';&|]*\.ps1)/i;

export function commandProblem(cmd) {
  if (PRINT_NAMED_SECRET.test(cmd)) return "비밀 파일(토큰·비밀번호·키 메모·설정 백업)을 출력하는 명령입니다. 이 파일들은 읽거나 출력하지 않습니다(프로젝트 보안 규칙).";
  if (PRINT_ENV_FILE.test(cmd)) return "키 파일(.env…)을 화면에 출력하는 명령입니다. 키는 환경변수로만 쓰고 값은 출력하지 마세요(필요하면 `node --env-file=.env.local …`).";
  if (PRINT_SECRET_VAR.test(cmd)) return "키·토큰 환경변수 값을 출력하는 명령입니다. 있는지 여부만 확인하세요(예: `test -n \"$GOOGLE_API_KEY\" && echo 있음`).";
  return null;
}

const deny = reason => ({ hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "deny", permissionDecisionReason: reason } });

export function decide(input, git) {
  const cmd = String(input?.tool_input?.command || "");
  if (!cmd) return null;
  const p = commandProblem(cmd);
  if (p) return deny(p);
  if (/\bgit\b[^;&|]*\bcommit\b/.test(cmd)) {
    const diff = git(["diff", "--cached", "-U0"]) + (/\s-[a-zA-Z]*a/.test(cmd) ? git(["diff", "-U0"]) : "");
    const hits = findSecrets(diff);
    if (hits.length) return deny(`커밋하려는 변경분에 ${hits.join("·")} 모양의 값이 있습니다. 키는 코드·문서에 넣지 말고 환경변수(.env.local, Vercel)로 옮긴 뒤 다시 커밋하세요.`);
  }
  if (/\bgit\b[^;&|]*\bpush\b/.test(cmd)) {
    const hits = findSecrets(git(["diff", "-U0", "@{upstream}...HEAD"]) || git(["diff", "-U0", "origin/main...HEAD"]));
    if (hits.length) return deny(`올리려는 커밋에 ${hits.join("·")} 모양의 값이 있습니다. 해당 커밋에서 키를 빼고(키는 즉시 재발급) 다시 올리세요.`);
  }
  return null;
}

const runGit = args => { try { return execFileSync("git", args, { cwd: process.env.CLAUDE_PROJECT_DIR || process.cwd(), encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], maxBuffer: 64 << 20 }); } catch { return ""; } };

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const i = process.argv.indexOf("--range");
  if (i > 0) { // CI
    const hits = findSecrets(runGit(["diff", "-U0", process.argv[i + 1]]));
    if (hits.length) { console.error(`키 모양 값 발견: ${hits.join(", ")} — 커밋에서 빼고 키를 재발급하세요.`); process.exit(1); }
    console.log("키 노출 검사 통과"); process.exit(0);
  }
  let raw = "";
  process.stdin.on("data", c => (raw += c));
  process.stdin.on("end", () => {
    let input = {}; try { input = JSON.parse(raw || "{}"); } catch {}
    const out = decide(input, runGit);
    if (out) process.stdout.write(JSON.stringify(out));
    process.exit(0);
  });
}

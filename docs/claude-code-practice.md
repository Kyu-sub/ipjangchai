# Claude Code 설정 (지으미 PR #125·#126 에서 가져옴, 2026-11-29)

원본: 지으미 저장소(Kyu-sub/archipipe) PR #125(Stop 훅·금지 규칙), #126(키 노출 막기 훅·위험 명령 금지·CI 검사).
배경 자료: Lydia Hallie(Anthropic) 「Rethinking Claude Code Best Practices」를 요약한 한국어 영상(GPT 연대경영). 공식 문서: [hooks](https://code.claude.com/docs/en/hooks), [permissions](https://code.claude.com/docs/en/permissions).

## 가져온 것과 바꾼 것
| 항목 | 지으미 | 입장차이 |
|---|---|---|
| Stop 훅 `verify-on-stop.mjs` | lib·app 등이 바뀌면 `npm test`, `node_modules` 없으면 건너뜀 | `*.html`·`*.css`·`*.js`·`*.mjs`·tests·scripts·package.json 이 바뀌면 `npm test`. 의존성이 없어 `package.json` 유무로 판단 |
| `npm test` | 단위 시험 13개 묶음 | 새로 만든 `tests/site.test.mjs`(lang·charset·viewport·title, 사이트 안 링크·CSS 파일 존재) + 훅 시험 2개 |
| PreToolUse 훅 `secret-guard.mjs` | `.env` 출력·키 변수 출력 차단, commit·push 직전 키 모양 검사 | 그대로 + 프로젝트 보안 규칙의 비밀 파일 이름(`_mgrtoken.txt`, `관리자비밀번호.txt`, `*API_열쇠*.txt`, `_설정백업/*.ps1`) 출력 차단 |
| 금지 규칙 `.claude/settings.json` | `.env*`·`.localdata/` 읽기·쓰기, force push·reset --hard·clean -fd·rm -rf /·~, `vercel --prod` | `.env*` + 위 비밀 파일 이름 읽기·쓰기 금지. `.localdata/`·`vercel --prod` 는 이 저장소에 없어 뺌. 대신 `main` 이 곧 공개 사이트라 `git push origin main` 금지 추가 |
| CI `.github/workflows/test.yml` | npm ci·test·eval·qa:api | 의존성이 없어 키 노출 검사 + `npm test` 만 |

## 넣지 않은 것
- 자동 모드(`autoMode`)·`allow`(항상 허용) 설정: 지으미 PR 두 개에도 없었다. 자동 모드는 저장소 설정에서 읽히지 않는 개인 설정(`~/.claude/settings.json`)이고, 이 프로젝트 보안 규칙('한 번 허용'만)과 맞지 않아 저장소에 넣지 않는다.

## 한계
- 금지 규칙 이름 맞추기는 파일 이름 기준이다. Bash 로 우회하는 경우는 secret-guard 훅과 PR 검토로 막는다.
- 이 저장소는 `.nojekyll` 로 Pages 에 그대로 공개되므로 `.claude/`·`tests/` 파일도 사이트 주소로 보인다. 비밀 값은 들어 있지 않다.

## 모델·토큰 설정
작업별 모델·effort 배정표와 근거는 [`token-budget.md`](token-budget.md) 한 곳에만 적는다(PR #3·#5 내용을 합침).
- 2026-11-29 점검: 저장소에 옛 모델 ID·`model`·`effortLevel` 고정 값은 없었다. 기본 Explore 가 구독 계정에서 Opus 로 돌아 Haiku 로 덮어씀(PR #3).
- 2026-12-03: 대표님 PC Claude Code 2.1.332 확인(Haiku 5.5 요건 2.1.293 이상 충족).

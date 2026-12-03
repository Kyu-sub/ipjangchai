# 토큰 예산: 어디서 새는지와 작업별 배정 (2026-12-03)

근거: 공식 문서 [costs](https://code.claude.com/docs/en/costs), [sub-agents](https://code.claude.com/docs/en/sub-agents), [model-config](https://code.claude.com/docs/en/model-config).
사용량 숫자는 클라우드 프로젝트 스레드 기록에서 직접 볼 수 없어, 아래 '새는 곳'의 크기 순서는 작업 기록으로 본 **추정**이다. 실측은 맨 아래 '재는 법'으로 한다.

## 새는 곳 (큰 순서, 추정)
| # | 어디서 | 왜 많이 드나 | 고친 곳 |
|---|---|---|---|
| 1 | 벤치마크 독립 채점 | 채점자를 제안마다 따로 띄우고, 9.8 미달이면 최대 2회 다시 채점. 지난 개편 때 3회 돌고 최고 8.7로 끝남. 채점자는 모델을 안 정하면 부모(Opus)를 그대로 씀 | `scorer` 에이전트(Sonnet), 한 번에 일괄 채점, 재채점 1회. 벤치마크 스킬 절약판은 대표님 계정 스킬이라 따로 제안 |
| 2 | 영상·릴스 화면 분석 | 브라우저 캡처를 영상마다 여러 장, 채널마다 18~30개씩 봄. 이미지가 대화에 계속 남아 매 요청마다 다시 읽힘 | `scripts/contact-sheet.sh`: 영상 1편 = 이미지 1장. 채널은 상·하위 표본만 |
| 3 | 탐색·일반 서브에이전트 | 기본 Explore·general-purpose 가 Opus 로 돎 | `Explore`(Haiku, effort low), 나머지 기본 Sonnet(`CLAUDE_CODE_SUBAGENT_MODEL`) |
| 4 | 긴 스레드 | 대화 전체가 요청마다 다시 읽힘. 다른 주제를 같은 스레드에 이어 붙이면 계속 커짐 | CLAUDE.md: 새 일은 새 세션, 압축 시 남길 것 지정 |
| 5 | 안 쓰는 커넥터 | Vercel·Supabase·Figma·Canva·Slack 등 수백 개 도구 이름이 모든 스레드·서브에이전트 시작 때 들어감 | 저장소 밖(계정 설정). 대표님 결정 |

## 작업별 모델·모드
| 작업 | 모델 | effort | 정하는 곳 |
|---|---|---|---|
| 기획·설계 판단, 대표님 보고 | 세션 모델(Opus) | 기본 | 프로젝트 설정 |
| 사이트 수정·작은 코드 | Sonnet | medium | `/model sonnet` |
| 파일 찾기·검색 | Haiku | low | `.claude/agents/Explore.md` |
| 독립 채점·검토 | Sonnet | medium | `.claude/agents/scorer.md` |
| 그 밖의 서브에이전트 | Sonnet | 기본 | `.claude/settings.json` `env` |
| 완료 검사·키 노출 검사 | 모델 안 씀 | - | Stop·PreToolUse 훅 |
| 영상 장면 추출 | 모델 안 씀 | - | `scripts/contact-sheet.sh`(ffmpeg) |

## 쓴 오픈소스 (출처·라이선스 확인)
| 도구 | 용도 | 라이선스 | 출처 |
|---|---|---|---|
| ccusage 20.1.2 | 대표님 PC의 Claude Code 기록으로 일·세션별 토큰 집계(읽기 전용, 로그 밖으로 안 보냄. 기본 사용 통계 핑은 끌 수 있음) | MIT (npm 등록 정보) | https://github.com/ccusage/ccusage |
| ffmpeg | 콘택트 시트 | LGPL/GPL | https://ffmpeg.org/legal.html |
| PySceneDetect 0.7.3 | 장면 경계 찾기(벤치마크 때 이미 사용) | BSD-3-Clause (PyPI) | https://github.com/Breakthrough/PySceneDetect |

저장소에는 설치하지 않았다(의존성 없음 유지). 필요할 때 아래 명령으로 그때만 받는다.

## 재는 법
1. Claude Code 안에서 `/usage` → 스킬·서브에이전트·MCP 별 비중과 추천 항목(공식, 가장 먼저 볼 것). `/context` 로 지금 대화가 무엇으로 차 있는지.
2. PC 기록 집계: `npx ccusage@20.1.2 daily`, 세션별은 `npx ccusage@20.1.2 session`. claude.ai 웹·클라우드 스레드 사용량은 안 잡힌다.
3. 바꾼 뒤 1주일 같은 방법으로 다시 재서 비교한다.

## 한계
- `CLAUDE_CODE_SUBAGENT_MODEL` 은 저장소를 연 세션에만 적용된다. 저장소 없이 도는 프로젝트 스레드(벤치마크 등)는 스킬 문구와 프로젝트 설정으로 정해야 한다.
- 별칭(`sonnet`·`haiku`)은 최신 버전으로 자동 연결된다. Haiku 5.5 는 Claude Code v2.1.293 이상 필요.

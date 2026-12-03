#!/usr/bin/env bash
# 영상 한 편을 장면 대표 프레임 12장짜리 한 장(콘택트 시트)으로 만든다 — 토큰 절약용.
# 화면 캡처를 수십 장 보내는 대신 이 한 장만 Claude 에게 보여 준다(이미지 1장 ≈ 수십 장 캡처의 수십분의 1).
# 도구: ffmpeg (LGPL/GPL, https://ffmpeg.org/legal.html). 받은 영상은 분석 뒤 지우고 재사용하지 않는다.
# 사용: scripts/contact-sheet.sh 입력.mp4 [출력.jpg] [장면민감도 0.3]
set -euo pipefail
in="${1:?입력 영상 경로}"; out="${2:-${in%.*}_sheet.jpg}"; th="${3:-0.3}"
ffmpeg -hide_banner -loglevel error -y -i "$in" \
  -vf "select='eq(n\,0)+gt(scene\,${th})',scale=320:-2,tile=4x3:padding=4:color=white" \
  -frames:v 1 -fps_mode vfr "$out"
echo "$out"

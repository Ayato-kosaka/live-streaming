#!/usr/bin/env bash
# **配り終わったことを、下流（`配りが赤いを issue に映す`）に名指しで伝える。**
#
# `firebase-hosting-deploy-prod.yml` の2か所から呼ぶ（なぜ `workflow_run` では
# 届かないかは、あちらの注）:
#
# - 配る job の最後の step（`if: always()`。**赤い回こそ下流に伝えたい**）
# - `wake_only`（繋ぎだけ確かめる）の回の job
#
# 中身が1本なので、繋ぎだけ確かめる回で緑なら、配る回でも同じ字が走る。
#
# 要るもの（環境変数）: GH_TOKEN（`actions: write`）・REPO・REF・APPLY・FOR_RUN
set -euo pipefail
api="repos/$REPO/actions/workflows/ship_down.yml/runs?per_page=1"
before="$(gh api "$api" --jq '.workflow_runs[0].id // 0')"
gh workflow run ship_down.yml --repo "$REPO" --ref "$REF" \
  -f apply="$APPLY" -f for_run="$FOR_RUN"

# **押しただけでは足りない。** 本当に run が増えたかを見る。
# ここを省くと、押せなくなった日に**緑のまま静かに止まる**——
# それがこの係を足した理由そのもの
got=0
for _ in $(seq 1 30); do
  sleep 3
  after="$(gh api "$api" --jq '.workflow_runs[0].id // 0')"
  if [ "$after" -gt "$before" ]; then
    got="$after"
    break
  fi
done
if [ "$got" = "0" ]; then
  echo "::error::配りが赤いを issue に映す、を押したのに run が増えませんでした"
  exit 1
fi
{
  echo "### 配りが赤いを issue に映す、を起こしました"
  echo ""
  echo "- run: https://github.com/$REPO/actions/runs/$got"
  echo "- この run（\`$FOR_RUN\`）の終わりを待ってから読みます"
  if [ "$APPLY" != "true" ]; then
    echo "- **見るだけ**（\`wake_only\` なので issue は動きません）"
  fi
} >> "$GITHUB_STEP_SUMMARY"

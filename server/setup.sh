#!/bin/bash
# 블로그 로그인 비밀번호와 GitHub 토큰을 Cloudflare 에 넣는다. 터미널에서 직접 실행한다.
# 입력은 화면에 보이지 않고 이 컴퓨터에 저장하지 않는다. 비밀번호나 토큰을 바꿀 때도 다시 실행하면 된다.
set -euo pipefail
cd "$(dirname "$0")"
[ -t 0 ] || { echo "터미널에서 직접 실행하세요." >&2; exit 1; }
wrangler=$(command -v wrangler || ls ../../../app/{*,*/web}/node_modules/.bin/wrangler 2>/dev/null | head -1 || true)
[ -n "$wrangler" ] || { echo "Cloudflare 도구(wrangler)를 찾지 못했습니다." >&2; exit 1; }

echo "1. 블로그 비밀번호 (8자 이상, 다른 곳에서 쓰지 않는 것)"
read -r -s -p "   비밀번호: " p1; echo
read -r -s -p "   한 번 더: " p2; echo
[ "$p1" == "$p2" ] || { echo "두 입력이 다릅니다. 아무것도 바꾸지 않았습니다." >&2; exit 1; }
[ ${#p1} -ge 8 ] || { echo "8자 이상이어야 합니다. 아무것도 바꾸지 않았습니다." >&2; exit 1; }

echo "2. GitHub 토큰 (이미 넣었고 비밀번호만 바꾸는 중이면 그냥 Enter)"
echo "   열리는 화면에서 Only select repositories 를 누르고 zoo3323.github.io 를 고른 뒤 Generate token"
read -r -p "   Enter 를 누르면 토큰 만드는 화면을 엽니다 (이미 있으면 n): " go
[ "$go" == "n" ] || open 'https://github.com/settings/personal-access-tokens/new?name=joo-study+blog&description=Edit+posts+from+the+blog&target_name=zoo3323&expires_in=366&contents=write'
read -r -s -p "   토큰: " token; echo
if [ -n "$token" ]; then
  # 연결되지 않는 빈 조각을 하나 만들어 쓰기 권한을 확인한다. 저장소 내용은 바뀌지 않는다.
  code=$(printf 'header = "Authorization: Bearer %s"\n' "$token" | curl -s -K - -o /dev/null -w '%{http_code}' -X POST -d '{"content":""}' https://api.github.com/repos/zoo3323/zoo3323.github.io/git/blobs)
  [ "$code" == 201 ] || { echo "이 토큰으로는 글을 저장할 수 없습니다(응답 $code). 저장소 선택을 확인하고 다시 실행하세요. 아무것도 바꾸지 않았습니다." >&2; exit 1; }
fi

printf '%s\n%s\n%s\n' "$p1" "$token" "$(openssl rand -hex 32)" | node -e '
  const [BLOG_PASSWORD, GITHUB_TOKEN, SESSION_KEY] = require("fs").readFileSync(0, "utf8").split("\n");
  process.stdout.write(JSON.stringify({ BLOG_PASSWORD, SESSION_KEY, ...(GITHUB_TOKEN && { GITHUB_TOKEN }) }));
' | "$wrangler" pages secret bulk --project-name joo-study >/dev/null
unset p1 p2 token
"$wrangler" pages deploy --project-name joo-study --branch main --commit-dirty=true >/dev/null
echo "끝났습니다. 블로그 맨 아래 「로그인」을 누르고 방금 정한 비밀번호를 넣으세요."

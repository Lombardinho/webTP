#!/bin/sh
set -e
cd "$(dirname "$0")"
export PATH="/usr/local/bin:/opt/homebrew/bin:/usr/bin:$PATH"
if ! command -v node >/dev/null 2>&1; then
  echo "Node.js nao foi encontrado. Instale LTS em https://nodejs.org e reinicie o Touch Portal."
  exit 1
fi
exec node src/index.js

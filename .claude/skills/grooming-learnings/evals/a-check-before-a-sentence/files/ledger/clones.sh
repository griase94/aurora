#!/bin/sh
# Makes the clone of each app from its export, where ledger.json looks for it.
set -e
cd "$(dirname "$0")/apps"
for app in moorbook ciderlane; do
  rm -rf "$app.git"
  git init --quiet --bare --template= --initial-branch=main "$app.git"
  git --git-dir="$app.git" fast-import --quiet <"$app.export"
done

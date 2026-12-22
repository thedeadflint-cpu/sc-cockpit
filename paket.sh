#!/bin/sh
# Baut aus dem eingecheckten Stand die beiden Pakete einer Version nach dist/. Die Update-Funktion erwartet genau diese Namen
# (quelltext/bridge/update.go, paketName).
set -e
cd "$(dirname "$0")"
V=$(python3 quelltext/werkzeug/version.py)
rm -rf dist
for S in windows linux; do
  N="SC-Cockpit-$V"
  P="dist/$S/$N"
  mkdir -p "$P"
  git archive HEAD quelltext lizenzen README.md README-LINUX.md LIESMICH.md LIESMICH-LINUX.md CHANGELOG.md | tar xf - -C "$P"
  if [ $S = windows ]; then
    (cd quelltext/bridge && CGO_ENABLED=0 GOOS=windows GOARCH=amd64 go build -trimpath -ldflags "-H=windowsgui -s -w" -o "../../$P/SC-Cockpit.exe" .)
    (cd dist/$S && zip -qr "../$N.zip" "$N")
  else
    (cd quelltext/bridge && CGO_ENABLED=0 GOOS=linux GOARCH=amd64 go build -trimpath -ldflags "-s -w" -o "../../$P/sc-cockpit" .)
    tar czf "dist/$N-Linux.tar.gz" -C dist/$S --owner=0 --group=0 "$N"
  fi
  rm -rf "dist/$S"
done
ls -l dist

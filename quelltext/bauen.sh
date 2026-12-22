#!/bin/sh
# Baut das Linux-Programm sc-cockpit aus dem Quelltext. Voraussetzung: Go 1.24 oder neuer und Git.
# Nach Änderungen in ui/src, ui/klassik, ui/*.js oder am Wörterbuch zuerst: python3 ui/build.py
set -e
cd "$(dirname "$0")/bridge"
CGO_ENABLED=0 go build -trimpath -ldflags "-s -w" -o ../../sc-cockpit .
echo "Fertig: $(cd ../.. && pwd)/sc-cockpit"

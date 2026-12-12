#!/usr/bin/env bash
# #3605: adbrain-ca (private) is the source of the Canada landing page. Pulls its main into sites/ca (sources) and public/ca (served).
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
gh repo clone vanshulgoyal101/adbrain-ca "$tmp/ca" -- -q --depth 1
rm -rf "$root/sites/ca" "$root/public/ca"
mkdir -p "$root/sites/ca" "$root/public/ca"
cp -R "$tmp/ca/build" "$tmp/ca/film-source" "$tmp/ca/README.md" "$tmp/ca/.gitignore" "$root/sites/ca/"
cp -R "$tmp/ca/assets" "$root/public/ca/"
find "$root/sites/ca" "$root/public/ca" -name .DS_Store -delete
SITE_ASSET_PREFIX=/ca/ SITE_OUT="$root/public/ca/index.html" python3 "$root/sites/ca/build/build.py"

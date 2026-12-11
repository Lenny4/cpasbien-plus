#!/bin/sh
# Installs Cpasbien+ in Google Chrome (Linux) from the GitHub releases, with automatic updates.
#
#   sudo sh scripts/install-chrome-linux.sh             # install
#   sudo sh scripts/install-chrome-linux.sh --uninstall # remove
#
# How it works: Chrome reads "policies" from /etc/opt/chrome/policies/managed/.
# The ExtensionInstallForcelist policy makes it install the extension from our
# update file on GitHub, and check it again every few hours for new versions.
# Side effects: chrome://extensions shows the extension as installed by policy
# (it can't be disabled there), and Chrome's menu says "Managed by your organization".
set -eu

EXT_ID="iainhcpemiohdbidmfobhlemfdclhjpp"
UPDATE_URL="https://github.com/Lenny4/cpasbien-plus/releases/latest/download/updates.xml"
DIRS="/etc/opt/chrome/policies/managed"
# Chromium reads its policies elsewhere: also install there if Chromium is present.
if [ -d /etc/chromium ] || command -v chromium >/dev/null 2>&1 || command -v chromium-browser >/dev/null 2>&1; then
  DIRS="$DIRS /etc/chromium/policies/managed"
fi
FILE_NAME="cpasbien-plus.json"

if [ "$(id -u)" -ne 0 ]; then
  echo "Run this script with sudo: sudo sh $0 $*" >&2
  exit 1
fi

if [ "${1:-}" = "--uninstall" ]; then
  for d in $DIRS; do rm -f "$d/$FILE_NAME" && echo "removed $d/$FILE_NAME"; done
  echo "Done. Restart Chrome: the extension will be removed."
  exit 0
fi

for d in $DIRS; do
  mkdir -p "$d"
  if grep -ls '"ExtensionInstallForcelist"' "$d"/*.json 2>/dev/null | grep -v "/$FILE_NAME\$" >/dev/null; then
    echo "Warning: another file in $d already sets ExtensionInstallForcelist; only one of them will apply." >&2
  fi
  cat > "$d/$FILE_NAME" <<JSON
{
  "ExtensionInstallForcelist": ["$EXT_ID;$UPDATE_URL"]
}
JSON
  chmod 644 "$d/$FILE_NAME"
  echo "wrote $d/$FILE_NAME"
done
echo "Done. Restart Chrome (or open chrome://policy and click \"Reload policies\")."
echo "If you had loaded the extension's folder in developer mode, remove that copy in chrome://extensions."

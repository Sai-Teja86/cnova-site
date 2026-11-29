#!/bin/sh
# Vaultgate connector installer for Linux (systemd; x86-64 or ARM64). Run as root:
#   curl -fsSL https://cnova.in/connector/install.sh | sudo sh -s -- 'vgc1...'
# Downloads the connector program, checks its SHA-256 against the value below, installs it as the
# vaultgate-connector service and enrolls it with the code. Nothing else is changed on this machine.
set -eu
VERSION='0.3.2'
SHA_AMD64='05985605a88a352021cbac4e4e8fde808a5c8036a1c225e13737807b1ab13329'
SHA_ARM64='9f55c2ba1c902913a3cf4a97ecbf01b926ca4f3a1223323fd458be3bea237206'
BASE="${VAULTGATE_CONNECTOR_BASE:-https://cnova.in/connector}"  # tests only: the SHA-256 is checked either way
CODE="${1:-}"
[ "$(id -u)" = 0 ] || { echo "Run it as root, for example with sudo." >&2; exit 1; }
command -v systemctl >/dev/null || { echo "This needs a Linux machine with systemd." >&2; exit 1; }
case "$(uname -m)" in
  x86_64|amd64) arch=amd64; sha=$SHA_AMD64 ;;
  aarch64|arm64) arch=arm64; sha=$SHA_ARM64 ;;
  *) echo "Unsupported processor: $(uname -m) (x86-64 and ARM64 only)." >&2; exit 1 ;;
esac
if [ -z "$CODE" ]; then
  printf 'Paste the connector code from Vaultgate (Configuration > Connectors): ' >&2
  read -r CODE < /dev/tty
fi
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
echo "Downloading the Vaultgate connector $VERSION ($arch) ..."
curl -fsSL "$BASE/vaultgate-connector-$VERSION-linux-$arch" -o "$tmp/vaultgate-connector"
echo "$sha  $tmp/vaultgate-connector" | sha256sum -c --quiet - || { echo "The download doesn't match its published SHA-256: not installed." >&2; exit 1; }
chmod 755 "$tmp/vaultgate-connector"
"$tmp/vaultgate-connector" install --code "$CODE"

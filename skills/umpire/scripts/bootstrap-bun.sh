#!/bin/sh
set -eu
case "${1-}" in ""|--apply) ;; *) echo "Use bootstrap-bun.sh [--apply]" >&2; exit 2;; esac
if [ "$#" -gt 1 ]; then exit 2; fi
version=1.4.4
dir="$HOME/.umpire/runtime/bun-$version"
usable() {
	[ -x "$1" ] || return 1
	v=$("$1" --version 2>/dev/null) || return 1
	printf '%s\n' "$v" | awk -F. '
		NR == 1 && /^[0-9]+[.][0-9]+[.][0-9]+$/ {
			ok = $1 > 1 || ($1 == 1 && ($2 > 4 || ($2 == 4 && $3 >= 4)))
		}
		END { exit !(NR == 1 && ok) }
	'
}
scripts=$(CDPATH= cd -- "$(dirname "$0")" && pwd)
for bun in "$scripts/../../../runtime/bin/bun" "$(command -v bun || :)" "$dir/bun" "${BUN_INSTALL:-$HOME/.bun}/bin/bun"; do
	if usable "$bun"; then printf '%s\n' "$bun"; exit 0; fi
done
case "$(uname -s)" in
	Darwin) os=darwin; libc=;;
	Linux) os=linux; libc=; if ldd --version 2>&1 | grep -qi musl; then libc=-musl; fi;;
	*) echo "Unsupported platform. Install Bun from bun.com/docs/installation." >&2; exit 1;;
esac
case "$(uname -m)" in
	arm64|aarch64) arch=aarch64$libc;;
	x86_64|amd64) arch=x64$libc-baseline;;
	*) echo "Unsupported CPU. Install Bun from bun.com/docs/installation." >&2; exit 1;;
esac
asset=bun-$os-$arch
url=https://github.com/oven-sh/bun/releases/download/bun-v$version/$asset.zip
expected=$(awk -v file="$asset.zip" '$2 == file { print $1 }' "$scripts/bun-$version.sha256")
[ "${#expected}" = 64 ] || { echo "No pinned checksum for $asset" >&2; exit 1; }
if [ "${1-}" != --apply ]; then
	printf 'Download %s, verify SHA-256 %s and install privately at %s/bun. Repeat with --apply to approve.\n' "$url" "$expected" "$dir"
	exit 0
fi
umask 077
mkdir -p "$dir"
tmp=$(mktemp -d "$dir/.install.XXXXXXXX")
trap 'rm -rf "$tmp"' EXIT
curl -q --fail --silent --show-error --location --proto '=https' --proto-redir '=https' --max-time 180 --output "$tmp/bun.zip" "$url"
if command -v sha256sum >/dev/null 2>&1; then
	actual=$(sha256sum "$tmp/bun.zip")
else
	actual=$(shasum -a 256 "$tmp/bun.zip")
fi
[ "${actual%% *}" = "$expected" ] || { echo 'Bun checksum mismatch. Installation stopped.' >&2; exit 1; }
unzip -p "$tmp/bun.zip" "$asset/bun" > "$tmp/bun"
chmod 700 "$tmp/bun"
[ "$("$tmp/bun" --version)" = "$version" ] || exit 1
mv -f "$tmp/bun" "$dir/bun"
printf '%s\n' "$dir/bun"

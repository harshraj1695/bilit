#!/usr/bin/env bash
set -euo pipefail
test "$(uname -m)" = arm64
case "$1" in
  build)
    lib="$(brew --prefix libusb)/lib/libusb-1.0.dylib"
    lipo "$lib" -verify_arch arm64
    # Copy the real file under a stable runtime name even if Homebrew uses symlinks.
    mkdir -p printing/build
    cp -L "$lib" printing/build/libusb-1.0.dylib
    python -m PyInstaller --clean --noconfirm --onedir --target-arch arm64 \
      --name pos-print --distpath printing/dist --workpath printing/build \
      --specpath printing --collect-all escpos --add-binary "$PWD/printing/build/libusb-1.0.dylib:." printing/service.py
    root=printing/dist/pos-print
    ;;
  verify)
    mount=$(mktemp -d)
    hdiutil attach -readonly -nobrowse -mountpoint "$mount" "release/Billing-${2:?missing version}-mac-arm64.dmg"
    trap 'hdiutil detach "$mount"' EXIT
    app="$mount/Lalita POS.app/Contents"
    lipo "$app/MacOS/Lalita POS" -verify_arch arm64
    root="$app/Resources/pos-print"
    ;;
  *) exit 2 ;;
esac
test -x "$root/pos-print"
test -f "$root/_internal/libusb-1.0.dylib"
while IFS= read -r -d '' binary; do
  if file -b "$binary" | grep -q Mach-O; then
    lipo "$binary" -verify_arch arm64
    deps=$(otool -L "$binary")
    if grep -Eq '^[[:space:]]+/(opt/homebrew|usr/local|Users|Library/Frameworks/Python)' <<< "$deps"; then
      echo "External dependency in $binary" >&2
      exit 1
    fi
  fi
done < <(find "$root" -type f -print0)
env -i PATH=/usr/bin:/bin HOME="$HOME" "$root/pos-print" --self-test

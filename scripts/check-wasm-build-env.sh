#!/usr/bin/env bash
set -euo pipefail

SOURCE_DIR="${YANEURAOU_SOURCE_DIR:-}"
missing=0

check_command() {
  local command_name="$1"
  if command -v "$command_name" >/dev/null 2>&1; then
    printf 'OK      %s: %s\n' "$command_name" "$(command -v "$command_name")"
  else
    printf 'MISSING %s\n' "$command_name"
    missing=1
  fi
}

printf '%s\n' 'SHOGILAB2 YaneuraOu WASM build preflight' '---------------------------------------'
check_command emcc
check_command em++
check_command emmake
check_command node
check_command make

if [[ -z "$SOURCE_DIR" ]]; then
  printf '%s\n' 'MISSING YANEURAOU_SOURCE_DIR (set it to a local YaneuraOu checkout)'
  missing=1
elif [[ ! -f "$SOURCE_DIR/source/Makefile" ]]; then
  printf 'INVALID YANEURAOU_SOURCE_DIR: %s (source/Makefile not found)\n' "$SOURCE_DIR"
  missing=1
else
  printf 'OK      YaneuraOu source Makefile: %s\n' "$SOURCE_DIR/source/Makefile"
fi

if command -v emcc >/dev/null 2>&1; then
  printf '\nEmscripten version:\n'
  emcc --version | head -n 2
fi

if [[ "$missing" -ne 0 ]]; then
  printf '\nPreflight failed. No engine build was attempted.\n' >&2
  exit 1
fi

printf '\nPreflight passed. This only confirms tools and source paths; it does not prove that upstream YaneuraOu compiles for WASM.\n'

#!/usr/bin/env sh
# 把本目录软链到各家 agent 的 skills 目录。
# 用法: sh install.sh [--all]
set -eu

SRC=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd -P)
NAME=$(basename "$SRC")
FORCE=0
[ "${1:-}" = "--all" ] && FORCE=1

link() {
  detect_dir=$1
  skills_dir=$2
  if [ ! -d "$detect_dir" ] && [ "$FORCE" -eq 0 ]; then
    printf 'skip  %s（未检测到 %s）\n' "$skills_dir" "$detect_dir"
    return
  fi
  mkdir -p "$skills_dir"
  dst="$skills_dir/$NAME"
  if [ -L "$dst" ]; then
    cur=$(readlink "$dst")
    if [ "$cur" = "$SRC" ]; then
      printf 'ok    %s -> %s\n' "$dst" "$SRC"
    else
      printf 'skip  %s 已是指向 %s 的链接，未改动\n' "$dst" "$cur"
    fi
    return
  fi
  if [ -e "$dst" ]; then
    printf 'skip  %s 已存在（不是链接），未改动\n' "$dst"
    return
  fi
  ln -s "$SRC" "$dst"
  printf 'link  %s -> %s\n' "$dst" "$SRC"
}

link "$HOME" "$HOME/.agents/skills"
for d in .claude .codex .workbuddy .cursor .copilot .gemini; do
  link "$HOME/$d" "$HOME/$d/skills"
done
link "$HOME/.config/opencode" "$HOME/.config/opencode/skills"

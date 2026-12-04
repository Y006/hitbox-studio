#!/usr/bin/env bash
# Bootstrap only; application logic remains in backend/.
script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)" || exit 1
cd "$script_dir" || exit 1

hitbox_color=false
if [[ -t 1 && -z ${NO_COLOR+x} && ${CLICOLOR:-1} != 0 && -n ${TERM:-} && ${TERM:-} != dumb ]]; then
  hitbox_color=true
fi
for argument in "$@"; do
  [[ $argument == --no-color ]] && hitbox_color=false
done
message() {
  if $hitbox_color; then printf '\033[36m%s\033[0m\n' "$1"; else printf '%s\n' "$1"; fi
}
reset_color() { if $hitbox_color; then printf '\033[0m'; fi; }
trap reset_color EXIT
trap 'message "已取消。"; exit 130' INT
trap 'message "已取消。"; exit 143' TERM

find_python() {
  local candidate
  for candidate in python3 python python3.14 /opt/homebrew/bin/python3.14 /usr/local/bin/python3.14 /Library/Frameworks/Python.framework/Versions/Current/bin/python3; do
    command -v "$candidate" >/dev/null 2>&1 || continue
    if "$candidate" -I -S -c 'import sys; sys.exit(0 if sys.version_info >= (3, 10) else 1)' >/dev/null 2>&1; then
      hitbox_python="$candidate"
      return 0
    fi
  done
  return 1
}

if ! find_python; then
  message 'Hitbox 环境准备'
  printf '  %s\n\n' "$script_dir"
  message '没有找到可用的 Python 3.10 或更新版本。'
  hitbox_brew=''
  for candidate in brew /opt/homebrew/bin/brew /usr/local/bin/brew; do
    if command -v "$candidate" >/dev/null 2>&1; then
      hitbox_brew="$candidate"
      break
    fi
  done
  if [[ -z $hitbox_brew ]]; then
    message '未检测到 Homebrew，当前无法自动安装 Python。'
    printf '%s\n' '  请从 https://www.python.org/downloads/ 安装后，重新运行本脚本。'
    exit 1
  fi
  printf '  安装方式：%s install python@3.14\n' "$hitbox_brew"
  if [[ ! -t 0 || ! -t 1 ]]; then
    message '当前为非交互环境，未执行安装。请在终端重新运行并确认。'
    exit 1
  fi
  while true; do
    message '按 Enter 安装 Python 并继续，输入 q 取消。'
    IFS= read -r -p '  选择：' choice || exit 130
    case "$choice" in
      '') break ;;
      q|Q) message '已取消，未执行安装。'; exit 130 ;;
      *) message '请按 Enter 或输入 q。' ;;
    esac
  done
  message '正在安装 Python…'
  if $hitbox_color; then printf '\033[90m'; fi
  "$hitbox_brew" install python@3.14
  install_status=$?
  reset_color
  if [[ $install_status != 0 ]]; then
    message 'Python 安装未完成，请根据上方提示处理后重新运行。'
    exit "$install_status"
  fi
  hitbox_prefix="$("$hitbox_brew" --prefix python@3.14)" || exit 1
  hitbox_python="$hitbox_prefix/bin/python3.14"
  if ! "$hitbox_python" -I -S -c 'import sys; sys.exit(0 if sys.version_info >= (3, 10) else 1)' >/dev/null 2>&1; then
    message '安装命令已结束，但 Python 仍不可用。请重新打开终端后再试。'
    exit 1
  fi
  message 'Python 已就绪，继续运行。'
fi
reset_color
exec "$hitbox_python" -m backend "$@"

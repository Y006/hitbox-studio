"""Internal Python entry used by the two root-level wrappers."""
import sys

if __name__ == '__main__':
    if sys.version_info < (3, 10):
        print('请使用 Python 3.10 或更新版本运行此工具。', file=sys.stderr)
        raise SystemExit(1)
    from .cli import main
    raise SystemExit(main())

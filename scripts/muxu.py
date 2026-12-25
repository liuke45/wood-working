"""Run local and CI checks from the same entry point. Requires Python 3.11+."""

import argparse
import os
from pathlib import Path
from shutil import which
from subprocess import CalledProcessError, run

ROOT = Path(__file__).resolve().parents[1]
WEB = ROOT / 'apps/web'
API = ROOT / 'apps/api'
PYTHON = API / '.venv' / ('Scripts/python.exe' if os.name == 'nt' else 'bin/python')


def web(task: str) -> None:
    npm = which('npm.cmd' if os.name == 'nt' else 'npm')
    if not npm:
        raise SystemExit('Install Node.js and npm first.')
    print(f'[web] npm run {task}', flush=True)
    run([npm, 'run', task], cwd=WEB, check=True)


def api(module: str, *args: str) -> None:
    if not PYTHON.is_file():
        raise SystemExit('Create apps/api/.venv first. See docs/08-测试与验收/运行与验收.md')
    print(f'[api] {module}', *args, flush=True)
    run([PYTHON, '-m', module, *args], cwd=API, check=True)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('task', choices=['dev', 'serve', 'web', 'api', 'postgres', 'check'])
    task = parser.parse_args().task
    if task == 'dev':
        web('dev')
    elif task == 'serve':
        api('uvicorn', 'muxu_api.main:app', '--reload')
    elif task == 'postgres':
        if not os.environ.get('MUXU_TEST_POSTGRES_URL'):
            raise SystemExit('Set MUXU_TEST_POSTGRES_URL first. See docs/08-测试与验收/运行与验收.md')
        api('pytest', '-v', 'tests/postgres.py')
    if task in ('api', 'check'):
        api('ruff', 'check', '.')
        api('pytest')
    if task in ('web', 'check'):
        for step in ('check', 'lint', 'build', 'test:e2e'):
            web(step)


if __name__ == '__main__':
    try:
        main()
    except CalledProcessError as exc:
        raise SystemExit(exc.returncode) from None

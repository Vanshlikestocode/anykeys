#!/bin/sh
# ml/run.sh script.py args...   isolated Python, one heavy job at a time
cd "$(dirname "$0")/.."; s=$1; shift
exec /usr/bin/lockf -k /tmp/factory-heavy.lock ~/.local/share/venvs/easy-instrument/bin/python -I -u -c "import sys,runpy;sys.path.insert(0,'ml');sys.argv=sys.argv[:1]+sys.argv[1:];runpy.run_path('ml/$s',run_name='__main__')" "$@"

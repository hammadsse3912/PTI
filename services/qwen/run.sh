#!/bin/zsh
set -euo pipefail
python="${PTI_PYTHON:-$HOME/mlx-env/bin/python}"
exec "$python" "$(dirname "$0")/app.py"

#!/bin/sh
set -eu

# Resolve the application beside this shared submodule, independent of the caller's directory.
cd "$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)"

# Do not start a server with missing Java tools, or probe the retired executables.
claferc --version
clafersg --version
command -v supervisor >/dev/null 2>&1 || {
    echo "Node Supervisor is required to run start.sh." >&2
    exit 1
}

for file in *.js
do
    [ -f "$file" ] || continue
    echo "Starting $file under the supervisor."
    echo "Autorestarting on source code changes."
    echo "Polling for source code changes every minute."
    nohup supervisor -w . -p60000 "$file" </dev/null >>nohup.out 2>&1 &
    exit 0
done

echo "No server JavaScript entry point found." >&2
exit 1

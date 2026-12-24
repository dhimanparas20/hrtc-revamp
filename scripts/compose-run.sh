#!/bin/sh
# Rebuilds both services and runs the whole stack test end to end.
cd /mnt/d/0Coding/HRTC-Revamp || exit 1

echo "== rebuilding =="
docker compose up -d --build 2>&1 | tail -3
sleep 25

echo
sh scripts/compose-fullstack.sh

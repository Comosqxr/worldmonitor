#!/usr/bin/env bash
set -euo pipefail
mkdir -p android-smoke-output
log_pid=''
monitor_pid=''
collect() {
  status=$?
  trap - EXIT
  set +e
  if [ -n "$log_pid" ]; then kill "$log_pid" 2>/dev/null; fi
  if [ -n "$monitor_pid" ]; then kill "$monitor_pid" 2>/dev/null; fi
  timeout 10 adb devices -l > android-smoke-output/adb-during-test.txt 2>&1
  if timeout 5 adb get-state 2>/dev/null | grep -qx device; then
    timeout 15 adb shell getprop > android-smoke-output/device-properties.txt 2>&1
    timeout 20 adb logcat -d -t 5000 > android-smoke-output/logcat-final.txt 2>&1
    timeout 15 adb exec-out screencap -p > android-smoke-output/screen.png
  fi
  timeout 10 sudo dmesg -T > android-smoke-output/host-kernel.txt 2>&1 || true
  for f in /sys/fs/cgroup/memory.events /sys/fs/cgroup/memory.max; do
    if test -r "$f"; then cat "$f"; fi
  done > android-smoke-output/host-memory-events.txt
  exit "$status"
}
trap collect EXIT
timeout 15 adb shell getprop sys.boot_completed | tr -d '\r' | grep -qx 1
timeout 20 adb shell input keyevent 82
timeout 120 adb install -r android-output/World-Monitor-Local-Test.apk
# Capture evidence before the emulator can disappear.
timeout 540 adb logcat -v threadtime > android-smoke-output/logcat-live.txt 2>&1 &
log_pid=$!
(
  while true; do
    date -u
    free -m
    ps -eo pid,comm,rss --sort=-rss | head -12 || true
    timeout 5 adb get-state || true
    sleep 5
  done
) > android-smoke-output/resource-monitor.txt 2>&1 &
monitor_pid=$!
timeout 540 node android-port/device-smoke.mjs | tee android-smoke-output/device-news-check.txt

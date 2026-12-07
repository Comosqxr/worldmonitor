#!/usr/bin/env bash
set -euo pipefail
mkdir -p android-smoke-output
collect() {
  status=$?
  trap - EXIT
  set +e
  timeout 10 adb devices -l > android-smoke-output/adb-during-test.txt 2>&1
  timeout 15 adb shell getprop > android-smoke-output/device-properties.txt 2>&1
  timeout 20 adb logcat -d -t 5000 > android-smoke-output/logcat.txt 2>&1
  timeout 15 adb exec-out screencap -p > android-smoke-output/screen.png
  exit "$status"
}
trap collect EXIT
timeout 15 adb shell getprop sys.boot_completed | tr -d '\r' | grep -qx 1
timeout 20 adb shell input keyevent 82
timeout 120 adb install -r android-output/World-Monitor-Local-Test.apk
timeout 480 node android-port/device-smoke.mjs | tee android-smoke-output/device-news-check.txt

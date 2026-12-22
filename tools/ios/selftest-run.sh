#!/bin/bash
# Runs the iPad app's self-test in a simulator (docs/ipad-app.md). macOS only; the CI calls it (.github/workflows/ios.yml).
#
#   tools/ios/selftest-run.sh <App.app> <output folder>
#
# The app is the DEBUG build made from `npm run build:ios-test`: the page carries src/selftest/ and the app the plugin
# DioSelfTest. The page writes into its Documents/selftest folder and this script answers:
#   shot-<name>.request   -> a screenshot of the simulator into <output>/shots/<name>.png, then shot-<name>.done
#   relaunch.request      -> the app is closed and opened again (what a restart of the iPad does to it)
#   results.json          -> with "finished": true, the test is over
# Exit code: 0 when the test finished with no required step failed, 1 otherwise. Everything is copied to <output> first.
set -u
APP="${1:?path to App.app}"
OUT="${2:?output folder}"
BUNDLE_ID="com.dumaker.diorame"
DEVICE_NAME="${SELFTEST_DEVICE:-iPad Pro 13-inch}"
LIMIT_S="${SELFTEST_LIMIT_S:-900}"

mkdir -p "$OUT/shots"
log() { echo "[selftest $(date +%H:%M:%S)] $*"; }

# The newest iOS runtime that has the device.
UDID=$(xcrun simctl list devices available -j | jq -r --arg name "$DEVICE_NAME" '
  [.devices | to_entries[] | select(.key | test("iOS")) | {runtime: .key, devices: (.value | map(select(.name | startswith($name))))}
   | select(.devices | length > 0)] | sort_by(.runtime | capture("iOS-(?<a>[0-9]+)-(?<b>[0-9]+)") | [(.a | tonumber), (.b | tonumber)]) | last | .devices[0].udid // empty')
if [ -z "$UDID" ]; then
  log "no simulator named '$DEVICE_NAME'"; xcrun simctl list devices available; exit 1
fi
xcrun simctl list devices available | grep "$UDID" | tee "$OUT/simulator.txt"
xcrun simctl list runtimes >> "$OUT/simulator.txt"

log "booting $UDID"
xcrun simctl boot "$UDID" 2>/dev/null || true
xcrun simctl bootstatus "$UDID" -b > /dev/null
xcrun simctl install "$UDID" "$APP" || { log "install failed"; exit 1; }

RUN=1
launch() {
  log "launch $RUN"
  SIMCTL_CHILD_DIORAME_SELFTEST=1 SIMCTL_CHILD_DIORAME_SELFTEST_RUN=$RUN \
    xcrun simctl launch --stdout="$OUT/app-stdout-$RUN.txt" --stderr="$OUT/app-stderr-$RUN.txt" "$UDID" "$BUNDLE_ID" >> "$OUT/launch.txt" 2>&1 \
    || log "launch returned an error (see launch.txt)"
}
launch

DATA=$(xcrun simctl get_app_container "$UDID" "$BUNDLE_ID" data)
DIR="$DATA/Documents/selftest"
log "app data: $DATA"

START=$(date +%s)
FINISHED=0
while :; do
  NOW=$(date +%s)
  if [ $((NOW - START)) -gt "$LIMIT_S" ]; then log "time limit of ${LIMIT_S}s reached"; break; fi
  if [ -d "$DIR" ]; then
    for REQUEST in "$DIR"/shot-*.request; do
      [ -e "$REQUEST" ] || continue
      NAME=$(basename "$REQUEST" .request); NAME=${NAME#shot-}
      xcrun simctl io "$UDID" screenshot --type=png "$OUT/shots/$NAME.png" > /dev/null 2>&1 && log "shot $NAME" || log "shot $NAME FAILED"
      rm -f "$REQUEST"; touch "$DIR/shot-$NAME.done"
    done
    if [ -e "$DIR/relaunch.request" ]; then
      rm -f "$DIR/relaunch.request"
      xcrun simctl terminate "$UDID" "$BUNDLE_ID" > /dev/null 2>&1
      sleep 2
      RUN=$((RUN + 1)); launch
    fi
    if [ -e "$DIR/results.json" ] && jq -e '.finished == true' "$DIR/results.json" > /dev/null 2>&1; then FINISHED=1; break; fi
  fi
  if ! xcrun simctl spawn "$UDID" launchctl list 2>/dev/null | grep -q "$BUNDLE_ID"; then
    # Not running: a crash, unless a relaunch is on its way.
    sleep 3
    if ! xcrun simctl spawn "$UDID" launchctl list 2>/dev/null | grep -q "$BUNDLE_ID" && [ ! -e "$DIR/relaunch.request" ]; then
      log "the app is not running (crashed?)"
      xcrun simctl io "$UDID" screenshot --type=png "$OUT/shots/zz-not-running.png" > /dev/null 2>&1
      break
    fi
  fi
  sleep 0.5
done

xcrun simctl io "$UDID" screenshot --type=png "$OUT/shots/zz-last.png" > /dev/null 2>&1
[ -d "$DIR" ] && cp -R "$DIR"/. "$OUT/" 2>/dev/null
rm -f "$OUT"/*.done "$OUT"/*.request
# Crash reports of the app, if any.
find ~/Library/Logs/DiagnosticReports -name 'App*' -newermt "@$START" -exec cp {} "$OUT/" \; 2>/dev/null
xcrun simctl terminate "$UDID" "$BUNDLE_ID" > /dev/null 2>&1
xcrun simctl shutdown "$UDID" > /dev/null 2>&1

if [ "$FINISHED" != 1 ]; then log "the self-test did NOT finish"; [ -e "$OUT/log.txt" ] && tail -40 "$OUT/log.txt"; exit 1; fi
jq -r '.steps[] | "\(if .ok == true then "ok  " elif .ok == "warn" then "WARN" else "FAIL" end)  \(.id)  \(.ms)ms  \(.detail // "")"' "$OUT/results.json"
FAILED=$(jq '[.steps[] | select(.ok == false)] | length' "$OUT/results.json")
log "finished: $FAILED required step(s) failed"
[ "$FAILED" = 0 ]

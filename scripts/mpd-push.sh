#!/usr/bin/env bash
# Pushes MPD's current track to the now-playing widget. Runs alongside your normal
# Last.fm scrobbler; it does not scrobble anything itself.
# Usage: WIDGET_URL="https://nowsekuji.onrender.com/webhook?key=SECRET" ./mpd-push.sh
# Needs: mpc, curl, jq
set -u
: "${WIDGET_URL:?set WIDGET_URL to https://<host>/webhook?key=<WEBHOOK_SECRET>}"

push() {
    local state artist title album duration elapsed
    state=$(mpc status '%state%' 2>/dev/null) || return
    IFS=$'\t' read -r artist title album < <(mpc current -f '%artist%\t%title%\t%album%')
    duration=$(mpc status '%totaltime%' | awk -F: '{ s=0; for (i=1;i<=NF;i++) s=s*60+$i; print s }')
    elapsed=$(mpc status '%currenttime%' | awk -F: '{ s=0; for (i=1;i<=NF;i++) s=s*60+$i; print s }')
    jq -n --arg state "$state" --arg artist "$artist" --arg title "$title" --arg album "$album" \
          --argjson duration "${duration:-0}" --argjson elapsed "${elapsed:-0}" \
          '{state: $state, artist: $artist, title: $title, album: $album, duration: $duration, elapsed: $elapsed}' |
        curl -s -m 10 -o /dev/null -X POST -H 'Content-Type: application/json' --data @- "$WIDGET_URL"
}

push
# Re-push on every player change, and every 2 minutes as a keep-alive (also wakes Render's free tier)
while true; do
    timeout 120 mpc idle player >/dev/null 2>&1
    push
done

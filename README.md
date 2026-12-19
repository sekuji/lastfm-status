# lastfm-nowplaying
https://nowsekuji.onrender.com/

## Setup (free, keeps your Last.fm scrobbling as-is)

The widget no longer reads from the Last.fm API (reading now needs a Pro key). Your players
keep scrobbling to Last.fm and *also* tell this server what's playing.

Env vars (set at least one source):

| Var | Source |
|---|---|
| `WEBHOOK_SECRET` | Push: Web Scrobbler webhook + `scripts/mpd-push.sh` → `POST /webhook?key=<secret>` |
| `DISCORD_USER_ID` | Spotify (any device) via Discord presence through [Lanyard](https://github.com/Phineas/lanyard) — join their Discord server |
| `LISTENBRAINZ_USERNAME` / `LISTENBRAINZ_TOKEN` | optional |
| `LASTFM_API_KEY` + `LASTFM_USERNAME` | optional, only works with a Last.fm Pro key |

- **Web Scrobbler:** Settings → Accounts → Webhook → add `https://<host>/webhook?key=<secret>`
- **MPD:** `WIDGET_URL="https://<host>/webhook?key=<secret>" scripts/mpd-push.sh` (needs `mpc`, `curl`, `jq`)

## Top artists / tracks loop (no live data)

`/top` shows 5 random picks from your top artists and tracks, fading from one to the next.
`/live` shows the live track, or this loop when nothing has played for 30 minutes.
Options: `/top?type=artists|tracks|mix&n=5`.

The Last.fm API needs Pro for this, so the list comes from your browser instead:

1. Open `https://www.last.fm/user/<you>/library` while logged in.
2. DevTools → Console → paste `scripts/lastfm-top-export.js` (change `PERIOD` at the top if you like) → Enter.
3. Paste the copied JSON into `data/top.json` (format: `data/top.sample.json`), commit and push.
   Re-run whenever you want fresh stats.

## Visualizer (no names, no upkeep)

`/visualizer` is a wide audio-visualizer banner. While a live source (Discord via Lanyard, or the
webhook) reports music it pulses fast, in a shape unique to each song; otherwise it ripples slowly.
It never shows artist or song names and needs no data files.

Options: `?accent=blue|purple|pink|orange|red|green|gray|<hex>` (AniList profile colours),
`&w=600&h=80` (size), `&bg=1` (AniList card background).

AniList "About": `~~~img100%(https://<host>/visualizer?accent=blue)~~~`

## Favourite artist card (static)

`/favourite` (and `/now-playing`, the URL used in profile CSS) shows a fixed "favourite artist" card: photo (`assets/favourite.jpg`), name, rotating
song titles and animated visualizer bars, in the original widget palette. Edit `FAVOURITE` in
`index.js` to change it. `?bg=1` adds a dark card background (default: transparent).

Use it as an image or in CSS:

```css
background-image: url("https://<host>/favourite");
```

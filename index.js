import fetch from 'node-fetch';
import dotenv from 'dotenv';
import express from 'express';
import nunjucks from 'nunjucks';
import crypto from 'crypto';
import fs from 'fs';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;
app.use(express.json({ limit: '200kb' }));

nunjucks.configure('views', {
    autoescape: true,
    express: app
});

// ---- Sources (all optional; the first one that reports a playing track wins) ----
// 1. Push webhook: Web Scrobbler "Webhook" + scripts/mpd-push.sh POST here. Needs WEBHOOK_SECRET.
// 2. Lanyard (Discord presence): Spotify on any device + other "Listening to" activities. Needs DISCORD_USER_ID.
// 3. ListenBrainz playing-now. Needs LISTENBRAINZ_USERNAME.
// 4. Last.fm API. Needs LASTFM_API_KEY + LASTFM_USERNAME (since Dec 2026 the key must be Pro).
const WEBHOOK_SECRET = process.env.WEBHOOK_SECRET;
const DISCORD_USER_ID = process.env.DISCORD_USER_ID;
const LISTENBRAINZ_USERNAME = process.env.LISTENBRAINZ_USERNAME;
const LISTENBRAINZ_TOKEN = process.env.LISTENBRAINZ_TOKEN; // optional, improves cover lookup
const LASTFM_API_KEY = process.env.LASTFM_API_KEY;
const LASTFM_USERNAME = process.env.LASTFM_USERNAME;
const USER_AGENT = 'now-playing-widget/2.0';

const DEFAULT_COVER = 'data:image/png;base64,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';

if (!WEBHOOK_SECRET && !DISCORD_USER_ID && !LISTENBRAINZ_USERNAME && !(LASTFM_API_KEY && LASTFM_USERNAME)) {
    console.warn('No live source configured - only the top-artists loop (data/top.json) will be shown.');
}

// Visualization configuration
const CONFIG = {
    num_bars: 24,
    gap_size: 3,
    bar_width: 5,
    bar_color: 'rgb(201,215,227)',
    bar_length: 12,
    get container_width() {
        return this.num_bars * this.bar_width + (this.num_bars - 1) * this.gap_size;
    }
};

function truncateText(text, maxWidth, charWidth = 7) {
    const maxChars = Math.floor(maxWidth / charWidth);
    return text.length > maxChars ? text.slice(0, maxChars - 3) + '...' : text;
}

function timeAgo(ms) {
    const min = Math.round((Date.now() - ms) / 60000);
    if (min < 1) return 'just now';
    if (min < 60) return `${min}m ago`;
    const h = Math.round(min / 60);
    return h < 24 ? `${h}h ago` : `${Math.round(h / 24)}d ago`;
}

async function fetchJson(url, headers = {}) {
    const response = await fetch(url, { headers: { 'User-Agent': USER_AGENT, ...headers } });
    if (!response.ok) throw new Error(`${response.status} ${response.statusText} for ${url.split('?')[0]}`);
    return response.json();
}

// Convert image URL to Base64 for embedding in SVG (external images are blocked in <img> SVGs)
const imageCache = new Map();
async function fetchImageAsBase64(url) {
    if (imageCache.has(url)) return imageCache.get(url);
    try {
        const response = await fetch(url, { headers: { 'User-Agent': USER_AGENT } });
        if (!response.ok) return null;
        const buffer = await response.arrayBuffer();
        const mimeType = response.headers.get('content-type') || 'image/jpeg';
        const data = `data:${mimeType};base64,${Buffer.from(buffer).toString('base64')}`;
        if (imageCache.size > 20) imageCache.clear();
        imageCache.set(url, data);
        return data;
    } catch (error) {
        console.error('Error converting image to Base64:', error.message);
        return null;
    }
}

// Cover lookup for sources that don't send artwork
const coverCache = new Map();
async function findCoverUrl({ artist, title, album, releaseMbid }) {
    const key = `${artist}|${title}`;
    if (coverCache.has(key)) return coverCache.get(key);

    let url = null;
    try {
        if (!releaseMbid && LISTENBRAINZ_TOKEN) {
            const q = new URLSearchParams({ artist_name: artist, recording_name: title });
            if (album) q.set('release_name', album);
            const meta = await fetchJson(`https://api.listenbrainz.org/1/metadata/lookup/?${q}`,
                { Authorization: `Token ${LISTENBRAINZ_TOKEN}` });
            releaseMbid = meta.caa_release_mbid || meta.release_mbid;
        }
        if (releaseMbid) {
            const res = await fetch(`https://coverartarchive.org/release/${releaseMbid}/front-250`,
                { method: 'HEAD', headers: { 'User-Agent': USER_AGENT } });
            if (res.ok) url = res.url;
        }
        if (!url) {
            // iTunes Search API: free, no key
            const q = new URLSearchParams({ term: `${artist} ${title}`, entity: 'song', limit: '1' });
            const data = await fetchJson(`https://itunes.apple.com/search?${q}`);
            const art = data.results?.[0]?.artworkUrl100;
            if (art) url = art.replace('100x100bb', '300x300bb');
        }
    } catch (error) {
        console.error('Cover lookup failed:', error.message);
    }

    if (coverCache.size > 200) coverCache.clear();
    coverCache.set(key, url);
    return url;
}

// ---------------- Source 1: push webhook ----------------
// Keeps the current track in memory. A track expires after its duration (+ grace) so a
// crashed player doesn't show "now playing" forever.
let pushed = null;     // { artist, title, album, coverUrl, startedAt, duration, playing, updatedAt }
let lastPlayed = null; // { artist, title, coverUrl, at }

function safeEqual(a, b) {
    const ba = Buffer.from(String(a ?? '')), bb = Buffer.from(String(b ?? ''));
    return ba.length === bb.length && crypto.timingSafeEqual(ba, bb);
}

function rememberLastPlayed(track) {
    if (track?.artist && track?.title) {
        lastPlayed = { artist: track.artist, title: track.title, coverUrl: track.coverUrl, at: Date.now() };
    }
}

// Accepts Web Scrobbler webhook events, or a simple
// { state: "playing"|"paused"|"stopped", artist, title, album, duration, coverUrl } body.
app.post('/webhook', (req, res) => {
    if (!WEBHOOK_SECRET || !safeEqual(req.query.key, WEBHOOK_SECRET)) {
        return res.status(403).send('forbidden');
    }
    const body = req.body || {};
    let event, track;

    if (body.eventName) {
        // Web Scrobbler
        const song = body.data?.song || {};
        const p = song.processed || {}, q = song.parsed || {}, m = song.metadata || {};
        event = { nowplaying: 'playing', resumedplaying: 'playing', paused: 'paused',
                  scrobble: body.data?.currentlyPlaying === false ? 'stopped' : null }[body.eventName];
        track = {
            artist: p.artist || q.artist,
            title: p.track || q.track,
            album: p.album || q.album,
            duration: Number(p.duration || q.duration) || null,
            coverUrl: q.trackArt || m.trackArtUrl || null,
            elapsed: Number(q.currentTime) || 0
        };
    } else {
        event = body.state;
        track = {
            artist: body.artist, title: body.title, album: body.album,
            duration: Number(body.duration) || null, coverUrl: body.coverUrl || null,
            elapsed: Number(body.elapsed) || 0
        };
    }

    if (event === 'playing' && track.artist && track.title) {
        pushed = { ...track, startedAt: Date.now() - track.elapsed * 1000, playing: true, updatedAt: Date.now() };
        rememberLastPlayed(pushed);
    } else if (event === 'paused' || event === 'stopped') {
        if (pushed) pushed.playing = false;
    }
    res.status(200).send('ok');
});

function getPushedTrack() {
    if (!pushed?.playing) return null;
    const ttl = pushed.duration ? (pushed.duration + 30) * 1000 : 10 * 60 * 1000;
    if (Date.now() - pushed.startedAt > ttl) { pushed.playing = false; return null; }
    return pushed;
}

// ---------------- Source 2: Lanyard (Discord presence) ----------------
function discordAssetUrl(appId, asset) {
    if (!asset) return null;
    if (asset.startsWith('mp:')) return `https://media.discordapp.net/${asset.slice(3)}`;
    if (asset.startsWith('spotify:')) return `https://i.scdn.co/image/${asset.slice(8)}`;
    return appId ? `https://cdn.discordapp.com/app-assets/${appId}/${asset}.png` : null;
}

async function getLanyardTrack() {
    const { data } = await fetchJson(`https://api.lanyard.rest/v1/users/${DISCORD_USER_ID}`);
    if (data.listening_to_spotify && data.spotify) {
        const s = data.spotify;
        return {
            artist: s.artist?.replace(/;/g, ','),
            title: s.song,
            album: s.album,
            coverUrl: s.album_art_url
        };
    }
    // Any other "Listening to ..." activity (type 2), e.g. MPD / foobar / browser RPC plugins
    const a = data.activities?.find(x => x.type === 2 && x.details);
    if (a) {
        return {
            artist: (a.state || a.name || '').replace(/^by /i, ''),
            title: a.details,
            album: a.assets?.large_text,
            coverUrl: discordAssetUrl(a.application_id, a.assets?.large_image)
        };
    }
    return null;
}

// ---------------- Source 3: ListenBrainz ----------------
async function getListenBrainzTrack() {
    const data = await fetchJson(
        `https://api.listenbrainz.org/1/user/${encodeURIComponent(LISTENBRAINZ_USERNAME)}/playing-now`);
    const listen = data.payload?.listens?.[0];
    if (!listen) return null;
    const meta = listen.track_metadata || {};
    return {
        artist: meta.artist_name || 'Unknown artist',
        title: meta.track_name || 'Unknown track',
        album: meta.release_name,
        releaseMbid: meta.additional_info?.release_mbid
    };
}

// ---------------- Source 4: Last.fm (Pro key) ----------------
async function getLastFmTrack() {
    const url = `https://ws.audioscrobbler.com/2.0/?method=user.getrecenttracks&user=${LASTFM_USERNAME}&api_key=${LASTFM_API_KEY}&format=json&limit=1`;
    const data = await fetchJson(url);
    if (data.error) throw new Error(`Last.fm: ${data.message}`);
    const track = data.recenttracks?.track?.[0];
    if (!track || track['@attr']?.nowplaying !== 'true') return null;
    let coverUrl = track.image?.[track.image.length - 1]?.['#text'] || null;
    if (coverUrl && coverUrl.includes('2a96cbd8b46e442fc41c2b86b821562f')) coverUrl = null; // placeholder star
    return { artist: track.artist['#text'], title: track.name, coverUrl };
}

const SOURCES = [
    WEBHOOK_SECRET && ['webhook', async () => getPushedTrack()],
    DISCORD_USER_ID && ['discord', getLanyardTrack],
    LISTENBRAINZ_USERNAME && ['listenbrainz', getListenBrainzTrack],
    LASTFM_API_KEY && LASTFM_USERNAME && ['lastfm', getLastFmTrack]
].filter(Boolean);

async function getCurrentTrack() {
    for (const [name, get] of SOURCES) {
        try {
            const track = await get();
            if (track?.artist && track?.title) return { ...track, source: name };
        } catch (error) {
            console.error(`[${name}]`, error.message);
        }
    }
    return null;
}

// ---------------- Rendering ----------------
function buildView({ nowPlaying, title, artist, cover }) {
    return {
        nowPlaying,
        title,
        artist,
        cover: cover || DEFAULT_COVER,
        isDefaultCover: !cover,
        bar_color: CONFIG.bar_color,
        bar_positions: Array.from({ length: CONFIG.num_bars },
            (_, i) => i * (CONFIG.bar_width + CONFIG.gap_size)),
        bar_width: CONFIG.bar_width,
        bar_length: CONFIG.bar_length,
        container_width: CONFIG.container_width,
        num_bars: CONFIG.num_bars
    };
}

async function resolveCover(track) {
    const url = track.coverUrl || await findCoverUrl(track);
    return url ? fetchImageAsBase64(url) : null;
}

async function getWidgetData() {
    const track = await getCurrentTrack();
    if (track) {
        if (track.source !== 'webhook') rememberLastPlayed(track);
        return buildView({
            nowPlaying: true,
            title: truncateText(track.title, 220),
            artist: truncateText(track.artist, 185),
            cover: await resolveCover(track)
        });
    }
    if (lastPlayed && Date.now() - lastPlayed.at < LAST_PLAYED_WINDOW) {
        // Recently stopped: show the last track this server saw, with flat bars
        return buildView({
            nowPlaying: false,
            title: truncateText(`${lastPlayed.artist} – ${lastPlayed.title}`, 220),
            artist: `Last played • ${timeAgo(lastPlayed.at)}`,
            cover: lastPlayed.coverUrl ? await fetchImageAsBase64(lastPlayed.coverUrl) : null
        });
    }
    return null; // caller falls back to the top-artists loop
}

// ---------------- Top artists / tracks loop (no live data) ----------------
// data/top.json is made with scripts/lastfm-top-export.js (run in your browser on last.fm).
const LAST_PLAYED_WINDOW = 30 * 60 * 1000;
const TOP_FILE = new URL('./data/top.json', import.meta.url);
const SLOT_SECONDS = 4;

function loadTop() {
    try {
        return JSON.parse(fs.readFileSync(TOP_FILE, 'utf8'));
    } catch {
        return null;
    }
}
const TOP = loadTop();

function shuffle(list) {
    const a = [...list];
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
}

function usableImage(url) {
    return url && !url.includes('2a96cbd8b46e442fc41c2b86b821562f') ? url : null;
}

const artistCoverCache = new Map();
async function findArtistCover(artist) {
    if (artistCoverCache.has(artist)) return artistCoverCache.get(artist);
    let url = null;
    try {
        const q = new URLSearchParams({ term: artist, entity: 'album', attribute: 'artistTerm', limit: '1' });
        const data = await fetchJson(`https://itunes.apple.com/search?${q}`);
        const art = data.results?.[0]?.artworkUrl100;
        if (art) url = art.replace('100x100bb', '300x300bb');
    } catch (error) {
        console.error('Artist cover lookup failed:', error.message);
    }
    artistCoverCache.set(artist, url);
    return url;
}

async function coverData(getUrl) {
    const url = await getUrl();
    return (url && await fetchImageAsBase64(url)) || DEFAULT_COVER;
}

// Lit bars = plays relative to the #1 entry of the same list
function meter(plays, max) {
    const lit = max && plays ? Math.max(1, Math.round((plays / max) * CONFIG.num_bars)) : 0;
    return Array.from({ length: CONFIG.num_bars }, (_, i) => ({
        x: i * (CONFIG.bar_width + CONFIG.gap_size),
        lit: i < lit,
        duration: 700 + Math.floor(Math.random() * 600),
        delay: -Math.floor(Math.random() * 1300)
    }));
}

// Card types: podium (top 3), artist, track. type: artists | tracks | mix
async function getTopView(type = 'mix', count = 5) {
    if (!TOP) return null;
    const artists = TOP.artists || [];
    const tracks = TOP.tracks || [];
    const label = TOP.period ? ` • ${TOP.period}` : '';
    const artistTotal = artists.reduce((sum, a) => sum + (a.plays || 0), 0);
    const maxArtist = artists[0]?.plays || 0;
    const maxTrack = tracks[0]?.plays || 0;
    const fmt = (n) => Number(n).toLocaleString('en-US');

    const pool = [];
    if (type !== 'tracks') {
        artists.slice(0, 15).forEach((a, i) => pool.push(async () => {
            const share = artistTotal && a.plays ? Math.round((a.plays / artistTotal) * 100) : null;
            return {
                kind: 'single',
                line1: `#${i + 1} artist${label}`,
                line2: truncateText(a.name, 220),
                line3: [a.plays && `${fmt(a.plays)} plays`, share && `${share}% of my top ${artists.length}`]
                    .filter(Boolean).join(' • '),
                cover: await coverData(() => usableImage(a.image) || findArtistCover(a.name)),
                bars: meter(a.plays, maxArtist)
            };
        }));
    }
    if (type !== 'artists') {
        tracks.slice(0, 15).forEach((t, i) => pool.push(async () => ({
            kind: 'single',
            line1: `#${i + 1} track${label}`,
            line2: truncateText(t.title, 220),
            line3: truncateText([t.artist, t.plays && `${fmt(t.plays)} plays`].filter(Boolean).join(' • '), 220, 6),
            cover: await coverData(async () => usableImage(t.image) || findCoverUrl({ artist: t.artist, title: t.title })),
            bars: meter(t.plays, maxTrack)
        })));
    }
    if (!pool.length) return null;

    const builders = [];
    if (type !== 'tracks' && artists.length >= 3) {
        builders.push(async () => {
            const podium = await Promise.all(artists.slice(0, 3).map(async (a, i) => ({
                x: 12 + i * 102,
                rank: `#${i + 1}`,
                name: truncateText(a.name, 66, 6.5),
                plays: a.plays ? fmt(a.plays) : '',
                cover: await coverData(() => usableImage(a.image) || findArtistCover(a.name))
            })));
            return { kind: 'podium', line1: `Top 3 artists${label}`, podium, cover: podium[0].cover };
        });
    }
    const limit = Math.max(1, Math.min(count, 8));
    builders.push(...shuffle(pool).slice(0, limit - builders.length));
    const items = await Promise.all(builders.map(build => build()));

    const n = items.length;
    const slot = 100 / n;
    const fade = Math.min(3, slot / 4);
    return {
        items,
        cycle: n * SLOT_SECONDS,
        slot_seconds: SLOT_SECONDS,
        k: { inEnd: fade.toFixed(2), outStart: (slot - fade).toFixed(2), outEnd: slot.toFixed(2) },
        single: n === 1,
        bar_color: CONFIG.bar_color,
        bar_width: CONFIG.bar_width,
        bar_length: CONFIG.bar_length
    };
}

function sendSvg(res, template, data) {
    res.setHeader('Content-Type', 'image/svg+xml');
    // Stop GitHub's image proxy (camo) and browsers from caching
    res.setHeader('Cache-Control', 'no-cache, no-store, max-age=0, must-revalidate');
    res.render(template, data);
}

// The live card (playing track, else top loop) is still available here
app.get('/live', async (req, res) => {
    const live = await getWidgetData();
    if (live) return sendSvg(res, 'now-playing.html.j2', live);
    const top = await getTopView(req.query.type);
    if (top) return sendSvg(res, 'top.svg.j2', top);
    sendSvg(res, 'now-playing.html.j2',
        buildView({ nowPlaying: false, title: 'Awaiting music', artist: 'Status • Offline' }));
});

// ---------------- Visualizer (no names, no data files) ----------------
// Busy while something plays (from the live sources), a slow ripple when idle.
// ?accent=blue|purple|pink|orange|red|green|gray|<hex>  ?w=600&h=80  ?bg=1 (AniList card background)
const ANILIST_ACCENTS = {
    blue: '#3db4f2', purple: '#c063ff', pink: '#fc9dd6', orange: '#ef881a',
    red: '#e13333', green: '#4cca51', gray: '#677b94'
};

function parseAccent(value) {
    if (ANILIST_ACCENTS[value]) return ANILIST_ACCENTS[value];
    return /^[0-9a-f]{6}$/i.test(value || '') ? `#${value}` : ANILIST_ACCENTS.blue;
}

function mixWithWhite(hex, amount) {
    const n = parseInt(hex.slice(1), 16);
    const mix = (c) => Math.round(c + (255 - c) * amount);
    return `rgb(${mix(n >> 16)},${mix((n >> 8) & 255)},${mix(n & 255)})`;
}

// Deterministic random, so the same song always draws the same shape
function seededRandom(text) {
    let h = 2166136261;
    for (const ch of text) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
    return () => {
        h = (h + 0x6D2B79F5) | 0;
        let t = Math.imul(h ^ (h >>> 15), 1 | h);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

function buildVisualizer({ playing, seed, width, height }) {
    const barWidth = 4, gap = 3;
    const count = Math.max(8, Math.floor((width + gap) / (barWidth + gap)));
    const offset = (width - (count * (barWidth + gap) - gap)) / 2;
    const rand = seededRandom(seed);
    // A smooth per-song contour: a few sine waves with song-specific frequencies and phases
    const waves = Array.from({ length: 3 }, () => ({ f: 1 + rand() * 4, p: rand() * Math.PI * 2, a: 0.4 + rand() * 0.6 }));
    const contour = (t) => waves.reduce((sum, w) => sum + w.a * (0.5 + 0.5 * Math.sin(w.f * Math.PI * t + w.p)), 0)
        / waves.reduce((sum, w) => sum + w.a, 0);

    const bars = [];
    for (let i = 0; i < count; i++) {
        const fromCenter = Math.abs(i - (count - 1) / 2) / ((count - 1) / 2); // 0 middle -> 1 edges
        let hi, lo, duration, delay;
        if (playing) {
            hi = (0.35 + 0.65 * contour(fromCenter)) * (1 - 0.5 * fromCenter);
            lo = 0.12 + 0.2 * rand();
            duration = 320 + Math.floor(rand() * 420);
            delay = -Math.floor(rand() * 800);
        } else {
            hi = 0.22 * (1 - 0.55 * fromCenter) + 0.04;
            lo = 0.35;
            duration = 2800;
            delay = -Math.round((1 - fromCenter) * 2800); // ripple outward from the centre
        }
        const barHeight = Math.max(barWidth, hi * height * 0.92);
        bars.push({
            x: (offset + i * (barWidth + gap)).toFixed(1),
            y: ((height - barHeight) / 2).toFixed(1),
            h: barHeight.toFixed(1),
            lo: lo.toFixed(2),
            duration,
            delay
        });
    }
    return { bars, barWidth };
}

app.get('/visualizer', async (req, res) => {
    const width = Math.min(Math.max(Number(req.query.w) || 600, 120), 1600);
    const height = Math.min(Math.max(Number(req.query.h) || 80, 24), 400);
    const accent = parseAccent(String(req.query.accent || '').toLowerCase());
    const track = await getCurrentTrack();
    const playing = Boolean(track);
    const { bars, barWidth } = buildVisualizer({
        playing,
        seed: playing ? `${track.artist}|${track.title}` : 'idle',
        width,
        height
    });
    sendSvg(res, 'visualizer.svg.j2', {
        width, height, bars, barWidth, playing,
        background: req.query.bg === '1',
        accent,
        light: mixWithWhite(accent, 0.45)
    });
});

// ---------------- Favourite artist card (static, zero upkeep) ----------------
// Works as <img> or as a CSS background-image. ?bg=1 adds a dark card background.
const FAVOURITE = {
    name: 'Lil Peep',
    label: 'favourite artist',
    image: new URL('./assets/favourite.jpg', import.meta.url),
    songs: ['Star Shopping', 'Benz Truck', 'Awful Things', 'Beamer Boy', 'Save That Shit',
            'Crybaby', 'The Way I See Things', 'Witchblades', 'Hellboy', 'Cry Alone']
};
const FAVOURITE_SONG_SECONDS = 3;
// Same palette as the original now-playing widget
const PALETTE = {
    bar: 'rgb(201,215,227)',
    name: 'rgb(220,220,230)',
    muted: 'rgb(139,160,178)'
};
const FAVOURITE_PHOTO = (() => {
    try {
        return `data:image/jpeg;base64,${fs.readFileSync(FAVOURITE.image).toString('base64')}`;
    } catch {
        return DEFAULT_COVER;
    }
})();

// /now-playing is the URL already used in profile CSS
app.get(['/favourite', '/now-playing'], (req, res) => {
    // Same size and layout as the original now-playing widget (320x84)
    const width = 320, height = 84;
    // Bars fill the area right of the photo, always moving, shaped by the artist's name
    const barsLeft = 85, barsWidth = width - barsLeft - 10;
    const { bars, barWidth } = buildVisualizer({ playing: true, seed: FAVOURITE.name, width: barsWidth, height: 20 });

    const n = FAVOURITE.songs.length;
    const slot = 100 / n, fade = Math.min(3, slot / 4);
    sendSvg(res, 'favourite.svg.j2', {
        width, height,
        palette: PALETTE,
        background: req.query.bg === '1',
        fav: FAVOURITE,
        photo: FAVOURITE_PHOTO,
        bars, barWidth, barsLeft, barsWidth,
        cycle: n * FAVOURITE_SONG_SECONDS,
        slot_seconds: FAVOURITE_SONG_SECONDS,
        k: { inEnd: fade.toFixed(2), outStart: (slot - fade).toFixed(2), outEnd: slot.toFixed(2) }
    });
});

// Always the top loop, never live. ?type=artists|tracks|mix&n=5
app.get('/top', async (req, res) => {
    const top = await getTopView(req.query.type, Number(req.query.n) || 5);
    if (!top) return res.status(404).send('No data/top.json yet - see README.');
    sendSvg(res, 'top.svg.j2', top);
});

app.get('/', (req, res) => {
    res.send('Visit <a href="/now-playing">/now-playing</a> or <a href="/top">/top</a>.');
});

app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT} (sources: ${SOURCES.map(s => s[0]).join(', ')}; top list: ${TOP ? 'loaded' : 'none'})`);
});

// Builds data/top.json from your Last.fm library pages - no API key needed.
// It only reads the page you have open (no background requests).
//
// 1. Open https://www.last.fm/user/<you>/library/artists?date_preset=LAST_30_DAYS
//    (other presets: LAST_7_DAYS, LAST_90_DAYS, LAST_180_DAYS, LAST_365_DAYS, ALL)
// 2. F12 -> Console -> paste this whole file -> Enter.
// 3. Open .../library/tracks?date_preset=LAST_30_DAYS and run it again.
// 4. After the second run the combined JSON is on your clipboard:
//    paste it into data/top.json, commit, push.
(() => {
    const STORE = 'nowplaying-top-export';
    const LABELS = { LAST_7_DAYS: 'last 7 days', LAST_30_DAYS: 'last 30 days', LAST_90_DAYS: 'last 90 days',
                     LAST_180_DAYS: 'last 6 months', LAST_365_DAYS: 'last year', ALL: 'all time' };

    const kind = location.pathname.match(/\/library\/(artists|tracks)/)?.[1];
    if (!kind) return console.error('Open your library ARTISTS or TRACKS page first (…/library/artists or …/library/tracks).');

    const clean = (s) => (s || '').replace(/\s+/g, ' ').trim();
    const decode = (seg) => decodeURIComponent(seg.replace(/\+/g, ' '));
    // /music/Artist  or  /music/Artist/_/Track
    const parseHref = (href) => {
        const m = new URL(href, location.origin).pathname.match(/^\/music\/([^/]+)(?:\/_\/([^/]+))?\/?$/);
        return m ? { artist: decode(m[1]), track: m[2] ? decode(m[2]) : null } : null;
    };
    const playsIn = (el) => {
        const bar = el.querySelector('[class*="count-bar-value"]');
        const t = clean(bar ? bar.textContent : el.textContent);
        const m = t.match(/(\d[\d,.\s\u00a0]*)\s*(scrobbles?|plays?|odtworze|scrobbli)/i) || (bar && t.match(/(\d[\d,.\s\u00a0]*)/));
        return m ? Number(m[1].replace(/[^\d]/g, '')) || null : null;
    };
    const imageIn = (el) => {
        const src = el.querySelector('img')?.src;
        return src && /lastfm|fastly/.test(src) ? src.replace(/\/i\/u\/[^/]+\//, '/i/u/300x300/') : null;
    };

    // Each entry's "row": the smallest ancestor of its link that also contains a play count
    // The real list (not the grey loading placeholders); fall back to the main content area
    const main = document.querySelector('.chartlist:not(.chartlist__placeholder)')
        || document.querySelector('main, #content, [role="main"]') || document.body;
    const seen = new Set();
    const entries = [];
    for (const a of main.querySelectorAll('a[href*="/music/"]')) {
        const info = parseHref(a.getAttribute('href'));
        if (!info || (kind === 'artists') !== !info.track) continue;
        const key = `${info.artist}|${info.track}`;
        if (seen.has(key)) continue;
        let row = a.parentElement;
        for (let i = 0; i < 6 && row && playsIn(row) === null; i++) row = row.parentElement;
        if (!row || playsIn(row) === null) continue;
        seen.add(key);
        entries.push({ ...info, plays: playsIn(row), image: imageIn(row) });
    }

    if (!entries.length) {
        const sample = main.querySelector('a[href*="/music/"]');
        console.error('Still found nothing. Please send Claude this:', JSON.stringify({
            url: location.href, title: document.title,
            musicLinks: main.querySelectorAll('a[href*="/music/"]').length,
            sampleRow: sample?.parentElement?.parentElement?.parentElement?.outerHTML.replace(/\s+/g, ' ').slice(0, 1200)
        }));
        return;
    }

    const saved = JSON.parse(localStorage.getItem(STORE) || '{}');
    const preset = new URLSearchParams(location.search).get('date_preset');
    saved.period = LABELS[preset] || saved.period || 'recent';
    saved.updated = new Date().toISOString().slice(0, 10);
    if (kind === 'artists') {
        saved.artists = entries.slice(0, 25).map(e => ({ name: e.artist, plays: e.plays, image: e.image }));
    } else {
        saved.tracks = entries.slice(0, 25).map(e => ({ artist: e.artist, title: e.track, plays: e.plays, image: e.image }));
    }
    localStorage.setItem(STORE, JSON.stringify(saved));

    const json = JSON.stringify({ updated: saved.updated, period: saved.period,
                                  artists: saved.artists || [], tracks: saved.tracks || [] }, null, 2);
    copy(json);
    const other = kind === 'artists' ? 'tracks' : 'artists';
    console.log(`Got ${entries.length} ${kind} (top: ${entries[0].track || entries[0].artist}, ${entries[0].plays} plays).`);
    console.log(saved[other]
        ? 'Done - both lists are on your clipboard. Paste into data/top.json.'
        : `Now open …/library/${other}${location.search} and run this again.`);
})();

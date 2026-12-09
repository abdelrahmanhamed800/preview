/* Clock for the site, centred under the hero.
   Split-flap board: each unit is a card that flips down on change.
   Today's date follows in Gregorian and Hijri. Client-side only: Intl for the
   time zone and the Umm al-Qura calendar, no network calls, no keys. */
(function () {
    'use strict';

    var TZ = 'Africa/Cairo';
    var root = document.documentElement;

    function lang() { return root.lang === 'en' ? 'en' : 'ar'; }

    var fmtTime = new Intl.DateTimeFormat('en-GB', {
        timeZone: TZ, hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false
    });

    function dateLine(d) {
        try {
            return new Intl.DateTimeFormat(lang() === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', {
                timeZone: TZ, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
            }).format(d);
        } catch (e) { return ''; }
    }

    function hijriLine(d) {
        try {
            return new Intl.DateTimeFormat(lang() === 'ar' ? 'ar-SA-u-ca-islamic-umalqura-nu-latn' : 'en-u-ca-islamic-umalqura', {
                timeZone: TZ, day: 'numeric', month: 'long', year: 'numeric'
            }).format(d);
        } catch (e) {
            try {
                return new Intl.DateTimeFormat(lang() === 'ar' ? 'ar-SA-u-nu-latn' : 'en', {
                    timeZone: TZ, day: 'numeric', month: 'long', year: 'numeric'
                }).format(d);
            } catch (e2) { return ''; }
        }
    }

    var css = '' +
        '.hc{margin-top:34px;display:flex;flex-direction:column;align-items:center;text-align:center;width:100%;' +
            '--face:#f4eee1;--face-2:#e8dfcd;--num:#241f1c;--seam:rgba(36,31,28,.22);--stack:#d6cdba}' +
        '[data-theme="dark"] .hc{--face:#f2ecdf;--face-2:#e5ddcc;--num:#221d1a;--seam:rgba(36,31,28,.22);--stack:#574d44}' +
        '.hc-kicker{font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:var(--accent-strong);font-weight:600;margin-bottom:20px}' +
        '.hc-live{display:inline-block;width:7px;height:7px;border-radius:999px;background:var(--accent);margin-inline-end:8px;vertical-align:middle;animation:hc-live 2s ease-in-out infinite}' +
        '@keyframes hc-live{0%,100%{opacity:.35;transform:scale(.85)}50%{opacity:1;transform:scale(1.15)}}' +
        '.hc-flip{display:flex;align-items:flex-start;justify-content:center;gap:16px;direction:ltr;margin-bottom:20px;' +
            '--cw:106px;--ch:136px;--fs:72px}' +
        '.fc-wrap{position:relative}' +
        '.fc{position:relative;width:var(--cw);height:var(--ch);border-radius:11px;perspective:5000px;' +
            'filter:drop-shadow(0 12px 20px rgba(28,22,20,.16))}' +
        '.fc-sm{--cw:64px;--ch:82px;--fs:44px}' +
        '.fc-h,.fc-fl{position:absolute;left:0;width:100%;height:50%;overflow:hidden;background:var(--face);color:var(--num)}' +
        '.fc-h .g,.fc-fl .g{position:absolute;left:0;width:100%;height:var(--ch);line-height:var(--ch);text-align:center;' +
            'font-family:"Inter","IBM Plex Sans Arabic",sans-serif;font-weight:400;font-size:var(--fs);' +
            'font-variant-numeric:tabular-nums;letter-spacing:0}' +
        '.fc-top{top:0;border-radius:11px 11px 3px 3px;background:linear-gradient(180deg,var(--face) 0%,var(--face-2) 100%)}' +
        '.fc-bot{bottom:0;border-radius:3px 3px 11px 11px;background:linear-gradient(180deg,var(--face-2) 0%,var(--face) 100%)}' +
        '.fc-top .g{top:0}' +
        '.fc-bot .g{bottom:0}' +
        '.fc-fl{z-index:3;backface-visibility:hidden;display:none;will-change:transform}' +
        '.fc-ft{top:0;border-radius:11px 11px 3px 3px;transform-origin:50% 100%;' +
            'background:linear-gradient(180deg,var(--face) 0%,var(--face-2) 100%);box-shadow:0 2px 6px rgba(0,0,0,.12)}' +
        '.fc-fb{bottom:0;border-radius:3px 3px 11px 11px;transform-origin:50% 0;transform:rotateX(90deg);' +
            'background:linear-gradient(180deg,var(--face-2) 0%,var(--face) 100%);box-shadow:0 -2px 6px rgba(0,0,0,.1)}' +
        '.fc::after{content:"";position:absolute;left:0;right:0;top:50%;height:1px;margin-top:-.5px;background:var(--seam);z-index:6}.fc::before{content:"";position:absolute;left:0;right:0;top:50%;height:1px;margin-top:.5px;background:rgba(255,255,255,.45);z-index:6}' +
        '.hc-flip .fc-wrap:nth-child(3){margin-left:12px}.fc-stack{position:absolute;left:6px;right:6px;bottom:-7px;height:7px;border-radius:0 0 8px 8px;' +
            'background:repeating-linear-gradient(to bottom,var(--stack) 0 1.5px,transparent 1.5px 3.5px);opacity:.85}' +
        '.hc-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}' +
        '.hc-tz{font-size:11px;color:var(--ink-soft);letter-spacing:.08em;margin-bottom:10px}' +
        '.hc-date{font-size:15px;color:var(--ink);font-weight:500}' +
        '.hc-hijri{font-size:12.5px;color:var(--ink-soft);margin-top:6px}' +
        '.hc-hijri b{font-weight:600;font-size:10.5px;letter-spacing:.08em;text-transform:uppercase;color:var(--accent-strong)}' +
        '@media (min-width:768px){.hc{margin-top:40px}.hc-flip{--cw:172px;--ch:216px;--fs:116px;gap:24px;margin-bottom:24px}' +
            '.fc-sm{--cw:104px;--ch:132px;--fs:70px}.hc-date{font-size:16px}}' +
        '@media (prefers-reduced-motion:reduce){.hc-live{animation:none}}';

    var style = document.createElement('style');
    style.id = 'hc-style';
    style.textContent = css;
    document.head.appendChild(style);

    var box = document.createElement('section');
    box.className = 'hc';
    box.id = 'hero-clock';
    box.innerHTML =
        '<div class="hc-kicker"><span class="hc-live" aria-hidden="true"></span><span data-ar="الساعة" data-en="Clock"></span></div>' +
        '<div class="hc-flip" aria-hidden="true"></div>' +
        '<span class="hc-sr" id="hc-sr"></span>' +
        '<div class="hc-tz" data-ar="القاهرة" data-en="Cairo"></div>' +
        '<div class="hc-date" id="hc-date"></div>' +
        '<div class="hc-hijri"><b data-ar="هجري" data-en="Hijri"></b> <span id="hc-hijri"></span></div>';

    function place() {
        var hero = document.querySelector('.hero');
        if (hero && hero.parentNode) { hero.parentNode.insertBefore(box, hero.nextSibling); return; }
        var main = document.querySelector('main') || document.body;
        main.appendChild(box);
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', place);
    else place();

    var elDate = box.querySelector('#hc-date');
    var elHijri = box.querySelector('#hc-hijri');
    var elSr = box.querySelector('#hc-sr');
    var board = box.querySelector('.hc-flip');

    var reduced = false;
    try { reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { reduced = false; }

    /* ---- split-flap cards ---- */

    function makeCard(small) {
        var wrap = document.createElement('div');
        wrap.className = 'fc-wrap';
        var card = document.createElement('div');
        card.className = 'fc' + (small ? ' fc-sm' : '');
        card.innerHTML =
            '<div class="fc-h fc-top"><span class="g"></span></div>' +
            '<div class="fc-h fc-bot"><span class="g"></span></div>' +
            '<div class="fc-fl fc-ft"><span class="g"></span></div>' +
            '<div class="fc-fl fc-fb"><span class="g"></span></div>';
        var stack = document.createElement('div');
        stack.className = 'fc-stack';
        wrap.appendChild(card);
        wrap.appendChild(stack);
        var q = function (s) { return card.querySelector(s); };
        return {
            wrap: wrap,
            topG: q('.fc-top .g'),
            botG: q('.fc-bot .g'),
            ft: q('.fc-ft'),
            fb: q('.fc-fb'),
            ftG: q('.fc-ft .g'),
            fbG: q('.fc-fb .g'),
            value: null,
            target: null,
            busy: false,
            dur: small ? 330 : 420
        };
    }

    function showStatic(c, top, bot) {
        c.topG.textContent = top;
        c.botG.textContent = bot;
    }

    function runFlip(c) {
        if (c.target === c.value || c.busy) return;
        var old = c.value, next = c.target;
        c.busy = true;
        showStatic(c, next, old);
        c.ftG.textContent = old;
        c.fbG.textContent = next;
        c.ft.style.display = 'block';
        c.fb.style.display = 'block';
        c.ft.style.transform = 'rotateX(0deg)';
        c.fb.style.transform = 'rotateX(90deg)';
        var t = c.dur;
        var a1 = c.ft.animate(
            [{ transform: 'rotateX(0deg)', filter: 'brightness(1)' }, { transform: 'rotateX(-90deg)', filter: 'brightness(.84)' }],
            { duration: t * 0.45, easing: 'ease-in', fill: 'forwards' }
        );
        var a2 = c.fb.animate(
            [{ transform: 'rotateX(90deg)', filter: 'brightness(.78)' }, { transform: 'rotateX(0deg)', filter: 'brightness(1)' }],
            { duration: t * 0.55, delay: t * 0.45, easing: 'cubic-bezier(.22,.72,.28,1)', fill: 'forwards' }
        );
        var done = function () {
            c.value = next;
            showStatic(c, c.value, c.value);
            c.ft.style.display = 'none';
            c.fb.style.display = 'none';
            try { a1.cancel(); a2.cancel(); } catch (e) {}
            c.busy = false;
            if (c.target !== c.value) runFlip(c);
        };
        if (a2.finished && a2.finished.then) a2.finished.then(done).catch(function () {});
        else window.setTimeout(done, t);
    }

    function setCard(c, v) {
        if (c.target === v) return;
        c.target = v;
        if (c.value === null || reduced) { c.value = v; showStatic(c, v, v); return; }
        runFlip(c);
    }

    var cHH = makeCard(false), cMM = makeCard(false), cSS = makeCard(true);
    board.appendChild(cHH.wrap);
    board.appendChild(cMM.wrap);
    board.appendChild(cSS.wrap);

    var tickTimer = 0;

    function paintClock() {
        var d = new Date();
        var parts = fmtTime.formatToParts(d);
        var o = {};
        for (var i = 0; i < parts.length; i++) o[parts[i].type] = parts[i].value;
        setCard(cHH, o.hour);
        setCard(cMM, o.minute);
        setCard(cSS, o.second);
        var sr = o.hour + ':' + o.minute + ':' + o.second;
        if (elSr.textContent !== sr) elSr.textContent = sr;
        var dl = dateLine(d);
        if (elDate.textContent !== dl) elDate.textContent = dl;
        var hl = hijriLine(d);
        if (elHijri.textContent !== hl) elHijri.textContent = hl;
    }

    function scheduleTick() {
        window.clearTimeout(tickTimer);
        tickTimer = window.setTimeout(function () { paintClock(); scheduleTick(); }, 1000 - (Date.now() % 1000) + 10);
    }

    function paintLabels() {
        var l = lang();
        Array.prototype.forEach.call(box.querySelectorAll('[data-ar]'), function (el) {
            el.textContent = el.getAttribute('data-' + l) || '';
        });
    }

    function paintAll() { paintLabels(); paintClock(); }

    new MutationObserver(function () { paintAll(); })
        .observe(root, { attributes: true, attributeFilter: ['lang', 'dir', 'data-theme'] });

    document.addEventListener('visibilitychange', function () {
        if (document.hidden) {
            window.clearTimeout(tickTimer);
        } else {
            paintClock();
            scheduleTick();
        }
    });

    paintAll();
    scheduleTick();
})();

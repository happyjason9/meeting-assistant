// ============================================================================
// 聖誕節主題（樣式見 christmas.css；素材 assets/christmas/，由 gen_xmas.py 產生）
//
// 只在節日期間生效：每年 12/15～12/26 在 <html> 加上 .theme-christmas，其餘日期什麼都不做。
// 原站每 300 秒整頁 reload，日期一過自動恢復原樣，不需要手動關。
// 測試或提早／延後關閉：把 CHRISTMAS_FORCE 改成 true／false（null = 依日期）。
//
// 必須排在 redesign.js 之前執行（manifest 的 js 順序）：redesign.js 啟動時就可能顯示
// 空狀態畫面，class 要先加好，聖誕版空狀態才會套上。
// ============================================================================

(function () {
    'use strict';

    const CHRISTMAS_FORCE = null;

    const SNOW_DENSITY = 1 / 16000;            // 每平方 px 幾片雪（1920×1080 約 130 片）
    const SNOW_MAX = 160;
    const SNOW_FPS = 30;                        // 看板整天開著，飄雪不需要 60fps

    const SLEIGH_FIRST_DELAY_MS = 6000;        // 載入後第一次飛過的時間
    const SLEIGH_INTERVAL_MS = [35000, 70000]; // 之後每隔多久飛過一次
    const SLEIGH_FLIGHT_MS = [9000, 12000];    // 飛越整個畫面的時間
    const SLEIGH_WIDTH_PX = [230, 300];


    const today = new Date();
    const month = today.getMonth() + 1;
    const day = today.getDate();
    const inSeason = month === 12 && day >= 15 && day <= 26;
    if (!(CHRISTMAS_FORCE === null ? inSeason : CHRISTMAS_FORCE)) return;

    const root = document.documentElement;
    root.classList.add('theme-christmas');

    const asset = function (name) { return chrome.runtime.getURL('assets/christmas/' + name); };
    // CSS 的 ::before / ::after（標題、空狀態）要用到的圖：content script CSS 的相對路徑會以網頁為基準解析，
    // 這裡先把 extension 內的完整網址寫進變數
    root.style.setProperty('--xmas-tree', 'url("' + asset('tree.svg') + '")');
    root.style.setProperty('--xmas-lights', 'url("' + asset('lights.svg') + '")');

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // ---- 背景：星空、雪地、兩側雪松（疊在背景與卡片之間，卡片的毛玻璃會把它們柔化） ----
    const sky = document.createElement('div');
    sky.className = 'christmas-sky';
    sky.innerHTML =
        '<div class="christmas-stars"></div>' +
        '<div class="christmas-ground"></div>' +
        '<img class="christmas-pine christmas-pine-tall" alt="" src="' + asset('pine-tall.svg') + '">' +
        '<img class="christmas-pine christmas-pine-small" alt="" src="' + asset('pine-small.svg') + '">';
    document.body.appendChild(sky);


    // 字串 → 一串 0~1 的固定亂數（FNV-1a 雜湊 + mulberry32）。
    // 依會議名稱決定裝飾：同一場會議每次 reload 結果相同，不會每 5 分鐘亂跳。
    function seededRandom(text) {
        let h = 2166136261;
        for (let i = 0; i < text.length; i++) {
            h ^= text.charCodeAt(i);
            h = Math.imul(h, 16777619);
        }
        return function () {
            h = (h + 0x6D2B79F5) | 0;
            let t = Math.imul(h ^ (h >>> 15), 1 | h);
            t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    }

    // 裝飾都加在列的最後面、絕對定位不佔格：不影響 td:nth-child 欄位索引（翻譯、搜尋都靠它）
    function addDecoration(row, cls, file, style) {
        const img = document.createElement('img');
        img.className = cls;
        img.alt = '';
        img.src = asset(file);
        Object.assign(img.style, style);
        row.appendChild(img);
        return img;
    }

    const rows = document.querySelectorAll('.tbl-content tbody tr');
    const keyOf = function (row) { return row.textContent.replace(/\s/g, ''); };

    // ---- 彩燈：約三成卡片下緣垂掛一串（垂在卡片之間的空隙裡，不擋文字） ----
    const LIGHTS_CHANCE = 0.3;
    const LIGHTS_X = [6, 40];              // 左緣位置（卡片寬度 %）
    const LIGHTS_W = [36, 54];             // 寬度（卡片寬度 %）

    const hasLights = [];
    rows.forEach(function (row, index) {
        if (index === rows.length - 1) return; // 最後一張下面沒有下一張卡片，燈會被捲動區底部切掉
        const r = seededRandom(keyOf(row) + '#lights');
        if (r() >= LIGHTS_CHANCE) return;
        const lerp = function (range) { return range[0] + r() * (range[1] - range[0]); };
        const x = lerp(LIGHTS_X), w = lerp(LIGHTS_W);
        // 用 div + 橫向重複的背景，不用 <img>：燈串高度固定（塞得進卡片間 30px 的空隙），寬度只決定燈串多長
        const lights = document.createElement('div');
        lights.className = 'card-lights';
        lights.style.left = x.toFixed(1) + '%';
        lights.style.width = Math.min(w, 96 - x).toFixed(1) + '%';
        row.appendChild(lights);
        hasLights[index] = true;
    });

    // ---- 積雪：約四成卡片上緣堆一段雪（第一張卡片上方空間不夠，雪會被捲動區頂端切掉；
    //      上一張卡片垂著彩燈的也跳過，燈和雪會疊在同一條縫裡） ----
    const SNOW_CAP_CHANCE = 0.4;
    const SNOW_CAP_X = [4, 58];            // 左緣位置（卡片寬度 %）
    const SNOW_CAP_W = [18, 30];           // 寬度（卡片寬度 %）

    rows.forEach(function (row, index) {
        if (index === 0 || hasLights[index - 1]) return;
        const r = seededRandom(keyOf(row) + '#snow');
        if (r() >= SNOW_CAP_CHANCE) return;
        const lerp = function (range) { return range[0] + r() * (range[1] - range[0]); };
        addDecoration(row, 'card-snow', 'snow-cap.svg', {
            left: lerp(SNOW_CAP_X).toFixed(1) + '%',
            width: lerp(SNOW_CAP_W).toFixed(1) + '%',
            transform: r() < 0.5 ? 'scaleX(-1)' : ''   // 翻轉一半，雪丘形狀不會每張都一樣
        });
    });

    // ---- 冬青：約三成卡片角落別一枝（左上角靠近會議時間文字，機率較低、也較小） ----
    const HOLLY_CHANCE = 0.32;
    const HOLLY_CORNERS = [['tr', 0.45, [64, 84]], ['br', 0.35, [64, 84]], ['tl', 0.2, [52, 64]]];

    rows.forEach(function (row) {
        const r = seededRandom(keyOf(row) + '#holly');
        if (r() >= HOLLY_CHANCE) return;
        let pick = r(), corner = HOLLY_CORNERS[0];
        for (let i = 0; i < HOLLY_CORNERS.length; i++) {
            if (pick < HOLLY_CORNERS[i][1]) { corner = HOLLY_CORNERS[i]; break; }
            pick -= HOLLY_CORNERS[i][1];
        }
        addDecoration(row, 'card-holly card-holly-' + corner[0], 'holly.svg', {
            width: Math.round(corner[2][0] + r() * (corner[2][1] - corner[2][0])) + 'px'
        });
    });

    if (reducedMotion) return;

    // ---- 飄雪：一張全螢幕 canvas，疊在卡片之前、表頭之下 ----
    // 放在卡片前面而不是後面：雪在毛玻璃後面動，卡片每一幀都要重算模糊，太吃效能。
    function startSnow() {
        const canvas = document.createElement('canvas');
        canvas.className = 'christmas-snow';
        document.body.appendChild(canvas);
        const ctx = canvas.getContext('2d');
        let w = 0, h = 0, flakes = [];

        function makeFlake(anywhere) {
            const depth = Math.random();            // 0 = 遠（小、慢、淡），1 = 近
            return {
                x: Math.random() * w,
                y: anywhere ? Math.random() * h : -10,
                r: 0.8 + depth * 2.6,
                vy: 18 + depth * 42,                // px / 秒
                drift: 8 + Math.random() * 18,      // 左右飄的幅度
                phase: Math.random() * Math.PI * 2,
                freq: 0.3 + Math.random() * 0.6,
                alpha: 0.35 + depth * 0.5
            };
        }

        function resize() {
            const dpr = window.devicePixelRatio || 1;
            w = window.innerWidth;
            h = window.innerHeight;
            canvas.width = Math.round(w * dpr);
            canvas.height = Math.round(h * dpr);
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            const target = Math.min(SNOW_MAX, Math.round(w * h * SNOW_DENSITY));
            while (flakes.length < target) flakes.push(makeFlake(true));
            flakes.length = target;
        }
        resize();
        window.addEventListener('resize', resize);

        let last = 0;
        function frame(now) {
            requestAnimationFrame(frame);           // 分頁隱藏時瀏覽器會自動暫停 rAF
            if (now - last < 1000 / SNOW_FPS - 2) return;
            const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
            last = now;
            ctx.clearRect(0, 0, w, h);
            ctx.fillStyle = '#ffffff';
            for (let i = 0; i < flakes.length; i++) {
                const f = flakes[i];
                f.y += f.vy * dt;
                f.phase += f.freq * dt;
                if (f.y > h + 10) { flakes[i] = makeFlake(false); continue; }
                const x = f.x + Math.sin(f.phase) * f.drift;
                ctx.globalAlpha = f.alpha;
                ctx.beginPath();
                ctx.arc(x, f.y, f.r, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.globalAlpha = 1;
        }
        requestAnimationFrame(frame);
    }
    startSnow();

    // ---- 聖誕老人雪橇：偶爾從標題列飛過 ----
    // 直接嵌 SVG（不是 <img>），christmas.css 才能讓馴鹿的腿跑動、星屑閃爍。畫面朝右，往左飛時整個水平翻轉。
    const DEER =
        '<g class="deer-legs-back"><path d="M14 30 L4 40 M17 31 L9 43"/></g>' +
        '<g class="deer-legs-front"><path d="M40 31 L52 37 M43 30 L54 32"/></g>' +
        '<ellipse cx="9" cy="22" rx="3.5" ry="2.5" class="deer-body"/>' +
        '<ellipse cx="27" cy="27" rx="17" ry="8" class="deer-body"/>' +
        '<path d="M37 24 Q45 18 47 9 L54 11 Q50 22 44 31 Z" class="deer-body"/>' +
        '<ellipse cx="54" cy="10" rx="7.5" ry="4.5" transform="rotate(18 54 10)" class="deer-body"/>' +
        '<path d="M48 6 L44 2 L49 4 Z" class="deer-body"/>' +
        '<path d="M51 5 L47 -5 M49 0 L43 -2 M48 -3 L49 -10 M54 5 L56 -5 M55 0 L61 -2 M56 -3 L59 -9" class="deer-antler"/>' +
        '<path d="M40 21 L40 34" class="deer-harness"/>';
    const SLEIGH_SVG =
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-64 -14 320 92">' +
        // 星屑尾巴
        '<g class="sleigh-dust">' +
        '<circle cx="-8" cy="50" r="2.6"/><circle cx="-22" cy="44" r="1.8"/><circle cx="-30" cy="56" r="2.2"/>' +
        '<circle cx="-42" cy="48" r="1.4"/><circle cx="-52" cy="58" r="1.6"/><circle cx="-16" cy="62" r="1.5"/>' +
        '</g>' +
        // 韁繩
        '<path d="M78 36 Q112 30 141 47 M142 46 Q168 38 190 43" fill="none" stroke="#ffd54a" stroke-width="1.3"/>' +
        // 雪橇：禮物袋、聖誕老人、車身、滑板
        '<ellipse cx="26" cy="38" rx="15" ry="16" fill="#9a6b3e"/>' +
        '<rect x="12" y="22" width="12" height="11" rx="1.5" fill="#22a05a"/><path d="M18 22 V33 M12 27.5 H24" stroke="#ffd54a" stroke-width="2"/>' +
        '<rect x="28" y="19" width="10" height="10" rx="1.5" fill="#3b82f6"/><path d="M33 19 V29 M28 24 H38" stroke="#fff" stroke-width="1.8"/>' +
        '<ellipse cx="56" cy="38" rx="12" ry="13" fill="#d62828"/>' +
        '<circle cx="60" cy="23" r="7" fill="#f6cfa7"/>' +
        '<path d="M53 24 Q60 41 67 24 Q60 29 53 24 Z" fill="#fff"/>' +
        '<path d="M53 20 Q60 7 67 20 Z" fill="#d62828"/><path d="M60 11 Q52 6 47 13" fill="none" stroke="#d62828" stroke-width="5" stroke-linecap="round"/>' +
        '<circle cx="46" cy="13" r="3.4" fill="#fff"/><rect x="52" y="18" width="16" height="4.5" rx="2.2" fill="#fff"/>' +
        '<path d="M62 36 L76 35" stroke="#d62828" stroke-width="5" stroke-linecap="round"/><circle cx="78" cy="35.5" r="3" fill="#2b2b2b"/>' +
        '<path d="M4 44 L66 44 Q78 44 82 34 Q88 30 90 36 Q88 60 66 62 L16 62 Q4 62 4 44 Z" fill="#b91c1c"/>' +
        '<path d="M4 44 L66 44 Q78 44 82 34" fill="none" stroke="#ffd54a" stroke-width="3"/>' +
        '<circle cx="40" cy="53" r="4" fill="none" stroke="#ffd54a" stroke-width="1.6"/>' +
        '<path d="M14 62 L12 70 M64 62 L66 70 M2 66 Q0 72 8 72 L80 72 Q94 72 92 60" fill="none" stroke="#ffd54a" stroke-width="3" stroke-linecap="round"/>' +
        // 兩頭馴鹿：領頭的紅鼻子
        '<g class="deer" transform="translate(100 22)">' + DEER + '</g>' +
        '<g class="deer deer-lead" transform="translate(176 16)">' + DEER + '<circle cx="61" cy="13" r="2.6" fill="#ff3b3b"/></g>' +
        '</svg>';

    function rand(min, max) { return min + Math.random() * (max - min); }

    function flySleigh() {
        const titleBar = document.querySelector('.title-bar');
        const barHeight = titleBar ? titleBar.getBoundingClientRect().height : 110;
        const width = rand(SLEIGH_WIDTH_PX[0], SLEIGH_WIDTH_PX[1]);
        const height = width * 92 / 320;
        const fromLeft = Math.random() < 0.5;
        const vw = window.innerWidth;
        const startX = fromLeft ? -width - 20 : vw + 20;
        const endX = fromLeft ? vw + 20 : -width - 20;

        const sleigh = document.createElement('div');
        sleigh.className = 'christmas-sleigh' + (fromLeft ? '' : ' christmas-sleigh-left');
        sleigh.style.width = width + 'px';
        sleigh.innerHTML = '<div class="sleigh-bob">' + SLEIGH_SVG + '</div>';
        document.body.appendChild(sleigh);

        // 緩緩的波浪：一路小幅起伏，車頭跟著上下點頭
        const yMid = Math.max(0, (barHeight - height) / 2);
        const amp = Math.min(18, yMid + 6);
        const waves = rand(1.2, 2.2);
        const phase = rand(0, Math.PI * 2);
        const SAMPLES = 48;
        const frames = [];
        for (let k = 0; k <= SAMPLES; k++) {
            const p = k / SAMPLES;
            const a = phase + p * waves * Math.PI * 2;
            const x = startX + (endX - startX) * p;
            const y = yMid + Math.sin(a) * amp;
            const slope = Math.cos(a) * amp * waves * Math.PI * 2 / Math.abs(endX - startX);
            const tilt = Math.max(-10, Math.min(10, Math.atan(slope) * 180 / Math.PI * 3)) * (fromLeft ? 1 : -1);
            frames.push({ transform: 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px) rotate(' + tilt.toFixed(1) + 'deg)' });
        }
        const anim = sleigh.animate(frames, { duration: rand(SLEIGH_FLIGHT_MS[0], SLEIGH_FLIGHT_MS[1]), easing: 'linear' });
        anim.onfinish = function () { sleigh.remove(); };
    }

    function scheduleSleigh(delay) {
        setTimeout(function () {
            if (!document.hidden) flySleigh();
            scheduleSleigh(rand(SLEIGH_INTERVAL_MS[0], SLEIGH_INTERVAL_MS[1]));
        }, delay);
    }
    scheduleSleigh(SLEIGH_FIRST_DELAY_MS);
})();

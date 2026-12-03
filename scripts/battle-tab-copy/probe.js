// Battle tab copy probe (item 32a), v1. READ ONLY: it clicks nothing, writes nothing to the page or to storage, asks no server.
// Its file is turned into the editor's copy by make.mjs in this folder (see README.md).
// How to run: in a TEAM battle (not DM), paste this into the game's DevTools console and press Enter, click the game so it
// gets the keys, then hold Tab with the mouse OFF the table until "battle-tab-copy.json" is saved to Downloads (a few
// seconds). Take a screenshot while Tab is open.
// Every nickname and clan tag is replaced by a made-up one inside this script, before the file is made; yours too.
(async () => {
    const TAG = '[KI-test] tab copy:';
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const SEL = '.BattleTabStatisticComponentStyle-container';
    let panel = null;
    for (let i = 0; i < 600 && !(panel = document.querySelector(SEL)); i++) await wait(100);
    if (!panel) return console.warn(TAG, 'no Tab screen within 60 s, nothing saved');
    if (!panel.querySelector('[class*="containerInsideTeams"]')) return console.warn(TAG, 'no team tables (DM battle?), run it in a team battle; nothing saved');

    const FAKE_NAMES = ['Falcon', 'Rivet', 'Kestrel', 'Bolt_7', 'Marauder', 'Vortex', 'Nomad', 'Quartz', 'Hexa', 'Tundra', 'Ember', 'Sable',
        'Orbit', 'Talon', 'Glint', 'Raptor', 'Cobalt', 'Drift', 'Echo_X', 'Pike', 'Mantis', 'Flint', 'Zephyr', 'Onyx', 'Lumen', 'Brisk',
        'Corsair', 'Halcyon', 'Ripple', 'Saber', 'Volt', 'Wren'];
    const FAKE_CLANS = ['ACE', 'NOVA', 'IRON', 'FURY', 'APEX', 'GRIT', 'ZERO', 'HAWK', 'MOSS', 'RUNE'];
    const names = new Map(); // real -> fake
    const clans = new Map();
    const fake = (map, list, real, prefix) => {
        if (!map.has(real)) map.set(real, list[map.size] ?? `${prefix}${map.size + 1}`);
        return map.get(real);
    };
    const fakeName = (real) => fake(names, FAKE_NAMES, real, 'Player');
    const fakeClan = (real) => fake(clans, FAKE_CLANS, real, 'CL');

    // The real names to scrub everywhere at the end: the owner's (stored and in the HUD) and each row's nickname.
    const extraReal = new Set();
    try {
        const own = JSON.parse(localStorage.getItem('kasp_own_player') || 'null');
        if (own && typeof own.uid === 'string' && own.uid) extraReal.add(own.uid);
    } catch { /* none stored */ }
    const hud = document.querySelector('.UserInfoContainerStyle-userNameRank');
    if (hud) for (const part of (hud.textContent || '').split(/[\[\]\s]+/)) if (part.length > 1) extraReal.add(part);

    // A nickname cell's text: "[CLAN] Name", "[CLAN]", "Name", in one text node or several.
    const scrubCellText = (text) => {
        const t = text.trim();
        if (!t) return text;
        const m = /^\[([^\]]*)\]\s*(.*)$/.exec(t);
        if (m) return `[${fakeClan(m[1])}]` + (m[2] ? ` ${fakeName(m[2])}` : '');
        if (/^\d+([.,]\d+)?%?$/.test(t)) return text; // a number, not a name
        return fakeName(t);
    };

    const PROPS = ['display', 'position', 'top', 'left', 'right', 'bottom', 'width', 'height', 'min-width', 'max-width', 'padding', 'margin',
        'flex', 'flex-direction', 'align-items', 'justify-content', 'gap', 'box-sizing', 'overflow', 'z-index',
        'font-family', 'font-size', 'font-weight', 'font-style', 'line-height', 'letter-spacing', 'text-align', 'text-transform', 'white-space',
        'color', 'background-color', 'background-image', 'background-size', 'background-position', 'background-repeat',
        'mask-image', 'mask-size', 'mask-position', 'mask-repeat', '-webkit-mask-image', '-webkit-mask-size',
        'border', 'border-top', 'border-bottom', 'border-left', 'border-right', 'border-radius', 'box-shadow', 'text-shadow', 'opacity',
        'filter', 'transform', 'vertical-align', 'table-layout', 'border-collapse', 'border-spacing', 'content'];
    const DEFAULTS = new Set(['none', 'normal', 'auto', '0px', 'static', 'visible', 'rgba(0, 0, 0, 0)', '0px none rgb(0, 0, 0)', 'repeat',
        '0% 0%', 'nowrap']);
    const styleOf = (s, pseudo) => {
        const out = {};
        for (const p of PROPS) {
            const v = s.getPropertyValue(p);
            if (v === '' || (!pseudo && p === 'content')) continue;
            if (DEFAULTS.has(v) && !['display', 'position', 'color', 'font-size', 'font-family'].includes(p)) continue;
            out[p] = v;
        }
        return out;
    };
    const pictures = new Set();
    const urls = (v) => { for (const m of String(v).matchAll(/url\("?([^")]+)"?\)/g)) pictures.add(m[1]); };

    const snap = () => {
        const origin = panel.getBoundingClientRect();
        const hovered = !!panel.querySelector('tr:hover');
        const inNickname = (el) => !!el.closest('[class*="nicknameCell"]');
        const walk = (el) => {
            const s = getComputedStyle(el);
            const r = el.getBoundingClientRect();
            const node = {
                tag: el.tagName.toLowerCase(),
                cls: [...el.classList].filter((c) => !c.startsWith('ksc-')),
                box: { x: Math.round(r.left - origin.left), y: Math.round(r.top - origin.top), w: Math.round(r.width), h: Math.round(r.height) },
                style: styleOf(s, false),
            };
            const kasp = {};
            for (const a of el.attributes) if (a.name.startsWith('data-kasp-')) kasp[a.name] = a.value;
            if (kasp['data-kasp-change']) kasp['data-kasp-change'] = fakeName(kasp['data-kasp-change']);
            if (Object.keys(kasp).length) node.kasp = kasp;
            if (el.tagName === 'IMG' && el.src) { node.src = el.src; pictures.add(el.src); }
            urls(s.backgroundImage); urls(s.maskImage); urls(s.webkitMaskImage);
            for (const pseudo of ['::before', '::after']) {
                const ps = getComputedStyle(el, pseudo);
                if (ps.content && ps.content !== 'none' && ps.content !== 'normal') {
                    (node.pseudo ||= {})[pseudo] = styleOf(ps, true);
                    urls(ps.backgroundImage); urls(ps.maskImage); urls(ps.webkitMaskImage);
                }
            }
            if (node.cls.some((c) => c.includes('selectedRowBackGround'))) node.own = true;
            node.children = [];
            for (const child of el.childNodes) {
                if (child.nodeType === Node.TEXT_NODE) {
                    if (!child.textContent.trim()) continue;
                    node.children.push({ text: inNickname(el) ? scrubCellText(child.textContent) : child.textContent });
                } else if (child.nodeType === Node.ELEMENT_NODE) node.children.push(walk(child));
            }
            return node;
        };
        return { hovered, tree: walk(panel) };
    };

    await wait(300);
    let read = snap();
    if (read.hovered) { await wait(1000); const again = snap(); if (!again.hovered) read = again; }
    if (read.hovered) console.warn(TAG, 'a row was under the mouse both times; that row shows the game\'s hover cells');

    const root = getComputedStyle(document.documentElement);
    const vars = {};
    for (const v of ['--kasp-tab-bg', '--kasp-tab-allies', '--kasp-tab-enemies', '--kasp-tab-box']) vars[v] = root.getPropertyValue(v).trim();
    const switches = {};
    for (const k of ['kasp_tabcolours', 'kasp_protectioncolours', 'kasp_turretcolours', 'kasp_battleaugments', 'kasp_theme']) switches[k] = localStorage.getItem(k);
    const marks = [...document.documentElement.attributes].filter((a) => a.name.startsWith('data-kasp-')).map((a) => a.name);

    const data = {
        version: 1, takenAt: new Date().toISOString(), em: parseFloat(getComputedStyle(panel).fontSize),
        window: { w: innerWidth, h: innerHeight }, hovered: read.hovered, vars, switches, rootMarks: marks,
        pictures: [...pictures], tree: read.tree,
    };

    // Safety net: a real name still in any text or mark value (another cell, the count under the tables) is replaced too.
    // Only texts and marks are touched, never class names, styles or addresses, so a short name cannot break them.
    const reals = [...names.keys(), ...clans.keys(), ...extraReal].filter((n) => n.length > 1).sort((a, b) => b.length - a.length);
    const scrub = (value) => {
        let v = value;
        for (const real of reals) if (v.includes(real)) v = v.split(real).join(names.get(real) ?? clans.get(real) ?? 'Player');
        return v;
    };
    // A real name that is part of a made-up one ("Bolt" in "Bolt_7") cannot be told from it, so the final check skips it.
    const fakes = [...names.values(), ...clans.values()];
    const checkable = reals.filter((r) => !fakes.some((f) => f.includes(r)));
    let leftover = 0;
    const sweep = (node) => {
        if (typeof node.text === 'string') { node.text = scrub(node.text); if (checkable.some((r) => node.text.includes(r))) leftover++; }
        if (node.kasp) for (const k of Object.keys(node.kasp)) node.kasp[k] = scrub(node.kasp[k]);
        for (const child of node.children || []) sweep(child);
    };
    sweep(data.tree);
    if (leftover) return console.warn(TAG, `${leftover} text(s) still hold a real name, nothing saved; tell the agent`);
    const text = JSON.stringify(data, null, 1);

    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    link.download = 'battle-tab-copy.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 5000);
    console.log(TAG, `saved battle-tab-copy.json: ${names.size} names and ${clans.size} clan tags replaced, ${data.pictures.length} pictures, hovered row: ${read.hovered}`);
})();

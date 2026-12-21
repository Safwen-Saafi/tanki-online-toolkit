// The tuning panel of the room's fluid doorways (type 3, build-plan 47e; the owner asked on 2026-12-21 for the room as it first was, with
// the marbled fluid of the paint test page inside the doorway of light behind each container, soft clean edges, and a panel to change its
// numbers). Part of js/containers_3d.js. It opens by itself while the fluid look is on the Containers screen and closes as the screen goes;
// every number is kept in the game page's localStorage, so a reload keeps them. When he says the look is final, his numbers become the
// starting values here and the panel goes.

// [what it changes, min, max, step, starting value, unit]
type Row = readonly [string, number, number, number, number, string];
export const FLUID_ROWS: readonly Row[] = [
    // the doorway's size (bigger than the first one, his ask; new names, so numbers kept for the first size start again)
    ['Doorway half width, at its top', 0.4, 2.5, 0.05, 1.7, ' m'], // 0
    ['Doorway top', 0.4, 2.5, 0.05, 1.2, ' m'], // 1: how high it reaches
    ['Doorway slant at its foot', 0, 1, 0.01, 0.5, ' m'], // 2: how much wider it is at its foot, each side
    ['Swirl size', 0.3, 4, 0.05, 1.4, ''], // 3
    ['Flow speed', 0, 0.4, 0.005, 0.145, ''], // 4
    ['Brightness', 0, 3, 0.01, 1.2, ''], // 5
    ['Swirl strength', 0, 2.5, 0.01, 1, ''], // 6
    ['Dark veins', 0, 1.4, 0.01, 0.6, ''], // 7
    ['Light lace', 0, 2, 0.01, 0.4, ''], // 8
    ['Brighter with the lid open', 0, 2, 0.01, 0.5, ''], // 9
    ['Faster with the lid open', 0, 6, 0.1, 2, ''], // 10
    ['Edge softness', 0, 0.5, 0.005, 0.12, ' m'], // 11: how far in from the doorway's line of light the fluid melts into it
];
// kept by row name, so a row added or moved keeps his numbers
const SAVE = 'kasp_fluid_doorway_numbers';
const starts = (): number[] => FLUID_ROWS.map((row) => row[4]);
const number = (value: unknown, start: number): number => (typeof value === 'number' && Number.isFinite(value) ? value : start);

function kept(): number[] {
    try {
        const saved: unknown = JSON.parse(globalThis.localStorage?.getItem(SAVE) ?? 'null');
        if (saved !== null && typeof saved === 'object' && !Array.isArray(saved)) return FLUID_ROWS.map(([label, , , , start]) => number((saved as Record<string, unknown>)[label], start));
    } catch {
        // a broken save: the starting values
    }
    return starts();
}

// the numbers the room reads each frame, 12 of them, in FLUID_ROWS' order
export const FLUID: number[] = kept();
while (FLUID.length < 12) FLUID.push(0);
// the numbers by row name, as they are kept and saved to a file
const named = (): Record<string, number> => Object.fromEntries(FLUID_ROWS.map(([label], n) => [label, FLUID[n] ?? 0]));

// Opens the panel at the left of the page; gives back what closes it.
export function openFluidPanel(): () => void {
    const panel = document.createElement('div');
    panel.style.cssText =
        'position:fixed;left:16px;top:84px;z-index:100000;width:300px;max-height:calc(100vh - 168px);overflow:auto;padding:10px 12px;border-radius:12px;' +
        'background:rgba(10,14,22,.82);backdrop-filter:blur(10px);border:1px solid rgba(255,255,255,.12);color:#dfe7f2;font:12px/1.35 system-ui,sans-serif;' +
        'user-select:none;pointer-events:auto';
    const head = document.createElement('div');
    head.style.cssText = 'display:flex;align-items:center;gap:8px;margin-bottom:6px;font-weight:600;font-size:13px';
    const title = document.createElement('span');
    title.textContent = 'Fluid doorways';
    title.style.flex = '1';
    const body = document.createElement('div');
    const button = (text: string, act: (one: HTMLButtonElement) => void): HTMLButtonElement => {
        const one = document.createElement('button');
        one.textContent = text;
        one.style.cssText = 'cursor:pointer;padding:3px 9px;border-radius:7px;border:1px solid rgba(255,255,255,.2);background:rgba(255,255,255,.08);color:inherit;font:inherit';
        one.addEventListener('click', () => act(one));
        return one;
    };
    // folds the panel to its title, and back
    const fold = button('Hide', (one) => {
        const hide = body.style.display !== 'none';
        body.style.display = hide ? 'none' : '';
        one.textContent = hide ? 'Show' : 'Hide';
    });
    head.append(title, fold);

    const save = (): void => {
        try {
            globalThis.localStorage?.setItem(SAVE, JSON.stringify(named()));
        } catch {
            // no room left to keep them: they still work until the page reloads
        }
    };
    const shown: (() => void)[] = [];
    FLUID_ROWS.forEach(([label, min, max, step, , unit], n) => {
        const row = document.createElement('label');
        row.style.cssText = 'display:grid;grid-template-columns:1fr 58px;gap:2px 8px;align-items:center;margin:5px 0';
        const name = document.createElement('span');
        name.textContent = label;
        const value = document.createElement('b');
        value.style.cssText = 'text-align:right;font-weight:500;color:#9fd8ff';
        const slider = document.createElement('input');
        slider.type = 'range';
        Object.assign(slider, { min: String(min), max: String(max), step: String(step) });
        slider.style.cssText = 'grid-column:1 / 3;width:100%;margin:0';
        const show = (): void => {
            slider.value = String(FLUID[n]);
            value.textContent = `${Number(FLUID[n]).toFixed(step < 0.01 ? 3 : 2)}${unit}`;
        };
        slider.addEventListener('input', () => {
            FLUID[n] = Number(slider.value);
            show();
            save();
        });
        show();
        shown.push(show);
        row.append(name, value, slider);
        body.append(row);
    });
    const tools = document.createElement('div');
    tools.style.cssText = 'display:flex;gap:8px;margin-top:8px';
    tools.append(
        button('Reset', () => {
            starts().forEach((start, n) => (FLUID[n] = start));
            shown.forEach((show) => show());
            save();
        }),
        button('Save numbers', () => {
            const link = document.createElement('a');
            link.href = URL.createObjectURL(new Blob([JSON.stringify(named(), null, 2)], { type: 'application/json' }));
            link.download = 'fluid-doorway-numbers.json';
            link.click();
            setTimeout(() => URL.revokeObjectURL(link.href), 1000);
        }),
    );
    body.append(tools);
    panel.append(head, body);
    // the game and the 3D take nothing done on the panel
    for (const type of ['pointerdown', 'mousedown', 'click', 'wheel', 'keydown', 'keyup'] as const) panel.addEventListener(type, (event) => event.stopPropagation());
    document.body.append(panel);
    return () => panel.remove();
}

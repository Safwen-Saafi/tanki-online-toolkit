// MAIN-world content script, TEMPORARY (build-plan 31a, removed by 31b): a plain test box on the combo manager's service
// (window.__kaspComboService, combos.ts), to try saving and equipping live before the real garage panel and lobby tab exist. Save,
// the saved combos as a plain list (a click equips that combo, the x deletes it), the last equip's report and the cooldown. It reads
// the game only when one of its buttons is pressed; nothing watches the page.
(function () {
    'use strict';

    const FOLD_KEY = 'kasp_combo_test_folded';
    const service = window.__kaspComboService;
    if (service === undefined) return;

    const STATUS: Readonly<Record<KaspComboReportPart['status'], string>> = {
        applied: 'changed',
        unchanged: 'already on',
        'not-owned': 'not owned, skipped',
        failed: 'FAILED',
    };

    let box: HTMLDivElement | null = null;
    let list: HTMLDivElement | null = null;
    let out: HTMLPreElement | null = null;
    let busy = false;

    function show(lines: readonly string[]): void {
        if (out !== null) out.textContent = lines.join('\n');
    }

    function partsOf(combo: KaspCombo): string[] {
        const slots: readonly KaspComboSlot[] = ['turret', 'turretAugment', 'turretSkin', 'turretShot', 'hull', 'hullAugment', 'hullSkin', 'grenade', 'drone', 'paint'];
        const lines = slots.filter((s) => combo[s] !== null).map((s) => `  ${s}: ${combo[s]?.name ?? ''}`);
        (combo.protections ?? []).forEach((p, i) => {
            if (p !== null) lines.push(`  protection ${i + 1}: ${p.name}`);
        });
        return lines;
    }

    function state(): string {
        if (!service?.ready()) return 'Garage not loaded: open the garage once this session.';
        const wait = service.cooldownMs();
        return wait > 0 ? `Cooldown: ${Math.ceil(wait / 1000)} s left` : 'Cooldown: none';
    }

    function drawList(): void {
        if (list === null || service === undefined) return;
        list.replaceChildren();
        for (const combo of service.list()) {
            const row = document.createElement('div');
            row.className = 'kasp-combo-test-item';
            const name = document.createElement('button');
            name.type = 'button';
            name.textContent = combo.name;
            name.title = partsOf(combo).join('\n');
            name.addEventListener('click', () => run(() => equip(combo)));
            const cross = document.createElement('button');
            cross.type = 'button';
            cross.textContent = 'x';
            cross.addEventListener('click', () =>
                run(() => {
                    service.remove(combo.id);
                    drawList();
                    show([state(), '', `${combo.name} deleted.`]);
                }),
            );
            row.append(name, cross);
            list.append(row);
        }
    }

    async function equip(combo: KaspCombo): Promise<void> {
        if (service === undefined) return;
        show([state(), '', `Equipping ${combo.name}...`]);
        const report = await service.equip(combo.id);
        const head =
            report.garage === 'not-loaded'
                ? ['Garage not loaded: open the garage once this session.']
                : report.reason === 'cooldown'
                  ? [`Cooldown: ${Math.ceil(report.cooldownMs / 1000)} s left, nothing sent.`]
                  : report.reason === 'busy'
                    ? ['Still equipping the last one.']
                    : report.reason === 'missing'
                      ? ['That combo is not in the list any more.']
                      : [`${combo.name}: ${report.ok ? 'done' : 'done, with failures'}`];
        show([...head, '', ...report.parts.map((p) => `${p.slot}: ${p.name}: ${STATUS[p.status]}${p.reason !== undefined ? ` (${p.reason})` : ''}`)]);
    }

    function save(): void {
        if (service === undefined) return;
        const result = service.save();
        if (result.ok) {
            drawList();
            show([state(), '', `Saved as ${result.combo.name}:`, ...partsOf(result.combo)]);
        } else {
            const why = { 'not-loaded': 'garage not loaded: open the garage once this session', empty: 'nothing worn to save', storage: 'the browser refused to save it' };
            show([state(), '', `Not saved: ${why[result.reason]}.`]);
        }
    }

    function run(task: () => void | Promise<void>): void {
        if (busy) return;
        busy = true;
        Promise.resolve()
            .then(task)
            .catch((e: unknown) => show([`Error: ${e instanceof Error ? e.message : String(e)}`]))
            .finally(() => {
                busy = false;
            });
    }

    function button(text: string, task: () => void | Promise<void>): HTMLButtonElement {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = text;
        b.addEventListener('click', () => run(task));
        return b;
    }

    function build(): void {
        box = document.createElement('div');
        box.className = 'kasp-combo-test';
        let folded = false;
        try {
            folded = localStorage.getItem(FOLD_KEY) === '1';
        } catch {
            // unfolded
        }
        box.toggleAttribute('data-folded', folded);
        const title = document.createElement('div');
        title.className = 'kasp-combo-test-title';
        title.textContent = 'Combo test (temporary)';
        title.addEventListener('click', () => {
            const now = !box?.hasAttribute('data-folded');
            box?.toggleAttribute('data-folded', now);
            try {
                localStorage.setItem(FOLD_KEY, now ? '1' : '0');
            } catch {
                // the fold is not kept
            }
        });
        const row = document.createElement('div');
        row.className = 'kasp-combo-test-row';
        row.append(
            button('Save what I wear', save),
            button('Refresh', () => {
                drawList();
                show([state()]);
            }),
        );
        list = document.createElement('div');
        list.className = 'kasp-combo-test-list';
        out = document.createElement('pre');
        out.className = 'kasp-combo-test-out';
        out.textContent = 'Press Refresh to read the game.';
        box.append(title, row, list, out);
        document.body.appendChild(box);
        drawList();
    }

    if (document.body !== null) build();
    else document.addEventListener('DOMContentLoaded', build, { once: true });
})();

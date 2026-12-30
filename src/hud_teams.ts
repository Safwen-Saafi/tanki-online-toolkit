// One colour for the allies and one for the enemies, on everything of the battle that shows a side (the owner's wish, 2026-12-29): the
// score, its bars and signs, the kill log, the radar, the names and the health bars over the tanks, the chat and the box one types in, the
// battle messages, and the signs of the flags, the balls and the points. The game writes its blue and its red as plain numbers where each
// of these is made, so the player's go in their place, once, while the game loads. The signs are pictures: they get one repainted copy each
// when the game has loaded them, in the one place where it loads all the pictures of the battle screen (src/hud_pictures.ts). Nothing of it
// runs while the game draws.
// The player's own health bar is the same blue, but it is a part with a colour of its own (src/hud_tank.ts).
import type { KaspEdit } from './patch_edits';
import { allOf, findShape } from './patch_search';
import { HUD_SIDES, HUD_SIDE_NAMES, sideColour, type HudChoices } from './hud_choices';
import { findHudSteps, handOver } from './hud_pictures';
import { healthLooks } from './hud_tank';

type Warn = (line: string) => void;

// The numbers: the edits, or null: with no colour for a side, or (with a warning) when this build of the game writes them another way.
//     this.h11p_1=LC(16737894),this.i11p_1=LC(3390463)
//     this.d1uo_1=Ae(255,102,102),this.e1uo_1=Ae(51,187,255)
export function patchHudTeams(code: string, choices: HudChoices, warn: Warn): readonly KaspEdit[] | null {
    const sides = HUD_SIDE_NAMES.flatMap((side) => {
        const colour = sideColour(choices, side);
        return colour === null ? [] : [{ side, colour }];
    });
    if (sides.length === 0) return null;
    const number = (colour: string): string => String(Number.parseInt(colour.slice(1), 16));
    const edits: KaspEdit[] = [];
    const own = healthLooks(code);
    for (const { side, colour } of sides) {
        const game = number(HUD_SIDES[side]);
        const places = allOf(code, new RegExp(`(?<![\\w$.])${game}(?![\\w$.])`, 'g'))
            .map(({ index }) => index)
            .filter((at) => own === null || at < own.at || at >= own.at + own.text.length);
        if (places.length === 0) {
            warn(`could not find the colour of the ${side} in this bundle, hud-teams hook skipped`);
            return null;
        }
        for (const at of places) edits.push({ at, length: game.length, text: number(colour) });
    }
    // the names over the tanks write theirs as a text, "#"+W0(t.m132_1,16), which loses the zeros a dark or a green colour starts with
    if (sides.some(({ colour }) => colour.startsWith('#0'))) {
        const name = findShape(code, '.fillStyle="#"+«text»(«tank».«colour»,16);var ');
        if (name === null) warn('could not find the colour of the names over the tanks in this bundle, a colour that starts with a zero shows wrong there');
        else edits.push({ at: name.at + name.text.indexOf(',16)') + ',16)'.length, length: 0, text: '.padStart(6,"0")' });
    }
    const parts = (colour: string): string => `(${[1, 3, 5].map((i) => Number.parseInt(colour.slice(i, i + 2), 16)).join()})`;
    // the chat's are the same two, written as red, green and blue
    const chat = findShape(code, 'this.«enemies»=«colour»(255,102,102),this.«allies»=«colour»(51,187,255)}');
    if (chat === null) warn("could not find the chat's team colours in this bundle, they stay the game's");
    else {
        for (const { side, colour } of sides) {
            const game = parts(HUD_SIDES[side]);
            edits.push({ at: chat.at + chat.text.indexOf(game), length: game.length, text: parts(colour) });
        }
    }
    // Two more pairs of blue and red. The words of the battle messages and of the box one types in, made in one place; and that box's frame
    // and the round button in it, whose colour is one of the whole site's: only the button gets another.
    const words = findShape(code, 'this.«enemies»=«colour»(255,124,124),this.«allies»=«colour»(80,182,255),this.«others»=«colour»(251,188,9);');
    const edge = (role: string, colour: string): string => `function «${role}»(t){return «border»(t,new «line»(«px»(2),«solid»(),new «hex»("${colour}"))),«unit»}`;
    const frames = findShape(code, edge('allies', '#00D4FF') + edge('enemies', '#FE6666'));
    const tint = (role: string): string => `function «of_${role}»(t){return «ground»(t,«site»().«${role}».«faded»(.15)),«unit»}`;
    const buttons = findShape(code, ['allies', 'enemies', 'watchers', 'all'].map(tint).join(''));
    if (words === null || frames === null || buttons === null) warn("could not find all team colours of the battle messages and the chat's box in this bundle, some stay the game's");
    // ... and the rings round the points' signs beside the score (src/hud_score.ts). (The letters in them are pictures, as the other signs.)
    const rings = findShape(code, 'this.«allies»=«colour»(0,215,255),this.«enemies»=«colour»(255,124,124),this.«side»=24}');
    if (rings === null) warn("could not find the colours of the points' rings in this bundle, they stay the game's");
    const swap = (found: { readonly at: number; readonly text: string } | null, game: string, ours: string): void => {
        if (found !== null) edits.push({ at: found.at + found.text.indexOf(game), length: game.length, text: ours });
    };
    for (const { side, colour } of sides) {
        swap(words, { allies: '(80,182,255)', enemies: '(255,124,124)' }[side], parts(colour));
        swap(rings, { allies: '(0,215,255)', enemies: '(255,124,124)' }[side], parts(colour));
        swap(frames, { allies: '"#00D4FF"', enemies: '"#FE6666"' }[side], `"${colour}"`);
        // (the site's colour, up to the call that fades it)
        if (words !== null && buttons !== null) swap(buttons, `${buttons.names['site']}().${buttons.names[side]}.`, `${words.names['colour']}${parts(colour)}.`);
    }
    return edits;
}

// The pictures: where the game puts all those of the battle screen, just loaded, beside their names, each goes through our call first. The
// edit, or null: with no colour for a side, or (with a warning) when this build of the game has other code there.
//     for(var n=G$(),i=Sq(yq(n,10)),r=n.t();r.u();){var e=r.v();i.y(new I$(Mz.zps(e),sq,e.pps_1))}var u=i;
//     if(this.j9_1=1,(t=Nf.xpr(u,EA(),this))===eq())return t;continue t;case 1:var s=t;return this.yps_1.mps_1=Uq(Bq(G$(),s)),
// The way back to a loaded picture is that module's own: a name of another module is nothing there. The aim mark's flash loads three
// pictures more at the end of the same list (patchAimFlash in src/injector.ts), which have no name here: ours ends with the names, as the
// game's own pairing does. No battle opens without this list, so whatever goes wrong in ours, the game gets its own.
//     function C$(t,n){return function(){var i=t?new wq(n):vq(n);return dq.g6g(i)}}
export function patchHudTeamPictures(code: string, choices: HudChoices, warn: Warn, isThemed = false): readonly KaspEdit[] | null {
    if (!isThemed && HUD_SIDE_NAMES.every((side) => sideColour(choices, side) === null)) return null;
    const made = findShape(
        code,
        'for(var «names»=«all»(),«asked»=«list»(«count»(«names»,10)),«walk»=«names».«each»();«walk».«more»();){var «name»=«walk».«next»();' +
            '«asked».«add»(new «request»(«files».«path»(«name»),«none»,«name».«packed»))}var «both»=«asked»;' +
            'if(this.«step»=1,(«got»=«loader».«load»(«both»,«sizes»(),this))===«wait»())return «got»;continue «got»;case 1:var «pictures»=«got»;' +
            'return this.«holder».«kept»=«map»(«pairs»(«all»(),«pictures»)),'
    );
    const back = findShape(code, 'function «made»(t,n){return function(){var i=t?new «packed»(n):«loose»(n);return «maker».«make»(i)}}');
    const steps = findHudSteps(code);
    if (made === null || back === null || steps === null) {
        warn("could not find where the battle's pictures are loaded in this bundle, hud-team-pictures hook skipped");
        return null;
    }
    const { all, list, count, each, more, next, add, pictures } = made.names;
    const before = `(${all}(),`;
    const own = { held: steps.held, make: `${back.names['maker']}.${back.names['make']}` };
    const text =
        `function(n,s){try{for(var i=${list}(${count}(n,10)),r=n.${each}(),e=s.${each}();r.${more}()&&e.${more}();)` +
        `i.${add}(${handOver('team', `e.${next}()`, own, `,r.${next}()`)});return i}` +
        `catch(x){return console.warn("[KI-test] the signs of the teams stay the game's:",x),s}}(${all}(),${pictures})`;
    return [{ at: made.at + made.text.lastIndexOf(`${before}${pictures})`) + before.length, length: String(pictures).length, text }];
}

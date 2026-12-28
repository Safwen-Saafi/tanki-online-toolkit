// The Shop on one page (build-plan 35f): what the injector changes in the game's code for it, and the small object that code asks. The
// first page stays on the screen while a section is open, with that section's cards beside it (owner, 2026-12-28), where the game shows
// one or the other. Built into js/injector.js (src/injector.ts imports it); test/shop-screen.test.mjs runs it there; glass_shop.css
// gives both their places and src/modules/screens/shop_slide.ts, told by that object, moves them. Only while the "Lobby buttons" mark is on the page, asked each time the Shop draws itself: without it the
// game draws, opens and goes back as before.
import { findShape } from './patch_search';
import type { KaspEdit } from './patch_edits';

const MARK = 'data-kasp-lobby-ui';
export const OPEN_SECTION_CLASS = 'kasp-open-section';

// Shop screens that have drawn their first page alone: from there a section was opened by a click, so the game's own back closes it. A
// Shop opened straight on a section (the + in the top bar) has no first page behind it, and back goes to where the player came from.
const withFirstPage = new WeakSet<object>();
window.__kaspShop = {
    open: false,
    canClose: false,
    section: '',
    changed: null,
    drawn(screen, open) {
        if (!open) withFirstPage.add(screen);
        this.open = open && document.documentElement.hasAttribute(MARK);
        this.canClose = this.open && withFirstPage.has(screen);
        this.changed?.();
        return this.open;
    },
    shown(section) {
        this.section = String(section);
        this.changed?.();
    },
};

// The game's code, as main.ee3e6f05 writes it (every name changes with a build):
// - PICK, in the Shop's own drawing: the first page, or a section (its menu, its big picture, its cards);
// - LIST, the first page's sections, taken from the store; SELECTED, where the store keeps the open section (its id, or only its kind);
// - CARD and CARD_CLASS, the drawing of one section card; CLICK, its click: choose the kind, choose the id, go to the section;
// - BACK, the top bar's back button: the order it sends when a screen has no steps of its own.
const PICK = 'else{var «g»=«kclass»(«page»);«root».«child»(«g»,«empty»)}}else{var «b»=«tag»,«z»=«tags».«make»(«b»);«z».«css»().«rule»(«styles»().«box»());';
const LIST = 'function «f»(«t»,«n»,«i»){for(var «r»=«t».«state».«shop».«selection».«list»(«t».«state»),«e»=«empty»(),«u»=«r».«each»();«u».«more»();){var «s»=«u».«next»();«s».«special»||«e».«add»(«s»)}«i».generalCategories=«e»;for(var «o»=«empty»(),«w»=«r».«each»();«w».«more»();){var «a»=«w».«next»();«a».«special»&&«o».«add»(«a»)}return «i».specialCategories=«o»,«unit»}';
const SELECTED = 'for(var «r»=«t».«state».«shop».«selection»,«e»=«r».«list»(«t».«state»),«u»=«r».«openKind»,«s»=«r».«openId»,';
const CARD = 'function «f»(«t»,«n»,«i»){var «r»,«e»,«u»=«tag»,«s»=«tags».«make»(«u»),«o»=«s».«css»(),«h»=«i».«hover»;if(null==«h»||«o».«media»("(any-hover:hover)",';
const CARD_CLASS = '«o».«name»("cardImg"),«i».«special»?(«o».«rule»(';
const CLICK = '(«e»=«i»,function(t){return «store»().«get»().«send»(new «Kind»(«e».«kind»)),«store»().«get»().«send»(new «Id»(«e».«id»)),«store»().«get»().«send»(new «GoTo»(new «Screen»(«e».«kind»))),«unit»})';
const BACK = 'function «f»(«t»){«t».«a».«b»||(«steps»(«t»).«size»()>1?«steps»(«t»).«at»(«steps»(«t»).«size»()-2|0).«go»():«t».«get»().«send»(«back»()))}';
// how far into a card's drawing its class and its click stand (about 280 and 580 characters)
const CARD_RANGE = 1500;

export function patchShopPage(code: string, warn: (line: string) => void): readonly KaspEdit[] | null {
    const skip = (what: string): null => {
        warn(`could not find the shop's ${what} in this bundle, a section opens on a page of its own as in the game`);
        return null;
    };
    const pick = findShape(code, PICK);
    if (pick === null) return skip('choice between its first page and a section');
    const list = findShape(code, LIST);
    if (list === null) return skip('list of sections');
    const { state, shop, selection, list: sections } = list.names as Record<'state' | 'shop' | 'selection' | 'list', string>;
    const selected = findShape(code, SELECTED, { state, shop, selection, list: sections });
    if (selected === null) return skip('open section');
    const card = findShape(code, CARD);
    if (card === null) return skip('section card');
    const { t, i, o } = card.names as Record<'t' | 'i' | 'o', string>;
    const drawing = code.slice(card.at, card.at + CARD_RANGE);
    const named = findShape(drawing, CARD_CLASS, { o, i });
    if (named === null) return skip("section card's class");
    const click = findShape(drawing, CLICK, { i });
    if (click === null) return skip("section card's click");
    const back = findShape(code, BACK);
    if (back === null) return skip('way back');

    const { kind, id, store, get, send, unit } = click.names as Record<'kind' | 'id' | 'store' | 'get' | 'send' | 'unit', string>;
    const nowOpen = `${list.names['t']}.${state}.${shop}.${selection}`;
    const firstPage = pick.text.indexOf('else{') + 'else{'.length;
    const section = pick.text.indexOf('}}else{') + '}}else{'.length;
    const cardStart = card.text.indexOf('{var ') + '{var '.length;
    const clickStart = click.text.indexOf('return ') + 'return '.length;
    const goTo = click.text.lastIndexOf(`.${kind})`) + `.${kind})`.length;
    return [
        // the Shop says which of the two it draws; for a section the first page is drawn too, at the same place among the children, so it
        // stays the very same page and keeps where it was scrolled
        { at: pick.at + firstPage, length: 0, text: 'window.__kaspShop.drawn(this,!1);' },
        { at: pick.at + section, length: 0, text: `window.__kaspShop.drawn(this,!0)&&${pick.names['root']}.${pick.names['child']}(${pick.names['kclass']}(${pick.names['page']}),${pick.names['empty']});` },
        // the open section goes into the first page's state: the page draws itself again when it changes, also between two sections of one
        // kind (two events), where the Shop's own drawing does not run
        { at: list.at + list.text.lastIndexOf(`,${list.names['unit']}}`), length: 0, text: `,${list.names['i']}.kaspOpenId=${nowOpen}.${selected.names['openId']},${list.names['i']}.kaspOpenKind=${nowOpen}.${selected.names['openKind']}` },
        // a card knows whether it is the open one, by the rule of the section page's own menu (the id, or the kind when there is no id): its
        // class (and it says which section is open, for the slide), and its click, which then goes back instead
        { at: card.at + cardStart, length: 0, text: `kaspOpen=window.__kaspShop.open&&(null!=${t}.state.kaspOpenId?${t}.state.kaspOpenId.equals(${i}.${id}):${i}.${kind}.equals(${t}.state.kaspOpenKind)),` },
        { at: card.at + named.at + named.text.indexOf('"cardImg")') + '"cardImg")'.length, length: 0, text: `,kaspOpen&&(${o}.${named.names['name']}("${OPEN_SECTION_CLASS}"),window.__kaspShop.shown(${i}.${id}))` },
        { at: card.at + click.at + clickStart, length: 0, text: `kaspOpen?(window.__kaspShop.canClose&&${store}().${get}().${send}(${back.names['back']}()),${unit}):(` },
        // from one section to another the game's back list stays as it is, as with the section page's own menu: one Z closes them all
        { at: card.at + click.at + goTo, length: 0, text: ',!window.__kaspShop.open' },
        { at: card.at + click.at + click.text.length - '})'.length, length: 0, text: ')' },
    ];
}

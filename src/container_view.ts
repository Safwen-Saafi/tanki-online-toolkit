// Turning and zooming the container in front in the room (build-plan 47e): the logic of the owner's approved test page
// (2026-12-20). A drag turns the view; a click on the container comes closer, and from then on the wheel only zooms; a click while zoomed
// brings the usual view back. Once the wheel has zoomed all the way out it must rest for a moment before it switches containers again, so
// one long scroll does not run on into the next container. The camera itself is src/containers_3d_camera.ts's; the loader
// (src/modules/screens/containers_3d_loader.ts) hands the mouse over and shows the signs. The sign "Hold to open" is here too.
import type { KaspBox } from './modules/core/box';
import type { View } from './containers_3d_stage';

type Turned = Omit<View, 'under'>;
// what is read of a mouse event; timeStamp in ms
interface MouseSpot {
    readonly clientX: number;
    readonly clientY: number;
    readonly timeStamp: number;
}

const CLICK = 5; // px: a press that moves less is a click
const STOPPED_MS = 60; // held still this long before letting go: it does not run on
const REST_MS = 250; // the wheel's rest between two scrolls

export interface ViewHand {
    // the mouse goes down on the scene. turns: a drag may turn the view
    readonly grab: (event: MouseSpot, view: Turned, turns: boolean) => void;
    readonly held: () => boolean;
    readonly dragging: () => boolean;
    readonly drag: (event: MouseSpot, view: Turned) => void;
    // true: it was a click
    readonly letGo: (event: MouseSpot, view: Turned) => boolean;
    // the screen went while the button was down
    readonly cancel: () => void;
    // a turn of the wheel, in pixels; true when it is used here and does not switch containers
    readonly wheel: (by: number, timeStamp: number, view: Turned) => boolean;
}

export function viewHand(): ViewHand {
    let hand: { x: number; y: number; far: number; at: number; readonly turns: boolean } | null = null;
    let wheelAt = -Infinity;
    let zoomedOut = false;
    const dragging = (): boolean => hand !== null && hand.turns && hand.far >= CLICK;
    return {
        grab(event, view, turns) {
            hand = { x: event.clientX, y: event.clientY, far: 0, at: event.timeStamp, turns };
            view.hold();
        },
        held: () => hand !== null,
        dragging,
        drag(event, view) {
            if (hand === null) return;
            const right = event.clientX - hand.x;
            const down = event.clientY - hand.y;
            const seconds = Math.max(0.004, (event.timeStamp - hand.at) / 1000);
            hand.far += Math.hypot(right, down);
            hand.x = event.clientX;
            hand.y = event.clientY;
            hand.at = event.timeStamp;
            if (dragging()) view.turn(right, down, seconds);
        },
        letGo(event, view) {
            if (hand === null) return false;
            const click = hand.far < CLICK;
            view.letGo(event.timeStamp - hand.at > STOPPED_MS);
            hand = null;
            return click;
        },
        cancel() {
            hand = null;
        },
        wheel(by, timeStamp, view) {
            if (timeStamp - wheelAt > REST_MS) zoomedOut = false;
            wheelAt = timeStamp;
            if (zoomedOut) return true; // still the same scroll that zoomed out
            if (!view.zoomed() && !dragging()) return false;
            zoomedOut = view.zoom(by);
            return true;
        },
    };
}

// Hold to open, hold to close: it only moves the lid, to look inside. What is held fills the sign in HOLD_S, let go early it runs back and the sign says to keep
// holding, so a short press does nothing.
const HOLD_S = 0.6;
const BACK_S = 0.22;
const TOLD_S = 1.4;

export interface Hold {
    readonly press: () => boolean;
    readonly letGo: () => void;
    readonly cancel: () => void;
    readonly busy: () => boolean;
    // one step of dt seconds. full: how far the sign is filled, 0 to 1. told: it says to keep holding
    readonly move: (dt: number) => { readonly full: number; readonly told: boolean };
}

// ready: the lid may be moved now. done: it was held to the end.
export function holdToOpen(ready: () => boolean, done: () => void): Hold {
    let on = false;
    let full = 0;
    let told = 0;
    return {
        press() {
            if (on || !ready()) return false;
            on = true;
            told = 0;
            return true;
        },
        letGo() {
            if (on) told = TOLD_S;
            on = false;
        },
        cancel() {
            on = false;
            told = 0;
        },
        busy: () => on,
        move(dt) {
            if (on && !ready()) {
                on = false;
                told = 0;
            }
            full = on ? Math.min(1, full + dt / HOLD_S) : Math.max(0, full - dt / BACK_S);
            told = Math.max(0, told - dt);
            if (on && full === 1) {
                on = false;
                done();
            }
            return { full, told: told > 0 };
        },
    };
}

// What the signs in OPEN's place show: the 360 sign at the usual view, the button back once it is turned, the line about the wheel
// with it while zoomed.
export type ViewState = 'usual' | 'turned' | 'zoomed';
const WORDS = {
    EN: { zoomed: 'Scroll out to switch containers again', back: 'Turn back', open: 'Hold to open', shut: 'Hold to close', more: 'Keep holding' },
    RU: { zoomed: 'Отдалите камеру, чтобы снова листать контейнеры', back: 'Вернуть вид', open: 'Зажмите, чтобы открыть', shut: 'Зажмите, чтобы закрыть', more: 'Не отпускайте' },
} as const;

export interface ViewSigns {
    // null dims them (glass_containers.css)
    readonly show: (state: ViewState | null) => void;
    // the sign "Hold to open", or "Hold to close" while it is open: null dims it
    readonly hold: (state: ReturnType<Hold['move']> | null, open: boolean) => void;
    readonly isHold: (target: EventTarget | null) => boolean;
    // puts them in this box of the screen
    readonly stand: (host: Element) => void;
    readonly remove: () => void;
}

// icon: the address of the 360 sign. back: the button back was pressed
export function viewSigns(feature: KaspBox, icon: string, back: () => void): ViewSigns {
    const russian = window.__kaspPage?.language() === 'RU';
    const words = WORDS[russian ? 'RU' : 'EN'];
    const layer = document.createElement('div');
    layer.lang = russian ? 'ru' : 'en';
    layer.className = 'kasp-cn-view';
    const sign = document.createElement('i');
    sign.style.setProperty('--kasp-cn-turn-icon', `url("${icon}")`);
    const line = document.createElement('span');
    line.textContent = words.zoomed;
    const button = document.createElement('button');
    button.type = 'button';
    button.tabIndex = -1; // Enter and Space are the game's own keys here
    button.setAttribute('aria-label', words.back);
    feature.onElement(button, 'pointerdown', (event: PointerEvent) => event.preventDefault());
    feature.onElement(button, 'click', (event: MouseEvent) => {
        event.stopPropagation();
        back();
    });
    const hold = document.createElement('div');
    const word = document.createElement('b');
    word.textContent = words.open;
    const more = document.createElement('b');
    more.textContent = words.more;
    hold.append(document.createElement('i'), word, more);
    feature.onElement(hold, 'click', (event: MouseEvent) => event.stopPropagation());
    layer.append(sign, line, button, hold);
    let filled = '';
    let shown: ViewState | null = null;
    return {
        show(state) {
            if (state === shown) return;
            shown = state;
            if (state === null) delete layer.dataset['view'];
            else layer.dataset['view'] = state;
        },
        hold(state, open) {
            hold.classList.toggle('kasp-on', state !== null);
            // as it dims it keeps its last words
            if (state === null) return;
            const text = open ? words.shut : words.open;
            if (word.textContent !== text) word.textContent = text;
            hold.classList.toggle('kasp-told', state.told);
            hold.classList.toggle('kasp-held', state.full > 0);
            const fill = state.full.toFixed(3);
            if (fill === filled) return;
            filled = fill;
            hold.style.setProperty('--kasp-full', fill);
        },
        isHold: (target) => target instanceof Node && hold.contains(target),
        stand(host) {
            if (layer.parentElement !== host) host.append(layer);
        },
        remove: () => layer.remove(),
    };
}

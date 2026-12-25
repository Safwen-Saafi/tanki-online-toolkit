// Isolated-world content script for the extension's tab in the game's settings screen. The tab itself is drawn by the game:
// src/injector.ts adds it to the game's own tab list, bar and panel tables (the settings-tab hook), and for our tab the game
// draws its panel box empty. This script puts our panel in that box while our tab is the open one, and takes it out when
// another tab opens. It never removes or moves anything the game made. A switch whose module applies it only at start-up is
// marked; when settings close and one of those differs from how it was when the page started, the page reloads, once.
// See blueprint/context/settings-tab.md (the game's settings screen, what was proven on it).
// It runs in a feature box (core/box.ts; called feature here, since box names the game's panel box): switched off, our panel, the
// preview, the big clip and the colours editor go. The tab button (the injector's) stays; opened after that, it shows an empty
// panel until a reload, and closing settings no longer reloads for a start-up switch.
import { AIM_COLOUR_FALLBACK, AIM_COLOURS, AIM_MARK_FALLBACK, AIM_MARK_IDS, aimMarkPicture, DAMAGE_HEAT_FALLBACK, DAMAGE_HEAT_IDS, damageHeatPicture } from '../../aim_marks';
import { GAME_CLASS } from '../../game_classes';
import { CARD_EFFECT_FALLBACK, CARD_EFFECT_IDS, CARD_EFFECT_KEY } from '../../card_effects';
import { CONTAINERS_LOOK_FALLBACK, CONTAINERS_LOOK_KEY, JOIN_CARDS_KEY, LIGHT_CONTAINERS_KEY } from '../../container_kinds';
import type { AimColour, AimMarkId, DamageHeatId } from '../../aim_marks';
import type { CardEffectId } from '../../card_effects';
import { kaspRowLooks } from '../battle/battle_tab';
import { kaspBattle } from '../core/battle';
import { startBox } from '../core/box';
import { kaspLanguage } from '../core/language';
import { kaspSwitches } from '../core/switches';
import { kaspTabEditor } from './battle_tab_editor';
import { kaspLoadingScreens } from './loading_screens';
import type { KaspLoadingScreenKey } from './loading_screens';
import { addLoadingPicture, clearLoadingPictures, countLoadingPictures, type KaspLoadingThumb, loadingThumbs, MAX_LOADING_PICTURES, removeLoadingPicture } from './loading_pictures_store';
import { kaspLoadingVideos } from './loading_videos';
import { checkLoadingVideo, getLoadingVideo, removeLoadingVideo, saveLoadingVideo } from './loading_videos_store';
import type { KaspRowLook } from '../battle/battle_tab';

startBox('settings-tab', (feature) => {
    'use strict';

    const LOG = '[KI-test][settings_tab]';
    const ROOT_CLASS = GAME_CLASS.settingsContent;
    // The two places the game adds its settings screen to, as a direct child (probe, 2026-11-10): the app's root element in the
    // lobby and the garage, and the battle canvas's box in a battle (itself inside the app's root).
    const APP_ROOT_ID = 'app-root';
    const BATTLE_CANVAS_CLASS = GAME_CLASS.battleCanvas;
    const BOX_CLASS = GAME_CLASS.settingsWindow;
    const ACTIVE_TAB_SELECTOR = `ul > .${GAME_CLASS.settingsActiveTab}`;
    // The name the injector gives our tab; the same in both game languages. The page's text is drawn in capitals by CSS.
    const TAB_LABEL = 'twizzy extension';
    const PANEL_MARK = 'kasp-panel';
    const SWITCH_MARK = 'kasp-row';
    const SWITCH_ON = 'kasp-on';
    // A switch, dropdown or colour square whose switch is off: greyed and locked (owner 2026-11-28).
    const BLOCKED = 'kasp-blocked';
    const HEADING_CLASS = GAME_CLASS.settingsHeadline;
    const FORM_CLASS = GAME_CLASS.settingsForm;
    // The game's own line between two sections of a panel. The game puts it alone in a block of its own, and the line gets its
    // height from that block: on its own it is 0 pixels tall (both measured on the Graphics tab, 2026-11-07).
    const DIVIDER_CLASS = GAME_CLASS.settingsBorderLine;
    const DIVIDER_BLOCK_CLASS = GAME_CLASS.settingsBlock;

    type SwitchGroup = 'kills' | 'grenade' | 'weapons' | 'music' | 'battle' | 'chat' | 'garage' | 'lobby' | 'search' | 'containers' | 'shop' | 'interface' | 'colour' | 'tabColours' | 'aim' | 'loading';

    interface Track {
        readonly file: string;
        readonly volume: number;
    }

    interface SwitchEntry {
        // The localStorage key the feature's module reads.
        key: string;
        label: Record<KaspLanguageCode, string>;
        group: SwitchGroup;
        // True when the module applies a change at once; false when it applies after a reload.
        live: boolean;
        // What it does, shown in the preview beside the list while the mouse is on it (owner 2026-11-28: some switches were vague).
        hint: Record<KaspLanguageCode, string>;
        // What its clip shows, read out as the clip's description.
        clip?: Record<KaspLanguageCode, string>;
        // Its recorded clip, a .webm in extension/hints/.
        media?: string;
        // A sound file of the extension's that the preview's player plays, at the volume its module plays it (owner 2026-11-28: the
        // end of battle music, then one sound of each sound switch, can be heard before a battle).
        track?: Track;
        // The switch it works only with.
        needs?: string;
    }

    const GROUPS: ReadonlyArray<{ id: SwitchGroup; heading: Record<KaspLanguageCode, string> }> = [
        { id: 'kills', heading: { EN: 'Kill and death sounds', RU: 'Звуки убийств и смертей' } },
        { id: 'grenade', heading: { EN: 'Grenade sounds', RU: 'Звуки гранаты' } },
        { id: 'weapons', heading: { EN: 'Weapon sounds', RU: 'Звуки оружия' } },
        { id: 'music', heading: { EN: 'Music', RU: 'Музыка' } },
        { id: 'battle', heading: { EN: 'Battle tab', RU: 'Таблица боя' } },
        { id: 'chat', heading: { EN: 'Chat', RU: 'Чат' } },
        { id: 'garage', heading: { EN: 'Garage', RU: 'Гараж' } },
        { id: 'lobby', heading: { EN: 'Lobby', RU: 'Лобби' } },
        { id: 'search', heading: { EN: 'Battle search', RU: 'Поиск боя' } },
        { id: 'containers', heading: { EN: 'Containers', RU: 'Контейнеры' } },
        { id: 'shop', heading: { EN: 'Shop', RU: 'Магазин' } },
        { id: 'interface', heading: { EN: 'Interface', RU: 'Интерфейс' } },
        // No switch: its row of colour circles (THEME_PALETTE).
        { id: 'colour', heading: { EN: 'Game colour', RU: 'Цвет игры' } },
        // Its switch, then the row that opens the colours editor (makeTabColours).
        { id: 'tabColours', heading: { EN: 'Battle tab colours', RU: 'Цвета таблицы боя' } },
        // Its switch, the mark dropdown, the colour circles (AIM_PALETTE), the hit flash switch (build-plan 39).
        { id: 'aim', heading: { EN: 'Aim mark', RU: 'Прицел' } },
        // Its switch (the random pictures), then its three picture or video rows (LOADING_PICTURES).
        { id: 'loading', heading: { EN: 'Loading screens', RU: 'Экраны загрузки' } },
    ];

    // Shown in this order inside each group.
    const SWITCHES: readonly SwitchEntry[] = [
        {
            key: 'kasp_killsounds',
            // the first streak's, of the sounds in data/killsounds.json
            track: { file: 'sounds/KillingSpree.mp3', volume: 0.8 },
            group: 'kills',
            live: true,
            label: { EN: 'Kill streaks and multi-kills', RU: 'Серии и мультиубийства' },
            hint: {
                EN: 'Plays a sound when you destroy several tanks in a row without dying (a streak), or several within a few seconds (double kill, triple kill and so on).',
                RU: 'Играет звук, когда вы уничтожаете несколько танков подряд, не погибая (серия), или несколько за пару секунд (двойное, тройное убийство и так далее).',
            },
        },
        {
            key: 'kasp_deathsounds',
            // one of the taunts in data/killsounds.json
            track: { file: 'sounds/death-1a.ogg', volume: 0.8 },
            group: 'kills',
            live: true,
            label: { EN: 'Death taunts', RU: 'Насмешки при смерти' },
            hint: { EN: 'Plays a short funny sound when your tank is destroyed.', RU: 'Играет короткий смешной звук, когда ваш танк уничтожен.' },
        },
        {
            key: 'kasp_grenadesounds',
            // grenade_sounds.ts's
            track: { file: 'sounds/grenade-throw.mp3', volume: 0.8 },
            group: 'grenade',
            live: true,
            label: { EN: 'Grenade throw', RU: 'Бросок гранаты' },
            hint: { EN: 'Plays a sound each time you throw your grenade.', RU: 'Играет звук каждый раз, когда вы бросаете гранату.' },
        },
        {
            key: 'kasp_grenadekillsound',
            // the grenade one in data/killsounds.json
            track: { file: 'sounds/grenade-kill.ogg', volume: 0.8 },
            group: 'grenade',
            live: true,
            label: { EN: 'Grenade kill', RU: 'Убийство гранатой' },
            hint: { EN: 'Plays a special sound when your grenade destroys an enemy.', RU: 'Играет особый звук, когда ваша граната уничтожает врага.' },
        },
        // One per weapon in extension/data/weapon_sounds.json; the key ends with the group's "weapon".
        {
            key: 'kasp_weaponsounds_magnum',
            // its shot in data/weapon_sounds.json (the game plays these at its own volume)
            track: { file: 'sounds/magnum-shot.ogg', volume: 0.8 },
            group: 'weapons',
            live: false,
            label: { EN: 'Magnum', RU: 'Магнум' },
            hint: { EN: "Replaces the game's own Magnum sounds with new ones.", RU: 'Заменяет звуки Магнума в игре на новые.' },
        },
        {
            key: 'kasp_weaponsounds_striker',
            // its first shot in data/weapon_sounds.json
            track: { file: 'sounds/striker-shot-1.ogg', volume: 0.8 },
            group: 'weapons',
            live: false,
            label: { EN: 'Striker', RU: 'Страйкер' },
            hint: { EN: "Replaces the game's own Striker sounds with new ones.", RU: 'Заменяет звуки Страйкера в игре на новые.' },
        },
        {
            key: 'kasp_weaponsounds_gauss',
            // its shot in data/weapon_sounds.json
            track: { file: 'sounds/gauss-shot.ogg', volume: 0.8 },
            group: 'weapons',
            live: false,
            label: { EN: 'Gauss', RU: 'Гаусс' },
            hint: { EN: "Replaces the game's own Gauss shot sound with a new one.", RU: 'Заменяет звук выстрела Гаусса в игре на новый.' },
        },
        {
            key: 'kasp_battlemusic',
            group: 'music',
            live: true,
            label: { EN: 'End of battle music', RU: 'Музыка в конце битвы' },
            hint: { EN: 'Plays music during the last 50 seconds of a battle.', RU: 'Играет музыку в последние 50 секунд боя.' },
            // the same file battle_music.ts plays, at its volume
            track: { file: 'sounds/battle-end.ogg', volume: 0.7 },
        },
        {
            key: 'kasp_protectioncolours',
            group: 'battle',
            live: true,
            label: { EN: 'Coloured modules', RU: 'Цветные модули' },
            hint: {
                EN: "In the battle tab (hold Tab in a battle), each player's protection module icons take the colour of the turret they protect against. A red square marks an enemy's protection against your turret, and a teammate's shows its percent in white.",
                RU: 'В таблице боя (зажмите Tab в бою) значки модулей защиты окрашены в цвет пушки, от которой они защищают. Красный квадрат показывает защиту врага от вашей пушки, а у союзника процент показан белым.',
            },
            clip: { EN: 'Holding Tab in a battle, then the coloured module icons and a red square', RU: 'Tab в бою, затем цветные значки модулей и красный квадрат' },
            media: 'battle_coloured_modules.webm',
        },
        {
            key: 'kasp_turretcolours',
            group: 'battle',
            live: true,
            label: { EN: 'Coloured turret icons', RU: 'Цветные значки пушек' },
            hint: {
                EN: "In the battle tab, each player's turret icon gets its own colour, so you can tell the turrets apart at a glance.",
                RU: 'В таблице боя значок пушки каждого игрока получает свой цвет, чтобы пушки различались с первого взгляда.',
            },
            clip: { EN: 'The battle tab with the coloured turret icons, switch off and on', RU: 'Таблица боя с цветными значками пушек, выкл. и вкл.' },
            media: 'battle_turret_colours.webm',
        },
        {
            key: 'kasp_battleaugments',
            group: 'battle',
            live: true,
            label: { EN: 'Augment info', RU: 'Описания устройств' },
            hint: {
                EN: "In the battle tab, point at a player's turret icon to see which augment they use and what it does.",
                RU: 'В таблице боя наведите на значок пушки игрока, чтобы увидеть, какое устройство у него стоит и что оно делает.',
            },
            clip: { EN: 'Pointing at turret icons in the battle tab and the info box opening', RU: 'Наведение на значки пушек в таблице боя и окно описания' },
            media: 'battle_augment_info.webm',
        },
        {
            key: 'kasp_protectioncompact',
            group: 'battle',
            live: true,
            label: { EN: 'Compact modules', RU: 'Компактные модули' },
            hint: {
                EN: "In the battle tab, each player shows only two protection modules: the one against your turret (or against all turrets) and the one against critical hits. A dash means the player has none. Point at them to see all of the player's modules.",
                RU: 'В таблице боя у каждого игрока видны только два модуля защиты: от вашей пушки (или от всех пушек сразу) и от критов. Прочерк значит, что такого модуля нет. Наведите на них, чтобы увидеть все модули игрока.',
            },
        },
        {
            key: 'kasp_chattranslate',
            media: 'chat_translate.webm',
            group: 'chat',
            live: true,
            label: { EN: 'Translate chat', RU: 'Переводить чат' },
            hint: {
                EN: "Other players' messages in the battle chat are translated into the language you pick below, right inside the game's chat. Press the ` key (left of 1) to switch between the translation and the original.",
                RU: 'Сообщения других игроков в чате боя переводятся на язык, выбранный ниже, прямо в чате игры. Клавиша ` (слева от 1) переключает между переводом и оригиналом.',
            },
            clip: {
                EN: 'Messages in another language turning into yours, then the ` key showing the original',
                RU: 'Сообщения на другом языке становятся вашими, затем клавиша ` показывает оригинал',
            },
        },
        {
            key: 'kasp_chatbuttons',
            media: 'chat_translate_mine.webm',
            group: 'chat',
            live: true,
            label: { EN: 'Translation buttons in my chat', RU: 'Кнопки перевода в моём чате' },
            hint: {
                EN: 'While you type in the battle chat, three buttons appear beside the box. Each one translates your message into its language before you send it (or press Alt+1, Alt+2, Alt+3).',
                RU: 'Пока вы пишете в чате боя, рядом с полем появляются три кнопки. Каждая переводит ваше сообщение на свой язык перед отправкой (или Alt+1, Alt+2, Alt+3).',
            },
            clip: { EN: 'Typing a message, clicking a flag button, the message changing language', RU: 'Набор сообщения, нажатие кнопки с флагом, сообщение на другом языке' },
        },
        {
            key: 'kasp_augments',
            media: 'garage_augment_info.webm',
            group: 'garage',
            live: false,
            label: { EN: 'Augment info', RU: 'Описания устройств' },
            hint: {
                EN: 'In the garage and on the Containers screen, shows what each augment does, with its numbers, on its card and in the item title.',
                RU: 'В гараже и на экране контейнеров показывает, что делает каждое устройство, с его цифрами, на карточке и в названии.',
            },
            clip: { EN: 'The Augments tab with the info on the cards', RU: 'Вкладка устройств с описаниями на карточках' },
        },
        {
            key: 'kasp_hiddencards',
            media: 'garage_hidden_cards.webm',
            group: 'garage',
            live: false,
            label: { EN: 'Hidden cards', RU: 'Скрытые карточки' },
            hint: {
                EN: 'Shows the augment, skin and shot colour cards that the game hides from its garage lists.',
                RU: 'Показывает карточки устройств, скинов и цветов выстрела, которые игра прячет из списков гаража.',
            },
            clip: { EN: 'The same list with the switch off, then on: the extra cards appearing', RU: 'Один и тот же список выкл., затем вкл.: появляются лишние карточки' },
        },
        {
            key: 'kasp_old_pictures',
            media: 'garage_old_pictures.webm',
            group: 'garage',
            live: false,
            label: { EN: 'Old augment pictures', RU: 'Старые картинки устройств' },
            hint: {
                EN: 'Brings back the augment pictures in the style the game used before it changed them.',
                RU: 'Возвращает картинки устройств в стиле, который был в игре до их замены.',
            },
        },
        {
            key: 'kasp_garageskins',
            media: 'garage_equipped_skins.webm',
            group: 'garage',
            live: true,
            label: { EN: 'Equipped skins in the garage', RU: 'Надетые скины в гараже' },
            hint: {
                EN: 'The garage keeps showing your tank with the skins you have chosen, instead of going back to the plain look.',
                RU: 'Гараж продолжает показывать танк с выбранными скинами, а не возвращает обычный вид.',
            },
            clip: { EN: 'Moving between garage screens with the skins staying on the tank', RU: 'Переход между экранами гаража, скины остаются на танке' },
        },
        // Read by the injector when the game starts: the website's camera, light, drone place and floor in the garage (a change needs a reload).
        {
            key: 'kasp_showroom',
            media: 'garage_showroom.webm',
            group: 'garage',
            live: false,
            label: { EN: 'Showroom garage', RU: 'Гараж-витрина' },
            hint: {
                EN: "The garage's 3D in the look of the official skins preview page: its camera, floor and light, frosted glass panels, and the item lists in rows that scroll sideways. Pick the room behind the tank below.",
                RU: 'Трёхмерный гараж в стиле официальной страницы просмотра скинов: её камера, пол и свет, панели из матового стекла и списки в рядах с прокруткой вбок. Фон за танком выбирается ниже.',
            },
            clip: { EN: 'A walk through the garage: main screen, Turrets, a list scrolling sideways', RU: 'Проход по гаражу: главный экран, Пушки, прокрутка списка вбок' },
        },
        // Read by the injector when the game starts: the combo manager's hook in the garage's code (build-plan 31, a change needs a reload).
        {
            key: 'kasp_combomanager',
            group: 'garage',
            live: false,
            label: { EN: 'Combo manager', RU: 'Менеджер комбо' },
            hint: {
                EN: 'Save everything your tank wears (turret, hull, their augments and skins, shot colour, grenade, drone, paint) as a combo, and put a whole combo back on in one click: from the Combos tab in the garage (with Showroom garage on) or from the Combos button at the bottom left of the lobby (with Lobby buttons on). Share a combo with friends as a file, or as a short code in the chat that they add with one click. In a battle, the Choose prots button in the Combos tab shows which protections you need against the enemies\' turrets, and puts the ones you tick on together with the combo. The garage\'s turrets and protections also show numbers in a battle: how many enemies are protected against a turret, how many enemies use it, and their kills.',
                RU: 'Сохраняй всё, что стоит на танке (пушку, корпус, их устройства и скины, цвет выстрела, гранату, дрона, краску), как комбо, и ставь всё комбо одним нажатием: со вкладки «Комбо» в гараже (если включён «Гараж-витрина») или с кнопки комбо внизу слева в лобби (если включены «Кнопки лобби»). Делись комбо с друзьями файлом или коротким кодом в чате, который они добавят одним нажатием. В бою кнопка «Выбрать защиту» на вкладке «Комбо» показывает, какая защита нужна против пушек врагов, и ставит отмеченную вместе с комбо. Ещё в бою на пушках и защите в гараже видны числа: у скольких врагов есть защита от этой пушки, сколько врагов с ней играют и сколько у них убийств.',
            },
        },
        // Read by combos_screen.ts and lobby_combos.ts at each Equip (build-plan 31b and 31c2), so a change applies at once.
        {
            key: 'kasp_comboshow',
            group: 'garage',
            live: true,
            label: { EN: 'Combos: equip show', RU: 'Комбо: анимация установки' },
            hint: {
                EN: 'When you equip a combo in the garage, a UFO beam takes your tank away and brings the new one down (about 6 seconds, with sound). In the lobby, a beam of light covers your tank while the new parts go on (about 3 seconds, with sound). Off, the combo goes on at once.',
                RU: 'Когда ставишь комбо в гараже, луч НЛО забирает твой танк и опускает новый (около 6 секунд, со звуком). В лобби луч света накрывает танк, пока ставятся новые части (около 3 секунд, со звуком). Если выключить, комбо ставится сразу.',
            },
            needs: 'kasp_combomanager',
        },
        // Read by the injector when the game starts: the lobby's camera and the hangar's light (build-plan 26a, a change needs a reload).
        {
            key: 'kasp_lobby',
            media: 'lobby_look.webm',
            group: 'lobby',
            live: false,
            label: { EN: 'Lobby camera and look', RU: 'Камера и вид лобби' },
            hint: {
                EN: "The lobby's 3D hangar with the tank closer and on the left, and a look you pick below: day, sunny day, night, rain, fog, snow, Halloween or Christmas.",
                RU: 'Трёхмерный ангар лобби с танком ближе и слева, и вид, выбранный ниже: день, солнечный день, ночь, дождь, туман, снег, Хэллоуин или Рождество.',
            },
            clip: { EN: 'The lobby in a few looks one after another (day, night, rain)', RU: 'Лобби в нескольких видах подряд (день, ночь, дождь)' },
        },
        // Read by the injector when the game starts: the drone's flight round the tank (26c); works only with the switch above.
        {
            key: 'kasp_lobbydrone',
            media: 'lobby_drone_flight.webm',
            group: 'lobby',
            live: false,
            label: { EN: 'Drone flight', RU: 'Полёт дрона' },
            hint: {
                EN: 'Your drone flies round the tank like an FPV drone, and now and then comes up to the screen to say hello.',
                RU: 'Ваш дрон летает вокруг танка, как FPV-дрон, и иногда подлетает к экрану поздороваться.',
            },
            clip: { EN: 'The drone circling the tank and coming to the screen', RU: 'Дрон облетает танк и подлетает к экрану' },
            needs: 'kasp_lobby',
        },
        // Read by lobby.ts at each hello (26d step 11): the drone's comic bubble with a roast line at hello spots 1 and 2; works only
        // with "Drone flight".
        {
            key: 'kasp_droneroast',
            media: 'lobby_drone_roasts.webm',
            group: 'lobby',
            live: true,
            label: { EN: 'Drone roasts', RU: 'Подколки дрона' },
            hint: {
                EN: 'When the drone comes to say hello, it shows a comic bubble with a funny roast line.',
                RU: 'Когда дрон подлетает поздороваться, он показывает комикс-пузырь со смешной подколкой.',
            },
            clip: { EN: 'The drone at the screen with its bubble', RU: 'Дрон у экрана с пузырём' },
            needs: 'kasp_lobbydrone',
        },
        // Read by hangar_files.ts when the game starts: the Birthday hangar's wall banners in the lobby (26e); off unless turned on.
        {
            key: 'kasp_lobbybanners',
            media: 'lobby_banners.webm',
            group: 'lobby',
            live: false,
            label: { EN: 'Birthday banners', RU: 'Праздничные флажки' },
            hint: {
                EN: "Hangs the Birthday hangar's banners on the lobby walls. Off unless you turn it on.",
                RU: 'Вешает флажки праздничного ангара на стены лобби. Выключено, пока вы не включите.',
            },
            needs: 'kasp_lobby',
        },
        // Read by lobby_ui.ts when the game starts: the lobby's parts on the right in glass, the 8 mode tiles and the glass top bar of the lobby and every other screen (26d1,
        // 26d2, a change needs a reload).
        {
            key: 'kasp_lobbyui',
            media: 'lobby_buttons.webm',
            group: 'lobby',
            live: false,
            label: { EN: 'Lobby buttons', RU: 'Кнопки лобби' },
            hint: {
                EN: "The lobby's buttons in one glass column on the right: PLAY with 8 battle mode tiles that start a search in one click, the menu tiles, and news, chat and friends in one dock at the bottom left.",
                RU: 'Кнопки лобби в одной стеклянной колонке справа: ИГРАТЬ с 8 плитками режимов, которые начинают поиск одним нажатием, плитки меню, а новости, чат и друзья в одной панели слева внизу.',
            },
            clip: { EN: 'The lobby screen, clicking a mode tile, opening the chat dock', RU: 'Экран лобби, нажатие плитки режима, открытие панели чата' },
        },
        // Read by lobby.ts twice a second and on every window focus and blur (owner 2026-12-14, off by default): the lobby's sounds
        // fade out while the game's window has no focus, as the game's own mute option does; the search sound plays on.
        {
            key: 'kasp_lobbymuteaway',
            group: 'lobby',
            live: true,
            label: { EN: 'Mute lobby sounds in the background', RU: 'Выключать звуки лобби в фоне' },
            hint: {
                EN: "When you switch to another tab or app, the lobby sounds (the weather, the city, the night and holiday sounds) fade out, and come back when you return to the game, like the mute option in the game's own sound settings. The battle search sound keeps playing.",
                RU: 'При переходе на другую вкладку или в другую программу звуки лобби (погода, город, ночные и праздничные звуки) плавно затихают и возвращаются, когда вы снова в игре, как при отключении звука в настройках самой игры. Звук поиска боя продолжает играть.',
            },
            needs: 'kasp_lobby',
        },
        // Read by lobby_search.ts at each search start (26d step 9): the camera, drone and light need "Lobby camera and look" (and the
        // drone "Drone flight"), the sonar's pings with the radar "Lobby buttons" (the radar is on its PLAY card).
        {
            key: 'kasp_searchcamera',
            media: 'search_ready_camera.webm',
            group: 'search',
            live: true,
            label: { EN: 'Ready camera', RU: 'Камера готовности' },
            hint: {
                EN: 'When you search for a battle, the camera moves closer and the tank turns to face you.',
                RU: 'Когда вы ищете бой, камера подъезжает ближе, а танк поворачивается к вам.',
            },
            clip: { EN: 'Clicking a mode tile: the camera gliding in, the tank turning', RU: 'Нажатие плитки режима: камера подъезжает, танк поворачивается' },
            needs: 'kasp_lobby',
        },
        // the one sound picked in its dropdown below (owner 2026-11-24: a sonar and an alarm never together)
        {
            key: 'kasp_searchsound',
            group: 'search',
            live: true,
            label: { EN: 'Search sound', RU: 'Звук поиска' },
            hint: {
                EN: 'Plays a looping sound while the game searches for a battle. Pick the sound below.',
                RU: 'Играет звук по кругу, пока игра ищет бой. Звук выбирается ниже.',
            },
        },
        {
            key: 'kasp_searchdrone',
            media: 'search_drone_escort.webm',
            group: 'search',
            live: true,
            label: { EN: 'Drone escort', RU: 'Дрон рядом с танком' },
            hint: { EN: 'While the game searches, the drone flies to your tank and waits beside it.', RU: 'Пока идёт поиск, дрон подлетает к танку и ждёт рядом.' },
            clip: { EN: 'The drone flying in beside the tank as the search starts', RU: 'Дрон подлетает к танку в начале поиска' },
            needs: 'kasp_lobbydrone',
        },
        // a new key (owner 2026-11-24: no sirens seen; the old "Hangar on alert" switch may have been left off from the green try)
        {
            key: 'kasp_searchsiren',
            media: 'search_emergency_lights.webm',
            group: 'search',
            live: true,
            label: { EN: 'Emergency lights', RU: 'Аварийные огни' },
            hint: {
                EN: 'While the game searches, red warning lights sweep the hangar: on the dark looks, and in the waiting room on every look.',
                RU: 'Пока идёт поиск, красные аварийные огни бегают по ангару: в тёмных видах, а в комнате ожидания в любом виде.',
            },
            clip: { EN: 'The red beam sweeping over the tank during a search at night', RU: 'Красный луч бежит по танку во время поиска ночью' },
            needs: 'kasp_lobby',
        },
        // 26d step 10: the hangar fades out to the waiting room round the tank while searching (needs "Lobby camera and look")
        {
            key: 'kasp_searchroom',
            media: 'search_waiting_room.webm',
            group: 'search',
            live: true,
            label: { EN: 'Waiting room', RU: 'Комната ожидания' },
            hint: {
                EN: 'While the game searches, the hangar fades into a lift that rises round your tank, and comes back when you cancel.',
                RU: 'Пока идёт поиск, ангар сменяется лифтом, который поднимается вокруг танка, и возвращается при отмене.',
            },
            clip: { EN: 'The hangar fading into the rising lift, then a cancel', RU: 'Ангар сменяется поднимающимся лифтом, затем отмена' },
            needs: 'kasp_lobby',
        },
        // Read by containers_3d_loader.ts each time the Containers screen opens (build-plan 47b). It stands in that screen's glass look,
        // which "Lobby buttons" brings.
        {
            key: 'kasp_containers3d',
            group: 'containers',
            live: true,
            label: { EN: '3D containers', RU: '3D-контейнеры' },
            hint: {
                EN: "On the Containers screen the containers are in 3D, one at a time, on a dark polished floor, each before an eclipse in its own colour, a doorway of glowing fluid in a dark room or an object of the sky (pick the look below). The mouse wheel flies from one to the next. Drag to turn a container, click it to look from close up, hold the mouse wheel down to open or close it. In the eclipse look the sky takes the game colour you picked. While that screen is open this takes about 700 MB of your graphics card's memory (about 50 to 105 MB with the light containers, for slow PCs), and it is freed when you leave. A change shows the next time you open the screen.",
                RU: 'На экране контейнеров контейнеры показаны в 3D: по одному, на тёмном блестящем полу, каждый на фоне затмения своего цвета, арки со светящейся жидкостью в тёмном зале или космического объекта (вид выбирается ниже). Колесо мыши переносит камеру от одного к другому. Тяните мышью, чтобы повернуть контейнер, и нажмите на него, чтобы рассмотреть вблизи, а чтобы открыть или закрыть его — зажмите колесо мыши. С затмением космос окрашен в выбранный цвет игры. Пока экран открыт, это занимает около 700 МБ видеопамяти (с лёгкими контейнерами для слабых ПК — примерно от 50 до 105 МБ), а при выходе она освобождается. Изменение видно при следующем открытии экрана.',
            },
            needs: 'kasp_lobbyui',
        },
        // Read by containers_3d_loader.ts each time the Containers screen opens (build-plan 50), off by default: it goes with every look.
        {
            key: LIGHT_CONTAINERS_KEY,
            group: 'containers',
            live: true,
            label: { EN: 'Light containers (for slow PCs)', RU: 'Лёгкие контейнеры (для слабых ПК)' },
            hint: {
                EN: "For slow PCs, and it works with every look: the background stays the one you picked, and the key, the rewards and the sounds work as before. The containers and their keys have smaller textures and simpler shapes, so they look softer, with rougher edges. Their shadow is a painted one, the floor does not mirror them, the view does not move along with the mouse, and at most 120 frames a second are drawn. The screen then takes about 50 to 105 MB of your graphics card's memory (it depends on the look) instead of about 700, and less of its work; Eclipse and Fluid doorways are the lightest looks. A change shows the next time you open the screen.",
                RU: 'Для слабых ПК, работает с любым видом: фон остаётся тот, что ты выбрал, а ключ, награды и звуки работают как обычно. У контейнеров и ключей текстуры меньше, а модели проще, поэтому они чуть размыты, а на краях видны лесенки. Тень под контейнером нарисованная, в полу нет его отражения, камера не двигается вслед за мышью, а кадров не больше 120 в секунду. Экран занимает примерно от 50 до 105 МБ видеопамяти (зависит от вида) вместо 700 и меньше нагружает видеокарту, а легче всего ей с затмением и жидкими арками. Изменение видно при следующем открытии экрана.',
            },
            needs: 'kasp_containers3d',
        },
        // Read by container_show.ts when the cards at the end of an opening come (build-plan 47d): the same rewards on one card.
        {
            key: JOIN_CARDS_KEY,
            group: 'containers',
            live: true,
            label: { EN: 'Same rewards on one card', RU: 'Одинаковые награды на одной карточке' },
            hint: {
                EN: 'At the end of an opening, the same rewards stand on one card with their total: 13 cards of 1 000 crystals become one card of 13 000. Crystals, rubies, coins and supplies join whatever their pack, but only with others of the same rarity. The rewards still come out of the container one at a time.',
                RU: 'В конце открытия одинаковые награды собираются на одной карточке с общим числом: 13 карточек по 1 000 кристаллов становятся одной на 13 000. Кристаллы, рубины, монеты и припасы собираются вместе при любом количестве, но только с наградами той же редкости. Из контейнера награды всё так же вылетают по одной.',
            },
            needs: 'kasp_containers3d',
        },
        // Read by the injector when the game starts: the daily offer's click buys without the success dialog (a change needs a reload).
        {
            key: 'kasp_shopquickbuy',
            media: 'shop_quick_buy.webm',
            group: 'shop',
            live: false,
            label: { EN: 'Daily offer quick buying', RU: 'Быстрая покупка ежедневного предложения' },
            hint: {
                EN: 'In the shop, one click on a daily offer card buys it at once, with no confirm window, and a Buy all button buys them all. Careful: without the window there is no second chance to change your mind.',
                RU: 'В магазине один клик по карточке ежедневного предложения сразу покупает её, без окна подтверждения, а кнопка «Купить всё» покупает все. Осторожно: без окна нет второго шанса передумать.',
            },
            clip: { EN: 'Clicking a daily offer card and it being bought, then Buy all', RU: 'Клик по карточке предложения и покупка, затем «Купить всё»' },
        },
        {
            key: 'kasp_debugline',
            group: 'interface',
            live: true,
            label: { EN: 'Hide debug info line', RU: 'Скрыть строку отладки' },
            hint: {
                EN: 'Hides the small line of game info in the screen corner (your ID, the version, the server and the battery).',
                RU: 'Прячет маленькую строку с данными игры в углу экрана (ваш ID, версия, сервер и батарея).',
            },
        },
        // Read by the injector when the game starts, so a change applies at the next start, with no reload when settings close.
        {
            key: 'kasp_skipstart',
            group: 'interface',
            live: true,
            label: { EN: 'Skip the start screen', RU: 'Пропускать стартовый экран' },
            hint: {
                EN: 'Skips the "Press any button" screen, so the game opens straight into the lobby. Takes effect the next time the game starts.',
                RU: 'Пропускает экран «Нажмите любую кнопку», и игра сразу открывает лобби. Работает со следующего запуска игры.',
            },
        },
        // On: the battle tab takes the colours set in the editor below, whatever the game colour (battle_tab.ts, styles/battle_tab.css).
        {
            key: 'kasp_tabcolours',
            group: 'tabColours',
            live: true,
            label: { EN: 'Own colours', RU: 'Свои цвета' },
            hint: {
                EN: "The battle tab uses your colours, set with Edit colours below, instead of the game's, whatever the game colour.",
                RU: 'Таблица боя использует ваши цвета из «Изменить цвета» ниже вместо цветов игры, какой бы ни был цвет игры.',
            },
        },
        // Read by the injector when the game starts (build-plan 39): the mark goes into the game's code in place of its aim dot.
        {
            key: 'kasp_aimmark',
            group: 'aim',
            live: false,
            label: { EN: 'Custom aim mark', RU: 'Свой прицел' },
            hint: {
                EN: "Shows the mark you pick below in place of the game's small aim dot, in the colour you pick. The game draws it itself, so it costs no frames. The game's own aim dot setting must be on; its opacity and size settings still work.",
                RU: 'Показывает выбранный ниже прицел вместо маленькой точки прицела игры, в выбранном цвете. Его рисует сама игра, так что FPS не падает. В настройках игры должна быть включена её точка прицела; её прозрачность и размер тоже работают.',
            },
        },
        {
            key: 'kasp_aimflash',
            group: 'aim',
            live: false,
            needs: 'kasp_aimmark',
            label: { EN: 'Hit flash', RU: 'Вспышка при попадании' },
            hint: {
                EN: 'Flashes on your aim mark each time you hit an enemy: white for a hit, orange for a critical hit, red for a kill. The Lock box flashes lines in its gaps, the other marks an X.',
                RU: 'Вспыхивает на прицеле при каждом попадании по врагу: белым при попадании, оранжевым при крите, красным при уничтожении. «Захват цели» вспыхивает линиями в просветах, остальные прицелы — крестом.',
            },
        },
        // Read by the injector when the game starts (build-plan 39, part 2): the game's own damage number shows one running total
        // per enemy. Not tied to Custom aim mark.
        {
            key: 'kasp_dmgtotal',
            group: 'aim',
            live: false,
            label: { EN: 'Damage total', RU: 'Суммарный урон' },
            hint: {
                EN: "Shows one number over each enemy that adds up all your damage to it, in place of the game's number for every hit. It follows the tank, counts up and pops with each hit, and warms up in the heat colours you pick below as it grows. After 1 second with no hit on that enemy it starts again; a kill turns it red. The game draws it itself, so FPS does not drop. The game's own damage numbers setting must be on.",
                RU: 'Показывает над каждым врагом одно число, которое складывает весь ваш урон по нему, вместо отдельного числа на каждое попадание. Оно следует за танком, растёт и подпрыгивает с каждым попаданием и нагревается в выбранных ниже цветах нагрева. Если по врагу не попадать 1 секунду, счёт начинается заново; при уничтожении число становится красным. Его рисует сама игра, так что FPS не падает. В настройках игры должен быть включён показ урона.',
            },
        },
        // Read by the injector when the game starts (build-plan 39, part 3): the damage total's extras, all on or all off.
        {
            key: 'kasp_dmgextras',
            group: 'aim',
            live: false,
            needs: 'kasp_dmgtotal',
            label: { EN: 'Damage total extras', RU: 'Эффекты суммарного урона' },
            hint: {
                EN: 'More on the damage total. A crit flashes it orange and pops it harder. It grows bigger as the total grows, and pops with a flash at each 1000. Your heals on teammates add up the same way, in green. A total that beats your best of the battle turns gold and says BEST. When one shot destroys two or more tanks, their numbers pop together and the last one shows ×2 (×3...). When the game counts an assist for you (a teammate destroys an enemy you hit), your number comes back purple with ASSIST.',
                RU: 'Больше эффектов для суммарного урона. При крите число вспыхивает оранжевым и подпрыгивает сильнее. Оно растёт вместе с суммой, а на каждой 1000 подпрыгивает со вспышкой. Лечение союзников тоже складывается в одно число, зелёным. Если сумма побьёт ваш рекорд за бой, она станет золотой и покажет BEST. Если один выстрел уничтожит два танка или больше, их числа подпрыгнут вместе, а у последнего будет ×2 (×3...). Если игра засчитает вам помощь в уничтожении (врага, по которому вы попали, добил союзник), ваше число вернётся фиолетовым с надписью ASSIST.',
            },
        },
        // Read by loading_screens.ts when the page starts (build-plan 30; its pictures are the player's own since 44); drawn above
        // the player's picture list and the three rows.
        {
            key: 'kasp_loadingart',
            group: 'loading',
            live: false,
            label: { EN: 'Random loading screens', RU: 'Случайные экраны загрузки' },
            hint: {
                EN: 'Shows one of your pictures (add them below) on the battle loading screen and on the plain loading screen, a new one each time. While it is on, the battle and plain rows below are greyed out and not used; turn it off to use them.',
                RU: 'Показывает одну из ваших картинок (добавьте их ниже) на экране загрузки боя и на простом экране загрузки, каждый раз новую. Пока он включён, строки боя и простого экрана ниже недоступны и не используются; выключите его, чтобы их вернуть.',
            },
        },
    ];

    interface ChoiceOption {
        readonly value: string;
        // One text for every language (the chat languages are named in their own language), or one per language.
        readonly label: string | Record<KaspLanguageCode, string>;
        // A small picture before the label (a file of the extension, or a data: address), as the game's Language dropdown shows its flags.
        readonly picture?: string;
    }

    // A dropdown, shown right under the switch whose key is after. Its module reads it through the switch service, which saves the
    // value under key.
    interface ChoiceEntry {
        key: string;
        after: string;
        title: Record<KaspLanguageCode, string>;
        // What it picks, shown in the preview beside the list.
        hint: Record<KaspLanguageCode, string>;
        // The value shown when nothing is saved; choosing it removes the key.
        fallback: string;
        options: readonly ChoiceOption[];
        // Read once when the game starts: a change applies at the next start (the game reloads when the settings close).
        atStart?: true;
    }

    // Google's codes for the languages chat can be translated to, each named in its own language, as the game names its own, with
    // its flag in extension/flags/<code>.webp: the game's own pictures for the game's languages (English is the UK flag and
    // Portuguese Brazil's, as in the game), and the others made in the same style and size (Arabic is Saudi Arabia's flag).
    const CHAT_LANGUAGES: readonly ChoiceOption[] = (
        [
            ['en', 'English, EN'],
            ['ru', 'Русский, RU'],
            ['uk', 'Українська, UK'],
            ['pl', 'Polski, PL'],
            ['de', 'Deutsch, DE'],
            ['fr', 'Français, FR'],
            ['es', 'Español, ES'],
            ['pt', 'Português, PT'],
            ['it', 'Italiano, IT'],
            ['tr', 'Türkçe, TR'],
            ['ar', 'العربية, AR'],
            ['bg', 'Български, BG'],
            ['cs', 'Čeština, CS'],
            ['ro', 'Română, RO'],
            ['hu', 'Magyar, HU'],
            ['nl', 'Nederlands, NL'],
            ['zh-CN', '中文, ZH'],
            ['ja', '日本語, JA'],
            ['ko', '한국어, KO'],
        ] as const
    ).map(([value, label]) => ({ value, label, picture: `flags/${value}.webp` }));

    // The aim marks' names (build-plan 39); the marks themselves, their order and their pictures are src/aim_marks.ts's. Made before CHOICES,
    // which reads them when the script starts.
    const AIM_MARK_NAMES: Record<AimMarkId, Record<KaspLanguageCode, string>> = {
        'gap-cross': { EN: 'Gap cross', RU: 'Крест с просветом' },
        'cross-dot': { EN: 'Cross and dot', RU: 'Крест с точкой' },
        'red-dot': { EN: 'Red dot ring', RU: 'Коллиматор' },
        holo: { EN: 'Holo sight', RU: 'Голографический' },
        'mil-dot': { EN: 'Mil-dot', RU: 'Милдот' },
        'lock-box': { EN: 'Lock box', RU: 'Захват цели' },
        diamond: { EN: 'Diamond', RU: 'Ромб' },
        gunner: { EN: 'Tank gunner', RU: 'Прицел наводчика' },
        'micro-cross': { EN: 'Micro cross', RU: 'Малый крест' },
    };

    // The heat colours' names (build-plan 39, part 3b); the colours themselves are src/aim_marks.ts's.
    const DAMAGE_HEAT_NAMES: Record<DamageHeatId, Record<KaspLanguageCode, string>> = {
        classic: { EN: 'Classic (yellow, orange)', RU: 'Классика (жёлтый, оранжевый)' },
        ice: { EN: 'Ice (light blue, blue)', RU: 'Лёд (голубой, синий)' },
        toxic: { EN: 'Toxic (lime, green)', RU: 'Кислота (лайм, зелёный)' },
        royal: { EN: 'Royal (pink, purple)', RU: 'Королевский (розовый, фиолетовый)' },
    };

    // The effects round the Legendary and Exotic cards (build-plan 47d); the effects themselves and their order are src/card_effects.ts's.
    const CARD_EFFECT_NAMES: Record<CardEffectId, Record<KaspLanguageCode, string>> = {
        lightning: { EN: 'Lightning', RU: 'Молнии' },
        fire: { EN: 'Fire', RU: 'Огонь' },
        eclipse: { EN: 'Black sun rays', RU: 'Лучи затмения' },
        edge: { EN: 'Burning edge', RU: 'Горящие края' },
        sparks: { EN: 'Sparks', RU: 'Искры' },
        none: { EN: 'No effect', RU: 'Без эффекта' },
    };

    // The fallbacks are also written in chat_translation.ts (DEFAULT_TARGET and BUTTON_DEFAULTS), whose copy decides what happens
    // when nothing is saved. Change both together.
    const CHOICES: readonly ChoiceEntry[] = [
        {
            key: 'kasp_chatlanguage',
            after: 'kasp_chattranslate',
            title: { EN: 'Translate to', RU: 'Переводить на' },
            hint: { EN: "The language other players' chat messages are translated into.", RU: 'Язык, на который переводятся сообщения других игроков в чате.' },
            fallback: 'en',
            options: CHAT_LANGUAGES,
        },
        // The three buttons shown beside the chat box while the player types (Alt+1, Alt+2, Alt+3).
        ...(['ru', 'en', 'pt'] as const).map((fallback, index) => ({
            key: `kasp_chatbutton${index + 1}`,
            after: 'kasp_chatbuttons',
            title: { EN: `Button ${index + 1} (Alt+${index + 1})`, RU: `Кнопка ${index + 1} (Alt+${index + 1})` },
            hint: {
                EN: `The language button ${index + 1} beside the chat box translates your message into (or press Alt+${index + 1}).`,
                RU: `Язык, на который кнопка ${index + 1} рядом с полем чата переводит ваше сообщение (или Alt+${index + 1}).`,
            },
            fallback,
            options: CHAT_LANGUAGES,
        })),
        // The showroom garage's room (25d1), read by showroom.ts when the garage starts drawing again; its fallback is also written
        // there (readLook). Change both together.
        {
            key: 'kasp_showroom_look',
            after: 'kasp_showroom',
            title: { EN: 'Garage background', RU: 'Фон гаража' },
            hint: {
                EN: 'The room behind your tank in the showroom garage: Website (the floor alone), Studio, Showroom, or Stage with a moving light. Shows when you are back in the garage.',
                RU: 'Комната за танком в гараже-витрине: Как на сайте (только пол), Студия, Витрина или Сцена с движущимся светом. Видно, когда вы вернётесь в гараж.',
            },
            fallback: 'studio',
            options: [
                { value: 'website', label: { EN: 'Website', RU: 'Как на сайте' } },
                { value: 'studio', label: { EN: 'Studio', RU: 'Студия' } },
                { value: 'showroom', label: { EN: 'Showroom', RU: 'Витрина' } },
                { value: 'stage', label: { EN: 'Stage (moving light)', RU: 'Сцена (движущийся свет)' } },
            ],
        },
        // The battle search's sound (26d step 9), read by lobby_search.ts at each search start; its fallback is also written there
        // (SOUNDS' first). Change both together.
        {
            key: 'kasp_searchsoundpick',
            after: 'kasp_searchsound',
            title: { EN: 'Sound', RU: 'Звук' },
            hint: {
                EN: 'Which sound plays during the search. The sonar pings along with the radar on the PLAY card.',
                RU: 'Какой звук играет во время поиска. Сонар звучит вместе с радаром на карточке ИГРАТЬ.',
            },
            fallback: 'sonar',
            options: [
                { value: 'sonar', label: { EN: 'Sonar (with the radar)', RU: 'Сонар (с радаром)' } },
                { value: 'alarm', label: { EN: 'Alarm siren', RU: 'Сирена тревоги' } },
                { value: 'redalert', label: { EN: 'Red alert buzzer', RU: 'Красная тревога' } },
            ],
        },
        // The 3D look of the Containers screen (build-plan 47e), read by containers_3d_loader.ts each time the screen opens.
        {
            key: CONTAINERS_LOOK_KEY,
            after: 'kasp_containers3d',
            title: { EN: 'Look', RU: 'Вид' },
            hint: {
                EN: "What stands behind the containers. Eclipse: an eclipse in each container's colour, under a dark sky in the game colour. Fluid doorways: a dark room with a polished floor and a line of light round the foot of its wall in the colour of the container in front, which climbs over a doorway behind each container. Each doorway is full of glowing fluid paint in its container's colour, its shades swirling slowly into each other and melting softly into the line. Each container stands before a side of the room of its own, and as it opens it turns to face you with its doorway right behind it. While the lid is open the fluid swirls faster and glows brighter. Kaspresky Space: a deep sky with the milky way, nebulae, passing comets and stars that flare up, and behind each container an object of its own: a green gas giant with its moon, a blue star, a planet with a surface like the Sun's, a black hole. This look takes about 25 MB more of your graphics card's memory than the eclipse, and more of its work. A change shows the next time you open the screen.",
                RU: 'Что стоит за контейнерами. Затмение: затмение цвета контейнера под тёмным небом в цвете игры. Жидкие арки: тёмный зал с блестящим полом и полоса света цвета контейнера перед тобой вдоль низа его стены, которая за каждым контейнером поднимается аркой. Каждая арка заполнена светящейся жидкой краской цвета своего контейнера: её оттенки медленно перетекают друг в друга и мягко растворяются в полосе света. У каждого контейнера своя сторона зала, а при открытии он поворачивается к тебе, и его арка оказывается прямо за ним. Пока крышка открыта, краска течёт быстрее и светится ярче. Kaspresky Space: глубокий космос с Млечным Путём, туманностями, пролетающими кометами и вспыхивающими звёздами, а за каждым контейнером свой объект: зелёный газовый гигант со спутником, голубая звезда, планета с поверхностью как у Солнца и чёрная дыра. Этот вид занимает примерно на 25 МБ больше видеопамяти, чем затмение, и сильнее нагружает видеокарту. Изменение видно при следующем открытии экрана.',
            },
            fallback: CONTAINERS_LOOK_FALLBACK,
            options: [
                { value: 'eclipse', label: { EN: 'Eclipse', RU: 'Затмение' } },
                { value: 'fluid', label: { EN: 'Fluid doorways', RU: 'Жидкие арки' } },
                { value: 'space', label: { EN: 'Kaspresky Space', RU: 'Kaspresky Space' } },
            ],
        },
        // The moving light round the two best rarities' cards (build-plan 47d), read by container_show.ts at each opening.
        {
            key: CARD_EFFECT_KEY,
            after: 'kasp_containers3d',
            title: { EN: 'Legendary and Exotic cards', RU: 'Легендарные и экзотические карточки' },
            hint: {
                EN: 'What moves round a Legendary or Exotic reward when all the rewards of an opening stand together at the end: gold for Legendary, red for Exotic. A change shows at the next opening.',
                RU: 'Какой эффект горит вокруг легендарной или экзотической награды, когда в конце открытия показаны все награды: золотой для легендарной, красный для экзотической. Изменение видно при следующем открытии.',
            },
            fallback: CARD_EFFECT_FALLBACK,
            options: CARD_EFFECT_IDS.map((id) => ({ value: id, label: CARD_EFFECT_NAMES[id] })),
        },
        // The aim mark (build-plan 39), read by the injector when the game starts; its fallback is aim_marks.ts's, which the injector
        // reads too.
        {
            key: 'kasp_aimmark_shape',
            after: 'kasp_aimmark',
            title: { EN: 'Mark', RU: 'Вид прицела' },
            hint: { EN: "Which mark shows in place of the game's aim dot.", RU: 'Какой прицел будет вместо точки прицела игры.' },
            fallback: AIM_MARK_FALLBACK,
            atStart: true,
            options: AIM_MARK_IDS.map((id) => ({ value: id, label: AIM_MARK_NAMES[id], picture: aimMarkPicture(id, 'white') })),
        },
        // The damage total's heat colours (build-plan 39, part 3b), read by the injector when the game starts; its fallback is
        // aim_marks.ts's, which the injector reads too.
        {
            key: 'kasp_dmgheat',
            after: 'kasp_dmgtotal',
            title: { EN: 'Heat colours', RU: 'Цвета нагрева' },
            hint: {
                EN: 'The colours the damage total warms through as it grows, from white to the last one. A kill is always red.',
                RU: 'Цвета, через которые проходит суммарный урон по мере роста, от белого до последнего. При уничтожении число всегда красное.',
            },
            fallback: DAMAGE_HEAT_FALLBACK,
            atStart: true,
            options: DAMAGE_HEAT_IDS.map((id) => ({ value: id, label: DAMAGE_HEAT_NAMES[id], picture: damageHeatPicture(id) })),
        },
        // The lobby's look (build-plan 26f), read by lobby.ts and hangar_files.ts when the game starts: the one list of lobby_looks.ts,
        // read from the page when the panel is drawn (pageLobbyLooks); without it the row is left out.
        {
            key: 'kasp_lobby_look',
            after: 'kasp_lobby',
            title: { EN: 'Lobby look', RU: 'Вид лобби' },
            hint: { EN: 'Which look the lobby hangar has.', RU: 'Какой вид у ангара лобби.' },
            get fallback(): string {
                return pageLobbyLooks()[0]?.value ?? '';
            },
            atStart: true,
            get options(): readonly ChoiceOption[] {
                return pageLobbyLooks();
            },
        },
    ];

    // The lobby looks from the page (lobby_looks.ts writes them on <html> as data-kasp-lobby-looks); an empty list if they are not there
    // or not in the expected shape.
    function pageLobbyLooks(): readonly ChoiceOption[] {
        try {
            const raw: unknown = JSON.parse(document.documentElement.getAttribute('data-kasp-lobby-looks') ?? '[]');
            if (!Array.isArray(raw)) return [];
            const out: ChoiceOption[] = [];
            for (const item of raw) {
                if (typeof item !== 'object' || item === null) continue;
                const value: unknown = Reflect.get(item, 'value');
                const label: unknown = Reflect.get(item, 'label');
                if (typeof value !== 'string' || typeof label !== 'object' || label === null) continue;
                const en: unknown = Reflect.get(label, 'EN');
                const ru: unknown = Reflect.get(label, 'RU');
                if (typeof en !== 'string' || typeof ru !== 'string') continue;
                out.push({ value, label: { EN: en, RU: ru } });
            }
            return out;
        } catch {
            return [];
        }
    }

    const optionLabel = (option: ChoiceOption, language: KaspLanguageCode): string =>
        typeof option.label === 'string' ? option.label : option.label[language];

    // The game colour (build-plan 22), one circle each. The colour work is the injector's: it reads THEME_KEY when the game starts
    // and writes the colour into the game's code, so a new colour applies at the next start (the game restarts when the settings
    // close). The names are also in injector.ts (THEMES); change both together. Blue is the game's own look and is saved as no key.
    // A row of colour circles: the key it saves, the value saved as no key, and its colours. A circle with no sample is filled by
    // settings_tab.css (by data-kasp-colour), one with a sample in that colour.
    interface PaletteEntry {
        readonly key: string;
        readonly fallback: string;
        readonly colours: ReadonlyArray<{ readonly value: string; readonly label: Record<KaspLanguageCode, string>; readonly sample?: string }>;
    }
    const THEME_KEY = 'kasp_theme';
    const THEME_PALETTE: PaletteEntry = {
        key: THEME_KEY,
        fallback: 'blue',
        colours: [
            { value: 'blue', label: { EN: "Blue (the game's own)", RU: 'Синий (как в игре)' } },
            { value: 'pink', label: { EN: 'Pink', RU: 'Розовый' } },
            { value: 'purple', label: { EN: 'Purple', RU: 'Фиолетовый' } },
            { value: 'crimson', label: { EN: 'Crimson', RU: 'Багровый' } },
            { value: 'teal', label: { EN: 'Teal', RU: 'Бирюзовый' } },
            { value: 'bronze', label: { EN: 'Bronze', RU: 'Бронзовый' } },
        ],
    };
    // The aim mark's colour (build-plan 39), under its switch, read by the injector when the game starts. The colours and the
    // fallback are aim_marks.ts's, so each circle shows the mark's own colour.
    const AIM_COLOUR_KEY = 'kasp_aimmark_colour';
    const AIM_COLOUR_SWITCH = 'kasp_aimmark';
    const AIM_COLOUR_NAMES: Record<AimColour, Record<KaspLanguageCode, string>> = {
        white: { EN: 'White', RU: 'Белый' },
        green: { EN: 'Green', RU: 'Зелёный' },
        red: { EN: 'Red', RU: 'Красный' },
        cyan: { EN: 'Cyan', RU: 'Голубой' },
        yellow: { EN: 'Yellow', RU: 'Жёлтый' },
        pink: { EN: 'Pink', RU: 'Розовый' },
    };
    const AIM_PALETTE: PaletteEntry = {
        key: AIM_COLOUR_KEY,
        fallback: AIM_COLOUR_FALLBACK,
        colours: (Object.keys(AIM_COLOURS) as AimColour[]).map((name) => ({ value: name, label: AIM_COLOUR_NAMES[name], sample: AIM_COLOURS[name] })),
    };
    const COLOUR_CHOSEN = 'kasp-chosen';

    // The volume sliders (owner 2026-11-29: players found the lobby too loud, some wanted it off; then the search alarm got its own),
    // each 0 to 100, saved as the number (no key = 100), drawn at the end of its group's section and greyed while the switch it
    // needs is off. lobby.ts reads the lobby's twice a second, lobby_search.ts the search sound's at each search start.
    interface SliderEntry {
        readonly key: string;
        readonly group: SwitchGroup;
        readonly needs: string;
        readonly label: Record<KaspLanguageCode, string>;
        readonly hint: Record<KaspLanguageCode, string>;
    }
    const SLIDERS: readonly SliderEntry[] = [
        {
            key: 'kasp_lobby_volume',
            group: 'lobby',
            needs: 'kasp_lobby',
            label: { EN: 'Lobby sounds', RU: 'Звуки лобби' },
            hint: {
                EN: 'How loud the lobby sounds play: the weather, the city, the night and holiday sounds, and the UFO of the combo equip show. At 0% they are off.',
                RU: 'Громкость звуков лобби: погода, город, ночные и праздничные звуки и НЛО при установке комбо. На 0% звуков нет.',
            },
        },
        {
            key: 'kasp_search_volume',
            group: 'search',
            needs: 'kasp_searchsound',
            label: { EN: 'Search sound volume', RU: 'Громкость звука поиска' },
            hint: {
                EN: 'How loud the alarm plays while the game searches for a battle. At 0% it is off.',
                RU: 'Громкость сигнала, пока идёт поиск боя. На 0% его не слышно.',
            },
        },
    ];

    // The battle tab's own colours (owner, 2026-11-11), set in the editor window since build-plan 32b (battle_tab_editor.ts, which
    // reads and writes them; their defaults are there and in styles/battle_tab.css). The panel has one row: the saved colours, the
    // button that opens the editor, and whether they are the game's own. They are used only while their switch is on. RESET ALL
    // removes every key below.
    const TAB_COLOURS_SWITCH = 'kasp_tabcolours';
    // the editor's veil (battle_tab_editor.ts), whose own changes are not the game's
    const TAB_EDITOR_SELECTOR = '.kasp-tab-editor-veil';
    const TAB_COLOUR_KEYS: readonly string[] = [
        'kasp_tabcolour_bg', 'kasp_tabcolour_allies', 'kasp_tabcolour_enemies', 'kasp_tabcolour_box',
        'kasp_tabcolour_own', 'kasp_tabcolour_text', 'kasp_tabcolour_bg2', 'kasp_tabcolour_dir',
        // the look and the effect on the player's own row (build-plan 32c)
        'kasp_tabrow_look', 'kasp_tabrow_effect',
        // the background's Solid and Frost (build-plan 32e)
        'kasp_tabcolour_solid', 'kasp_tabcolour_frost',
    ];

    // The player's own loading screens, one row per screen: a picture (saved in localStorage, loading_screens.ts) or a video (owner
    // 2026-12-16: saved in the site's IndexedDB, loading_videos_store.ts), never both on screen. Both may be saved: a new file is
    // the one shown, the row's Picture / Video switch picks the one shown, and Default removes the one shown, so the other comes back. Which one a screen shows is read once when the page starts,
    // so a change applies at the next start (the game reloads when the settings close, like the game colour). excludedBy: the switch that puts its own pictures on this
    // screen; while it is on, this row is greyed and locked and its picture and video are not used (owner 2026-11-29: the random
    // pictures or the player's own, one of the two; owner 2026-12-16: a skipped start screen shows nothing to put them on).
    interface LoadingEntry {
        readonly screen: KaspLoadingScreenKey;
        readonly label: Record<KaspLanguageCode, string>;
        readonly hint: Record<KaspLanguageCode, string>;
        readonly excludedBy?: string;
    }
    // The random loading screens switch; the player's picture list under it needs it on (build-plan 44).
    const RANDOM_PICTURES_SWITCH = 'kasp_loadingart';

    const LOADING_PICTURES: ReadonlyArray<LoadingEntry> = [
        {
            screen: 'battle',
            excludedBy: 'kasp_loadingart',
            label: { EN: 'Battle loading screen', RU: 'Экран загрузки боя' },
            hint: { EN: 'Behind the tips while a battle loads', RU: 'Под подсказками, пока загружается бой' },
        },
        {
            screen: 'plain',
            excludedBy: 'kasp_loadingart',
            label: { EN: 'Plain loading screen', RU: 'Простой экран загрузки' },
            hint: { EN: 'Behind "Loading" when the lobby changes screen and when the game opens', RU: 'Под надписью «Загрузка» при смене экрана лобби и при запуске игры' },
        },
        {
            screen: 'start',
            excludedBy: 'kasp_skipstart',
            label: { EN: 'Start screen', RU: 'Стартовый экран' },
            hint: { EN: 'Behind "Press any button to start"', RU: 'Под надписью «Нажмите любую кнопку»' },
        },
    ];

    // The mark after the label of a switch that applies after a reload, and in the legend that explains it.
    const RELOAD_MARK = '↻';
    const NOTICE_SHOWN = 'kasp-waiting';

    const TEXT: Record<
        | 'reset'
        | 'defaultColour'
        | 'afterReload'
        | 'reloadsOnClose'
        | 'notice'
        | 'choosePicture'
        | 'gameOwn'
        | 'making'
        | 'notImage'
        | 'tooBig'
        | 'noRoom'
        | 'pointAt'
        | 'on'
        | 'off'
        | 'afterReloadTag'
        | 'needs'
        | 'turnOn'
        | 'turnOff'
        | 'colourHint'
        | 'aimColour'
        | 'aimColourHint'
        | 'mediaHint'
        | 'yourPictures'
        | 'yourPicturesHint'
        | 'addPictures'
        | 'removePicture'
        | 'removeAllPictures'
        | 'noPicturesYet'
        | 'picturesCount'
        | 'makingPictures'
        | 'picturesAdded'
        | 'picturesNotImage'
        | 'picturesTooBig'
        | 'picturesTooMany'
        | 'picturesNoRoom'
        | 'chooseMedia'
        | 'picture'
        | 'video'
        | 'notMedia'
        | 'checkingVideo'
        | 'notVideo'
        | 'videoTooBig'
        | 'videoTooLarge'
        | 'noRoomVideo'
        | 'enlarge'
        | 'closeZoom'
        | 'play'
        | 'pause'
        | 'listen'
        | 'editColours'
        | 'editHint'
        | 'gameColours'
        | 'yourColours'
        | 'edit'
        | 'yourName',
        Record<KaspLanguageCode, string>
    > = {
        pointAt: { EN: 'Point at a switch to see what it does.', RU: 'Наведите на переключатель, чтобы узнать, что он делает.' },
        on: { EN: 'On', RU: 'Вкл.' },
        off: { EN: 'Off', RU: 'Выкл.' },
        afterReloadTag: { EN: '↻ After a reload', RU: '↻ После перезагрузки' },
        needs: { EN: 'Needs', RU: 'Нужно' },
        turnOn: { EN: 'Turn on first', RU: 'Сначала включите' },
        turnOff: { EN: 'Turn off first', RU: 'Сначала выключите' },
        enlarge: { EN: 'Click to enlarge', RU: 'Нажмите, чтобы увеличить' },
        closeZoom: { EN: 'Click anywhere or press Esc to close', RU: 'Нажмите в любом месте или Esc, чтобы закрыть' },
        play: { EN: 'Play', RU: 'Играть' },
        pause: { EN: 'Pause', RU: 'Пауза' },
        listen: { EN: 'Listen', RU: 'Послушать' },
        editColours: { EN: 'Edit colours…', RU: 'Изменить цвета…' },
        editHint: {
            EN: 'Opens the editor: a copy of your battle tab beside its colours. Every change shows on the copy at once, and Save keeps it.',
            RU: 'Открывает редактор: копия вашей таблицы боя рядом с её цветами. Каждое изменение сразу видно на копии, а «Сохранить» его сохраняет.',
        },
        gameColours: { EN: "The game's own colours", RU: 'Стандартные цвета игры' },
        yourColours: { EN: 'Your colours', RU: 'Ваши цвета' },
        edit: { EN: 'Edit', RU: 'Изменить' },
        yourName: { EN: 'Your name', RU: 'Ваш ник' },
        aimColour: { EN: 'Colour', RU: 'Цвет прицела' },
        aimColourHint: {
            EN: 'The colour of your aim mark. The hit flash keeps its own colours.',
            RU: 'Цвет вашего прицела. У вспышки при попадании свои цвета.',
        },
        colourHint: {
            EN: "Paints the game's blue look in the colour you pick.",
            RU: 'Перекрашивает синий цвет игры в выбранный.',
        },
        mediaHint: {
            EN: 'Choose a picture or a video from your computer. A video plays without sound: MP4 or WebM, up to 50 MB and full HD. Both can be kept: Picture or Video picks the one shown. Default removes the one shown',
            RU: 'Выберите картинку или видео с компьютера. Видео играет без звука: MP4 или WebM, до 50 МБ и Full HD. Можно сохранить и то и другое: «Картинка» или «Видео» выбирает, что показывать. «Сбросить» убирает то, что сейчас показано',
        },
        chooseMedia: { EN: 'Choose picture or video', RU: 'Выбрать картинку или видео' },
        yourPictures: { EN: 'Your pictures', RU: 'Ваши картинки' },
        yourPicturesHint: {
            EN: 'One of them shows on the battle and plain loading screens, a new one each time',
            RU: 'Одна из них показывается на экране загрузки боя и на простом экране загрузки, каждый раз новая',
        },
        addPictures: { EN: 'Add pictures', RU: 'Добавить картинки' },
        removePicture: { EN: 'Remove picture', RU: 'Убрать картинку' },
        removeAllPictures: { EN: 'Remove all', RU: 'Убрать все' },
        noPicturesYet: { EN: 'No pictures yet', RU: 'Картинок пока нет' },
        // {n} and {max} are put in
        picturesCount: { EN: '{n} of {max}', RU: '{n} из {max}' },
        makingPictures: { EN: 'Making the pictures... {n} of {max}', RU: 'Готовлю картинки... {n} из {max}' },
        picturesAdded: { EN: 'Added: {n}.', RU: 'Добавлено: {n}.' },
        picturesNotImage: { EN: 'Not pictures: {n}.', RU: 'Не картинки: {n}.' },
        picturesTooBig: { EN: 'Too big: {n}.', RU: 'Слишком большие: {n}.' },
        picturesTooMany: {
            EN: 'You picked {n} pictures, but only {left} more fit (the limit is {max}). Nothing was added: pick fewer.',
            RU: 'Выбрано картинок: {n}, а места осталось только для {left} (лимит — {max}). Ничего не добавлено, выберите меньше.',
        },
        picturesNoRoom: { EN: 'No room left in the browser: {n}.', RU: 'Нет места в браузере: {n}.' },
        picture: { EN: 'Picture', RU: 'Картинка' },
        video: { EN: 'Video', RU: 'Видео' },
        notMedia: {
            EN: 'The browser cannot open this file as a picture or a video.',
            RU: 'Браузер не может открыть этот файл как картинку или видео.',
        },
        checkingVideo: { EN: 'Checking the video...', RU: 'Проверяю видео...' },
        notVideo: {
            EN: 'The browser cannot play this video. MP4 and WebM work best.',
            RU: 'Браузер не может воспроизвести это видео. Лучше всего подходят MP4 и WebM.',
        },
        videoTooBig: { EN: 'This video is over 50 MB. Pick a smaller one.', RU: 'Это видео больше 50 МБ. Выберите поменьше.' },
        videoTooLarge: {
            EN: 'This video is bigger than full HD (1920×1080). Pick a smaller one.',
            RU: 'У этого видео разрешение больше Full HD (1920×1080). Выберите поменьше.',
        },
        noRoomVideo: { EN: 'The browser has no room left for this video.', RU: 'В браузере не осталось места для этого видео.' },
        reset: { EN: 'reset all', RU: 'сбросить всё' },
        defaultColour: { EN: 'Default', RU: 'Сбросить' },
        afterReload: { EN: 'Applies after a reload', RU: 'Применится после перезагрузки' },
        reloadsOnClose: { EN: 'The game reloads by itself when you close settings', RU: 'Игра перезагрузится сама, когда вы закроете настройки' },
        notice: { EN: 'The game will reload when you close settings', RU: 'Игра перезагрузится, когда вы закроете настройки' },
        choosePicture: { EN: 'Choose picture', RU: 'Выбрать картинку' },
        gameOwn: { EN: "The game's own", RU: 'Как в игре' },
        making: { EN: 'Making the picture...', RU: 'Готовлю картинку...' },
        notImage: { EN: 'The browser cannot open this file as a picture.', RU: 'Браузер не может открыть этот файл как картинку.' },
        tooBig: { EN: 'This picture is too big. Pick a smaller one.', RU: 'Эта картинка слишком большая. Выберите поменьше.' },
        noRoom: {
            EN: 'The browser has no room left to save it. Pick a smaller picture or remove the other one.',
            RU: 'В браузере не осталось места, чтобы сохранить её. Выберите картинку поменьше или уберите другую.',
        },
    };

    // Through the switch service (src/modules/core/switches.ts), which knows how a switch is saved and tells the live modules of a
    // change. Without it every switch shows on and nothing can be saved.
    function isOn(key: string): boolean {
        return kaspSwitches.isOn(key);
    }

    // False when it was not saved, so the switch stays where it was.
    function save(key: string, on: boolean): boolean {
        return kaspSwitches.set(key, on);
    }


    // How each reload switch was when the page started, which is when its module read it.
    const atStart = new Map(SWITCHES.filter((entry) => !entry.live).map((entry) => [entry.key, isOn(entry.key)]));

    // The game colour and the aim mark's colour are written into the game's code when it starts (injector.ts), so a new colour waits
    // for the next start too.
    const palettesAtStart = new Map([THEME_PALETTE, AIM_PALETTE].map((entry) => [entry.key, kaspSwitches.getChoice(entry.key)]));

    // The loading pictures, and which screens show their video instead, are read when the page starts (loading_screens.ts,
    // loading_videos.ts), so a change waits for the next start too.
    const picturesAtStart = new Map(
        LOADING_PICTURES.flatMap((entry) => [kaspLoadingScreens.pictureKey(entry.screen), kaspLoadingScreens.videoKey(entry.screen)])
            .map((key) => [key, kaspSwitches.getChoice(key)]),
    );

    // True when closing settings will reload: a reload switch, or the game colour, differs from how it was at start, so flipping
    // one off and on again waits for nothing.
    // The dropdowns read when the game starts, as they were then.
    const choicesAtStart = new Map(CHOICES.filter((entry) => entry.atStart === true).map((entry) => [entry.key, kaspSwitches.getChoice(entry.key)]));

    function reloadWaiting(): boolean {
        for (const [key, value] of choicesAtStart) if (kaspSwitches.getChoice(key) !== value) return true;
        for (const [key, on] of atStart) if (isOn(key) !== on) return true;
        for (const [key, value] of picturesAtStart) if (kaspSwitches.getChoice(key) !== value) return true;
        for (const [key, value] of palettesAtStart) if (kaspSwitches.getChoice(key) !== value) return true;
        return false;
    }

    function element(tag: string, className: string, text?: string): HTMLElement {
        const node = document.createElement(tag);
        node.className = className;
        if (text !== undefined) node.textContent = text;
        return node;
    }

    // Space and Enter do what a click does, as on a real switch or button.
    function onKeys(node: HTMLElement, action: () => void): void {
        node.tabIndex = 0;
        feature.onElement(node, 'keydown', (event) => {
            if (event.key !== ' ' && event.key !== 'Enter') return;
            event.preventDefault();
            action();
        });
    }

    function onPress(node: HTMLElement, action: () => void): void {
        feature.onElement(node, 'click', action);
        onKeys(node, action);
    }

    // One switch, drawn like the game's own.
    function setSwitch(row: HTMLElement, on: boolean): void {
        row.classList.toggle(SWITCH_ON, on);
        row.setAttribute('aria-checked', String(on));
    }

    // The ↻ mark. After a label it is read out as its meaning; next to text that already says it, it is not read at all.
    function makeMark(meaning?: string): HTMLElement {
        const mark = element('span', 'kasp-mark', RELOAD_MARK);
        if (meaning === undefined) {
            mark.setAttribute('aria-hidden', 'true');
        } else {
            mark.setAttribute('role', 'img');
            mark.setAttribute('aria-label', meaning);
        }
        return mark;
    }

    // A switch shows what is saved when the panel is made, and a flip is saved at once; changed runs after every saved flip.
    function makeSwitch(entry: SwitchEntry, language: KaspLanguageCode, changed: () => void): HTMLElement {
        const row = element('div', `${GAME_CLASS.settingsCheckRow} ${SWITCH_MARK}`);
        row.setAttribute('role', 'switch');
        const box = element('div', GAME_CLASS.checkbox);
        box.appendChild(element('span', 'kasp-pill'));
        const labelBox = element('div', 'kasp-label-box');
        const label = element('span', 'kasp-label', entry.label[language]);
        if (!entry.live) label.appendChild(makeMark(TEXT.afterReload[language]));
        // the small video sign of the ones with a clip in the preview, and the note of the ones with a sound to listen
        // to; only drawn, never read out as part of the switch's name
        const signs: HTMLElement[] = [];
        if (entry.clip !== undefined || entry.media !== undefined) signs.push(element('span', 'kasp-clip-mark'));
        if (entry.track !== undefined) signs.push(element('span', 'kasp-track-mark', '♪'));
        for (const sign of signs) {
            sign.setAttribute('aria-hidden', 'true');
            label.appendChild(sign);
        }
        labelBox.appendChild(label);
        row.append(box, labelBox);
        setSwitch(row, isOn(entry.key));
        const flip = (): void => {
            if (row.classList.contains(BLOCKED)) return;
            const on = !row.classList.contains(SWITCH_ON);
            if (!save(entry.key, on)) return;
            setSwitch(row, on);
            changed();
        };
        // As in the game's rows, only the pill and the text box take the click; the row only takes the keys, for its focus.
        feature.onElement(box, 'click', flip);
        feature.onElement(labelBox, 'click', flip);
        onKeys(row, flip);
        return row;
    }

    interface Choice {
        readonly node: HTMLElement;
        // Shows what is saved again (after RESET ALL).
        readonly refresh: () => void;
    }

    // A choice's picture; one that does not load is hidden, and the label stays.
    function makePicture(): HTMLImageElement {
        const picture = document.createElement('img');
        picture.className = 'kasp-dropdown-picture';
        picture.alt = '';
        feature.onElement(picture, 'error', () => (picture.hidden = true));
        return picture;
    }

    function showPicture(picture: HTMLImageElement, file: string | undefined): void {
        picture.hidden = file === undefined;
        if (file !== undefined) picture.src = file.startsWith('data:') ? file : chrome.runtime.getURL(file);
    }

    function saved(entry: ChoiceEntry): ChoiceOption {
        const value = kaspSwitches.getChoice(entry.key);
        return entry.options.find((option) => option.value === value) ?? entry.options.find((option) => option.value === entry.fallback) ?? entry.options[0];
    }

    // A dropdown drawn like the game's own (its Language choice on the Game tab, measured 2026-11-08): the title, then a box with
    // the chosen value and an arrow. A click on the box opens the list under it; a click on a value saves it and closes the list;
    // a click anywhere else, or Escape, closes it.
    function makeChoice(entry: ChoiceEntry, language: KaspLanguageCode, changed: () => void): Choice {
        const node = element('div', 'kasp-choice');
        const dropdown = element('div', 'kasp-dropdown');
        const control = element('div', 'kasp-dropdown-control');
        control.setAttribute('role', 'button');
        control.setAttribute('aria-haspopup', 'listbox');
        control.setAttribute('aria-label', entry.title[language]);
        const shownPicture = makePicture();
        const shown = element('span', 'kasp-dropdown-text');
        const valueBox = element('div', 'kasp-dropdown-value');
        valueBox.append(shownPicture, shown);
        control.append(valueBox, element('span', 'kasp-dropdown-arrow'));
        const menu = element('div', 'kasp-dropdown-menu');
        menu.setAttribute('role', 'listbox');
        dropdown.append(control, menu);
        node.append(element('h3', 'kasp-choice-title', entry.title[language]), dropdown);

        const items = new Map<string, HTMLElement>();
        const refresh = (): void => {
            const current = saved(entry);
            shown.textContent = optionLabel(current, language);
            showPicture(shownPicture, current.picture);
            for (const [value, item] of items) item.setAttribute('aria-selected', String(value === current.value));
        };

        // the remover of the outside click, while the list is open
        let stopOutside = (): void => undefined;
        const onOutside = (event: Event): void => {
            if (event.target instanceof Node && dropdown.contains(event.target)) return;
            close();
        };
        function close(): void {
            menu.hidden = true;
            control.setAttribute('aria-expanded', 'false');
            stopOutside();
        }
        function open(): void {
            menu.hidden = false;
            control.setAttribute('aria-expanded', 'true');
            stopOutside();
            stopOutside = feature.listen(document, 'pointerdown', onOutside, true);
            // The chosen value is in view when the list opens.
            const chosen = items.get(saved(entry).value);
            if (chosen !== undefined && chosen.offsetTop + chosen.offsetHeight > menu.clientHeight) {
                menu.scrollTop = chosen.offsetTop + chosen.offsetHeight - menu.clientHeight;
            }
        }

        for (const option of entry.options) {
            const item = element('div', 'kasp-dropdown-item');
            item.setAttribute('role', 'option');
            const picture = makePicture();
            showPicture(picture, option.picture);
            item.append(picture, element('span', 'kasp-dropdown-text', optionLabel(option, language)));
            onPress(item, () => {
                // The fallback is saved as no key, so it stays the default if the default ever changes.
                if (!kaspSwitches.setChoice(entry.key, option.value === entry.fallback ? null : option.value)) return;
                refresh();
                changed();
                close();
                control.focus();
            });
            items.set(option.value, item);
            menu.appendChild(item);
        }
        onPress(control, () => {
            if (node.classList.contains(BLOCKED)) return;
            if (menu.hidden) open();
            else close();
        });
        feature.onElement(dropdown, 'keydown', (event) => {
            if (event.key !== 'Escape' || menu.hidden) return;
            event.preventDefault();
            event.stopPropagation();
            close();
            control.focus();
        });
        close();
        refresh();
        return { node, refresh };
    }

    // A row of colour circles: the saved colour has the ring, and a click saves another (a value the row does not know shows the
    // fallback, as the injector reads it). Nothing is repainted now: the injector reads the key when the game starts, so the ↻ notice
    // shows and the game reloads when the settings close. Greyed and locked like a dropdown while the switch it sits under is off.
    function makePalette(entry: PaletteEntry, title: string, language: KaspLanguageCode, onChange: () => void): Choice {
        const node = element('div', 'kasp-palette');
        node.setAttribute('role', 'radiogroup');
        node.setAttribute('aria-label', title);
        const circles = new Map<string, HTMLElement>();
        const refresh = (): void => {
            const saved = kaspSwitches.getChoice(entry.key);
            const current = entry.colours.some((colour) => colour.value === saved) ? saved : entry.fallback;
            for (const [value, circle] of circles) {
                circle.classList.toggle(COLOUR_CHOSEN, value === current);
                circle.setAttribute('aria-checked', String(value === current));
            }
        };
        for (const colour of entry.colours) {
            const circle = element('div', 'kasp-colour');
            circle.dataset['kaspColour'] = colour.value;
            if (colour.sample !== undefined) circle.style.background = colour.sample;
            circle.setAttribute('role', 'radio');
            circle.setAttribute('aria-label', colour.label[language]);
            circle.title = colour.label[language];
            onPress(circle, () => {
                if (node.classList.contains(BLOCKED)) return;
                if (!kaspSwitches.setChoice(entry.key, colour.value === entry.fallback ? null : colour.value)) return;
                refresh();
                onChange();
            });
            circles.set(colour.value, circle);
            node.appendChild(circle);
        }
        refresh();
        return { node, refresh };
    }

    // One colour of the battle tab: its name, as the game titles a dropdown, a square that opens the browser's colour picker, and
    // a Default button that gives the game's own colour back (greyed while it is already that). The battle tab follows while the
    // player moves in the picker (battle_tab.ts applies every change at once). The button sits outside the label, so pressing it
    // does not open the picker.
    // A volume slider in the look of the game's own SOUND tab (its InputRangeComponentStyle, read from the bundle and the owner's
    // screenshot of 2026-11-29): the name with the percent after it in green, then a thin bar filled in the game's yellow up to a
    // flat yellow knob. Each move is saved at once (the fallback 100 as no key).
    function makeSlider(entry: SliderEntry, language: KaspLanguageCode): Choice {
        const node = element('div', 'kasp-choice kasp-slider');
        const title = element('h3', 'kasp-choice-title', `${entry.label[language]} `);
        const percent = element('span', 'kasp-slider-value');
        title.appendChild(percent);
        const input = document.createElement('input');
        input.type = 'range';
        input.className = 'kasp-slider-input';
        input.min = '0';
        input.max = '100';
        input.step = '1';
        input.setAttribute('aria-label', entry.label[language]);
        node.append(title, input);
        const show = (value: number): void => {
            input.value = String(value);
            input.style.setProperty('--kasp-slider-fill', `${value}%`);
            percent.textContent = `(${value}%)`;
        };
        const refresh = (): void => {
            const saved = Number(kaspSwitches.getChoice(entry.key) ?? '100');
            show(Number.isFinite(saved) ? Math.max(0, Math.min(100, Math.round(saved))) : 100);
        };
        feature.onElement(input, 'input', () => {
            const value = Number(input.value);
            kaspSwitches.setChoice(entry.key, value === 100 ? null : String(value));
            show(value);
        });
        refresh();
        return { node, refresh };
    }

    // The battle tab colours card (build-plan 32b; a glass card since 32e): a small live copy of the player's own row in the saved
    // colours, look and effect (a made-up name and score), under it the six saved colours as dots (background, allies, enemies, own
    // row, text, box) and the words (the game's own colours or the player's, then the saved look's name and the effect), and the
    // Edit button that opens the editor window. The row's look and effect are drawn by battle_tab.css's shared rules (the card's
    // preview is a .kasp-tab-preview). While it is greyed the button does nothing. After a Save in the window it shows what is saved.
    function makeTabColours(language: KaspLanguageCode): Choice {
        const node = element('div', 'kasp-choice kasp-tabcard');
        const preview = element('div', 'kasp-tabcard-preview kasp-tab-preview');
        const row = element('div', 'kasp-tabcard-row');
        row.dataset['part'] = 'own';
        row.setAttribute('aria-hidden', 'true');
        row.append(element('span', 'kasp-tabcard-rank'), element('span', 'kasp-tabcard-nick', TEXT.yourName[language]), element('span', 'kasp-tabcard-score', '2 140'));
        const dots = element('span', 'kasp-tabcard-dots');
        dots.setAttribute('aria-hidden', 'true');
        const state = element('span', 'kasp-tabcard-state');
        const meta = element('div', 'kasp-tabcard-meta');
        meta.append(dots, state);
        preview.append(row, meta);
        const edit = element('div', 'kasp-tabcard-edit');
        edit.setAttribute('role', 'button');
        edit.setAttribute('aria-label', TEXT.editColours[language]);
        const space = 'http://www.w3.org/2000/svg';
        const pencil = document.createElementNS(space, 'svg');
        pencil.setAttribute('viewBox', '0 0 24 24');
        pencil.setAttribute('aria-hidden', 'true');
        for (const d of ['M4 20h4L19 9l-4-4L4 16z', 'M13.5 6.5l4 4']) {
            const line = document.createElementNS(space, 'path');
            line.setAttribute('d', d);
            pencil.append(line);
        }
        edit.append(pencil, document.createTextNode(TEXT.edit[language]));
        node.append(preview, edit);
        // the looks file is read once (kaspRowLooks); a later refresh wins over an earlier one still waiting for it
        let asked = 0;
        // The colours come from the editor's summary only, which knows the game's own (audit F-71).
        const refresh = (): void => {
            const summary = kaspTabEditor.summary(language);
            dots.replaceChildren(...summary.swatches.map((colour) => {
                const dot = element('i', '');
                dot.style.setProperty('background', colour);
                return dot;
            }));
            preview.style.setProperty('--kasp-look-own', summary.own);
            preview.style.setProperty('--kasp-tabcard-text', summary.text);
            if (summary.effect === null) delete preview.dataset['kaspTabEffect'];
            else preview.dataset['kaspTabEffect'] = summary.effect;
            const ask = ++asked;
            const draw = (look: KaspRowLook | undefined): void => {
                if (ask !== asked) return;
                preview.style.setProperty('--kasp-tab-look', look?.layers ?? 'none');
                if (look === undefined) delete preview.dataset['kaspTabLook'];
                else preview.dataset['kaspTabLook'] = look.kind;
                const words = [summary.gameOwn ? TEXT.gameColours[language] : TEXT.yourColours[language]];
                if (look !== undefined) words.push(look.name[language]);
                if (summary.effectName !== null) words.push(summary.effectName);
                state.textContent = words.join(' · ');
            };
            draw(undefined);
            const lookId = summary.look;
            if (lookId !== null) kaspRowLooks.load().then(feature.guard((list: readonly KaspRowLook[] | null) => draw(list?.find((look) => look.id === lookId)))).catch(() => undefined);
        };
        onPress(edit, () => {
            if (node.classList.contains(BLOCKED)) return;
            kaspTabEditor.open(language, refresh);
        });
        refresh();
        return { node, refresh };
    }

    // A pick of pictures being made (build-plan 44). It lives here, out of the panel, so leaving the settings does not stop it: the
    // panel opened next shows its progress and fills its strip as the pictures arrive, and the end's summary shows in the open panel,
    // or in the next one opened if none was (owner 2026-12-16). tooMany: the pick did not fit and nothing was made.
    interface PictureUpload {
        running: boolean;
        done: number;
        total: number;
        tooMany: number | null;
        readonly tally: { added: number; notImage: number; tooBig: number; noRoom: number };
    }
    let upload: PictureUpload | null = null;
    // The last panel opened: told after each saved picture and at the end. A closed panel's is told too, which changes nothing seen.
    let uploadView: { saved(key: number, thumb: string): void; show(): void } | null = null;

    // The limit is checked before any picture is made: a pick bigger than the room left adds nothing (owner 2026-12-16). The
    // browser's file picker has no limit of its own, so this is the first moment the count is known.
    async function takePictures(files: File[]): Promise<void> {
        if (upload?.running === true) return;
        const state: PictureUpload = { running: true, done: 0, total: files.length, tooMany: null, tally: { added: 0, notImage: 0, tooBig: 0, noRoom: 0 } };
        upload = state;
        try {
            const left = MAX_LOADING_PICTURES - (await countLoadingPictures());
            if (files.length > left) {
                state.tooMany = Math.max(0, left);
                return;
            }
            uploadView?.show();
            for (const file of files) {
                const made = await kaspLoadingScreens.fromFileWithThumb(file);
                if (made.ok) {
                    try {
                        const key = await addLoadingPicture(made.value, made.thumb);
                        state.tally.added += 1;
                        uploadView?.saved(key, made.thumb);
                    } catch {
                        state.tally.noRoom += files.length - state.done;
                        break;
                    }
                } else {
                    state.tally[made.reason] += 1;
                }
                state.done += 1;
                uploadView?.show();
            }
        } finally {
            state.running = false;
            if (state.tally.added > 0) kaspLoadingScreens.picturesChanged();
            uploadView?.show();
        }
    }

    // The player's pictures for the random loading screens (build-plan 44): Add pictures (the file picker takes several) and Remove
    // all, the strip of their small copies with a × on each, the count, and a line under it: the progress while a pick is made, then
    // how many were added and how many were not taken, by reason. A bad file never stops the good ones of the same pick; a browser
    // with no room stops the rest. While a pick is made the buttons are locked. The screens read the list when they need a picture
    // (loading_screens.ts), so nothing waits for a reload.
    function makeRandomPictures(language: KaspLanguageCode): Choice {
        const fill = (text: string, values: Record<string, number>): string =>
            text.replace(/\{(\w+)\}/g, (whole, name: string) => (name in values ? String(values[name]) : whole));
        const node = element('div', 'kasp-choice kasp-loadpic kasp-randpics');
        const add = element('div', 'kasp-pick-default kasp-loadpic-choose', TEXT.addPictures[language]);
        add.setAttribute('role', 'button');
        const clear = element('div', 'kasp-pick-default', TEXT.removeAllPictures[language]);
        clear.setAttribute('role', 'button');
        const count = element('span', 'kasp-randpics-count');
        const top = element('div', 'kasp-randpics-top');
        top.append(add, clear, count);
        const strip = element('div', 'kasp-randpics-strip');
        const none = element('span', 'kasp-loadpic-none', TEXT.noPicturesYet[language]);
        const message = element('p', 'kasp-loadpic-message');
        message.setAttribute('role', 'status');
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = 'image/*';
        input.multiple = true;
        input.hidden = true;
        node.append(element('h3', 'kasp-choice-title', TEXT.yourPictures[language]), element('p', 'kasp-loadpic-hint', TEXT.yourPicturesHint[language]), top, strip, message, input);

        const running = (): boolean => upload?.running === true;
        const locked = (): boolean => node.classList.contains(BLOCKED) || running();
        // the pictures in the strip, in its order
        let shown: KaspLoadingThumb[] = [];
        // the pictures saved since the last read of the list began: one saved while the read is under way may be missing from it
        const extras = new Map<number, string>();
        // nothing is painted before the list's first read, so an empty count never flashes
        let drawn = false;
        const paint = (): void => {
            if (!drawn) return;
            if (shown.length === 0) strip.appendChild(none);
            else none.remove();
            count.textContent = fill(TEXT.picturesCount[language], { n: shown.length, max: MAX_LOADING_PICTURES });
            add.classList.toggle('kasp-at-default', running() || shown.length >= MAX_LOADING_PICTURES);
            clear.classList.toggle('kasp-at-default', running() || shown.length === 0);
        };
        const item = ({ key, thumb }: KaspLoadingThumb): HTMLElement => {
            const box = element('div', 'kasp-randpics-item');
            const picture = document.createElement('img');
            picture.alt = '';
            picture.src = thumb;
            const remove = element('div', 'kasp-randpics-remove', '×');
            remove.setAttribute('role', 'button');
            remove.setAttribute('aria-label', TEXT.removePicture[language]);
            onPress(remove, () => {
                if (!locked()) removeLoadingPicture(key).finally(() => kaspLoadingScreens.picturesChanged(key)).then(draw, draw);
            });
            box.append(picture, remove);
            return box;
        };
        // counts each drawing, so an older read that ends late draws nothing
        let draws = 0;
        const draw = (): void => {
            const drawing = ++draws;
            extras.clear();
            loadingThumbs().then(
                (thumbs) => {
                    if (drawing !== draws) return;
                    const read = new Set(thumbs.map((thumb) => thumb.key));
                    drawn = true;
                    shown = [...thumbs, ...[...extras].filter(([key]) => !read.has(key)).map(([key, thumb]) => ({ key, thumb }))];
                    strip.replaceChildren(...shown.map(item));
                    paint();
                },
                () => undefined,
            );
        };
        const say = (text: string, info: boolean): void => {
            message.textContent = text;
            message.classList.toggle('kasp-info', info);
        };
        // The line for the pick: its progress, or how it ended. An end is shown once: in the panel open then, or else in the next one.
        const show = (opening: boolean): void => {
            const state = upload;
            paint();
            if (state === null) return;
            if (state.running) {
                say(fill(TEXT.makingPictures[language], { n: Math.min(state.done + 1, state.total), max: state.total }), true);
                return;
            }
            if (!opening && !node.isConnected) return;
            upload = null;
            if (state.tooMany !== null) {
                say(fill(TEXT.picturesTooMany[language], { n: state.total, left: state.tooMany, max: MAX_LOADING_PICTURES }), false);
                return;
            }
            const { tally } = state;
            const lines = [fill(TEXT.picturesAdded[language], { n: tally.added })];
            if (tally.notImage > 0) lines.push(fill(TEXT.picturesNotImage[language], { n: tally.notImage }));
            if (tally.tooBig > 0) lines.push(fill(TEXT.picturesTooBig[language], { n: tally.tooBig }));
            if (tally.noRoom > 0) lines.push(fill(TEXT.picturesNoRoom[language], { n: tally.noRoom }));
            say(lines.join(' '), lines.length === 1);
        };
        uploadView = {
            saved(key, thumb) {
                extras.set(key, thumb);
                if (shown.some((picture) => picture.key === key)) return;
                const picture = { key, thumb };
                shown.push(picture);
                strip.appendChild(item(picture));
                paint();
            },
            show: () => show(false),
        };
        feature.onElement(input, 'change', () => {
            const files = [...(input.files ?? [])];
            input.value = '';
            if (files.length > 0) feature.guard(takePictures)(files);
        });
        // every picture at once, with no confirm window, as RESET ALL
        onPress(clear, () => {
            if (locked() || clear.classList.contains('kasp-at-default')) return;
            say('', true);
            clearLoadingPictures().finally(() => kaspLoadingScreens.picturesChanged()).then(draw, draw);
        });
        onPress(add, () => {
            if (!locked() && !add.classList.contains('kasp-at-default')) input.click();
        });
        // a switch flipped or RESET ALL: the list read again, and a finished pick's line cleared
        const refresh = (): void => {
            if (!running()) {
                upload = null;
                say('', true);
            }
            draw();
        };
        show(true);
        draw();
        return { node, refresh };
    }

    // One loading screen's row: its name and a line saying where it shows, a preview of what the screen shows (the picture, or the
    // video's first frame, which plays while the mouse is on it, or "The game's own"), a Choose button that opens the file picker,
    // a Default button that removes the one shown (greyed while there is none), and a Picture / Video switch that picks the one shown
    // (a side is greyed while it has nothing saved). A picture is shrunk by loading_screens.ts, a
    // video is checked by loading_videos_store.ts; a message line under the row says why a file was not taken. While the screen
    // cannot play a video (the start screen is skipped), the button takes pictures only and a saved video stays hidden. A change
    // applies at the next start, so changed (the notice's check) runs after every saved change.
    function makeLoadingScreen(entry: LoadingEntry, language: KaspLanguageCode, changed: () => void): Choice {
        const screen = entry.screen;
        const pictureKey = kaspLoadingScreens.pictureKey(screen);
        const node = element('div', 'kasp-choice kasp-loadpic');
        const preview = element('div', 'kasp-loadpic-preview');
        const picture = document.createElement('img');
        picture.className = 'kasp-loadpic-image';
        picture.alt = '';
        const video = document.createElement('video');
        video.className = 'kasp-loadpic-image';
        video.muted = true;
        video.loop = true;
        video.playsInline = true;
        video.preload = 'auto';
        const none = element('span', 'kasp-loadpic-none', TEXT.gameOwn[language]);
        preview.append(picture, video, none);
        const choose = element('div', 'kasp-pick-default kasp-loadpic-choose');
        choose.setAttribute('role', 'button');
        const back = element('div', 'kasp-pick-default', TEXT.defaultColour[language]);
        back.setAttribute('role', 'button');
        back.setAttribute('aria-label', `${TEXT.defaultColour[language]}: ${entry.label[language]}`);
        const pick = element('div', 'kasp-loadpic-pick');
        pick.setAttribute('role', 'radiogroup');
        pick.setAttribute('aria-label', entry.label[language]);
        const pickPicture = element('div', 'kasp-loadpic-pick-option', TEXT.picture[language]);
        const pickVideo = element('div', 'kasp-loadpic-pick-option', TEXT.video[language]);
        for (const option of [pickPicture, pickVideo]) option.setAttribute('role', 'radio');
        pick.append(pickPicture, pickVideo);
        const lower = element('div', 'kasp-loadpic-lower');
        lower.append(back, pick);
        const buttons = element('div', 'kasp-loadpic-buttons');
        buttons.append(choose, lower);
        const row = element('div', 'kasp-loadpic-row');
        row.append(preview, buttons);
        const message = element('p', 'kasp-loadpic-message');
        message.setAttribute('role', 'status');
        const input = document.createElement('input');
        input.type = 'file';
        input.hidden = true;
        node.append(element('h3', 'kasp-choice-title', entry.label[language]), element('p', 'kasp-loadpic-hint', entry.hint[language]), row, message, input);

        // what the preview shows now, and the saved video (read from IndexedDB on each refresh)
        let shown: 'picture' | 'video' | null = null;
        let savedVideo: Blob | null = null;
        let videoAddress: string | null = null;
        // counts each refresh, so an older read that ends late draws nothing
        let reads = 0;

        const draw = (): void => {
            const value = kaspSwitches.getChoice(pictureKey);
            const hasPicture = kaspLoadingScreens.isPicture(value);
            const canPlay = kaspLoadingScreens.videoCanPlay(screen);
            // While its switch is on, the row shows what the screen shows then, never the player's file (owner 2026-12-16): the
            // game's own picture for a skipped start screen, the random pictures' switch for the others. The file stays saved.
            const blockedBy = entry.excludedBy !== undefined && isOn(entry.excludedBy) ? entry.excludedBy : undefined;
            none.textContent = blockedBy === undefined || blockedBy === 'kasp_skipstart'
                ? TEXT.gameOwn[language]
                : (switchLabel(blockedBy, language) ?? TEXT.gameOwn[language]);
            shown = blockedBy !== undefined
                ? null
                : canPlay && savedVideo !== null && kaspLoadingScreens.videoFirst(screen) ? 'video' : hasPicture ? 'picture' : null;
            if (shown === 'picture' && value !== null) picture.src = value;
            else picture.removeAttribute('src');
            if (videoAddress !== null) {
                URL.revokeObjectURL(videoAddress);
                videoAddress = null;
            }
            if (shown === 'video' && savedVideo !== null) {
                videoAddress = URL.createObjectURL(savedVideo);
                video.src = videoAddress;
            } else {
                video.removeAttribute('src');
                video.load();
            }
            picture.hidden = shown !== 'picture';
            video.hidden = shown !== 'video';
            preview.classList.toggle('kasp-loadpic-has', shown !== null);
            back.classList.toggle('kasp-at-default', shown === null);
            back.setAttribute('aria-disabled', String(shown === null));
            const sides: ReadonlyArray<[HTMLElement, boolean, boolean]> = [
                [pickPicture, hasPicture, shown === 'picture'],
                [pickVideo, canPlay && savedVideo !== null, shown === 'video'],
            ];
            for (const [option, saved, chosen] of sides) {
                option.classList.toggle('kasp-loadpic-pick-missing', !saved);
                option.classList.toggle('kasp-loadpic-pick-chosen', chosen);
                option.setAttribute('aria-disabled', String(!saved));
                option.setAttribute('aria-checked', String(chosen));
            }
            const label = canPlay ? TEXT.chooseMedia[language] : TEXT.choosePicture[language];
            choose.textContent = label;
            choose.setAttribute('aria-label', `${label}: ${entry.label[language]}`);
            input.accept = canPlay ? 'image/*,video/*' : 'image/*';
        };
        const refresh = (): void => {
            message.textContent = '';
            const read = ++reads;
            const done = (blob: Blob | null): void => {
                if (read !== reads) return;
                savedVideo = blob;
                // a note left from a video the browser no longer has: the picture comes back
                if (blob === null && kaspSwitches.getChoice(kaspLoadingScreens.videoKey(screen)) !== null) {
                    kaspLoadingScreens.putVideoFirst(screen, false);
                    changed();
                }
                draw();
            };
            getLoadingVideo(screen).then(
                (saved) => done(saved?.blob ?? null),
                () => done(null),
            );
        };
        // The video goes first when there is a picture to go before; with none it plays anyway (videoFirst), and no note means no
        // reload is asked for.
        const takeVideo = async (file: File): Promise<void> => {
            message.textContent = TEXT.checkingVideo[language];
            const checked = await checkLoadingVideo(file);
            if (!checked.ok) {
                message.textContent = TEXT[checked.reason][language];
                return;
            }
            try {
                await saveLoadingVideo(screen, checked.video);
            } catch {
                message.textContent = TEXT.noRoomVideo[language];
                return;
            }
            kaspLoadingScreens.putVideoFirst(screen, kaspLoadingScreens.isPicture(kaspSwitches.getChoice(pictureKey)));
            kaspLoadingVideos.changed(screen);
            refresh();
            changed();
        };
        const takePicture = async (file: File, canPlay: boolean): Promise<void> => {
            message.textContent = TEXT.making[language];
            const made = await kaspLoadingScreens.fromFile(file);
            if (!made.ok) {
                message.textContent = made.reason === 'notImage' && canPlay ? TEXT.notMedia[language] : TEXT[made.reason][language];
                return;
            }
            if (!kaspSwitches.setChoice(pictureKey, made.value)) {
                message.textContent = TEXT.noRoom[language];
                return;
            }
            kaspLoadingScreens.putVideoFirst(screen, false);
            refresh();
            changed();
        };
        feature.onElement(input, 'change', () => {
            const file = input.files?.[0];
            input.value = '';
            if (file === undefined) return;
            const canPlay = kaspLoadingScreens.videoCanPlay(screen);
            if (canPlay && file.type.startsWith('video/')) feature.guard(takeVideo)(file);
            else feature.guard(takePicture)(file, canPlay);
        });
        onPress(choose, () => {
            if (!node.classList.contains(BLOCKED)) input.click();
        });
        onPress(back, () => {
            if (node.classList.contains(BLOCKED) || shown === null) return;
            if (shown === 'picture') {
                if (!kaspSwitches.setChoice(pictureKey, null)) return;
                refresh();
                changed();
                return;
            }
            removeLoadingVideo(screen).then(
                () => {
                    kaspLoadingScreens.putVideoFirst(screen, false);
                    kaspLoadingVideos.changed(screen);
                    refresh();
                    changed();
                },
                () => undefined,
            );
        });
        // Picking a side that has nothing saved, or the one shown, does nothing.
        const pickSide = (side: 'picture' | 'video', option: HTMLElement): void => {
            if (node.classList.contains(BLOCKED) || shown === side || option.classList.contains('kasp-loadpic-pick-missing')) return;
            if (!kaspLoadingScreens.putVideoFirst(screen, side === 'video')) return;
            message.textContent = '';
            draw();
            changed();
        };
        onPress(pickPicture, () => pickSide('picture', pickPicture));
        onPress(pickVideo, () => pickSide('video', pickVideo));
        feature.onElement(preview, 'pointerenter', () => {
            if (shown === 'video') video.play().catch(() => undefined);
        });
        feature.onElement(preview, 'pointerleave', () => video.pause());
        refresh();
        return { node, refresh };
    }

    // What the preview shows for one part of the panel.
    interface Hint {
        readonly group: string;
        readonly title: string;
        readonly text: string;
        // a switch's state now
        readonly on?: boolean;
        readonly reload?: boolean;
        // the name of the switch it works only with
        readonly needs?: string;
        // the name of the switch to turn on first, while it is greyed
        readonly turnOn?: string;
        // the name of the switch to turn off first, while it is greyed (a loading picture row while the random pictures are on)
        readonly turnOff?: string;
        // what its clip shows, the clip's description
        readonly clip?: string;
        // its recorded clip in extension/hints/
        readonly media?: string;
        // a sound file of the extension's, played by the player under the text
        readonly track?: Track;
    }

    interface Preview {
        readonly node: HTMLElement;
        // the part of the panel the hint is for (a switch's row, a dropdown, a row of colours or a picture)
        readonly add: (target: HTMLElement, hint: () => Hint) => void;
        // the mouse and the keyboard in the list
        readonly watch: (list: HTMLElement) => void;
        // draws the shown one again (a switch flipped, RESET ALL)
        readonly refresh: () => void;
    }

    const SEEN = 'kasp-seen';
    // How long after the list's last scroll a mouse move still leaves the hint as it is.
    const SCROLL_QUIET_MS = 150;

    // The preview beside the list (owner 2026-11-28, layout B of prototypes/settings-hints.html): while the mouse or the keyboard is on a
    // switch, a dropdown or a row, it shows that part's section and name, its state, its ↻ and the switch it needs, what it does, its
    // clip and its sound. It stays on the last one when the mouse leaves, and it sticks to the top of the scrolling panel,
    // so it is always in view and never covers a switch.
    function makePreview(language: KaspLanguageCode): Preview {
        const node = element('aside', 'kasp-preview');
        // not read out on its own: it changes with every row the mouse passes
        const card = element('div', 'kasp-preview-card');
        node.appendChild(card);
        // Keys pressed in the preview (the player's button and bar) stay in it, so the game's own keys never get them; Escape still
        // reaches the game, which closes its settings with it.
        feature.onElement(node, 'keydown', (event) => {
            if (event.key !== 'Escape') event.stopPropagation();
        });
        const hints = new WeakMap<Element, () => Hint>();
        let shown: HTMLElement | null = null;
        // The player and the clip on the card now: drawn again for the same hint (its switch flipped, RESET ALL), each is put back
        // as it is, so the music goes on and the clip does not start over; the card cleared for another hint takes them off the page,
        // and the browser pauses a sound or a clip taken off the page.
        let player: { readonly file: string; readonly node: HTMLElement } | null = null;
        let media: { readonly file: string; readonly node: HTMLElement } | null = null;

        const draw = (): void => {
            card.textContent = '';
            const get = shown === null ? undefined : hints.get(shown);
            if (get === undefined) {
                card.appendChild(element('p', 'kasp-preview-empty', TEXT.pointAt[language]));
                return;
            }
            const hint = get();
            card.append(element('div', 'kasp-preview-group', hint.group), element('h3', 'kasp-preview-title', hint.title));
            const tags = element('div', 'kasp-preview-tags');
            if (hint.on !== undefined) tags.appendChild(element('span', `kasp-tag ${hint.on ? 'kasp-tag-on' : 'kasp-tag-off'}`, hint.on ? TEXT.on[language] : TEXT.off[language]));
            if (hint.reload === true) tags.appendChild(element('span', 'kasp-tag kasp-tag-reload', TEXT.afterReloadTag[language]));
            if (hint.turnOn !== undefined) tags.appendChild(element('span', 'kasp-tag kasp-tag-needs kasp-tag-blocked', `${TEXT.turnOn[language]}: ${hint.turnOn}`));
            else if (hint.needs !== undefined) tags.appendChild(element('span', 'kasp-tag kasp-tag-needs', `${TEXT.needs[language]}: ${hint.needs}`));
            if (hint.turnOff !== undefined) tags.appendChild(element('span', 'kasp-tag kasp-tag-needs kasp-tag-blocked', `${TEXT.turnOff[language]}: ${hint.turnOff}`));
            if (tags.childElementCount > 0) card.appendChild(tags);
            card.appendChild(element('p', 'kasp-preview-text', hint.text));
            if (hint.track !== undefined) {
                if (player?.file !== hint.track.file) player = { file: hint.track.file, node: makeTrack(hint.track, language) };
                card.appendChild(player.node);
            } else {
                player = null;
            }
            if (hint.media !== undefined) {
                if (media?.file !== hint.media) media = { file: hint.media, node: makeMedia(hint.media, hint.clip ?? hint.title, language) };
                card.appendChild(media.node);
            } else {
                media = null;
            }
        };

        const show = (target: HTMLElement): void => {
            if (shown === target) return;
            shown?.classList.remove(SEEN);
            shown = target;
            target.classList.add(SEEN);
            draw();
        };

        // The hint follows the mouse only when the mouse itself moves (owner 2026-11-28, a trace of the list scrolling: every row that
        // slid under a still mouse redrew the preview and opened its clip, up to 19 clips a second, and half the frames went out late).
        // A move during a scroll, or just after one, changes nothing either; the next move after it shows the row under the mouse.
        const watch = (list: HTMLElement): void => {
            let scrolledAt = -Infinity;
            const find = (event: Event): void => {
                for (let at = event.target instanceof HTMLElement ? event.target : null; at !== null && at !== list; at = at.parentElement) {
                    if (hints.has(at)) {
                        show(at);
                        return;
                    }
                }
            };
            feature.onElement(list, 'scroll', () => (scrolledAt = performance.now()), { capture: true, passive: true });
            feature.onElement(list, 'pointermove', (event) => {
                if (performance.now() - scrolledAt > SCROLL_QUIET_MS) find(event);
            });
            feature.onElement(list, 'focusin', find);
        };

        draw();
        return { node, add: (target, hint) => hints.set(target, hint), watch, refresh: draw };
    }

    // A recorded clip (looping, no sound, no buttons, like a GIF), made only when its hint shows, so nothing is loaded before the
    // mouse is on its switch. A click shows it big (openZoom); the small one waits, paused, while the big one plays, so only one
    // clip plays at a time.
    function makeMedia(file: string, description: string, language: KaspLanguageCode): HTMLElement {
        const box = element('div', 'kasp-media kasp-media-zoom');
        const address = chrome.runtime.getURL(`hints/${file}`);
        const small = makeVideo(address);
        box.setAttribute('role', 'button');
        box.setAttribute('aria-label', `${TEXT.enlarge[language]}: ${description}`);
        box.append(small, element('span', 'kasp-media-badge', `⤢ ${TEXT.enlarge[language]}`));
        onPress(box, () => {
            small.pause();
            openZoom(makeVideo(address), description, language, () => {
                if (small.isConnected) small.play().catch(() => undefined);
            });
        });
        return box;
    }

    // A small sound player (owner 2026-11-28): a round play and pause button, a bar to jump in the track, and the time. It plays the
    // file once at the volume its module plays it, and goes back to the start at the end. Nothing is loaded before the first play but
    // its length.
    function makeTrack({ file, volume }: Track, language: KaspLanguageCode): HTMLElement {
        const box = element('div', 'kasp-track');
        const audio = document.createElement('audio');
        audio.volume = volume;
        audio.src = chrome.runtime.getURL(file);
        const button = element('span', 'kasp-track-button');
        button.setAttribute('role', 'button');
        const bar = document.createElement('input');
        bar.type = 'range';
        bar.className = 'kasp-track-bar';
        bar.min = '0';
        bar.max = '0';
        bar.step = 'any';
        bar.value = '0';
        bar.setAttribute('aria-label', TEXT.listen[language]);
        const time = element('span', 'kasp-track-time');
        const clock = (seconds: number): string => {
            const whole = Number.isFinite(seconds) ? Math.floor(seconds) : 0;
            return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
        };
        let dragging = false;
        const paint = (): void => {
            const playing = !audio.paused;
            box.classList.toggle('kasp-track-playing', playing);
            button.setAttribute('aria-label', playing ? TEXT.pause[language] : TEXT.play[language]);
            const length = Number.isFinite(audio.duration) ? audio.duration : 0;
            bar.max = String(length);
            if (!dragging) bar.value = String(audio.currentTime);
            bar.style.setProperty('--kasp-track-done', `${length > 0 ? (Number(bar.value) / length) * 100 : 0}%`);
            time.textContent = `${clock(Number(bar.value))} / ${clock(length)}`;
        };
        onPress(button, () => {
            if (audio.paused) {
                audio.play().catch((error: unknown) => {
                    console.warn(LOG, `could not play ${file}:`, error instanceof Error ? error.message : error);
                });
            } else {
                audio.pause();
            }
        });
        for (const kind of ['play', 'pause', 'timeupdate', 'loadedmetadata', 'durationchange']) feature.onElement(audio, kind, paint);
        feature.onElement(audio, 'ended', () => {
            audio.currentTime = 0;
            paint();
        });
        // dragging moves the bar and the time; letting go jumps there (a jump on every move stutters)
        feature.onElement(bar, 'input', () => {
            dragging = true;
            paint();
        });
        feature.onElement(bar, 'change', () => {
            dragging = false;
            audio.currentTime = Number(bar.value);
            paint();
        });
        audio.preload = 'metadata';
        box.append(button, bar, time, audio);
        paint();
        return box;
    }

    // A clip that plays like a GIF: looping, no sound, no buttons.
    function makeVideo(address: string): HTMLVideoElement {
        const video = document.createElement('video');
        video.muted = true;
        video.loop = true;
        video.autoplay = true;
        video.playsInline = true;
        video.src = address;
        return video;
    }

    // A clip shown big (owner 2026-11-28: in the card's 320 pixels a 720p clip's text is about 4 pixels tall, so it reads blurry): a
    // click on it shows it in the middle of the screen at up to 1280 pixels wide, over a dark veil, until a click anywhere or Escape.
    // Its clicks and keys stop here, so the game behind (Escape closes its settings) never gets them.
    let zoomed: { readonly veil: HTMLElement; readonly stopKey: () => void; readonly closed: () => void } | null = null;

    function openZoom(shown: HTMLElement, description: string, language: KaspLanguageCode, closed: () => void): void {
        closeZoom();
        const veil = element('div', 'kasp-zoom');
        veil.setAttribute('role', 'dialog');
        veil.setAttribute('aria-label', description);
        veil.append(shown, element('span', 'kasp-zoom-close', TEXT.closeZoom[language]));
        const stop = (event: Event): void => {
            event.stopPropagation();
        };
        for (const kind of ['pointerdown', 'mousedown', 'pointerup', 'mouseup']) feature.onElement(veil, kind, stop);
        feature.onElement(veil, 'click', (event) => {
            event.stopPropagation();
            closeZoom();
        });
        const onKey = (event: KeyboardEvent): void => {
            event.stopImmediatePropagation();
            event.preventDefault();
            if (event.key === 'Escape' || event.key === 'Enter' || event.key === ' ') closeZoom();
        };
        const stopKey = feature.listen(window, 'keydown', onKey, true);
        zoomed = { veil, stopKey, closed };
        document.body.appendChild(veil);
    }

    function closeZoom(): void {
        if (zoomed === null) return;
        const { veil, stopKey, closed } = zoomed;
        zoomed = null;
        stopKey();
        veil.remove();
        closed();
    }

    // The name of a switch, for the preview's "Needs" tag.
    const switchLabel = (key: string, language: KaspLanguageCode): string | undefined => SWITCHES.find((entry) => entry.key === key)?.label[language];

    // The first switch that is off in the chain a part depends on: the switch itself, then the one it needs, and so on (Drone roasts
    // needs Drone flight, which needs Lobby camera and look). Undefined while the whole chain is on.
    function firstOff(key: string): string | undefined {
        for (let at: string | undefined = key; at !== undefined; at = SWITCHES.find((entry) => entry.key === at)?.needs) {
            if (!isOn(at)) return at;
        }
        return undefined;
    }

    // The preview of the panel on the page now, or null.
    let previewNode: HTMLElement | null = null;
    // How far down our panel was scrolled when last seen (owner 2026-12-16): our tab opens there again until the page reloads. Only
    // in this page's memory, so a reload or a new game starts at the top.
    let panelScroll = 0;

    // Our panel, in the classes the game's own panels use inside the box: the legend, one section per group, the game's line between
    // two sections and none above the first, then the notice and RESET ALL. It is made each time our tab opens, so it always shows
    // what is saved. Its preview (previewNode) is made with it.
    function makePanel(): HTMLElement {
        const language = kaspLanguage.get();
        const panel = element('div', `${PANEL_MARK} ${GAME_CLASS.settingsScrollMenu} ${GAME_CLASS.settingsOptions}`);
        const rows: Array<[SwitchEntry, HTMLElement]> = [];
        const choices: Array<[ChoiceEntry, Choice]> = [];
        const palettes: Array<[PaletteEntry, Choice]> = [];
        let tabColours: Choice | null = null;
        const loadings: Array<[KaspLoadingScreenKey, Choice]> = [];
        let randomPictures: Choice | null = null;
        const sliders: Array<[string, Choice]> = [];

        const legend = element('p', 'kasp-legend');
        legend.append(makeMark(), ` ${TEXT.afterReload[language]}. ${TEXT.reloadsOnClose[language]}.`);
        panel.appendChild(legend);
        // the panel is the game's scrolling box (its settingsScrollMenu class); its own scroll only, not a dropdown list's inside it
        feature.onElement(panel, 'scroll', () => (panelScroll = panel.scrollTop), { passive: true });

        // Shown while closing settings will reload; it keeps its place when hidden, so nothing moves.
        const notice = element('span', 'kasp-notice');
        notice.setAttribute('role', 'status');
        notice.append(makeMark(), ` ${TEXT.notice[language]}`);
        const refreshNotice = (): void => {
            notice.classList.toggle(NOTICE_SHOWN, reloadWaiting());
        };
        refreshNotice();

        // The preview goes on the page, not in the game's box (owner 2026-11-28: in the free space right of the box, as in the mockup):
        // sync puts it there with the panel and takes it out with it.
        const preview = makePreview(language);
        previewNode = preview.node;
        // The parts that work only with a switch on (a switch's `needs`, a dropdown under its switch, the battle tab's colours) and that
        // switch: greyed and locked while it, or one it needs, is off. Their saved values stay as they are.
        const dependents: Array<[HTMLElement, string]> = [];
        // The other way round: the parts greyed and locked while a switch is on (a loading picture row and the random pictures).
        const excluded: Array<[HTMLElement, string]> = [];
        const greyOut = (): void => {
            const parts: Array<[HTMLElement, boolean]> = [
                ...dependents.map(([node, key]): [HTMLElement, boolean] => [node, firstOff(key) !== undefined]),
                ...excluded.map(([node, key]): [HTMLElement, boolean] => [node, isOn(key)]),
            ];
            for (const [node, blocked] of parts) {
                node.classList.toggle(BLOCKED, blocked);
                node.setAttribute('aria-disabled', String(blocked));
                for (const input of node.getElementsByTagName('input')) input.disabled = blocked;
            }
        };
        const turnOn = (key: string): string | undefined => {
            const off = firstOff(key);
            return off === undefined ? undefined : switchLabel(off, language);
        };
        // a flip changes the notice, the greyed parts and the preview's On or Off
        const switched = (): void => {
            refreshNotice();
            greyOut();
            preview.refresh();
            // a loading screen row takes videos only while its screen can play one (the start screen not skipped)
            for (const [, row] of loadings) row.refresh();
        };
        preview.watch(panel);

        GROUPS.forEach((group, index) => {
            if (index > 0) {
                const divider = element('div', DIVIDER_BLOCK_CLASS);
                divider.appendChild(element('div', DIVIDER_CLASS));
                panel.appendChild(divider);
            }
            const groupName = group.heading[language];
            const section = document.createElement('div');
            const heading = element('p', HEADING_CLASS, group.heading[language]);
            // The game colour and the loading pictures apply after a restart, like the switches with the same mark.
            if (group.id === 'colour' || group.id === 'loading') heading.append(' ', makeMark());
            section.appendChild(heading);
            // The switches sit in the game's form box; a switch's dropdowns go right under it, outside that box, and the next
            // switches start a new one.
            let form: HTMLElement | null = null;
            for (const entry of SWITCHES) {
                if (entry.group !== group.id) continue;
                const row = makeSwitch(entry, language, switched);
                rows.push([entry, row]);
                const needs = entry.needs;
                if (needs !== undefined) dependents.push([row, needs]);
                preview.add(row, () => ({
                    group: groupName,
                    title: entry.label[language],
                    text: entry.hint[language],
                    on: isOn(entry.key),
                    reload: !entry.live,
                    needs: needs === undefined ? undefined : switchLabel(needs, language),
                    turnOn: needs === undefined ? undefined : turnOn(needs),
                    clip: entry.clip?.[language],
                    media: entry.media,
                    track: entry.track,
                }));
                if (form === null) {
                    form = element('div', FORM_CLASS);
                    section.appendChild(form);
                }
                form.appendChild(row);
                for (const choiceEntry of CHOICES) {
                    if (choiceEntry.after !== entry.key || choiceEntry.options.length === 0) continue;
                    const choice = makeChoice(choiceEntry, language, refreshNotice);
                    choices.push([choiceEntry, choice]);
                    dependents.push([choice.node, choiceEntry.after]);
                    preview.add(choice.node, () => ({
                        group: groupName,
                        title: choiceEntry.title[language],
                        text: choiceEntry.hint[language],
                        reload: choiceEntry.atStart === true,
                        turnOn: turnOn(choiceEntry.after),
                    }));
                    section.appendChild(choice.node);
                    form = null;
                }
                if (entry.key === AIM_COLOUR_SWITCH) {
                    const aim = makePalette(AIM_PALETTE, TEXT.aimColour[language], language, refreshNotice);
                    palettes.push([AIM_PALETTE, aim]);
                    dependents.push([aim.node, AIM_COLOUR_SWITCH]);
                    preview.add(aim.node, () => ({
                        group: groupName,
                        title: TEXT.aimColour[language],
                        text: TEXT.aimColourHint[language],
                        reload: true,
                        turnOn: turnOn(AIM_COLOUR_SWITCH),
                    }));
                    section.appendChild(aim.node);
                    form = null;
                }
            }
            if (group.id === 'tabColours') {
                const editor = makeTabColours(language);
                tabColours = editor;
                dependents.push([editor.node, TAB_COLOURS_SWITCH]);
                preview.add(editor.node, () => ({
                    group: groupName,
                    title: TEXT.editColours[language],
                    text: TEXT.editHint[language],
                    needs: switchLabel(TAB_COLOURS_SWITCH, language),
                    turnOn: turnOn(TAB_COLOURS_SWITCH),
                }));
                section.appendChild(editor.node);
            }
            for (const entry of SLIDERS) {
                if (entry.group !== group.id) continue;
                const slider = makeSlider(entry, language);
                sliders.push([entry.key, slider]);
                dependents.push([slider.node, entry.needs]);
                preview.add(slider.node, () => ({
                    group: groupName,
                    title: entry.label[language],
                    text: entry.hint[language],
                    needs: switchLabel(entry.needs, language),
                    turnOn: turnOn(entry.needs),
                }));
                section.appendChild(slider.node);
            }
            if (group.id === 'loading') {
                const list = makeRandomPictures(language);
                randomPictures = list;
                dependents.push([list.node, RANDOM_PICTURES_SWITCH]);
                preview.add(list.node, () => ({
                    group: groupName,
                    title: TEXT.yourPictures[language],
                    text: `${TEXT.yourPicturesHint[language]}.`,
                    needs: switchLabel(RANDOM_PICTURES_SWITCH, language),
                    turnOn: turnOn(RANDOM_PICTURES_SWITCH),
                }));
                section.appendChild(list.node);
                for (const entry of LOADING_PICTURES) {
                    const row = makeLoadingScreen(entry, language, refreshNotice);
                    loadings.push([entry.screen, row]);
                    const excludedBy = entry.excludedBy;
                    if (excludedBy !== undefined) excluded.push([row.node, excludedBy]);
                    preview.add(row.node, () => ({
                        group: groupName,
                        title: entry.label[language],
                        text: `${entry.hint[language]}. ${TEXT.mediaHint[language]}.`,
                        reload: true,
                        turnOff: excludedBy !== undefined && isOn(excludedBy) ? switchLabel(excludedBy, language) : undefined,
                    }));
                    section.appendChild(row.node);
                }
            }
            if (group.id === 'colour') {
                const palette = makePalette(THEME_PALETTE, groupName, language, refreshNotice);
                palettes.push([THEME_PALETTE, palette]);
                preview.add(palette.node, () => ({ group: groupName, title: groupName, text: TEXT.colourHint[language], reload: true }));
                section.appendChild(palette.node);
            }
            panel.appendChild(section);
        });

        // RESET ALL removes every key, so every switch is back to its default (on, but off for the few off by default) and every
        // dropdown shows its default; a key the browser refused to
        // remove keeps what it had.
        const resetBox = element('div', GAME_CLASS.settingsButtons);
        const reset = element('div', 'kasp-reset');
        reset.setAttribute('role', 'button');
        reset.appendChild(element('span', '', TEXT.reset[language]));
        onPress(reset, () => {
            for (const [entry, row] of rows) {
                save(entry.key, kaspSwitches.onByDefault(entry.key));
                setSwitch(row, isOn(entry.key));
            }
            for (const [entry, choice] of choices) {
                kaspSwitches.setChoice(entry.key, null);
                choice.refresh();
            }
            for (const [entry, palette] of palettes) {
                kaspSwitches.setChoice(entry.key, null);
                palette.refresh();
            }
            for (const key of TAB_COLOUR_KEYS) kaspSwitches.setChoice(key, null);
            tabColours?.refresh();
            if (randomPictures !== null) {
                const list = randomPictures;
                clearLoadingPictures().finally(() => kaspLoadingScreens.picturesChanged()).then(list.refresh, list.refresh);
            }
            for (const [screen, row] of loadings) {
                kaspSwitches.setChoice(kaspLoadingScreens.pictureKey(screen), null);
                kaspLoadingScreens.putVideoFirst(screen, false);
                const done = (): void => {
                    kaspLoadingVideos.changed(screen);
                    row.refresh();
                };
                removeLoadingVideo(screen).then(done, done);
            }
            for (const [key, slider] of sliders) {
                kaspSwitches.setChoice(key, null);
                slider.refresh();
            }
            switched();
        });
        resetBox.append(notice, reset);

        panel.appendChild(resetBox);
        greyOut();
        return panel;
    }

    // A live list, so a check reads the page again only after it changed.
    const roots = document.getElementsByClassName(ROOT_CLASS);
    let settingsOpen = false;

    function setOpen(open: boolean): void {
        if (open === settingsOpen) return;
        settingsOpen = open;
        watch();
    }

    function sync(): void {
        const root = roots[0];
        if (root === undefined) {
            // Settings just closed, in the garage or in a battle (a reload puts the player back in the same battle): every
            // change saved since the page started applies together, in one reload.
            if (settingsOpen && reloadWaiting()) window.location.reload();
            dropPreview();
            setOpen(false);
            return;
        }
        setOpen(true);
        const box = Array.from(root.children).find((child) => child.classList.contains(BOX_CLASS));
        if (box === undefined) {
            dropPreview();
            return;
        }
        const active = root.querySelector(ACTIVE_TAB_SELECTOR);
        const oursOpen = (active?.textContent ?? '').trim().toLowerCase() === TAB_LABEL;
        const panel = Array.from(box.children).find((child) => child.classList.contains(PANEL_MARK));
        if (oursOpen) {
            // The game's box is empty for our tab; anything of the game's in it means it has not finished switching yet. With no
            // panel of ours in the box, no preview stays beside it.
            if (panel === undefined) {
                dropPreview();
                if (box.children.length === 0) {
                    const made = makePanel();
                    box.appendChild(made);
                    made.scrollTop = panelScroll;
                    showPreview(made);
                }
            }
        } else {
            panel?.remove();
            dropPreview();
        }
    }

    // The preview goes in the page's body, out of every box of the game's (their edges cut off what goes past them), and the
    // stylesheet pins it beside our panel (anchor positioning): its top at the panel's top, its left just after the panel's right
    // edge, so it follows the game's box at any window size. It takes the panel's text size, which the game's screen sets.
    function showPreview(panel: HTMLElement): void {
        const node = previewNode;
        if (node === null) return;
        node.style.fontSize = getComputedStyle(panel).fontSize;
        document.body.appendChild(node);
    }

    // The colours editor's window goes with the panel too (build-plan 32b), dropping what it has not saved.
    function dropPreview(): void {
        closeZoom();
        kaspTabEditor.close();
        previewNode?.remove();
        previewNode = null;
    }

    function adds(record: MutationRecord, className: string): boolean {
        for (const node of record.addedNodes) {
            if (node instanceof Element && (node.classList.contains(className) || node.getElementsByClassName(className)[0] !== undefined)) return true;
        }
        return false;
    }

    // While settings are closed, only the two places the settings screen is added to are watched, and only their own children, so
    // a battle's many changes deeper in the page wake nothing. While settings are open, or before the app's root exists, or if a
    // game update renames it, the whole page is watched, so tab switches inside the screen are seen and nothing is missed.
    let watchingPlaces = false;

    function watch(): void {
        observer.disconnect();
        const appRoot = document.getElementById(APP_ROOT_ID);
        watchingPlaces = !settingsOpen && appRoot !== null;
        if (appRoot === null || !watchingPlaces) {
            observer.observe(document.documentElement, { childList: true, subtree: true });
            return;
        }
        observer.observe(appRoot, { childList: true });
        const battle = appRoot.getElementsByClassName(BATTLE_CANVAS_CLASS)[0];
        if (battle !== undefined) observer.observe(battle, { childList: true });
    }

    // The callback runs right after the game changes the page and before the screen is drawn, so our panel goes in, and comes
    // out, in the same frame as the game's change: nothing flashes. While settings are closed only what was added is looked at
    // (the settings screen opens by being added to the page).
    const observer = feature.observer((records) => {
        // The preview's, the big clip's and the colours editor's own changes (a new hint, a playing sound's time) are not the game's:
        // nothing to do.
        const ours = (record: MutationRecord): boolean => previewNode?.contains(record.target) === true || zoomed?.veil.contains(record.target) === true ||
            (record.target instanceof Element && record.target.closest(TAB_EDITOR_SELECTOR) !== null);
        if (records.every(ours)) return;
        if (watchingPlaces) {
            // A battle started: its canvas's box is the second place.
            if (records.some((record) => adds(record, BATTLE_CANVAS_CLASS))) watch();
        } else if (!settingsOpen && document.getElementById(APP_ROOT_ID) !== null) {
            watch();
        }
        if (settingsOpen || records.some((record) => adds(record, ROOT_CLASS))) sync();
    });

    function start(): void {
        watch();
        // A safety net for a battle canvas added deeper than the app's root's own children.
        kaspBattle.onChange(feature.guard(() => {
            if (!settingsOpen) watch();
        }));
        sync();
        console.log(`${LOG} ready`);
    }

    // Switched off by its box: our panel, the preview, the big clip and the editor go, so nothing of ours stays over the game's settings.
    feature.onOff(() => {
        dropPreview();
        document.querySelectorAll(`.${PANEL_MARK}`).forEach((panel) => panel.remove());
    });
    if (document.readyState === 'complete') start();
    else feature.listen(window, 'load', start, { once: true });
});

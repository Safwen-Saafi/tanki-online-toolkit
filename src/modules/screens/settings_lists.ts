// The lists the extension's settings tab is drawn from (build-plan 35d, split out of settings_tab.ts, audit F-114): the headings, the
// switches, the dropdowns, the colour circles, the sliders and the loading screens, each with its texts in English and Russian, and the
// panel's own texts. Plain data: nothing here runs or touches the page but pageLobbyLooks, which reads the lobby looks' names from it
// when asked. How a switch is added is in blueprint/context/settings-tab.md.
import { AIM_COLOUR_FALLBACK, AIM_COLOURS, AIM_MARK_FALLBACK, AIM_MARK_IDS, aimMarkPicture, DAMAGE_HEAT_FALLBACK, DAMAGE_HEAT_IDS, damageHeatPicture } from '../../aim_marks';
import { CARD_EFFECT_FALLBACK, CARD_EFFECT_IDS, CARD_EFFECT_KEY } from '../../card_effects';
import { CONTAINERS_LOOK_FALLBACK, CONTAINERS_LOOK_KEY, JOIN_CARDS_KEY, LIGHT_CONTAINERS_KEY } from '../../container_kinds';
import { HUD_SWITCH } from '../../hud_choices';
import type { AimColour, AimMarkId, DamageHeatId } from '../../aim_marks';
import type { CardEffectId } from '../../card_effects';
import type { KaspLoadingScreenKey } from './loading_screens';

type SwitchGroup = 'kills' | 'grenade' | 'weapons' | 'music' | 'battle' | 'chat' | 'garage' | 'lobby' | 'search' | 'containers' | 'shop' | 'interface' | 'colour' | 'tabColours' | 'aim' | 'loading';

export interface Track {
    readonly file: string;
    readonly volume: number;
}

export interface SwitchEntry {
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

export const GROUPS: ReadonlyArray<{ id: SwitchGroup; heading: Record<KaspLanguageCode, string> }> = [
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
export const SWITCHES: readonly SwitchEntry[] = [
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
            EN: 'When you equip a combo in the garage, a UFO beam takes your tank away and brings the new one down (about 5 seconds, with sound). In the lobby, a beam of light covers your tank while the new parts go on (about 3 seconds, with sound). Off, the combo goes on at once.',
            RU: 'Когда ставишь комбо в гараже, луч НЛО забирает твой танк и опускает новый (около 5 секунд, со звуком). В лобби луч света накрывает танк, пока ставятся новые части (около 3 секунд, со звуком). Если выключить, комбо ставится сразу.',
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
    // Read by lobby.ts when the game starts: the picked look's light version (53, point 7), off by default.
    {
        key: 'kasp_lobbylight',
        group: 'lobby',
        live: false,
        label: { EN: 'Light lobby (for slow PCs)', RU: 'Лёгкое лобби (для слабых ПК)' },
        hint: {
            EN: "For slow PCs: the look you picked stays, with less work for the graphics card. Fog, light beams, puddle reflections and the tank's shadow are a little softer, the wall pictures are smaller, and shadows and sharpness follow your own game settings. The rain, the snow and the sounds stay the same. Off unless you turn it on.",
            RU: 'Для слабых ПК: выбранный вид остаётся, но видеокарте с ним легче. Туман, лучи света, отражения в лужах и тень танка чуть мягче, текстуры стен меньше, а тени и чёткость берутся из твоих настроек игры. Дождь, снег и звуки остаются как были. Выключено, пока ты не включишь.',
        },
        needs: 'kasp_lobby',
    },
    // Read by the injector when the game starts: the drone's flight round the tank (26c); works only with "Lobby camera and look".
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
    // Read by lobby_ui.ts when the game starts: the lobby's parts on the right in glass, the faces on PLAY (51), the mode tiles and the glass top bar of the lobby and every other screen (26d1,
    // 26d2, a change needs a reload).
    {
        key: 'kasp_lobbyui',
        media: 'lobby_buttons.webm',
        group: 'lobby',
        live: false,
        label: { EN: 'Lobby buttons', RU: 'Кнопки лобби' },
        hint: {
            EN: "The lobby's buttons in one glass column on the right: PLAY, which the mouse wheel turns to Pro battles or Festive mode, battle mode tiles that start a search in one click, the menu tiles, and news, chat and friends in one dock at the bottom left.",
            RU: 'Кнопки лобби в одной стеклянной колонке справа: кнопка ИГРАТЬ, на которой колесо мыши выбирает быстрый бой, PRO-битвы или праздничный режим, плитки режимов, которые начинают поиск одним нажатием, плитки меню, а новости, чат и друзья в одной панели слева внизу.',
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
    // Read when the game starts (52g): by the injector and hud_page_sheet.ts for the saved battle screen, and by hud_editor.ts for its icon. It
    // needs no other switch: with "Lobby buttons" off there is no icon, but a saved battle screen stays, and this one must still take it away.
    {
        key: HUD_SWITCH,
        group: 'interface',
        live: false,
        label: { EN: 'Battle HUD editor', RU: 'Редактор боевого интерфейса' },
        hint: {
            EN: 'Change any part of the battle screen on a page with a battle photo: its place, its size, its colours, how see-through it is, or take it away. Or give all of it another look with a theme: Demonic, Ice, Retrofuture, XT, Dark, Steampunk, GT, VT, Legacy or Tanki Kitty. A colour theme, such as Neon, Ocean or Gold, keeps the game\'s drawings and changes only the colours. Open the page with the small battle screen icon, the last one on the bottom bar of the lobby (it is there when "Lobby buttons" is on). Off: in battle you see the game\'s own screen again, and what you saved is kept.',
            RU: 'Меняйте любую часть боевого интерфейса прямо на фото боя: место, размер, цвета, прозрачность, или уберите её совсем. А ещё можно сменить весь интерфейс целиком: есть темы «Демоническая», «Ледяная», «RetroFuture», «XT», «Dark», «Steampunk», «GT», «VT», «Legacy» и «Tanki Kitty». А цветовая тема, например «Неон», «Океан» или «Золото», меняет только цвета, а сам интерфейс остаётся как в игре. Редактор открывает значок с маленьким экраном боя, последний на нижней панели лобби (он есть, когда включены «Кнопки лобби»). Если выключить, в бою снова будет интерфейс самой игры, а всё, что вы сохранили, останется.',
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

export interface ChoiceOption {
    readonly value: string;
    // One text for every language (the chat languages are named in their own language), or one per language.
    readonly label: string | Record<KaspLanguageCode, string>;
    // A small picture before the label (a file of the extension, or a data: address), as the game's Language dropdown shows its flags.
    readonly picture?: string;
}

// A dropdown, shown right under the switch whose key is after. Its module reads it through the switch service, which saves the
// value under key.
export interface ChoiceEntry {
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
export const CHOICES: readonly ChoiceEntry[] = [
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

export const optionLabel = (option: ChoiceOption, language: KaspLanguageCode): string =>
    typeof option.label === 'string' ? option.label : option.label[language];

// The game colour (build-plan 22), one circle each. The colour work is the injector's: it reads THEME_KEY when the game starts
// and writes the colour into the game's code, so a new colour applies at the next start (the game restarts when the settings
// close). The names are also in injector.ts (THEMES); change both together. Blue is the game's own look and is saved as no key.
// A row of colour circles: the key it saves, the value saved as no key, and its colours. A circle with no sample is filled by
// settings_tab.css (by data-kasp-colour), one with a sample in that colour.
export interface PaletteEntry {
    readonly key: string;
    readonly fallback: string;
    readonly colours: ReadonlyArray<{ readonly value: string; readonly label: Record<KaspLanguageCode, string>; readonly sample?: string }>;
}
const THEME_KEY = 'kasp_theme';
export const THEME_PALETTE: PaletteEntry = {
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
export const AIM_COLOUR_SWITCH = 'kasp_aimmark';
const AIM_COLOUR_NAMES: Record<AimColour, Record<KaspLanguageCode, string>> = {
    white: { EN: 'White', RU: 'Белый' },
    green: { EN: 'Green', RU: 'Зелёный' },
    red: { EN: 'Red', RU: 'Красный' },
    cyan: { EN: 'Cyan', RU: 'Голубой' },
    yellow: { EN: 'Yellow', RU: 'Жёлтый' },
    pink: { EN: 'Pink', RU: 'Розовый' },
};
export const AIM_PALETTE: PaletteEntry = {
    key: AIM_COLOUR_KEY,
    fallback: AIM_COLOUR_FALLBACK,
    colours: (Object.keys(AIM_COLOURS) as AimColour[]).map((name) => ({ value: name, label: AIM_COLOUR_NAMES[name], sample: AIM_COLOURS[name] })),
};

// The volume sliders (owner 2026-11-29: players found the lobby too loud, some wanted it off; then the search alarm got its own),
// each 0 to 100, saved as the number (no key = 100), drawn at the end of its group's section and greyed while the switch it
// needs is off. lobby.ts reads the lobby's twice a second, lobby_search.ts the search sound's at each search start.
export interface SliderEntry {
    readonly key: string;
    readonly group: SwitchGroup;
    readonly needs: string;
    readonly label: Record<KaspLanguageCode, string>;
    readonly hint: Record<KaspLanguageCode, string>;
}
export const SLIDERS: readonly SliderEntry[] = [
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
// removes every one of its keys (TAB_KEYS, battle_tab.ts).
export const TAB_COLOURS_SWITCH = 'kasp_tabcolours';

// The player's own loading screens, one row per screen: a picture (saved in localStorage, loading_screens.ts) or a video (owner
// 2026-12-16: saved in the site's IndexedDB, loading_videos_store.ts), never both on screen. Both may be saved: a new file is
// the one shown, the row's Picture / Video switch picks the one shown, and Default removes the one shown, so the other comes back. Which one a screen shows is read once when the page starts,
// so a change applies at the next start (the game reloads when the settings close, like the game colour). excludedBy: the switch that puts its own pictures on this
// screen; while it is on, this row is greyed and locked and its picture and video are not used (owner 2026-11-29: the random
// pictures or the player's own, one of the two; owner 2026-12-16: a skipped start screen shows nothing to put them on).
export interface LoadingEntry {
    readonly screen: KaspLoadingScreenKey;
    readonly label: Record<KaspLanguageCode, string>;
    readonly hint: Record<KaspLanguageCode, string>;
    readonly excludedBy?: string;
}
// The random loading screens switch; the player's picture list under it needs it on (build-plan 44).
export const RANDOM_PICTURES_SWITCH = 'kasp_loadingart';

export const LOADING_PICTURES: ReadonlyArray<LoadingEntry> = [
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


export const TEXT: Record<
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

// The lobby looks the player can pick (build-plan 26f on), in ONE place: the look data (lobby.ts, which must have a look for every
// value here or the build fails), the floor cleaning (hangar_files.ts: `sunlit` looks keep the game's own floor, every other look
// gets the cleaned one) and the settings tab's Lobby look list (settings_lists.ts). A new look is added here, with its data in
// lobby.ts. The saved choice is kasp_lobby_look; no key (or an unknown one) is the first look.
// Shared only in the two ways already proven in this project (2026-11-21, after this list, run in both script worlds, was not
// found by the settings tab): in the page's world as the export kaspLobbyLooks (imported by lobby.ts and hangar_files.ts), and to
// the extension's world as the page's data-kasp-lobby-looks attribute (as hangar_files_base.ts's data-kasp-hangar-base the other
// way), read by the settings tab when it is opened.
export const kaspLobbyLooks = [
    { value: 'day-normal', label: { EN: 'Day', RU: 'День' }, sunlit: true },
    { value: 'day-sunny', label: { EN: 'Day, very sunny', RU: 'День, очень солнечно' }, sunlit: true },
    { value: 'night-normal', label: { EN: 'Night', RU: 'Ночь' }, sunlit: false },
    { value: 'day-rainy', label: { EN: 'Day, rainy', RU: 'День, дождь' }, sunlit: false },
    { value: 'night-rainy', label: { EN: 'Night, rainy', RU: 'Ночь, дождь' }, sunlit: false },
    { value: 'day-snowy', label: { EN: 'Day, snowy', RU: 'День, снег' }, sunlit: false },
    { value: 'night-snowy', label: { EN: 'Night, snowy', RU: 'Ночь, снег' }, sunlit: false },
    { value: 'halloween', label: { EN: 'Halloween', RU: 'Хэллоуин' }, sunlit: false },
    { value: 'christmas', label: { EN: 'Christmas', RU: 'Рождество' }, sunlit: false },
    { value: 'day-foggy', label: { EN: 'Day, foggy', RU: 'День, туман' }, sunlit: false },
    { value: 'night-foggy', label: { EN: 'Night, foggy', RU: 'Ночь, туман' }, sunlit: false },
    { value: 'new-year-2027', label: { EN: 'New Year 2027', RU: 'Новый год 2027' }, sunlit: false },
    { value: 'new-year-2027-day', label: { EN: 'New Year 2027, day', RU: 'Новый год 2027, день' }, sunlit: false },
] as const;
export type KaspLobbyLookName = (typeof kaspLobbyLooks)[number]['value'];
document.documentElement.setAttribute('data-kasp-lobby-looks', JSON.stringify(kaspLobbyLooks.map((l) => ({ value: l.value, label: l.label }))));

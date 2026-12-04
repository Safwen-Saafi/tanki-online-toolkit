# battle-tab-copy

Makes the copy of the battle tab that the battle tab colours editor shows (build-plan 32b). In the game's settings, Battle tab colours, "Edit colours…" opens a window with a full copy of the real battle tab on the left; every colour change shows on it at once. The copy is `extension/data/battle_tab_copy.json` and its pictures are in `extension/battle_tab_copy/`.

The copy comes from the game itself: a probe reads the real Tab screen once, in a team battle, and saves its parts, sizes, styles and pictures, with every player name replaced by a made-up one. These tools are not part of the extension and never ship in the zip. They have no dependencies (Node 18 or later), and they never commit, build or touch anything but the two places above.

## When to run them

Only after a big change of the game's battle tab (new columns, a new look). The copy does not need the game's newest pictures: they are bundled, so a game update that renames its picture files changes nothing.

## Steps

1. Start a **team** battle (not DM).
2. Press F12, open the Console, paste the whole of `probe.js` and press Enter.
3. Click the game so it gets the keys, then hold **Tab** with the mouse **off** the table until it says `battle-tab-copy.json` is saved in your Downloads folder (a few seconds). The probe only reads: it clicks nothing, writes nothing to the page, asks no server.
4. From the repo folder:

   ```
   node scripts/battle-tab-copy/make.mjs "%USERPROFILE%\Downloads\battle-tab-copy.json"
   ```

   It writes `extension/data/battle_tab_copy.json` and downloads the pictures the copy uses from the game's picture server into `extension/battle_tab_copy/` (only the ones not there yet; the folder can be emptied first to start over). It also makes the sample augment box: an enemy's Nanotech shells icon on Thunder shows the Excelsior picture instead, and the box (Excelsior, English and Russian, from the Augments bot's published data) opens beside it, in the enemies' table, never over the player's own row. It stops if that icon is missing or in the allies' table. It stops without writing if the file is not a probe file or has no team tables.
5. `npm run build`, reload the extension, open the editor and compare the copy with the real Tab screen.

## What is in the file

```json
{ "version": 1, "w": 1265, "h": 380, "nodes": [ { "id": 0, "tag": "div", "part": "bg", "box": { "x": 0, "y": 0, "w": 1265, "h": 380 }, "style": { }, "children": [ ] } ], "pseudo": [ { "id": 1, "which": "before", "style": { } } ], "box": { "at": { "x": 874, "y": 200 }, "EN": { "name": "Excelsior", "rarity": "exotic", "advantages": [ ], "disadvantages": [ ] }, "RU": { } } }
```

- `nodes`: the copy's tree. Each element has its box from its parent's corner, the styles that make its look (`{ext}` stands for the extension's own address), an optional `src` (a picture), its text as plain strings among its children, and `part` when it carries one of the editor's colours: `bg` (the background), `allies`, `enemies`, `own` (the player's own row), `text` (white text in a row: the names, scores, kills and deaths, protection percents). No game class names: in the page the game's rules would reach the copy.
- `pseudo`: the `::before` and `::after` elements, by element id.
- `box`: where our augment box opens (beside the sample augment's icon) and its text in both languages.

`battle_tab_editor.ts` checks the whole shape before it draws anything; a file it cannot read leaves the editor working without the copy.

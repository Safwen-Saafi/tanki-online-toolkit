# AGENTS.md

Instructions for AI coding agents working in this project. This is the cross-tool
entry point: Codex, OpenCode, Cursor, GitHub Copilot, Gemini CLI, Aider, Zed,
Windsurf, and others read `AGENTS.md`. Claude Code reads `CLAUDE.md`, which imports
this file, so there is a single source of truth.

Claude Code, Codex, and every other AI tool must not add AI attribution to
commits or pull requests, including AI `Co-Authored-By` trailers or generated-by
signatures. Preserve genuine human attribution. See
[Commit and PR attribution](blueprint/context/ai-interaction.md#commit-and-pr-attribution)
for optional tool settings.

## What this is

Tanki Online ToolKit: a personal Manifest V3 Chrome extension that adds quality-of-life features to the browser game Tanki Online, which its own client does not offer: a marker on players who change equipment mid-battle, the chosen garage skins kept on screen, augment info and hidden cards in the garage and on the Containers screen, the Containers screen in glass with the four containers in 3D (each falls from the sky onto its place, the mouse wheel, the kinds bar, Q and E fly the camera from one to the next, a drag turns round it) in one of three looks picked in the settings (Eclipse, Fluid doorways, Kaspresky Space), opened by dragging its floating 3D key into the keyhole (the key goes in, the lock clicks, the lid swings open with its sounds, and the game's own open runs), the rewards rising out of the open box one by one with the game's rarity glow (Skip, Continue and Open more kept, equal rewards joined on one card by a switch), the key gone for a kind with no keys and Z going back as in the game, the old augment pictures, kill, battle and weapon sounds, the battle chat translated into a language the player picks (other players' messages inside the game's own chat, switched with the original by the ` key, the player's own through buttons beside the chat box), the game's small aim dot replaced by one of nine aim marks in a colour the player picks, with a flash on it at each hit (white for a hit, orange for a crit, red for a kill), the game's damage numbers turned into one total per enemy that follows the tank, counts up, pops with each hit and warms from white through one of four colour sets the player picks as it grows (grows bigger too, with a bigger pop and a flash on a crit and at each 1000; heals on teammates add up the same way in the game's green; a total that beats the battle's best turns gold with BEST; the numbers of one shot's kills pop together and the last shows ×2, ×3; an assist the game counts brings the number back purple with ASSIST; all these extras on or off by one switch) (starting again after 1 second with no hit, red on a kill), the game's debug info line in the screen corner hidden, the start screen skipped so the lobby opens directly, F11 full screen kept when Esc opens the menu in a battle (the browser's own message shows on F11 and on Esc only, not on Tab or when a battle starts), the game's blue look painted in a colour the player picks, the game's battle and plain loading screens and its start screen each showing a picture or a video the player uploads, or the battle and plain loading screens showing a random one of up to 150 pictures the player uploads, a new one each time (one or the other, by one switch), the shop's daily offer bought with one click (no purchase dialog) or all at once with a Buy all button, the garage's 3D in the look of the official skins preview page (its camera, floor and light, with the drone on the tank's right, which on the Drones and Combos screens comes down from above with a soft landing once the camera has stopped and flies straight up when leaving), its floor a closed studio room that moves with every camera move, the tank standing on it with its soft shadow and lit by a studio light (a warm main light, the game's own shine on the metal parts and a cool rim light on its top edges), in one of four looks picked in the settings (Website, Studio, Showroom, Stage with a moving light) and its main screen in frosted glass panels (one column on the right, the supplies bar along the bottom) with two icon buttons beside its GS block that open the Paints screen and the Combos screen in one click, with the Turrets and Hulls screens in a mirror look (the tank turned to stand on the right, a closer camera on Hulls, the item in one column on the left, the item cards in the same glass) and the garage's tabs as a glass column of icons on the right, the Augments, Skins and Shot colour lists in three rows that scroll sideways with an augment's advantages and disadvantages shown in the panel beside them after a click, the Grenades screen in the same look with the 3D tank kept on screen and the camera turned to the grenade on the turret, the Drones screen with the drone's level and buttons in one glass column on the right, the Protection screen in the same column with its slots at the bottom left in the game's own look and the camera behind the tank, the Supplies screen in the same column with the buy button under the stats, the 3D tank kept on screen and the camera in front of the tank, the Paints screen with the tank further left and the whole view turned all the way round by dragging (a 360 sign under the tank, a round button to turn it back), tilted by an up and down drag and zoomed by the mouse wheel, the garage's card row and its Augments, Skins and Shot colour lists gliding smoothly under the mouse wheel, the lobby's 3D hangar seen the way the owner tuned it (the tank near and on the left, the hangar's own light, shadow, lamps and sway, and the owner's looks drawn over the game's picture, picked from a Lobby look list in the settings: the day (the noon light from an hour table, the sun's soft glow, the hangar floor carried out into the road, white clouds drifting over the sky, leaves blown along the street by a gusty wind and a calm city sound) and the very sunny day (a hot, warm sun with its glare in the sky, dust floating in the hangar's light, the hot air shimmering low over the street, four birds flying over the town, the city sound and cicadas) and the night (23:00, the painted sunlight taken out of the walls and floor, the ring lamps lighting the tank, stars and the moon, lit windows in the town and shooting stars, street lamps lighting the street, a red light blinking far out, fireflies over the street and moths round the ring lamps lit by the Halloween hangar's lamp heads and their light cones, the night ambience and a dog barking far away) and the rainy day and night (a grey cloudy sky with clouds drifting over it, a darker and cooler hangar, a dimmer town, no sunbeams and dark ring lamp lenses, and rain falling on the street outside the door with small splashes on the ground and a soft rain hiss, the rain coming in gusts of wind (heavier, more slanted and louder now and then) with the sound of rain drumming on the roof, and lightning about every 20 seconds (cold flashes over the sky, the street and the hangar, a jagged bolt in the grey sky through the door) followed by real thunder, soft and far, medium and loud and near in turn, with the hangar's lamps flickering after a near one and the tank's shadow jumping across the floor in each flash, drips falling from the door's top edge and a wet floor by the door with puddles that mirror the street) and the foggy day and night (a thick fog lying low over the street, moving slowly and thinning into the hangar; by day a low fog rolling in along the floor and a shaft of light through the door with its lit patch on the floor; at night the street lamps and red light glowing through it, a searchlight sweeping the sky, light cones under the ring lamps, dust floating in the hangar's light and the night sounds) and the snowy day and night (snow falling over the street and blown into the hangar, snow lying on the ground with a sparkle by day, a light grey sky and a little fog, icicles hanging from the door, a snow drift inside the door by day, gusts of wind with the wind and falling snow sounds, and at night the street lamps, red light, lit windows and the flakes glowing near the lamps) and Halloween (the Halloween hangar's moonlit forest outside the door with the floor blending into its ground, pumpkins with candle light on the floor, string lights over the door and along the wall, cobwebs in the door's corners, will-o'-wisps among the trees, bats over the forest with one flying into the hangar now and then, the lamps flickering by themselves, an owl, a wolf and creaks, the night ambience and a little wind) and Christmas (the Christmas hangar's snowy town outside the door with the floor blending into its snow, heavy snow blown by the wind and gusts, icicles on the door, the Christmas hangar's tree with twinkling bulbs, a star and a warm glow on the floor, wrapped gifts round its foot, Christmas lights over the door and along the wall, and the wind and falling snow sounds) and New Year 2027 by night and by day (the game's New Year 2027 hangar, an open town square, bundled in the extension so it stays after the event: snow falling over the whole square, snow glinting on the ground and loose snow blown along it in gusts, a low fog and a far haze, the street lamps made shorter with warm light round them, twinkling string lights and tree baubles with a glowing star, lit windows going dark and lighting up now and then, stars, the moon's glow and shooting stars, and the wind and falling snow sounds; by day a winter sky with drifting clouds, the lamps off and the windows reflecting the sky), while the game shows an event hangar every other look keeping the normal hangar; always at full settings, a player with a low frame rate changes it himself) with the drone flying round the tank like an FPV drone and coming to the screen to say hello, the robot arm over the tank taken out, the floor cleaned of its painted sunlight for the looks that need it, and the Birthday hangar's wall banners when the player turns them on, the lobby screen's own parts in one glass column on the right (PLAY with a row of 8 battle mode tiles that start a search in one click, the menu tiles, the progress and news column) with a glass top bar on every screen, news, chat (messages as bubbles with a little face from the sender's name and the time each was sent, private messages kept apart under a Private tab with one chip per player and its unread count, a message typed with a chip picked going to that player privately) and friends (opened over the lobby, with an Invite in a friend's menu and the game's invite screen in the same look) in one dock at the bottom left, and the battle search with a closer ready camera, the tank turned to the player, a looping search sound, emergency lights in the dark looks, the hangar fading into a lift that rises round the tank (once it is in, the hangar is switched off, so nothing of it shows, only the tank and the drone) and the drone waiting where it stopped until the lift is in (the game's battle files opened during its loading screen, so even the first search is smooth), the battle tab (the Tab screen), lighter to hold, with every player's protections, coloured module and turret icons and an augment's wiki text on hover, in colours the player picks in a live editor (a copy of a real battle tab, alone or over battle screenshots: six colours, a gradient, how solid and frosted its background is, ready-made presets and three of the player's own, and a look behind his own row, shapes, 288 flags or fun stamps, with a moving effect), whole combos (everything the tank wears but its protections, which every battle asks others of: in a battle a second page shows the protections against the enemies' turrets, the best ones ticked, and puts them on with the combo, and each combo says how many enemies are protected against its turret) saved under a name, put on in one click from the garage or the lobby and shared by file or by a short code in the lobby chat, and a tab in the game's own settings to switch each of them on or off, with a hint for each in a preview beside the list (a short video, which grows bigger on a click, and a player to hear each sound and the end of battle music), a switch, list or colour greyed out while the switch it needs is off, and two volume sliders, one for the lobby sounds and one for the search alarm, that turn them down or off. The repo also holds the Tanki Augments Bot, which publishes the wiki's augment data the extension reads.

## Proportional engineering

Build for established requirements, not hypothetical scale, threats, or future
flexibility. Reuse existing code, the standard library, native platform features,
and installed dependencies before adding machinery.

- Unknown scale or extensibility defaults to the smaller reversible design. Do
  not infer enterprise, multi-tenant, hostile-user, or compliance requirements.
- Derive trust and data-integrity boundaries from actual reachability: untrusted
  input, auth/session/ownership, shared persisted data, destructive operations,
  payments, secrets, and sensitive data.
- Ask only when an unknown materially changes behavior, architecture, persisted
  data, interoperability, a real security boundary, or cost. Otherwise choose the
  simplest repository-native implementation.
- Add an abstraction, dependency, service, configuration surface, compatibility
  layer, or security mechanism only for a current requirement.
- Simplicity never removes real trust-boundary validation, data-loss prevention,
  accessibility, explicit security requirements, configured tests, or project rules.
- Stack-specific template standards apply only when the project uses that stack.

## Read these when relevant

- `blueprint/config.json` - deterministic project workflow settings
- `blueprint/context/project-overview.md` - the project's source of truth
- `blueprint/context/coding-standards.md` - read before changing code
- `blueprint/context/ai-interaction.md` - read when running the Blueprint workflow
- `blueprint/context/current-feature.md` - the one feature, fix, or rollback being built right now
- `blueprint/context/battle-stats-table.md` - read before changing anything visual in the in-battle stats panel
- `blueprint/context/garage-skins-screen.md` - read before changing anything in the garage skins module (Skins tab, tiles, main screen blocks)
- `blueprint/context/garage-augments-screen.md` - read before changing anything in the augments module (the item title, tab detection, the Augments tab tiles and the spec box) or the old augment picture swap (the page hooks in `injector.ts`, `old_pictures.ts`, the Containers matching by stable path)
- `blueprint/context/kill-events.md` - read before changing anything in the kill sounds (the game's kill events, how the player is identified, the streak rules, how to add a sound)
- `blueprint/context/battle-sounds.md` - read before changing the end of battle music, the grenade sounds or the weapon sounds (Magnum, Striker, Gauss) (the game's battle time, the music rules, how a grenade throw is detected, how the game's weapon sound files are named and swapped)
- `blueprint/context/settings-tab.md` - read before changing the extension's tab in the game's settings screen (how the game builds its tabs, bar and panels, the settings-tab hook in `injector.ts` that adds ours, how `settings_tab.ts` fills our panel, the switches and the dropdowns and how `switches.ts` saves and applies them, and the dead ends)
- `blueprint/context/chat-translation.md` - read before changing the chat translation (how the game handles its battle chat and chat box, the chat hooks in `injector.ts` that write the translation into the game's own chat and redraw it, the ` key and the translation buttons in `chat_translation.ts`, Google's translate address, the flags, and the dead ends)
- `blueprint/context/game-theme-research.md` - read before changing the game colour (how the game makes its blue look, the colour rule and the colours, the game colour part in `injector.ts`, the Game colour row in `settings_tab.ts`, what can and cannot change)
- `blueprint/context/aim-marks-research.md` - read before changing the aim marks, the hit flash or the damage total (the game's aim dot, its picture load, its element and its hit handler, the game's damage number and its text, the three hook groups in `injector.ts`, `aim_marks.ts`, the frame cost, the first build's break and its cause, the ideas not used)
- `blueprint/context/loading-screens-research.md` - read before changing the loading screens (the game's loading screens and their class names, the three backgrounds the player can change, the stylesheet in `loading_screens.ts`, the Loading screens rows in `settings_tab.ts`, the picture limits)
- `blueprint/context/shop-quick-buy.md` - read before changing the daily offer quick buying (how the game buys a showcase card and draws its success dialog, the measured look of the game's dialog and buttons, the four code changes in `injector.ts`, the Buy all button and how it greys out, the dead ends)
- `blueprint/context/garage-restyle-research.md` - read before changing the showroom garage (the skins preview page's viewer, the game's garage 3D and its camera, light and drone code, the four code changes in `injector.ts`, `showroom.ts` and its floor, the locked numbers, the garage's class names for the panels still to come)
- `blueprint/context/lobby-look-procedure.md` - read before adding or changing a lobby look (how a final probe preset is found, mapped group by group, ported in its six places, kept from leaking into other looks, and checked with the four compare scripts in `blueprint/reference/`)
- `blueprint/context/containers-3d-research.md` - read before changing the 3D containers on the Containers screen (the models and their packed pictures, the divide-by-4 rule, the scene and its numbers, when it loads and frees, the wheel, the game's three container screens)
- `blueprint/context/combo-manager-research.md` - read before changing the combo manager (the game's garage actions it uses, the lobby window, the equip show, sharing by file and chat code, the search lock)
- `blueprint/context/battle-performance.md` - read before any battle speed work (the traces of where a battle frame goes and how to read them, the battle speed-ups of items 36 and 37 and why they were removed in item 43, the battle tab speed of item 42, the per-frame graphics query lesson, the dead ends)
- `blueprint/context/russian-texts.md` - read before writing or changing any Russian text (the native speaker's rules)
- `blueprint/context/workflow-rules.md` - read when running a Blueprint workflow command (the skills and the feature loop, the project configuration and quality gates, automation, dashboard activity, automatic checks)
- `bot/README.md` - read before working on the Tanki Augments Bot (`bot/`): its commands, the daily run, publishing and the file shape the extension reads

Reuse relevant context already loaded in the session. Claude Code imports only
this file; its Blueprint skills load the other files on demand.

## Workflow

Build one feature, fix, or rollback at a time, behind review gates: `/feature` (or `/fix`, `/rollback`) -> `/implement` -> `/check` -> `/audit current` -> `/complete`. Approve the spec before `/implement`. The full rules (the skills, the adapters, `blueprint/config.json` and its quality gates, Autopilot and Continuous Mode, dashboard activity, automatic GitHub checks) are in `blueprint/context/workflow-rules.md`; read it when running a workflow command.

Tracked commands record their activity first, with `node .claude/skills/doctor/scripts/run-state.mjs start --command <skill> --summary <summary> --boundary <boundary>` (then `update` and `finish`); never edit `blueprint/.state/run.json` by hand. The rules are in the same file.

## Commands

Manifest V3 Chrome extension. Source is TypeScript (strict mode) in `src/`. `tsc` checks the types and esbuild (`scripts/build.mjs`) builds the three readable scripts `extension/manifest.json` loads: `js/injector.js` (the injector alone, first in the page's world), `js/page.js` (the page world's other files, in the order of the import lines in `src/page.ts`) and `js/content.js` (the extension world's files, in the order of `src/content.ts`), plus `js/game_file.js` (`src/game_file.ts` alone), which a network rule in `extension/rules/game_file.json` runs in place of the game's main file, and `js/containers_3d.js` (`src/containers_3d.ts` with three.js, an ES module the page imports when the Containers screen first opens). A new script is one import line in its world's entry, never a manifest line. Everything inside `extension/` ships to Chrome; everything outside it
does not.

- Install: `npm install`
- Build: `npm run build` (`tsc` checks the types, then `scripts/build.mjs` empties `extension/js/` and builds `injector.js`, `page.js`, `content.js`, `game_file.js` and `containers_3d.js` there, each with a source map, so DevTools names the `.ts` file and line; the files in `src/modules/` are grouped in `core/`, `battle/`, `sounds/`, `garage/`, `lobby/` and `screens/`). Run this after any `.ts` change, before
  reloading the extension - `extension/js/` is gitignored build output, not
  source.
- Load/run: `npm run build`, then `chrome://extensions` -> enable Developer
  mode -> Load unpacked -> select this repo's `extension/` folder. Reload the
  extension after any rebuild.
- Verify: `npm run check`. Builds, then runs the tests in `test/` with Node's own test runner (Node only, no browser, about 7 seconds): rule tests on the manifest, the versions and `any`, and tests of the built injector in the game update check's stand-in page. Run it after every change; it is the one stand-in run the owner allows. GitHub runs the same command on every pull request and every push to `main` (`.github/workflows/verify.yml`; the saved game file test is skipped there).
- Lint: none configured. `tsc`'s strict-mode type check and `npm run check` are the
  correctness gate.
- Package: `npm run package` (after `npm run build`) zips the whole
  `extension/` folder into `release/tanki-online-toolkit-v<version>.zip`, with
  `manifest.json`, `js/`, `styles/`, `data/` and `icons/` at the zip root. There is no
  file list to maintain: a new file the manifest references just has to live
  inside `extension/`. The script stops if `extension/js/` is missing. Once the zip is written it checks that every file the manifest names went in and is not empty; if not, it names them, deletes the zip and ends with an error.
- Release: `npm run release -- <patch|minor|major|x.y.z> [--dry-run]
  [--notes-file <path>]`. Bumps the version in `extension/manifest.json` and
  `package.json`, commits, tags `v<version>`, and pushes. Refuses to run
  unless on `main`, the working tree is clean, something has actually
  changed since the last release tag, and the project builds. `--dry-run`
  prints the plan without touching anything. `--notes-file <path>` makes the
  release commit's body that file's content (see `ai-interaction.md`'s
  Releases section for the full assistant-driven process, including the
  fixed description template).
- Old-style picture for a new augment: double-click `scripts/old-style-picture/start.cmd` (a terminal window with a menu: paste the new
  picture addresses, choose the old background, look at the result, save) to make the old-style picture of an augment the devs added after
  they changed the pictures (it has no bundled old file) from its new picture; it adds the file to `extension/old_pictures/` and the path to
  `extension/data/old_pictures.json`. The command-line version is `node scripts/old-style-picture/make.mjs <picture address> --like <old
  picture>` (`--list-colors` shows the old colours). Run by hand, when a new augment shows in the new style. Not part of the extension, never
  commits. See `scripts/old-style-picture/README.md`.
- Augment numbers for the battle tab: when the game adds augments (about every two months), paste `scripts/augment-ids/capture.js` into the
  game's DevTools console in the garage with any turret's Augments tab open, once with the game in English and once in Russian (each run
  saves `augment-ids-EN.json` or `augment-ids-RU.json` in Downloads), then `node scripts/augment-ids/merge.mjs <EN file> <RU file>` merges them
  into `extension/data/augment_ids.json` (it checks every line and refuses a broken file; `--dry-run` writes nothing). Until then a new
  augment says "No information yet" in the battle tab. Not part of the extension, never commits. See `scripts/augment-ids/README.md`.
- Ready pictures of the Containers screen (the skies and the first view of each look): only when its empty background
  changes (a shader text, a colour or number of it, the camera's rest place, the game colours), `node scripts/sky-pictures/make.mjs <python.exe>` (a Python with moderngl, numpy and pillow, kept outside the project) draws the 26
  pictures again into `extension/containers/`.
  Not part of the extension, never commits. See `scripts/sky-pictures/README.md`.
- Game update check: after a game update, double-click `scripts/game-update-check/start.cmd` (a full-screen menu: check the live game or a
  game file, the report with each part's list, keep it as the good copy, the downloaded game files) or run `node scripts/game-update-check/check.mjs` after `npm run build`. It runs the built
  injector on the game's new bundle and on a known-good one offline and reports the hooks missing now, new warnings, whether the patched
  code parses, the game class names our code uses that are gone, and the game code that draws those classes differently (each change counts as broken; with the files and lines that use them); every check saves its
  report in the gitignored `reports/` folder (read the latest one to fix a break) and downloads stay in the gitignored `bundles/` folder. Reads code only,
  blind to layout and looks, so look at the game too. Not part of the extension, never commits. See `scripts/game-update-check/README.md`.
- Pushing a `v*.*.*` tag triggers `.github/workflows/release.yml`, which
  builds and tests (`npm run check`; a failing test means no release), packages, and opens a **draft** GitHub Release with the zip
  attached and the release commit's body as the description - it never
  auto-publishes; open the draft on GitHub to review, edit, and publish it.

### Tanki Augments Bot (`bot/`)

A separate Node project, never shipped in the zip, with its own `package.json`, lockfile and tests (run them inside `bot/`). Its commands, the daily run, publishing and the file shape the extension reads are in `bot/README.md`.

The extension's tests are in `test/` and run with `npm run check` (what they cover and how they reach the built scripts is in `blueprint/context/coding-standards.md`, Testing). They test from outside, on the built scripts; screens, sounds and the extension-world scripts are still checked by hand: load unpacked, play against `tankionline.com`, check the DevTools console for the `[KI-test]` log prefixes and the behaviour. The bot has its own tests, described in `bot/README.md`.

Browser testing is also opt-in and not set up. Run `/tests browser` or
`$tests browser` to add a harness if automated browser verification becomes
worthwhile.

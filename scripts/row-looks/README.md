# row-looks

Makes the looks the player can put behind his own row in the battle tab (build-plan 32c): every country flag, ten shapes and seven fun stamps. In the game's settings, Battle tab colours, "Edit colours…" opens the editor; its "My row look" part shows these looks, and the battle tab draws the saved one.

The script writes:

- `extension/row_flags/`: the flag pictures the row uses (261 files, about 650 KB): `<code>.png`, one flat picture of the whole row for every flag with a symbol (248), `<code>.svg`, the whole flag for a plain vertical flag (12), and `LICENSE`, the flag set's own (MIT);
- `extension/data/row_looks.json`: every look (10 shapes, 7 stamps, 288 flags, about 76 KB);
- `scripts/row-looks/sheet/`: the check sheet, PNG pages of every look as the row shows it beside the flag itself (gitignored, for looking only).

It is not part of the extension and never ships in the zip. It never commits.

## When to run it

When the flag set changes, when a look is added or changed, or when a flag needs a hand fix. The extension does not need it otherwise: the files it writes are committed.

## Steps

1. Download the free flag-icons set: `https://github.com/lipis/flag-icons/archive/refs/heads/main.zip`, and unzip it (it holds `flags/4x3/` and `country.json`).
2. `npm install` once in the repo (the script's one tool is `@resvg/resvg-js`, a dev dependency that draws an SVG to pixels).
3. From the repo folder:

   ```
   node scripts/row-looks/make.mjs "<the unzipped flag-icons-main folder>"
   ```

   It takes about 20 seconds and under 2 GB of memory (it stops itself if it ever goes past 2 GB). It stops with a message if a flag has no Russian name (add it to `RU_BY_HAND`) or if a shape or stamp does not draw.
4. Open the sheet pages (`flags-1.png` to `flags-6.png`, `shapes-and-stamps.png`) and look at every row.
5. `npm run build`, reload the extension, open the editor and try a few looks.

## How a flag becomes a row look

The owner's rule (2026-12-03): never a centred flag. The flag's stripes run the whole row, and its symbol, or the whole flag when it has no plain part, sits at the row's right end. The finder draws each flag to pixels, finds the plain stripes in its right half and the columns that differ (the symbol), and cuts that part out.

The owner's rule (2026-12-04, Iran's and Cuba's lines): no join may show. A browser draws stripes and a picture beside them as separate pieces, and where a piece's edge falls inside a screen pixel a thin line shows. So a flag with a symbol ships as one flat PNG of the whole row (24 times as long as it is high, longer than any game row; the row shows its right end), made here:

- the stripes are the flag's own pixels, read down one column of its plain field (a column that is the field exactly, so a canton's thin edge never runs along the row), or one plain colour where the flag's edge is one colour;
- the symbol is drawn at its true scale at the right end, and a pattern (waves) is laid one period after another, every edge on a whole pixel of a picture drawn 4 times larger, then shrunk 4 times so it stays smooth;
- only the right end is drawn (the long stripe part is filled line by line), and the drawer loads no fonts, so a run stays light;
- the CSS still names the gradient after the picture, for a row longer than the picture.

The drawer (`@resvg/resvg-js`) has two traps, both met and avoided: a piece put in a box of its own over a flag's own clip is left out or stops the run dead (Belarus, Benin, Kuwait…), so pieces are moved and scaled, never boxed; and a very thin box stretched along the row stops it too, so the stripes are read from a drawn flag, not stretched. The rest of the rules, all from the owner's look at the sheet, are written at the top of `make.mjs`:

- a gap of the flag's own field after a symbol, so it is not stuck to the row's end;
- a symbol that touches the flag's top or bottom is never shrunk;
- the side of a whole flag that matches the stripes faces them (the flag is mirrored when needed);
- nothing is cut short: a band, an arm or a ray that runs out of the flag's side is drawn on by hand, at its own angle, until it is fully out through the row's top or bottom, drawn over the flag's edge so no seam shows (never the set's own hidden drawing, which left a seam);
- no hairline stripes in the gradient (thinner than `THIN`); the picture's stripes are the flag's own, so a real thin band (Uzbekistan, North Korea, Mozambique) stays;
- repeating patterns (waves) run the whole row;
- every Union Jack flag is mirrored like Fiji's, its canton at the row's right end;
- the set's marker drawings (the US stars) are turned into plain drawings before anything else (`expandMarkers`).

## The hand fixes

Flags the finder alone did not draw right, fixed in `OVERRIDES` (each with a comment saying why): `es-pv`, `gg`, `ba`, `io`, `cd`, `es-ga`, `jm`, `je`, `ki`, `mh`, `na`, `cg`, `mk`, `np`, `gb`, `kn`, `gb-sct`, `sc`, `sb`, `tz`, `ir`, `bn`, `bi`. A new remark from the owner becomes a rule for every flag where it can, and a hand fix only where it cannot.

Left out on purpose (`SKIP`): the set's "unknown" placeholder (`xx`), the flags the owner took out of the list for good (`il` and `eh`), and the places whose flag is another's: France's (`bl`, `cp`, `gf`, `gp`, `mf`, `pm`, `re`, `wf`, `yt`), the US's (`um`), Australia's (`hm`), the Netherlands' (`bq`), Norway's (`sj`), the UK's (`sh`) and BIOT's (`dg`); the country itself stays. Never add them back.

## The hand-drawn flags

Flags the set does not have, drawn in `make.mjs` (`HAND_FLAGS`, each with its code, English and Russian name and its drawing at the set's 640 x 480) and made exactly as the set's flags. The Templars and the Crusaders (owner 2026-12-04): the Beauséant, the white Templar cloak, the Jerusalem cross in gold and in red; and the military orders of the crusades: the Hospitallers, the Teutonic Order, Saint Lazarus, Santiago, Calatrava and the Livonian Sword Brothers. The Islamic empires: the Ottoman banner of three crescents (redrawn from the owner's picture), the Umayyad and Abbasid banners (the owner's own pictures, kept in `scripts/row-looks/pictures/`, the Umayyad one cleaned to black writing on white), Saladin's eagle (Ayyubid), the Mughal crescent and the Organisation of Islamic Cooperation. Then more empires, NATO, the orders of Christ, Alcántara and Montesa, three pirate flags and three old states. The Byzantine, Holy Roman, Roman, Spanish (the Cross of Burgundy), Napoleonic and Qing flags, the Jolly Roger, Calico Jack, Blackbeard, the Soviet and the East German flags are the owner's own pictures (in `pictures/`, the two photos cut to the flag, all shrunk to at most 600 high), each fitted to the 4:3 drawing by `picture()`'s fit (cover, left, contain or inset); the Russian, German and Habsburg stripes, Yugoslavia, NATO and the three orders are drawn here. Left out on purpose: the Mongol Empire (it had no flag; every one shown today is a modern guess) and Czechoslovakia (its flag is Czechia's). A code must never change (the saved look holds it), and must not be one of the set's.

## The flag groups

The owner's rule (2026-12-04): the editor shows the flags by group, a tab each, A to Z in the game's language. Every flag gets its group here: `REGIONS` (England, Scotland, Wales, Northern Ireland, Catalonia, the Basque Country, Galicia, Ascension, Saint Helena, Tristan da Cunha), `ORGANIZATIONS` (the EU, the UN, ASEAN, the Arab League, CEFTA, the EAC, the Pacific Community), and the hand-drawn flags by their code: `empire-…` an empire, `org-…` an organization, `pirate-…` a pirate flag, `state-…` an old state, any other an order. Every other flag is a country. A new set flag that is a region or an organization goes in its list; the script stops if a listed code is not in the set.

## The shapes and the stamps

The `DRAWN` list in `make.mjs`: each one's kind, id, English and Russian name, tile width and its SVG drawing, white and see-through so the row's colour shows through. They go into the file inline (a `data:` picture repeated along the row), with no picture files. The text stamps (EZ, GG, 1v9, CARRY, TRY HARD) keep their text in both languages. Our own drawings only, no real meme pictures.

## What is in the file

```json
{ "version": 1, "looks": [ { "id": "flag:jp", "kind": "flag", "group": "country", "name": { "EN": "Japan", "RU": "Япония" }, "layers": "url(\"{ext}row_flags/jp.png\") right center / auto 100% no-repeat, linear-gradient(...)" } ] }
```

- `id`: `shape:<name>`, `stamp:<name>` or `flag:<code>`. The saved key `kasp_tabrow_look` holds it, so an id must never change; a look taken out makes a saved one no look.
- `kind`: `shape`, `flag` or `stamp`. A flag is drawn at 60%, fading out under the name.
- `group`: flags only, `country`, `region`, `org`, `empire`, `order`, `pirate` or `state`; the editor's tab. A flag with no known group counts as a country.
- `layers`: a CSS `background` value. `{ext}` stands for the extension's own address.

`battle_tab.ts` checks the whole file before it uses it; a file it cannot read means no look in a battle, and the editor says the looks could not be loaded.

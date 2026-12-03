# row-looks

Makes the looks the player can put behind his own row in the battle tab (build-plan 32c): every country flag, ten shapes and seven fun stamps. In the game's settings, Battle tab colours, "Edit colours…" opens the editor; its "My row look" part shows these looks, and the battle tab draws the saved one.

The script writes:

- `extension/row_flags/<code>.svg`: the flag pictures the row uses (228 files, about 1.9 MB), and `LICENSE`, the flag set's own (MIT);
- `extension/data/row_looks.json`: every look (10 shapes, 7 stamps, 253 flags, about 63 KB);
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

   It takes about a minute. It stops with a message if a flag has no Russian name (add it to `RU_BY_HAND`) or if a shape or stamp does not draw.
4. Open the sheet pages (`flags-1.png` to `flags-6.png`, `shapes-and-stamps.png`) and look at every row.
5. `npm run build`, reload the extension, open the editor and try a few looks.

## How a flag becomes a row look

The owner's rule (2026-12-03): never a centred flag. The flag's stripes run the whole row as a CSS gradient, and its symbol, or the whole flag when it has no plain part, sits at the row's right end as a picture. The finder draws each flag to pixels, finds the plain stripes in its right half and the columns that differ (the symbol), and cuts that part out as its own SVG. The rest of the rules, all from the owner's look at the sheet, are written at the top of `make.mjs`:

- a gap of the flag's own field after a symbol, so it is not stuck to the row's end;
- a symbol that touches the flag's top or bottom is never shrunk;
- the side of a whole flag that matches the stripes faces them (the flag is mirrored when needed);
- nothing is cut short: a band, an arm or a ray that runs out of the flag's side is drawn on by hand, at its own angle, until it is fully out through the row's top or bottom, drawn over the flag's edge so no seam shows (never the set's own hidden drawing, which left a seam);
- no hairline stripes (thinner than `THIN`);
- repeating patterns (waves) run the whole row;
- every Union Jack flag is mirrored like Fiji's, its canton at the row's right end;
- the set's marker drawings (the US stars) are turned into plain drawings before anything else (`expandMarkers`).

## The hand fixes

Flags the finder alone did not draw right, fixed in `OVERRIDES` (each with a comment saying why): `es-pv`, `gg`, `ba`, `io`, `cd`, `es-ga`, `jm`, `je`, `ki`, `mh`, `na`, `cg`, `mk`, `np`, `gb`, `kn`, `gb-sct`, `sc`, `sb`, `tz`, `ir`, `bn`, `bi`. A new remark from the owner becomes a rule for every flag where it can, and a hand fix only where it cannot.

Left out on purpose (`SKIP`): the set's "unknown" placeholder (`xx`), the flags the owner took out of the list for good (`il` and `eh`), and the places whose flag is another's: France's (`bl`, `cp`, `gf`, `gp`, `mf`, `pm`, `re`, `wf`, `yt`), the US's (`um`), Australia's (`hm`), the Netherlands' (`bq`), Norway's (`sj`), the UK's (`sh`) and BIOT's (`dg`); the country itself stays. Never add them back.

## The shapes and the stamps

The `DRAWN` list in `make.mjs`: each one's kind, id, English and Russian name, tile width and its SVG drawing, white and see-through so the row's colour shows through. They go into the file inline (a `data:` picture repeated along the row), with no picture files. The text stamps (EZ, GG, 1v9, CARRY, TRY HARD) keep their text in both languages. Our own drawings only, no real meme pictures.

## What is in the file

```json
{ "version": 1, "looks": [ { "id": "flag:jp", "kind": "flag", "name": { "EN": "Japan", "RU": "Япония" }, "layers": "url(\"{ext}row_flags/jp.svg\") right center / auto 100% no-repeat, linear-gradient(...)" } ] }
```

- `id`: `shape:<name>`, `stamp:<name>` or `flag:<code>`. The saved key `kasp_tabrow_look` holds it, so an id must never change; a look taken out makes a saved one no look.
- `kind`: `shape`, `flag` or `stamp`. A flag is drawn at 60%, fading out under the name.
- `layers`: a CSS `background` value. `{ext}` stands for the extension's own address.

`battle_tab.ts` checks the whole file before it uses it; a file it cannot read means no look in a battle, and the editor says the looks could not be loaded.

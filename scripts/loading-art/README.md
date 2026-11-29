# loading-art

Makes the picture pack of the Random Tanki loading screens switch: the pictures the battle loading screen and the plain loading screen show at random, a new one each time. Not part of the extension and never in the zip; it needs Node 18 or later and ffmpeg (with ffprobe) on the PATH, and it never commits or builds.

```
node scripts/loading-art/make.mjs <folder> [--only <n>]
```

- Every `.webp`, `.jpg`, `.jpeg` and `.png` in the folder becomes `extension/loading_art/<name>.webp`, 1920x1080. A WebP that is already 1920x1080 is copied as it is; any other picture is scaled to fill 1920x1080 (the extra width or height trimmed evenly from both sides) and saved as WebP quality 92.
- `extension/data/loading_art.json` lists them (file, title, credit, source). The extension reads only the file names.
- Both are replaced as a whole each run, so the folder is the whole pack: to add or remove a picture, change the folder and run it again.
- Credits come from the folder's `credits.json` (`[{ "file", "title", "post", "credit" }]`, matched by the name without its extension). A picture with no entry is credited "Official art by Alternativa Games", and the script lists those names at the end, so a fan picture can get its artist's name in `credits.json` before running it again.
- `--only 5` takes 5 pictures spread over the folder, for a quick test in the game.

Then run `npm run build`, reload the extension on `chrome://extensions`, and reload the game. `npm run package` includes the new files by itself.

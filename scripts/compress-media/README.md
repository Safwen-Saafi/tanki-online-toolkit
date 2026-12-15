# Compress media

Makes smaller copies of the extension's loading pictures (`extension/loading_art`) and sounds (`extension/sounds`, `extension/hangars`) in `scripts/compress-media/compare/` (gitignored), with a check page, `compare/index.html`, that shows each original beside its copy and both sizes. Never touches `extension/`, never commits. Not part of the extension.

Run: `node scripts/compress-media/compress.mjs` (needs ffmpeg on the PATH), then open `scripts/compress-media/compare/index.html` in Chrome.

- Pictures: WebP again at quality 75.
- Sounds: Opus (`.ogg`) at 128 kbps for the lossless end of battle music, 64 kbps for sounds recorded at 24 kHz or less, 96 kbps for the rest.
- A copy that is not smaller is dropped, and the page says the original stays.

// the grey png writer of font.mjs, alone
import zlib from 'node:zlib';
const crcs = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
export function png(grey, w, h, channels = 1) {
    const chunk = (name, data) => { const all = Buffer.concat([Buffer.from(name), data]); let c = ~0 >>> 0; for (const b of all) c = crcs[(c ^ b) & 255] ^ (c >>> 8); const out = Buffer.alloc(all.length + 8); out.writeUInt32BE(data.length); all.copy(out, 4); out.writeUInt32BE(~c >>> 0, all.length + 4); return out; };
    const head = Buffer.alloc(13); head.writeUInt32BE(w); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = channels === 1 ? 0 : 2;
    const raw = Buffer.alloc((w * channels + 1) * h); for (let y = 0; y < h; y++) Buffer.from(grey.buffer, grey.byteOffset + y * w * channels, w * channels).copy(raw, y * (w * channels + 1) + 1);
    return Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

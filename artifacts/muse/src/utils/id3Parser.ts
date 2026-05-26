export interface TrackMeta {
  title: string;
  artist: string;
  album: string;
  artwork: string | null;
}

function decodeText(buf: ArrayBuffer, start: number, len: number): string {
  if (len <= 1) return '';
  const dv = new DataView(buf);
  const enc = dv.getUint8(start);
  const data = new Uint8Array(buf, start + 1, len - 1);
  try {
    if (enc === 0) return new TextDecoder('iso-8859-1').decode(data).replace(/\0/g, '').trim();
    if (enc === 3) return new TextDecoder('utf-8').decode(data).replace(/\0/g, '').trim();
    if (enc === 1 || enc === 2) {
      if (data.length < 2) return '';
      const BE = data[0] === 0xfe && data[1] === 0xff;
      return new TextDecoder(BE ? 'utf-16be' : 'utf-16le').decode(data.slice(2)).replace(/\0/g, '').trim();
    }
  } catch (_) {}
  return '';
}

export async function parseID3(file: File): Promise<TrackMeta> {
  const meta: TrackMeta = { title: '', artist: '', album: '', artwork: null };
  try {
    const buf = await file.slice(0, 256 * 1024).arrayBuffer();
    const dv = new DataView(buf);
    if (dv.byteLength < 10) return meta;
    if (dv.getUint8(0) !== 0x49 || dv.getUint8(1) !== 0x44 || dv.getUint8(2) !== 0x33) return meta;
    const ver = dv.getUint8(3);
    const tagSize =
      ((dv.getUint8(6) & 0x7f) << 21) |
      ((dv.getUint8(7) & 0x7f) << 14) |
      ((dv.getUint8(8) & 0x7f) << 7) |
      (dv.getUint8(9) & 0x7f);
    let off = 10;
    const end = Math.min(10 + tagSize, buf.byteLength);
    while (off + 10 < end) {
      const fid = String.fromCharCode(
        dv.getUint8(off),
        dv.getUint8(off + 1),
        dv.getUint8(off + 2),
        dv.getUint8(off + 3)
      );
      const fsz =
        ver >= 4
          ? ((dv.getUint8(off + 4) & 0x7f) << 21) |
            ((dv.getUint8(off + 5) & 0x7f) << 14) |
            ((dv.getUint8(off + 6) & 0x7f) << 7) |
            (dv.getUint8(off + 7) & 0x7f)
          : dv.getUint32(off + 4);
      if (fsz <= 0 || off + 10 + fsz > end) break;
      const fBody = off + 10;
      if (fid === 'TIT2') meta.title = decodeText(buf, fBody, fsz);
      else if (fid === 'TPE1') meta.artist = decodeText(buf, fBody, fsz);
      else if (fid === 'TALB') meta.album = decodeText(buf, fBody, fsz);
      else if (fid === 'APIC') {
        try {
          const encByte = dv.getUint8(fBody);
          let p = fBody + 1;
          while (p < fBody + fsz && dv.getUint8(p) !== 0) p++;
          p++;
          p++;
          if (encByte === 1 || encByte === 2) {
            while (p + 1 < fBody + fsz && dv.getUint16(p) !== 0) p += 2;
            p += 2;
          } else {
            while (p < fBody + fsz && dv.getUint8(p) !== 0) p++;
            p++;
          }
          if (p < fBody + fsz) {
            meta.artwork = URL.createObjectURL(
              new Blob([new Uint8Array(buf, p, fBody + fsz - p)])
            );
          }
        } catch (_) {}
      }
      off += 10 + fsz;
    }
  } catch (_) {}
  return meta;
}

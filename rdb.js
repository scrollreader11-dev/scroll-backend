// ============================================================
//  Reads a Redis RDB file (the "Download RDB" export from Upstash) into memory:
//  Map key -> { t: 'string'|'hash'|'list'|'set'|'zset', v }, with v shaped like the
//  Upstash REST answers (string; flat [field, value, ...]; [item, ...]; [member, score, ...]).
//  Handles the normal encodings Redis 2.x–7.x write: plain, ziplist, listpack, intset,
//  quicklist, zipmap and LZF-compressed strings. Streams and module types are skipped.
// ============================================================
import zlib from 'node:zlib';

export function parseRdb(input) {
  let buf = input;
  if (buf[0] === 0x1f && buf[1] === 0x8b) buf = zlib.gunzipSync(buf);                 // a .rdb.gz works too
  if (buf.slice(0, 5).toString('latin1') !== 'REDIS') throw new Error('That is not a Redis RDB file (it should start with REDIS).');
  const version = parseInt(buf.slice(5, 9).toString('latin1'), 10) || 0;
  let p = 9;
  const out = new Map(), skipped = {};
  const need = (n) => { if (p + n > buf.length) throw new Error('The file ends early (it may not have downloaded fully).'); };
  const u8 = () => { need(1); return buf[p++]; };

  function len() {
    const b = u8(), t = b >> 6;
    if (t === 0) return { n: b & 0x3f };
    if (t === 1) return { n: ((b & 0x3f) << 8) | u8() };
    if (t === 2) {
      if (b === 0x80) { need(4); const n = buf.readUInt32BE(p); p += 4; return { n }; }
      if (b === 0x81) { need(8); const n = Number(buf.readBigUInt64BE(p)); p += 8; return { n }; }
      return { n: b & 0x3f };
    }
    return { enc: b & 0x3f };                                                             // special string encoding
  }
  const num = () => { const l = len(); if (l.enc != null) throw new Error('Unexpected encoded length'); return l.n; };

  function lzf(input, outLen) {
    const o = Buffer.alloc(outLen); let ip = 0, op = 0;
    while (ip < input.length) {
      let ctrl = input[ip++];
      if (ctrl < 32) { ctrl++; input.copy(o, op, ip, ip + ctrl); ip += ctrl; op += ctrl; }
      else {
        let l = ctrl >> 5, ref = op - ((ctrl & 0x1f) << 8) - 1;
        if (l === 7) l += input[ip++];
        ref -= input[ip++]; l += 2;
        for (let i = 0; i < l; i++) o[op++] = o[ref++];
      }
    }
    return o;
  }
  function rawStr() {                                                                       // -> Buffer
    const l = len();
    if (l.enc == null) { need(l.n); const s = buf.slice(p, p + l.n); p += l.n; return s; }
    if (l.enc === 0) { need(1); const v = buf.readInt8(p); p += 1; return Buffer.from(String(v)); }
    if (l.enc === 1) { need(2); const v = buf.readInt16LE(p); p += 2; return Buffer.from(String(v)); }
    if (l.enc === 2) { need(4); const v = buf.readInt32LE(p); p += 4; return Buffer.from(String(v)); }
    if (l.enc === 3) { const clen = num(), ulen = num(); need(clen); const c = buf.slice(p, p + clen); p += clen; return lzf(c, ulen); }
    throw new Error('Unknown string encoding ' + l.enc);
  }
  const str = () => rawStr().toString('utf8');
  function dbl() { const n = u8(); if (n === 253) return 'nan'; if (n === 254) return 'inf'; if (n === 255) return '-inf'; need(n); const s = buf.slice(p, p + n).toString('latin1'); p += n; return s; }
  function bdbl() { need(8); const v = buf.readDoubleLE(p); p += 8; return fmtNum(v); }
  const fmtNum = (v) => (Number.isFinite(v) ? String(v) : v > 0 ? 'inf' : v < 0 ? '-inf' : 'nan');

  // ---- packed containers (all live inside one string)
  function ziplist(b) {
    const items = []; let q = 10;
    while (q < b.length && b[q] !== 0xff) {
      q += b[q] === 0xfe ? 5 : 1;                                                           // prevlen
      const e = b[q];
      if ((e >> 6) === 0) { const n = e & 0x3f; q += 1; items.push(b.slice(q, q + n).toString('utf8')); q += n; }
      else if ((e >> 6) === 1) { const n = ((e & 0x3f) << 8) | b[q + 1]; q += 2; items.push(b.slice(q, q + n).toString('utf8')); q += n; }
      else if ((e >> 6) === 2) { const n = b.readUInt32BE(q + 1); q += 5; items.push(b.slice(q, q + n).toString('utf8')); q += n; }
      else if (e === 0xc0) { items.push(String(b.readInt16LE(q + 1))); q += 3; }
      else if (e === 0xd0) { items.push(String(b.readInt32LE(q + 1))); q += 5; }
      else if (e === 0xe0) { items.push(String(b.readBigInt64LE(q + 1))); q += 9; }
      else if (e === 0xf0) { items.push(String(b.readIntLE(q + 1, 3))); q += 4; }
      else if (e === 0xfe) { items.push(String(b.readInt8(q + 1))); q += 2; }
      else if (e >= 0xf1 && e <= 0xfd) { items.push(String((e & 0x0f) - 1)); q += 1; }
      else throw new Error('Bad ziplist entry');
    }
    return items;
  }
  function listpack(b) {
    const items = []; let q = 6;
    while (q < b.length && b[q] !== 0xff) {
      const e = b[q], start = q; let v;
      if ((e & 0x80) === 0) { v = String(e & 0x7f); q += 1; }
      else if ((e & 0xc0) === 0x80) { const n = e & 0x3f; v = b.slice(q + 1, q + 1 + n).toString('utf8'); q += 1 + n; }
      else if ((e & 0xe0) === 0xc0) { let n = ((e & 0x1f) << 8) | b[q + 1]; if (n >= 4096) n -= 8192; v = String(n); q += 2; }
      else if ((e & 0xf0) === 0xe0) { const n = ((e & 0x0f) << 8) | b[q + 1]; v = b.slice(q + 2, q + 2 + n).toString('utf8'); q += 2 + n; }
      else if (e === 0xf0) { const n = b.readUInt32LE(q + 1); v = b.slice(q + 5, q + 5 + n).toString('utf8'); q += 5 + n; }
      else if (e === 0xf1) { v = String(b.readInt16LE(q + 1)); q += 3; }
      else if (e === 0xf2) { v = String(b.readIntLE(q + 1, 3)); q += 4; }
      else if (e === 0xf3) { v = String(b.readInt32LE(q + 1)); q += 5; }
      else if (e === 0xf4) { v = String(b.readBigInt64LE(q + 1)); q += 9; }
      else throw new Error('Bad listpack entry');
      const l = q - start; q += l < 128 ? 1 : l < 16384 ? 2 : l < 2097152 ? 3 : l < 268435456 ? 4 : 5;   // backlen
      items.push(v);
    }
    return items;
  }
  function intset(b) {
    const w = b.readUInt32LE(0), n = b.readUInt32LE(4), items = [];
    for (let i = 0; i < n; i++) { const o = 8 + i * w; items.push(String(w === 2 ? b.readInt16LE(o) : w === 4 ? b.readInt32LE(o) : b.readBigInt64LE(o))); }
    return items;
  }
  function zipmap(b) {
    const items = []; let q = 1;
    const zl = () => { const x = b[q]; if (x < 254) { q += 1; return x; } const n = b.readUInt32LE(q + 1); q += 5; return n; };
    while (b[q] !== 0xff) {
      const kl = zl(); items.push(b.slice(q, q + kl).toString('utf8')); q += kl;
      const vl = zl(); const free = b[q]; q += 1; items.push(b.slice(q, q + vl).toString('utf8')); q += vl + free;
    }
    return items;
  }

  // ---- one value of a given type
  function value(type) {
    switch (type) {
      case 0: return { t: 'string', v: str() };
      case 1: { const n = num(), a = []; for (let i = 0; i < n; i++) a.push(str()); return { t: 'list', v: a }; }
      case 2: { const n = num(), a = []; for (let i = 0; i < n; i++) a.push(str()); return { t: 'set', v: a }; }
      case 3: { const n = num(), a = []; for (let i = 0; i < n; i++) { a.push(str()); a.push(dbl()); } return { t: 'zset', v: a }; }
      case 4: { const n = num(), a = []; for (let i = 0; i < n; i++) { a.push(str()); a.push(str()); } return { t: 'hash', v: a }; }
      case 5: { const n = num(), a = []; for (let i = 0; i < n; i++) { a.push(str()); a.push(bdbl()); } return { t: 'zset', v: a }; }
      case 9: return { t: 'hash', v: zipmap(rawStr()) };
      case 10: return { t: 'list', v: ziplist(rawStr()) };
      case 11: return { t: 'set', v: intset(rawStr()) };
      case 12: return { t: 'zset', v: ziplist(rawStr()) };
      case 13: return { t: 'hash', v: ziplist(rawStr()) };
      case 14: { const n = num(), a = []; for (let i = 0; i < n; i++) a.push(...ziplist(rawStr())); return { t: 'list', v: a }; }
      case 16: return { t: 'hash', v: listpack(rawStr()) };
      case 17: return { t: 'zset', v: listpack(rawStr()) };
      case 18: { const n = num(), a = []; for (let i = 0; i < n; i++) { const c = num(), s = rawStr(); if (c === 1) a.push(s.toString('utf8')); else a.push(...listpack(s)); } return { t: 'list', v: a }; }
      case 20: return { t: 'set', v: listpack(rawStr()) };
      default: throw Object.assign(new Error('Unsupported value type ' + type), { unsupported: type });
    }
  }

  let expireAt = 0;
  for (;;) {
    const op = u8();
    if (op === 0xff) break;                                                                   // end of file (a checksum follows)
    if (op === 0xfa) { str(); str(); continue; }                                              // aux field
    if (op === 0xfe) { num(); continue; }                                                     // select db
    if (op === 0xfb) { num(); num(); continue; }                                              // resize db
    if (op === 0xfd) { need(4); expireAt = buf.readUInt32LE(p) * 1000; p += 4; continue; }
    if (op === 0xfc) { need(8); expireAt = Number(buf.readBigUInt64LE(p)); p += 8; continue; }
    if (op === 0xf8) { num(); continue; }                                                     // idle time
    if (op === 0xf9) { u8(); continue; }                                                      // LFU frequency
    if (op === 0xf4) { num(); num(); num(); continue; }                                       // slot info (Redis 7.4+)
    if (op === 0xf5 || op === 0xf6) { str(); continue; }                                      // function library
    if (op === 0xf7) throw new Error('This file uses a Redis module, which ScrollHub cannot read.');
    const key = str();
    let item;
    try { item = value(op); }
    catch (e) { if (e.unsupported != null) { skipped[e.unsupported] = (skipped[e.unsupported] || 0) + 1; throw new Error('The file has a kind of data ScrollHub cannot read (type ' + e.unsupported + ', key ' + key + ').'); } throw e; }
    const ttl = expireAt ? expireAt - Date.now() : 0; expireAt = 0;
    if (ttl < 0) continue;                                                                    // already expired
    item.ttl = ttl > 0 ? ttl : 0;
    out.set(key, item);
  }
  return { version, keys: out };
}

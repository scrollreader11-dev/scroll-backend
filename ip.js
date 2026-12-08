// The visitor's real internet address, used for bans, rate limits and presence.
// Render puts the address that connected to it at the END of X-Forwarded-For; anything before that
// came from the visitor and can be faked, so only the last public entry is trusted. When that entry is
// a Cloudflare server (the site is behind Cloudflare), Cloudflare's own CF-Connecting-IP header holds
// the visitor's address; it is only believed when the request really came through Cloudflare.

const CF_V4 = ['173.245.48.0/20', '103.21.244.0/22', '103.22.200.0/22', '103.31.4.0/22', '141.101.64.0/18', '108.162.192.0/18',
  '190.93.240.0/20', '188.114.96.0/20', '197.234.240.0/22', '198.41.128.0/17', '162.158.0.0/15', '104.16.0.0/13', '104.24.0.0/14',
  '172.64.0.0/13', '131.0.72.0/22'].map((c) => { const [a, n] = c.split('/'); return [v4num(a), Number(n)]; });
const CF_V6 = ['2400:cb00:', '2606:4700:', '2803:f800:', '2405:b500:', '2405:8100:', '2a06:98c', '2a06:98d', '2a06:98e', '2a06:98f', '2c0f:f248:'];

function v4num(a) { const p = a.split('.').map(Number); return p.length === 4 && p.every((x) => x >= 0 && x <= 255) ? ((p[0] << 24) >>> 0) + (p[1] << 16) + (p[2] << 8) + p[3] : -1; }
function plain(ip) { ip = String(ip || '').trim().toLowerCase(); return ip.startsWith('::ffff:') && ip.includes('.') ? ip.slice(7) : ip; }
function isPrivate(ip) {
  const n = v4num(ip);
  if (n >= 0) return (n >>> 24) === 10 || (n >>> 24) === 127 || (n >>> 20) === 0xac1 || (n >>> 16) === 0xc0a8 || (n >>> 16) === 0xa9fe || (n >>> 22) === 0x191;
  return ip === '::1' || ip.startsWith('fc') || ip.startsWith('fd') || ip.startsWith('fe80');
}
export function isCloudflare(ip) {
  ip = plain(ip); const n = v4num(ip);
  if (n >= 0) return CF_V4.some(([base, bits]) => bits === 0 || (n >>> (32 - bits)) === (base >>> (32 - bits)));
  return CF_V6.some((p) => ip.startsWith(p));
}

export function realIp(req) {
  const hops = String(req.headers['x-forwarded-for'] || '').split(',').map(plain).filter(Boolean);
  let peer = plain(req.socket && req.socket.remoteAddress);
  for (let i = hops.length - 1; i >= 0; i--) { if (!isPrivate(hops[i])) { peer = hops[i]; break; } }
  if (!hops.length && !peer) return '';
  // Through Cloudflare: either a Cloudflare server connected (proxied DNS), or cloudflared on this same machine
  // (a Cloudflare Tunnel, e.g. on a Raspberry Pi) connected over loopback, which nobody outside can reach.
  const local = plain(req.socket && req.socket.remoteAddress), viaTunnel = !hops.length && (local === '127.0.0.1' || local === '::1');
  if (isCloudflare(peer) || viaTunnel || (process.env.CF_TUNNEL === '1' && isPrivate(local))) { const cf = plain(req.headers['cf-connecting-ip']); if (cf) return cf.slice(0, 64); }
  return String(peer || '').slice(0, 64);
}

// Merge shard results into report.json, a readable summary, and labelled contact sheets of photos.
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
const dir = process.argv[2] || 'out';
const rows = fs.readdirSync(dir).filter((f) => /^\d+\.json$/.test(f)).flatMap((f) => JSON.parse(fs.readFileSync(dir + '/' + f, 'utf8'))).sort((a, b) => a.i - b.i);
fs.writeFileSync(dir + '/report.json', JSON.stringify(rows, null, 1));
const by = {}; for (const r of rows) (by[r.verdict] = by[r.verdict] || []).push(r);
let md = `# Game check ${new Date().toISOString()}\n\n${rows.length} games: ` + Object.entries(by).map(([k, v]) => `${v.length} ${k}`).join(', ') + '\n\n';
for (const k of ['no-load', 'error-text', 'blank', 'missing-files', 'script-error', 'stuck-loading']) for (const r of by[k] || []) md += `- [${k}] #${r.i} ${r.title} — ${r.url} — ${r.nav || ''} ${r.text ? '“' + r.text.slice(0, 80) + '”' : ''} ${(r.gameFileFails && r.gameFileFails[0]) || r.fails[0] || ''} ${(r.pageErrors && r.pageErrors[0]) || r.errs[0] || ''}\n`;
fs.writeFileSync(dir + '/SUMMARY.md', md);
// contact sheets: problems first, then everything, 30 per sheet
fs.mkdirSync(dir + '/sheets', { recursive: true });
const order = [...(by['no-load'] || []), ...(by['error-text'] || []), ...(by.blank || []), ...(by['missing-files'] || []), ...(by['script-error'] || []), ...(by['stuck-loading'] || []), ...(by.ok || [])].filter((r) => r.shot && fs.existsSync(dir + '/' + r.shot));
for (let s = 0; s * 30 < order.length; s++) {
  const part = order.slice(s * 30, s * 30 + 30), args = [];
  for (const r of part) args.push('-label', `#${r.i} ${r.verdict} ${String(r.title).slice(0, 26)}`, dir + '/' + r.shot);
  try { execFileSync('montage', [...args, '-tile', '6x5', '-geometry', '240x150+3+3', '-pointsize', '11', '-background', '#222', '-fill', '#eee', dir + `/sheets/sheet-${String(s).padStart(2, '0')}.jpg`]); } catch (e) { console.error('montage failed', e.message); }
}
console.log(md.split('\n').slice(0, 3).join('\n'));

const fs = require('node:fs');
const file = process.argv[2];
if (!file) { console.error('Usage: node scripts/phase4e-report.cjs <server-log>'); process.exit(1); }
const operations = new Set(['chat', 'parse_query', 'scrape_worker']);
const stages = ['auth','validation','rate_limits','conversation_lease','gemini','intent','tool','persist','usage','job_start','reserve','actor_call','actor_start','actor_poll','dataset_read','format','db_commit'];
const finite = n => typeof n === 'number' && Number.isFinite(n) && n >= 0;
const outcomes = new Set(['success','failed','not_completed','ambiguous_start']);
const groups = new Map();
let skipped = 0;
const bytes = fs.readFileSync(file);
// Windows PowerShell 5 Tee-Object can produce UTF-16LE logs.
const encoding = bytes[0] === 0xff && bytes[1] === 0xfe ? 'utf16le' : 'utf8';
for (const line of bytes.toString(encoding).replace(/^\uFEFF/,'').split(/\r?\n/)) {
  const marker = '[leadgen-perf] ';
  const start = line.indexOf(marker);
  if (start < 0) continue;
  try {
    const raw = line.slice(start + marker.length).replace(/\x1b\[[0-9;]*m/g,'').trim();
    const row = JSON.parse(raw);
    if (row.version !== 1 || !operations.has(row.operation) || !outcomes.has(row.outcome) || !finite(row.totalMs)) throw Error('invalid');
    const n = row.counts?.requested;
    const suffix = row.operation === 'scrape_worker' ? ` / requested=${Number.isInteger(n) && n >= 1 && n <= 10 ? n : 'unknown'}` : ` / SDK calls=${row.geminiCalls === 0 ? 0 : row.geminiCalls === 1 ? 1 : 'other'}`;
    const name = row.operation + suffix;
    if (!groups.has(name)) groups.set(name, []);
    groups.get(name).push(row);
  } catch { skipped++; }
}
if (!groups.size) { console.error('No valid Phase 4E measurements found. Check LEADGEN_PERF=1 and log encoding (UTF-8 or UTF-16LE with BOM).'); process.exit(1); }
function stats(values) {
  const sorted = values.filter(finite).sort((a,b)=>a-b);
  if (!sorted.length) return null;
  const n=sorted.length;
  const median=n%2 ? sorted[(n-1)/2] : (sorted[n/2-1]+sorted[n/2])/2;
  return { n, median: +median.toFixed(1), p95: n>=20 ? sorted[Math.ceil(n*.95)-1] : null, max: sorted[n-1] };
}
for (const [name, rows] of groups) {
  const ok=rows.filter(r=>r.outcome==='success');
  console.log(`\n${name}: ${ok.length}/${rows.length} successful, ${rows.filter(r=>r.outcome==='failed'||r.outcome==='ambiguous_start').length} failed, ${rows.filter(r=>r.outcome==='not_completed').length} not completed`);
  const report={ total_ms: stats(ok.map(r=>r.totalMs)) };
  for (const stage of stages) { const s=stats(ok.map(r=>r.stages?.[stage])); if(s) report[stage]=s; }
  if (name.startsWith('scrape_worker')) for (const key of ['reserved','fetched','inserted']) {const s=stats(ok.map(r=>r.counts?.[key]));if(s) report[key+'_count']=s;}
  console.table(report);
}
console.log(`\nIgnored malformed timing records: ${skipped}. Times are milliseconds; counts are leads. p95 omitted for fewer than 20 samples. Only successful operations contribute to latency statistics.`);

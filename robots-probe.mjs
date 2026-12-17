// 후보 기관의 robots.txt를 그대로 받아 저장한다 (기관당 1회 요청, 사이 1.5초)
import { writeFileSync, mkdirSync } from 'node:fs';
const hosts = process.argv.slice(2);
mkdirSync('docs/robots', { recursive: true });
for (const h of hosts) {
  try {
    const r = await fetch(h + '/robots.txt', { headers: { 'user-agent': 'daejeon-notices-student-project/0.1' }, signal: AbortSignal.timeout(15000), redirect: 'follow' });
    const t = await r.text();
    const name = new URL(h).host;
    writeFileSync(`docs/robots/${name}.txt`, `# ${h}/robots.txt  status=${r.status}  final=${r.url}  type=${r.headers.get('content-type')}\n` + t);
    console.log('=====', h, r.status, r.headers.get('content-type'), r.url, '\n' + t.slice(0, 900));
  } catch (e) { console.log('=====', h, 'ERR', e.cause?.code || e.message); }
  await new Promise(r => setTimeout(r, 1500));
}

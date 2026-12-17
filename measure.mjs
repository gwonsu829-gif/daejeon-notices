// 한 번만 돌리는 대조용 도구: 유관기관공고 38건의 본문에서 마감 관련 구절을 뽑아 docs/대조자료.json 에 둔다.
// (목록의 '공고기간 끝'을 접수 마감으로 써도 되는지 사람이 눈으로 대조하기 위한 자료. 요청 사이 2초)
import { readFileSync, writeFileSync } from 'node:fs';
import { detailHints } from './parse.mjs';
const { notices } = JSON.parse(readFileSync('public/notices.json', 'utf8'));
const out = [];
for (const n of notices.filter(n => n.board === '유관기관공고')) {
  const r = await fetch(n.url, { headers: { 'user-agent': 'daejeon-notices-student-project/0.1 (+internship assignment; 1 request per 2s)' }, signal: AbortSignal.timeout(20000) });
  out.push({ id: n.id, title: n.title, org: n.org, postPeriod: n.postPeriod, ...detailHints(await r.text()) });
  await new Promise(r => setTimeout(r, 2000));
}
writeFileSync('docs/대조자료.json', JSON.stringify(out, null, 1));
console.log(out.length);

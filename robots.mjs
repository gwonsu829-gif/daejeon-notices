// robots.txt 글을 읽고 "모든 로봇(User-agent: *)" 규칙에서 이 경로가 허용되는지 알려 준다.
// ponytail: 가장 긴 규칙이 이기는 표준 방식만 구현. 와일드카드(*)·$ 는 앞부분 일치로만 본다.
//           와일드카드를 쓰는 사이트를 추가하게 되면 robots-parser 같은 라이브러리로 바꿀 것.
export function isAllowed(robotsTxt, path) {
  const rules = []; // { allow: boolean, prefix: string }
  let inStar = false, lastWasAgent = false;
  for (const raw of robotsTxt.split(/\r?\n/)) {
    const line = raw.replace(/#.*/, '').trim();
    const m = line.match(/^([A-Za-z-]+)\s*:\s*(.*)$/);
    if (!m) continue;
    const key = m[1].toLowerCase(), val = m[2].trim();
    if (key === 'user-agent') {
      if (!lastWasAgent) inStar = false; // 새 묶음 시작
      if (val === '*') inStar = true;
      lastWasAgent = true;
      continue;
    }
    lastWasAgent = false;
    if (!inStar || (key !== 'allow' && key !== 'disallow')) continue;
    if (val === '') continue; // "Disallow:" 빈 값 = 제한 없음
    rules.push({ allow: key === 'allow', prefix: val.replace(/[*$].*$/, '') });
  }
  let best = { allow: true, prefix: '' };
  for (const r of rules) {
    if (path.startsWith(r.prefix) && r.prefix.length > best.prefix.length) best = r;
  }
  return best.allow;
}

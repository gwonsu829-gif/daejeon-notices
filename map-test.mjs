import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolveSites} from './public/sites.mjs';
import {arrange} from './public/deadline.mjs';
const data=JSON.parse(readFileSync(new URL('./public/notices.json',import.meta.url)));
const now=new Date('2026-12-18T13:59:59+09:00');
const a=arrange(data.notices,now),entries=[...a.open,...a.rolling];
const get=(n=entries,t=+now)=>resolveSites(n,now,t).map(v=>v.key);
test('검증된 입주 공고 기본 시설과 자동 매칭',()=>assert.deepEqual(get().filter(Number.isInteger).sort(),[0,1,2,4,5]));
test('14시가 되는 즉시 종료',()=>assert(!get(entries,+now+1000).includes(5)));
test('주소 근거가 바뀌면 숨김',()=>assert.deepEqual(get(entries.map(n=>({...n,docs:[],geo:[]}))),[4]));
test('마감 또는 취소 표시 우선',()=>assert.deepEqual(get(entries.map(n=>({...n,siteStatus:'모집취소'}))),[]));
test('24시간 지난 수집본은 지도에서 제외',()=>assert.deepEqual(get(entries,+now+86400000),[]));
import {findPoint} from './geocode.mjs';
test('복수 주소 후보와 미등록 주소는 보류',()=>{
 const r=['중앙로 100',12,30];
 assert.equal(findPoint('중구 중앙로 100',[r,r]),undefined);
 assert.equal(findPoint('중구 중앙로 101',[r]),undefined);
 assert.equal(findPoint('중구 중앙로 100',[r]).x,12);
});
test('자동 좌표의 만료 및 위치 충돌 처리',()=>{
 const n={id:'new',bucket:'open',deadline:'2026-12-18',endTime:'14:00',geo:[{key:'geo123123123123',x:12,y:3}]};
 assert.equal(get([n]).length,1);assert.equal(get([n],+now+1000).length,0);assert.equal(get([{...n,locationWarning:'충돌'}]).length,0);
});

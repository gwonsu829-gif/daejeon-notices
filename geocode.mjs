import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {classify} from './public/deadline.mjs';
// Reviewed address anchors, used only when there is no exact local footprint.
const anchors={
 '중구 중앙로 119':[127.42287,36.327946],
 '대덕구 대화로150번길 113':[127.400927,36.370151],
 '서구 정림동로7번길 28-12':[127.367018,36.305873]
};
const compact=s=>s.replace(/\s/g,'');
export function findPoint(address,rows){
 const parts=address.match(/^(동구|대덕구|유성구|서구|중구) (.+)$/);
 if(!parts)return;
 const hits=rows.filter(r=>compact(r[0])===compact(parts[2]));
 if(hits.length===1){
   const [,x,y]=hits[0];
   if(Math.abs(x)<=12500&&Math.abs(y)<=12200)return {x,y,outline:true};
 }else if(!hits.length&&anchors[address]){
   let [a,b]=anchors[address];return {x:Math.round((a-127.4)*89660),y:Math.round((36.38-b)*110975),outline:false};
 }
}
export function matchBuildings(rows,now){
 const db=JSON.parse(gunzipSync(readFileSync(new URL('./daejeon.gz',import.meta.url))));
 const done=new Set();
 for(const n of rows){
  const state=classify(n,now);
  if(n.locationWarning||n.detailError||!['open','rolling'].includes(state.bucket)||n.verifiedOn||n.docs?.some(d=>d.status==='읽기 실패'))continue;
  if(['biz-2026-0165','biz-2026-0117','biz-2026-0119','ks-179966','ks-176566'].includes(n.id))continue;
  const addresses=[...new Set([...(n.addresses||[]),...(n.docs||[]).flatMap(d=>d.addresses||[])])];
  for(const address of addresses){
   const point=findPoint(address,db.rows);if(!point)continue;
   const {x,y}=point;
   const key='geo'+createHash('sha256').update(address).digest('hex').slice(0,12);
   if(!done.has(key)){
    const data=db.shapes.filter(([k,h,p])=>Math.abs(p[0]-x)<650&&Math.abs(p[1]-y)<650);
    if(!data.some(r=>r[0]==='b'))continue;
    const file='public/block'+key+'.json';
    const body=JSON.stringify(data);
    if(!existsSync(file)||readFileSync(file,'utf8')!==body)writeFileSync(file,body);
    done.add(key);
   }
   const label=({'portal-810':'서구 창업허브','portal-852':'D-Station','portal-843':'청년창업임대공장'})[n.id]||(/글로벌R&D/.test(n.title)?'미건테크노월드 '+(address.endsWith('199')?'1차':'2차'):address);
   (n.geo??=[]).push({...point,key,address,name:label,room:'접수 조건은 원문 확인'});
  }
 }
}

import {preview} from './parse.mjs';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {read} from './sources-http.mjs';
import {analyze,scan,locationEvidence} from './attachments.mjs';
import {kstDate} from './public/deadline.mjs';
const channels=JSON.parse(readFileSync(new URL('./channels.json',import.meta.url)));
const text=t=>(t||'').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,' ').replace(/<[^>]*>/g,' ').replace(/&nbsp;|&#160;/gi,' ').replaceAll('&amp;','&').replace(/\s+/g,' ').trim();
const decode=t=>t.replaceAll('&amp;','&');
const origin='https://www.bizinfo.go.kr';
const current=kstDate(new Date());
export const keywords=['입주','보육실','공실','입점','입실','임대공장','창업공간','잔여호실'];
export const candidate=s=>/입주|입점|공실|입실|보육실|임대공장|창업공간|잔여호실|창업지원공간/.test(s)&&/모집|임대공고|입주공고|입주자선정/.test(s.replace(/\s/g,''))&&!/임대주택|입주자대표|입주민|입주작가|분양전환|연구기관 모집|일반형\) 입점자|공동주택|아파트|입주 가점|사업화 지원|입주기업 대상|수강생|채용|논산지소|생활관|가점 지원|설명회|행복주택|입주기업 지원|기숙사/.test(s);
const fileRE=/class="file_name">([^<]+\.(?:hwpx?|pdf))<\/div>(?:(?!class="file_name")[\s\S])*?href="(\/cmm\/fms\/fileDown\.do\?[^"]+)"/gi;
async function details(n,html,biz=false){
 const body=text(biz?html.split('class="view_cont">')[1]?.split('class="attached_file_list')[0]:html.slice(html.indexOf('<body')));
 const hits=scan(body);
 const hit=hits[0];
 n.hints=hits.map(m=>m.quote).slice(0,5);
 if(hit?.end)n.applyPeriod=hit.start+' ~ '+hit.end+(hit.time?' '+hit.time:'');
 if(hit?.rolling)n.hints.push('상시 모집');
 if(new Set(hits.map(m=>m.end||'상시')).size>1)n.conflict=true;
 n.addresses=locationEvidence(body);
 n.preview=preview(body,biz?'':n.title);
 n.docs=[];
 if(n.org==='산업단지관리공단'){
  const at=html.match(/class="if_date">[^\n]*?(\d\d-\d\d-\d\d) /)?.[1];
  if(at)n.postPeriod='20'+at+' ~'
 }
 const ref=html.match(/<a href="(https:\/\/[^"]+)"[^>]*title="출처 바로가기/);
 if(ref&&biz&&!/pdfviewer/.test(ref[1]))n.original=decode(ref[1]);
 const ms=biz?[...html.matchAll(fileRE)]:[...html.matchAll(/<a[^>]*href="([^"]+)"[^>]*>([^<>]{1,150}\.(?:hwpx?|pdf))\s*<\/a>/gi)].map(m=>[null,m[2],m[1]]);
 for(const [,name,path] of ms){
  if(!/공고|모집|안내/.test(name)||/서식|신청서|양식/.test(name))continue;
  try{
   const u=new URL(decode(path),n.url);
   if(u.origin!==new URL(n.url).origin)continue;
   n.docs.push(await analyze(await read(u.href,true),name.trim()));
  }catch{n.docs.push({name,matches:[],status:'읽기 실패'})}
 }
 if(/상시\s*(?:접수|모집)|공실\s*소진|잔여석\s*입주/.test(body)&&!n.hints.includes('상시 모집'))n.hints.push('상시 모집');
 const orgLocation=body.match(/(?:위치|소재지)\s*[:：]\s*([^ㅇ]{1,90})/)?.[1]||'';
 if(/판교|성남시|논산시|세종특별자치시|서울특별시/.test(orgLocation))n.reviewReason='위치가 대전 외 지역으로 적혀 있어 원문 확인 필요';
 return n;
}
export async function portal(report){
 const rows=[],seen=new Set(),log={name:'기업마당',url:origin+'/biz/bizb/selectBIZB200View.do',checked:0,status:'정상'};report.push(log);
 try{
 for(let page=1;page<=5;page++){
 const html=await read(log.url+'?condition=TITLE&keyword='+encodeURIComponent('대전')+'&cpage='+page);
 const hits=[...html.matchAll(/mvnEntrprsRcritPblancId=(MVNP_\d+)/g)];
 if(!hits.length){if(page===1)throw Error('목록 구조 확인');break}
 let old=false;
 for(const [,id] of hits){
 if(seen.has(id))continue;
 seen.add(id);log.checked++;
 const url=origin+'/biz/bizb/selectBIZB200Detail.do?mvnEntrprsRcritPblancId='+id;
 try{
 const h=await read(url),title=text(h.match(/<h2 class="title">([\s\S]*?)<\/h2>/)?.[1]),org=text(h.match(/출처\s*:\s*([^<]+)/)?.[1]);
 const date=h.match(/<li>(20\d\d-\d\d-\d\d)<\/li>/)?.[1];
 if(!title||!date)throw Error('상세 구조');
 if(Date.parse(current)-Date.parse(date)>120*86400000){old=true;break}
 if(!candidate(title))continue;
 rows.push(await details({id:'portal-'+Number(id.slice(5)),title,org,board:log.name,postPeriod:date+' ~',applyPeriod:'',url},h,true));
 }catch{log.status='일부 상세 실패'}
 }
 if(old||hits.length<10)break;
 }
 }catch(e){log.status=e.message}
 log.found=rows.length;return rows;
}
export function boardLinks(html,url){
 const out=new Map();
 if(url.includes('/bbs/'))for(const m of html.matchAll(/<(a|button)\b[^>]*fn_search_detail\('([A-Za-z0-9]+)'\)[^>]*>([\s\S]*?)<\/\1>/gi))out.set(new URL('view.do?nttId='+m[2],url).href,text(m[3]));
 for(const m of html.matchAll(/data-key-no="(\d+)"[^>]*>[\s\S]{0,300}?class="bbs-subject-txt">([^<]+)/g))out.set(new URL('view.do?notAncmtMgtNo='+m[1],url).href,text(m[2]));
 for(const m of html.matchAll(/<a\b([^>]*?)href\s*=\s*["']([^"']*)["']([^>]*)>([\s\S]*?)<\/a>/gi)){
  const title=text(m[4].replace(/<p class="mobile_con"[^>]*>[\s\S]*?<\/p>/gi,'')).replace(/^NO\.\d+\s*/,'').replace(/\s*20\d\d[-.]\d\d[-.]\d\d.*$/,'').trim();
  let path=decode(m[2]);const attrs=m[1]+m[3];
  if(path==='#'){
   const id=attrs.match(/fn_search_(?:view|detail)\('(\d+)'/)?.[1]||html.slice(Math.max(0,m.index-250),m.index).match(/data-key-no="(\d+)"[^<]*>\s*$/)?.[1];
   if(id)path='view.do?notAncmtMgtNo='+id;
  }
  if(/wrtancInfoBtn/.test(attrs)){
   const v=[...attrs.matchAll(/data-id\d="(\d+)"/g)].map(m=>m[1]);
   path='selectWrtancInfo.do?'+new URLSearchParams({panId:v[0],ccrCnntSysDsCd:v[1],uppAisTpCd:v[2],aisTpCd:v[3],mi:1069});
  }
  if(!title||title.length>160||!path||path.startsWith('#')||/javascript:/i.test(path))continue;
  let u;try{u=new URL(path,url)}catch{continue}
  if(u.origin!==new URL(url).origin||!/(view|article|wr_id|postno|md=read|no=|notices\/\d|b_idx|nttId|wrtancInfo|\/\d{3,})/i.test(u.href))continue;
  for(const key of ['article.offset','articleLimit','srSearchVal','srSearchKey','pPageNo','pRowCount'])u.searchParams.delete(key);
  if(!out.has(u.href)||candidate(title))out.set(u.href,title);
 }
 return [...out];
}
export async function boards(report){
 const queue=Object.entries(channels),rows=[];
 await Promise.all(Array.from({length:5},async()=>{
 while(queue.length){
  const [name,url]=queue.shift(),log={name,url,status:'정상',checked:0,found:0};report.push(log);
  try{
   const seen=new Set();
   const periods=new Map();
   const pages=[url];
   if(['서구','유성구','중구'].includes(name))for(const q of ['입주','창업공간','보육실'])pages.push(url+'?searchKeyword='+encodeURIComponent(q));
   if(name==='충남대 미래창업원')pages.push(url+'?mode=list&srSearchKey=subject&srSearchVal='+encodeURIComponent('입주'));
   for(const page of pages){
   const html=await read(page);
   for(const r of html.matchAll(/<tr\b[^>]*>[\s\S]*?<\/tr>/gi)){
    const range=text(r[0]).match(/20\d\d-\d\d-\d\d\s*~\s*20\d\d-\d\d-\d\d/);
    if(range)for(const [a] of boardLinks(r[0],page))periods.set(a,range[0]);
   }
   for(const [href,title] of boardLinks(html,page)){
    const filter={'대전시':/drhGosiView/i,'동구 공지':/newsNotice\/\d+/,'LH 대전 상가':/wrtancInfo\.do/i,'대덕구 공지':/cmmBoardView/i};
    if(filter[name]&&!filter[name].test(href))continue;
    if(seen.has(href))continue;seen.add(href);log.checked++;
    if(!candidate(title)||/20(?:1\d|2[0-5])년/.test(title))continue;
    const id='source-'+createHash('sha256').update(href).digest('hex').slice(0,14);
    try{
     const detail=await read(href);
     const n=await details({id,org:name,board:name,title,url:href,postPeriod:periods.get(href)||'',applyPeriod:''},detail);
     if(!n.docs.some(d=>d.matches.length)&&!n.applyPeriod)n.reviewReason='접수 근거 확인 필요';
     rows.push(n);log.found++;
    }catch{log.status='일부 상세 실패'}
   }
   }
   if(log.checked<=1||['사회적경제혁신타운'].includes(name))log.status='목록 확인 필요';
  }catch(e){log.status=e.cause?.code||e.message}
 }
 }));
 return rows.sort((a,b)=>a.id.localeCompare(b.id));
}

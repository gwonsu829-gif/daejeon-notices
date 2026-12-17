import {arrange, kstDate, parsePeriod,changes} from './deadline.mjs';
const $=s=>document.querySelector(s);
function el(tag,cls,text){
 const n=document.createElement(tag);
 if(cls)n.className=cls;
 if(text!=null)n.textContent=text;
 return n;
}
function link(url,text,cls){
 const n=el('a',cls,text+' ↗');
 if(/^https?:\/\//i.test(url)){n.href=url;n.target='_blank';n.rel='noopener noreferrer';}
 return n;
}
const names={all:'모집 공고',open:'마감순',rolling:'상시 모집',unknown:'확인 필요',upcoming:'접수 예정',closed:'마감',archive:'이전 자료'};
const stamp=t=>new Date(+new Date(t)+32400000).toISOString().slice(0,16).replace('T',' ').replaceAll('-','.');
const pretty=d=>Number(d.slice(5,7))+'월 '+Number(d.slice(8))+'일';
let data,active='all',query='',size=10,lastKey='',lastDay='';
const feed=$('#feed'), warn=el('div','warn'), bar=el('div','bar'), nav=el('nav'), search=el('input');
nav.setAttribute('aria-label','모집 상태');
search.type='search';search.placeholder='기관명, 공간명 검색';search.setAttribute('aria-label',search.placeholder);
const items=el('div'),summary=el('div','summary');
summary.setAttribute('role','status');
const select=el('select','mobileFilter');
select.setAttribute('aria-label','모집 상태');
select.onchange=()=>{active=select.value;size=10;render(true)};
bar.append(nav,search,select);
$('#guide').onclick=()=>$('#manual').showModal();
function badge(n){
 if(n.bucket==='open') return n.dday===0?'오늘 마감':'D−'+n.dday;
 return names[n.bucket];
}
const panel=$('#panel');
panel.onclick=e=>{if(e.target===panel && e.clientX<panel.getBoundingClientRect().left)panel.close()};
panel.onclose=()=>{document.body.classList.remove('reading')};
function remaining(n){
 const minutes=Math.ceil((Date.parse(n.deadline+'T'+n.endTime+':00+09:00')-Date.now())/60000);
 return minutes>0?(minutes>=60?Math.floor(minutes/60)+'시간 ':'')+(minutes%60||minutes<60?minutes%60+'분 ':'')+'남음':'마감';
}
function inspect(n,lines){
 const close=el('button','close','닫기 ×');close.onclick=()=>panel.close();
 const top=el('div','drawerTop');top.append(el('b','','공고 상세'),close);
 const h=el('h2','',n.title);h.id='panelTitle';
 const body=el('div','drawerBody');
 body.append(el('p','org',n.org),h);
 if(n.room)body.append(el('strong','unit',n.room));
 body.append(el('h3','','마감 판정'),el('p','verdict',badge(n)+(n.deadline?'  ·  '+n.deadline+' '+(n.endTime||'시각 확인 필요'):'')),lines.cloneNode(true));
 if(n.preview){body.append(el('h3','','원문 미리보기'),el('div','previewText',n.preview),el('p','hint','원문 일부를 옮겼어요 · 메일·전화·담당자는 가렸어요 · 신청 전에 기관 원문을 확인하세요.'))}
 if(n.docs?.length){
   body.append(el('h3','','첨부 공고문'));
   for(const d of n.docs){
     const doc=el('section','paper');
     doc.append(el('b','',d.name));
     for(const m of d.matches){
       const quote=el('blockquote');
       for(const part of m.quote.split(/(\d{1,2}:\d{2}|\d{1,2}시(?:\s*\d{1,2}분)?)/g)){
         quote.append(n.endTime && part===n.endTime ? el('mark','',part) : part);
       }
       doc.append(quote);
     }
     doc.append(el('small','',d.matches.length?'문서에서 추출한 문구 · '+d.format:d.status+' · 기관 원문에서 확인하세요.'));
     body.append(doc);
   }
   if(n.id==='ks-179966')body.append(link(n.proof||n.url,'기업마당 첨부 원문 확인','proof'));
 }else body.append(el('p','hint','별도로 분석한 첨부파일이 없습니다.'));
 body.append(el('h3','','접수기간 변경 이력'));
 const history=(data.history||[]).filter(h=>h.id===n.id);
 for(const row of history)body.append(el('p','hint',stamp(row.at)+' · '+row.kind),el('p','', (row.from||'미등록')+' → '+(row.to||'기간 미상')));
 if(!history.length)body.append(el('p','hint','기록을 시작한 뒤 확인한 변경이 없습니다.'));
 const bottom=el('div','drawerFoot');
 bottom.append(link(n.url,'기관 공고 열기','out'));
 panel.replaceChildren(top,body,bottom);
 document.body.classList.add('reading');
 panel.showModal();panel.scrollTop=0;close.focus();
}
function card(n){
 const hot=n.bucket==='open'&&n.dday===0;
 const article=el('article',hot?'hot':'');
 const date=el('div','date');
 date.append(el('b','pill',badge(n)));
 if(['open','upcoming','closed','unknown'].includes(n.bucket)&&n.deadline){
   const d=n.bucket==='upcoming'?n.start:n.deadline;
   const t=n.bucket==='upcoming'?n.startTime:n.endTime;
   date.append(el('strong','',hot?t:pretty(d)),el('small','',hot?pretty(d)+' · 한국 시간':(d.slice(0,4)===lastDay.slice(0,4)?'':d.slice(0,4)+'년 · ')+(t||'시각 확인 필요')));
 }else date.append(el('small','',n.bucket==='rolling'?'잔여 공간 문의':n.bucket==='archive'?'지난 게시기간':'원문 대조 필요'));
 const mid=el('div','body');
 const org=el('div','org',n.org||n.board);
 if(n.verifiedOn)org.append(el('b','unit','직접 확인'));
 if(n.room) org.append(el('b','unit',n.room));
 const title=el('h3');
 const open=el('button','subject',n.title);open.setAttribute('aria-haspopup','dialog');title.append(open);
 if(hot){const tick=el('small','countdown',remaining(n));tick.dataset.end=n.deadline+'T'+n.endTime;date.append(tick)}
 const why=el('details'),toggle=el('summary','',n.manual?'직접 대조':n.extracted?'공간별 근거':'빠른 확인');
 why.open=false;
 const lines=el('div','evidence');
 if(n.applyPeriod) lines.append(el('p','',(n.extracted?'본문 모집기간  ':'접수기간  ')+n.applyPeriod));
 if(n.postPeriod) lines.append(el('p','','게시기간  '+n.postPeriod));
 if(n.manual) lines.append(el('p','','기업마당에서 신청 마감 14시를 직접 확인해 보완했어요. 2027년 12월 31일은 입주 종료일입니다.'),link(n.proof,'기업마당 근거 확인','proof'));
 if(n.historical)lines.append(el('p','','보관한 게시판 본문에서 호실과 접수기간을 추출했습니다.'));
 if(n.verifiedOn)lines.append(el('p','','직접 대조일 '+n.verifiedOn+' · 자동 갱신 대상에서 제외'));
 for(const v of n.references||[])lines.append(link(v.url,v.note||v.board+(v.conflict?' · 접수기간 상이, 원문 확인':' · 동일 공고 대조'),'proof'));
 for(const a of n.geo||[])lines.append(el('p','',a.address));
 if(n.locationWarning)lines.append(el('p','',n.locationWarning));
 for(const f of n.flags)lines.append(el('p','',f));
 if(n.alsoPosted) lines.append(el('p','','같은 기관의 제목과 마감이 일치하는 공고 '+n.alsoPosted+'건을 묶었어요.'));
 lines.append(el('small','','출처  ·  '+n.board));
 why.append(toggle,lines);
 mid.append(org,title);
 if(n.verifiedOn)mid.append(el('p','hint manualNote','자동 수집 아님 · '+n.verifiedOn+' 기관 원문을 직접 확인해 넣은 공고(수집이 막힌 기관)'));
 if(n.locationWarning)mid.append(el('p','hint','출처 간 위치 불일치 · 기관 원문 확인'));
 if(n.manual||n.id==='ks-179966'&&n.documentFixed)mid.append(el('p','hint','이메일 접수  ·  서구 거주 청년 대상  ·  세부 자격은 원문 확인'));
 else if(n.bucket==='open'&&!n.endTime)mid.append(el('p','hint','종료 시각은 기관에 확인하세요.'));
 else if(n.bucket==='unknown')mid.append(el('p','hint',n.flags[0]));
 const tools=el('div','tools');
 const detail=el('button','detail',n.preview?'원문 미리보기':n.docs?.length?'첨부 근거 · 상세 보기':'상세 보기');
 detail.setAttribute('aria-haspopup','dialog');
 detail.setAttribute('aria-label',n.title+' '+detail.textContent);
 detail.onclick=open.onclick=()=>inspect(n,lines);
 if(n.docs?.length) lines.append(el('p','briefQuote',n.docs.map(d=>d.matches?.[0]?.quote||d.status).join(' / ')));
 const latest=(data.history||[]).find(h=>h.id===n.id&&+new Date(data.fetchedAt)-Date.parse(h.at)<86400000);
 if(latest&&!n.verifiedOn)org.prepend(el('b','unit',latest.kind));
 tools.append(detail,why);
 for(const v of mapUpdate?.locations(n.id)||[]){
   const focus=el('button','detail',v.key<2?v.name+' 위치':'지도 보기');
   focus.onclick=()=>mapUpdate.focus(v.key);
   tools.append(focus);
 }
 mid.append(tools);
 article.append(date,mid,link(n.url,'원문 보기','out'));
 article.dataset.id=n.id+'-'+(n.room||'');
 return article;
}
let mapUpdate;
if($('#atlas'))import('./city.mjs').then(({createAtlas})=>{
 mapUpdate=createAtlas(n=>card(n).querySelector('.detail').click());
 if(data)render(true);
}).catch(()=>{ $('#atlas').hidden=true });
function render(force=false){
 const now=new Date(),day=kstDate(now),a=arrange(data.notices,now);
 lastDay=day;
 $('#today').textContent=pretty(day)+' ('+'일월화수목금토'[new Date(day).getUTCDay()]+')';
 const age=+now-Date.parse(data.fetchedAt);
 warn.textContent=[age>86400000?'마지막 수집 후 하루가 지났어요. 최신 일정은 원문을 확인하세요.':'',data.notices.some(n=>n.detailError)?'일부 상세 정보를 읽지 못했어요.':''].filter(Boolean).join(' ');
 warn.hidden=!warn.textContent;
 const old=n=>{const d=parsePeriod(n.postPeriod);return !n.docs?.length&&!n.deadline && (d.end||d.start||day)<day};
 a.archive=a.unknown.filter(old);
 a.unknown=a.unknown.filter(n=>!old(n));
 const groups=['open','unknown','rolling','upcoming'];
 mapUpdate?.([...a.open,...a.rolling],data.fetchedAt);
 const k=day+(age>=86400000?'expired':'fresh')+JSON.stringify(Object.keys(names).map(key=>a[key]?.map(n=>[n.id,n.room,n.bucket])));
 if(!force&&lastKey===k){
   for(const tick of items.querySelectorAll('.countdown')){
     const [deadline,endTime]=tick.dataset.end.split('T');
     tick.textContent=remaining({deadline,endTime});
   }
   return;
 }
 if(!force&&panel.open)panel.close();
 lastKey=k;
 const expanded=new Set([...items.querySelectorAll('details[open]')].map(d=>d.closest('article').dataset.id));
 const tabs=['all','open','rolling','unknown',...(a.upcoming.length||active==='upcoming'?['upcoming']:[]), 'closed','archive'];
 const groupCount=groups.reduce((v,t)=>v+a[t].length,0);
 select.replaceChildren(...tabs.map(t=>new Option((t==='all'?'전체':names[t])+' '+(t==='all'?groupCount:a[t].length)+'건',t,false,active===t)));
 const left=nav.scrollLeft;
 nav.replaceChildren(...tabs.map(t=>{
   const b=el('button','',t==='all'?'전체':names[t]);
   b.setAttribute('aria-label',(t==='all'?'전체':names[t])+' '+(t==='all'?groupCount:a[t].length)+'건');
   b.append(el('span','',t==='all'?groupCount:a[t].length));
   b.setAttribute('aria-pressed',String(active===t));
   b.onclick=()=>{active=t;size=10;render(true);const current=nav.querySelector('[aria-pressed=true]');current.focus({preventScroll:true});nav.scrollLeft=current.offsetLeft-14};
   return b;
 }));
 nav.scrollLeft=left;
 const compact=s=>s.replace(/\s/g,'').toLowerCase();
 const matches=n=>compact([n.org,n.title,n.room].join(' ')).includes(compact(query));
 const sections=(active==='all'?groups:[active]).map(t=>[t,a[t].filter(matches)]);
 const count=sections.reduce((v,[,arr])=>v+arr.length,0);
 summary.replaceChildren(el('b','',(active==='all'?'모집 공고':names[active])+' '+count+'건'),el('span','','한국 시간 기준'));
 items.replaceChildren();
 let leftToShow=size;
 for(const [t,rows] of sections){
   if(!rows.length||!leftToShow)continue;
   const caption={open:'접수 마감이 가까운 순',rolling:'상시 모집',unknown:'접수 확인 필요',upcoming:'접수 예정',closed:'최근 마감순',archive:'게시기간 종료 · 접수일 미확인'}[t];
   items.append(el('h2','sectionTitle',caption));
   for(const n of rows.slice(0,leftToShow)){
     const c=card({...n,bucket:t});
     if(expanded.has(c.dataset.id))c.querySelector('details').open=true;
     items.append(c);
     leftToShow--;
   }
 }
 if(!count){
   const reset=el('button','out','전체 모집 공고 보기');
   reset.onclick=()=>{active='all';search.value=query='';size=10;render(true)};
   items.append(el('p','empty',query?'일치하는 공고가 없어요. 다른 검색어나 상태를 선택하세요.':'이 상태의 공고가 없어요.'),reset);
 }
 if(count>size){
   const more=el('button','more','공고 더 보기  +'+Math.min(10,count-size));
   more.onclick=()=>{const i=size;size+=10;render(true);items.querySelectorAll(".subject")[i]?.focus()};
   items.append(more);
 }
}
search.oninput=()=>{query=search.value;size=10;render(true)};
const local=document.documentElement.dataset.local==='yes';
const refresh=$('#refresh'),message=$('#message');
const label=local?'기관 공고 가져오기':'최신 공고 불러오기';
const url='https://gwonsu829-gif.github.io/daejeon-notices/notices.json';
$('#origin').onclick=()=>{
 const box=$('#breakdown');
 box.hidden=!box.hidden;
 $('#origin').setAttribute('aria-expanded',String(!box.hidden));
};
function status(){
 const list=data.notices;
 const counts=[...new Set(list.map(n=>n.board))].map(k=>k+' '+list.filter(n=>n.board===k).length+'건');
 $('#updated').textContent=stamp(data.fetchedAt).slice(5)+' 수집';
 $('#breakdown').replaceChildren(el('b','','분류 전 '+list.length+'건  ·  '+counts.join('  /  ')),el('p','',local?'진흥원 다중 검색과 기업마당, 기관 공개 목록을 대조합니다. 기관 요청은 2초 간격이며, 10분 안에 다시 누르면 직전 수집본을 사용합니다.':'공개 저장소에서 마지막으로 수집한 공고를 가져옵니다. 기관 직접 수집은 로컬 실행판에서 가능합니다.'),link(url,'공개 데이터 확인','proof'));
 const reports=el('div','reports');
 const docs=list.flatMap(n=>n.docs||[]);
 for(const [name,value] of [['중복 병합',(data.source.joins||[]).length+'건'],['K-Startup',data.source.kstartup?data.source.kstartup.kept+'건 선별':'미포함'],['첨부 분석',docs.filter(d=>d.matches.length).length+' / '+docs.length+'건 근거 확인']]){
   const unit=el('div');unit.append(el('small','',name),el('strong','',value));reports.append(unit);
 }
 $('#breakdown').prepend(reports);
 const audit=el('details');
 audit.append(el('summary','','수집처별 상태 · 목록 일부만 확인한 기관 포함'));
 for(const r of data.source.report||[])audit.append(el('p','',r.name+' · '+r.status+' · 목록 '+(r.checked??0)+'개 확인'));
 $('#breakdown').append(audit);
 const history=el('details');
 history.append(el('summary','','수집 변경 이력 · '+(data.history||[]).length+'건'));
 for(const h of data.history||[])history.append(el('p','',stamp(h.at)+' · '+h.kind+' · '+h.title+' · '+(h.from||'미등록')+' → '+(h.to||'기간 미상')));
 if(!data.history?.length)history.append(el('p','','현재까지 기록된 변경이 없습니다.'));
 $('#breakdown').append(history);
 $('#sources').textContent=stamp(data.fetchedAt)+' 수집 · 분류 전 '+list.length+'건 · '+(data.source.kstartup?'K-Startup 포함':'K-Startup 미포함')+' · 호실별 분리 및 중복 정리 후 개수가 달라질 수 있어요. 전체 탭에서는 마감 및 이전 자료를 제외합니다.';
 refresh.querySelector('span').textContent=label;
 refresh.disabled=false;
}
refresh.onclick=async()=>{
 refresh.disabled=true;
 let stopped=false;
 message.classList.add('waiting');
 const timer=local?setInterval(async()=>{
   try{
     const r=await fetch('./progress',{cache:'no-store'});
     if(!r.ok)return;
     const state=await r.json();
     if(state.running&&!stopped)message.textContent=state.stage+' · 완료 전에도 목록을 살펴볼 수 있어요.';
   }catch{}
 },1600):null;
 refresh.setAttribute('aria-busy','true');
 refresh.querySelector('span').textContent='확인 중…';
 message.textContent=local?'기관 게시판을 순서대로 확인합니다. 약 1분간 기존 공고를 계속 볼 수 있어요.':'공개 수집본을 확인하고 있어요.';
 try{
   let cached=false;
   if(local){
     const r=await fetch('./refresh',{method:'POST',headers:{'X-Board':'refresh'},signal:AbortSignal.timeout(495000)});
     const state=await r.json();
     if(!r.ok){message.textContent=state.error||'수집을 완료하지 못했습니다.';return}
     cached=state.cached;
   }
   const response=await fetch(local?'./notices.json':url,{cache:'no-store',signal:AbortSignal.timeout(15000)});
   if(!response.ok)throw Error();
   const fresh=await response.json();
   if(!fresh.source||!fresh.notices?.length||!Number.isFinite(Date.parse(fresh.fetchedAt))||fresh.notices.some(n=>!n.id||!n.title||!n.url))throw Error();
   if(Date.parse(fresh.fetchedAt)<Date.parse(data.fetchedAt)){message.textContent='현재 목록이 공개 수집본보다 최신입니다.';return}
   arrange(fresh.notices);
   const diff=changes(data.notices,fresh.notices);
   const added=diff.filter(row=>row.kind==='신규').length;
   const changed=diff.length-added;
   data=fresh;
   render(true);
   message.textContent=(cached?'최근 수집본 사용':local?'기관 수집 완료':'공개 수집본 확인')+' · 분류 전 '+data.notices.length+'건 · 신규 '+added+'건 · 접수기간 변경 '+changed+'건';
   if(diff.length){
     const panel=el('details','diff');
     panel.open=true;
     panel.append(el('summary','','변경 내역 보기'));
     for(const {kind,notice,from,to} of diff){
       const row=el('div');
       row.append(el('b','pill',kind),link(notice.url,notice.title,'proof'),
         el('div','hint',(kind==='신규'?'':(from||'날짜 미확인')+' → ')+(to||notice.applyPeriod||'날짜 미확인')));
       panel.append(row);
     }
     message.append(panel);
   }
 }catch{message.textContent='새 자료에 연결하지 못해 이전 목록을 유지합니다. 연결 상태를 확인한 뒤 다시 시도하세요.'}
 finally{stopped=true;clearInterval(timer);message.classList.remove('waiting');refresh.removeAttribute('aria-busy');status()}
};
async function start(){
 try{
   const res=await fetch('./notices.json',{cache:'no-cache'});
   if(!res.ok)throw Error();
   data=await res.json();
   status();
   feed.replaceChildren(warn,bar,summary,items);
   render(true);
   function tick(){render();setTimeout(tick,60010-Date.now()%60000)}
   setTimeout(tick,60010-Date.now()%60000);
   document.addEventListener('visibilitychange',()=>{if(!document.hidden)render()});
 }catch{
   const b=el('button','out','다시 불러오기');b.onclick=start;
   feed.replaceChildren(el('p','empty','공고 자료를 읽지 못했어요. 연결을 확인해 주세요.'),b);
 }
}
start();

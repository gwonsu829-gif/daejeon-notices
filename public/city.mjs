import {resolveSites} from './sites.mjs';
const $=id=>document.getElementById(id);
const cache=new Map();
async function tile(id){
 if(!cache.has(id)){
  const r=await fetch('./block'+id+'.json');
  if(!r.ok)throw Error();
  cache.set(id,await r.json());
 }
 return cache.get(id);
}
function inside(x,y,p){
 let yes=false;
 for(let i=2;i<p.length;i+=2){
  const a=p[i-2],b=p[i-1],c=p[i],d=p[i+1];
  if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)yes=!yes;
 }
 return yes;
}
export function createAtlas(read){
 const canvas=document.querySelector('#atlas canvas'),ctx=canvas.getContext('2d');
 if(!ctx)throw Error();
 const reduce=matchMedia('(prefers-reduced-motion: reduce)');
 let sites=[],site,wide=false,angle=-.45,zoom=1,features=[],version=0,frame=0,signature='',drag;
 const relief=new Image();
 function draw(){
  const w=canvas.clientWidth,h=canvas.clientHeight;
  if(!w||!site)return;
  const dpr=Math.min(2,devicePixelRatio||1);
  if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){
   canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
  }
  ctx.setTransform(dpr,0,0,dpr,0,0);
  ctx.fillStyle='#e8e7dc';ctx.fillRect(0,0,w,h);
  if(wide){
   const lo=Math.min(-6545,...sites.map(v=>v.y)),hi=Math.max(5700,...sites.map(v=>v.y));
   const s=Math.min((w-65)/(2*Math.max(6150,...sites.map(v=>Math.abs(v.x)))),(h-140)/(hi-lo)),cx=w*.5,cy=104-lo*s;
   if(relief.naturalWidth)ctx.drawImage(relief,cx-24000*s,cy-13350*s,48000*s,26700*s);
   const used=[];
   const sorted=[...$('pins').children].sort((a,b)=>sites[+a.dataset.i].y-sites[+b.dataset.i].y);
   for(const pin of sorted){
    const v=sites[+pin.dataset.i],x=cx+v.x*s,y=cy+v.y*s;
    const half=pin.offsetWidth/2,tries=[];
    for(let py=82;py<h-42;py+=48){
     for(let px=half+4;px<w-half-2;px+=5){
      if(used.some(([u,v,b])=>Math.abs(u-px)<half+b+5&&Math.abs(v-py)<47))continue;
      if(sites.some(o=>Math.abs(cx+o.x*s-px)<half+6&&Math.abs(cy+o.y*s-py)<23))continue;
      tries.push([px,py,Math.hypot(px-x,py-y)]);
     }
    }
    tries.sort((a,b)=>a[2]-b[2]);
    const [px,py]=tries[0]||[w/2,80+used.length*48];
    used.push([px,py,half]);
    pin.style.left=px+'px';pin.style.top=py+'px';
    ctx.strokeStyle='#143849aa';ctx.lineWidth=1.2;
    ctx.beginPath();ctx.moveTo(px,py);ctx.lineTo(x,y);ctx.stroke();
    ctx.fillStyle=v===site?'#b43917':'#133e56';ctx.strokeStyle='white';ctx.lineWidth=1.5;
    ctx.beginPath();ctx.arc(x,y,4,0,Math.PI*2);ctx.fill();ctx.stroke();
   }
   return;
  }
  const k=Math.min(w/365,h/215)*zoom,co=Math.cos(angle),sn=Math.sin(angle),cy=h*.57;
  const pt=(x,y)=>[w/2+k*((x-site.x)*co-(y-site.y)*sn),cy+.64*k*((x-site.x)*sn+(y-site.y)*co)];
  const path=(p,col,z=0,dx=0,width=0)=>{
   ctx.beginPath();for(let i=0;i<p.length;i+=2)ctx.lineTo(p[i]+dx,p[i+1]-z);
   if(width){ctx.strokeStyle=col;ctx.lineWidth=width;ctx.stroke()}else{ctx.fillStyle=col;ctx.fill()}
  };
  const buildings=[],roads=[],gardens=[];
  let lift=0;
  for(const [kind,height,raw] of features){
   const p=[];let left=Infinity,right=-Infinity,top=Infinity,base=-Infinity;
   for(let i=0;i<raw.length;i+=2){
    const [x,y]=pt(raw[i],raw[i+1]);p.push(x,y);
    left=Math.min(left,x);right=Math.max(right,x);base=Math.max(base,y);top=Math.min(top,y);
   }
   if(left>w+40||right< -40||base< -50||top>h+150*k)continue;
   if(kind==='b'){
    const on=(site.outline||[0,5].includes(site.key))&&inside(site.x,site.y,raw);
    const z=(height|| (on?14:10))*.86*k;
    if(on)lift=z;
    buildings.push({p,z,on,base});
   }else if(kind==='g'){path(p,'#c3d4b5');gardens.push(p)}
   else if(kind==='w'||kind==='l')path(p,'#91c1cf',0,0,kind==='l'?9*k:0);
   else roads.push([p,kind==='a'?14:6]);
  }
  ctx.lineJoin=ctx.lineCap='round';
  for(const [p,r] of roads)path(p,'#d3d3c9',0,0,k*r+2);
  for(const [p,r] of roads)path(p,'#fffef5',0,0,k*r);
  // Tiny model trees are decoration restricted to mapped green polygons.
  for(const p of gardens){
   const trees=new Path2D();
   for(let i=0;i<p.length;i+=2)trees.lineTo(p[i],p[i+1]);
   ctx.save();ctx.clip(trees);
   const radius=Math.min(700,Math.ceil(Math.hypot(w,h)/k));
   for(let x=-radius+radius%22;x<radius;x+=22)for(let y=-radius+radius%22;y<radius;y+=22){
    const [a,b]=pt(site.x+x+Math.sin(x+y)*7,site.y+y+Math.cos(x-y)*7);
    if(a< -10||b< -10||a>w+10||b>h+10)continue;
    if(!ctx.isPointInPath(trees,a*dpr,b*dpr))continue;
    ctx.beginPath();ctx.ellipse(a+4,b+3,8,4,.4,0,Math.PI*2);ctx.fillStyle='#365f563d';ctx.fill();
    ctx.beginPath();ctx.arc(a,b,5,0,Math.PI*2);ctx.fillStyle='#8aaa89';ctx.fill();
    ctx.beginPath();ctx.arc(a-1,b-2,4,0,Math.PI*2);ctx.fillStyle='#afc89b';ctx.fill();
   }
   ctx.restore()
  }
  buildings.sort((a,b)=>a.base-b.base);
  for(const {p,z} of buildings)path(p,'#36464127',-z*.4,z*.56);
  for(const {p,z,on} of buildings){
   for(let i=2;i<p.length;i+=2){
    const x=p[i-2],y=p[i-1],a=p[i],b=p[i+1];
    const light=(x-a)*(y-b)>0;
    path([x,y,a,b,a,b-z,x,y-z],on?(light?'#006b30':'#00a04a'):(light?'#b3b9b3':'#d2d1c6'));
   }
   path(p,on?'#3fd07c':'#fffcf1',z);ctx.strokeStyle=on?'#00843b':'#adafa760';ctx.lineWidth=.8;ctx.stroke();
  }
  const pin=$('pins').firstChild;
  if(pin){pin.style.left=w/2+'px';pin.style.top=cy-lift+'px'}
 }
 function move(turn=0,factor=1,start=false){
  cancelAnimationFrame(frame);
  const from=angle+(start?-.13:0),to=angle+turn,old=zoom*(start?.82:1),end=Math.max(site?.id==='portal-843' ? .36 : .65,Math.min(2.5,zoom*factor)),time=performance.now();
  function step(t){
   const u=reduce.matches?1:1-Math.pow(1-Math.min(1,(t-time)/390),3);
   angle=from+(to-from)*u;zoom=old+(end-old)*u;draw();
   if(u<1)frame=requestAnimationFrame(step);
  }
  frame=requestAnimationFrame(step);
 }

 async function show(i,overview=false){
  const rev=++version;
  if(!reduce.matches&&site&&sites[i]!==site)$('place').animate([{opacity:.45,translate:'0 5px'},{opacity:1,translate:'0 0'}],{duration:240,easing:'ease-out'});
  cancelAnimationFrame(frame);
  wide=overview;site=sites[i];features=[];zoom=1;angle=-.45;
  $('atlas').hidden=false;
  $('controls').hidden=wide;
  $('near').setAttribute('aria-pressed',String(!wide));$('wide').setAttribute('aria-pressed',String(wide));
  $('pins').replaceChildren();
  const add=(tag,s)=>{const n=document.createElement(tag);n.textContent=s;$('place').append(n)};
  $('place').replaceChildren();
  $('read').disabled=!site;
  $('next').disabled=$('prev').disabled=sites.length<2;
  $('pageNum').textContent=sites.length?(i+1)+' / '+sites.length:'0 / 0';
  if(!site){
    $('near').disabled=$('wide').disabled=true;$('controls').hidden=true;canvas.width=1;add('h2','표시할 건물이 없어요');add('p','최근 수집한 자료에서 위치와 모집 기간이 확인된 공고만 표시합니다.');$('scale').textContent='목록에서 원문 확인';return;
  }
  $('near').disabled=$('wide').disabled=false;const n=site.n;
  add('b',n.bucket==='rolling'&&!n.deadline?'상시 모집 · 잔여 공간 문의':(n.dday===0?'오늘 ':n.deadline.slice(5).replace('-','.')+' ')+(n.endTime?n.endTime+' 마감':'마감 · 시각 확인 필요'));
  add('h2',site.name);add('p',(site.dong?site.dong+' · ':'')+site.address);if(n.bucket==='rolling'&&(n.schedule||n.deadline))add('p',n.schedule||'상시 접수 · '+n.applyPeriod);add('p',site.room);
  for(const other of site.related||[]){const b=document.createElement('button');b.textContent='연관 공고 · '+(other.room||other.title);b.onclick=()=>read(other);$('place').append(b)}
  for(const v of wide?sites:[site]){
    const b=document.createElement('button');b.className=wide?'pin cityPin':'pin';b.textContent=wide?(['장영실관','다산관','혁신타운','안녕센터','한남대 HUB','서구 창업센터'][v.key]||v.name.replace('미건테크노월드 ','미건 ').replace('청년창업임대공장','창업공장').slice(0,10)):v.name;b.setAttribute('aria-label',v.name+' '+(wide?'위치 보기':'공고 열기'));
    if(v.dong){const area=document.createElement('small');area.textContent=v.dong;b.prepend(area);b.setAttribute('aria-label',v.dong+' '+b.getAttribute('aria-label'))}
    b.dataset.i=sites.indexOf(v);b.setAttribute('aria-current',String(v===site));
    b.onclick=()=>wide?show(+b.dataset.i):$('read').click();
    $('pins').append(b);
  }
  if(wide){
   $('scale').textContent='대전 주요 지역 · 북쪽 ↑';
   if(!relief.src){relief.onload=draw;relief.onerror=()=>{$('scale').textContent='지형을 불러오지 못했어요'};relief.src='./relief.webp'}
   draw();return;
  }
  $('scale').textContent='건물 불러오는 중…';draw();
  try{
   const data=await tile(site.key);
   if(rev!==version)return;
   features=data;
   if(!site.outline&&site.id==='portal-843')zoom=.45;
   $('scale').textContent=((site.outline||[0,5].includes(site.key))?'건물 윤곽':'주소 위치')+' · 높이 추정';
   move(0,1,true);
  }catch{if(rev===version){$('scale').textContent='건물을 불러오지 못했어요';$('pins').replaceChildren()}}
 }
 $('near').onclick=()=>show(sites.indexOf(site));$('wide').onclick=()=>show(sites.indexOf(site),true);
 $('prev').onclick=()=>show((sites.indexOf(site)+sites.length-1)%sites.length);
 $('next').onclick=()=>show((sites.indexOf(site)+1)%sites.length);
 $('read').onclick=()=>{if(site)read(site.n)};
 $('plus').onclick=()=>move(0,1.35);$('minus').onclick=()=>move(0,1/1.35);$('rotate').onclick=()=>move(Math.PI/4);
 canvas.onpointerdown=e=>{if(wide)return;cancelAnimationFrame(frame);drag={x:e.clientX,a:angle};canvas.setPointerCapture(e.pointerId)};
 canvas.onpointermove=e=>{if(!drag||wide)return;angle=drag.a+(e.clientX-drag.x)/130;cancelAnimationFrame(frame);frame=requestAnimationFrame(draw)};
 canvas.onlostpointercapture=()=>{drag=null};
 new ResizeObserver(draw).observe(canvas);
 const update=(records,stamp)=>{
  const next=resolveSites(records,stamp);
  const key=stamp+JSON.stringify(next.map(v=>v.key));if(signature===key)return;
  signature=key;sites=next;show(Math.max(0,sites.findIndex(s=>s.key===site?.key)),wide);
 };
 update.locations=id=>sites.filter(v=>v.id===id||v.related?.some(n=>n.id===id));
 update.focus=key=>{
  const i=sites.findIndex(v=>v.key===key);
  if(i<0)return;
  show(i);$('near').focus({preventScroll:true});
  $('atlas').scrollIntoView({block:'start',behavior:reduce.matches?'instant':'smooth'});
 };
 return update;
}

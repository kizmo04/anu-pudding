'use strict'
const $=id=>document.getElementById(id)
const url='https://bavxzvhsqbqjhvbjemzv.supabase.co'
const apikey='sb_publishable_GEwZjt-v-OI0azbeWncmjg_HjQamIh0'
const headers={apikey,'Content-Type':'application/json'}
const reasons={legacy_outlier:'이전 버전의 높은 기록 · 입력 자료 없음',no_ticket:'게임 시작을 확인할 수 없음',score:'재계산한 점수와 불일치',jump:'이전 최고 층수보다 크게 상승',accuracy:'높은 연속 횟수 또는 성공률',duration:'경기 시간 부족',cooldown:'아이템 충전 주기 불일치',pattern:'입력 간격 또는 착지 오차 반복',motion:'이동 시간과 위치 불일치',landing:'착지 또는 구출 규칙 불일치',incomplete:'입력 자료 누락',input:'입력 형식 오류',bounds:'입력 범위 오류'}
let token,tab='pending',page=0,revision=0,selected,timer
const encoded=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replaceAll('+','-').replaceAll('/','_').replaceAll('=','')
const note=t=>$('notice').textContent=t
$('login').onclick=async()=>{
 const verifier=encoded(crypto.getRandomValues(new Uint8Array(48)))
 sessionStorage.setItem('anu.pkce',verifier)
 const code_challenge=encoded(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier)))
 location.assign(url+'/auth/v1/authorize?'+new URLSearchParams({provider:'github',redirect_to:location.origin+location.pathname,code_challenge,code_challenge_method:'s256'}))
}
function lock(){
 chartObserver?.disconnect();clearTimeout(timer);token=null;revision++;selected=null
 $('app').hidden=$('logout').hidden=true
 $('gate').hidden=false
 for(const id of ['stats','list','charts','analysis','compare','title','reason','profile','numbers'])$(id).replaceChildren()
}
$('logout').onclick=async()=>{
 const bearer=token
 lock()
 note('로그아웃했어요.')
 try{await fetch(url+'/auth/v1/logout?scope=local',{method:'POST',headers:{...headers,Authorization:'Bearer '+bearer}})}catch{}
}
addEventListener('pagehide',lock)
async function rpc(op,target){
 const r=await fetch(url+'/rest/v1/rpc/anu_admin',{method:'POST',headers:{...headers,Authorization:'Bearer '+token},body:JSON.stringify({op,target,offset_page:page})})
 if(!r.ok){
  if([401,403].includes(r.status)){lock();note('관리자 계정으로 다시 로그인해 주세요.')}
  throw Error()
 }
 return r.json()
}
function el(tag,text){const e=document.createElement(tag);e.textContent=text;return e}
let chartObserver
function summary(r,d,a){
 const box=$('analysis')
 box.className=a.level
 const advice=r.excluded_at?(a.level==='high'?'제외 유지 검토':a.level==='low'?'순위 복구 검토':'복구 전 근거 재확인'):a.advice
 const line=el('div','')
 line.append(el('strong','자동 플레이 의심도 · '+a.label),el('span','추천  '+advice))
 const facts=el('ul','')
 for(const fact of a.facts)facts.append(el('li',fact))
 box.replaceChildren(line,facts)
 if(d.prior)box.append(el('small','이전 보류·제외 기록 '+d.prior+'건 · 연결·입력 누락 제외, 의심도 미반영'))
 const help=el('details','')
 help.append(el('summary','의심도는 어떻게 계산하나요?'),el('p','자석·모래시계를 쓴 층은 제외해요. ① 60층 이상에서 퍼펙트 95% 이상 ② 40층 이상에서 중앙 오차 2 이내가 60% 이상 ③ 반복 입력이나 정밀 착지 패턴 감지 중 두 가지 이상이면 높음이에요. 한 가지이거나 연속 기록·층수 급증으로 보류된 판은 주의예요. 자료가 부족하면 판단을 보류해요. 1~1.5초 비율과 긴 대기 시간은 등급에 영향을 주지 않아요.'))
 box.append(help)
 const peer=d.peers,compare=$('compare')
 compare.replaceChildren()
 if(!peer||peer.players<3||peer.games<5||r.floors<20){
  compare.append(el('small','20층 이상 기록이 충분할 때 퍼펙트 성공률을 비교해요.'));return
 }
 compare.append(el('h3','퍼펙트 성공률'))
 for(const [name,v] of [['이 판',a.rate],['다른 사용자',peer.rate]]){
  const bar=el('meter',''),row=el('div','')
  bar.max=100;bar.value=v;bar.setAttribute('aria-label',name)
  row.append(el('span',name),bar,el('strong',v.toFixed(1)+'%'));compare.append(row)
 }
 compare.append(el('small','다른 사용자 '+peer.players+'명 · 랭킹에 반영된 20층 이상 '+peer.games+'판의 중앙값'))
}
function graphs({points}){
 const box=$('charts')
 box.replaceChildren()
 if(!points.length)return
 const length=points.length
 const cursor=el('input',''),readout=el('output',''),jump=el('div','')
 cursor.type='range';cursor.min=1;cursor.max=length;cursor.value=1
 cursor.setAttribute('aria-label','살펴볼 층')
 const sec=t=>(t/1000).toFixed(2)+'초'
 const worst=points.reduce((a,b)=>Math.abs(a.dx)>=Math.abs(b.dx)?a:b)
 const longest=points.reduce((a,b)=>a.ms>=b.ms?a:b)
 const graphs=[]
 const maxSec=Math.min(10,Math.max(2,Math.ceil(points.map(p=>p.ms).sort((a,b)=>a-b)[Math.floor(length*.9)]/1000)))
 box.append(el('h3','층별 분석'),el('small','그래프를 누르거나 아래 슬라이더로 층을 옮겨 보세요. 주황색 삼각형은 표시 범위를 넘은 값이에요.'))
 function chart(title,description,field,limit,color){
  const c=el('canvas','')
  c.setAttribute('aria-label',title)
  const show=e=>{
   const rect=c.getBoundingClientRect()
   const fraction=(e.clientX-rect.left-48)/(rect.width-56)
   const visible=Math.min(count,length-start)
   cursor.value=start+1+Math.min(visible-1,Math.max(0,Math.floor(fraction*visible)))
   draw()
  }
  c.onpointerdown=show
  c.onpointermove=e=>{if(e.pointerType==='mouse')show(e)}
  graphs.push({c,field,limit,color})
  box.append(el('h4',title),el('small',description),c)
 }
 chart('착지 위치 · 중앙에서 얼마나 벗어났나요?','가운데 선에 가까울수록 정확해요. 구출·중앙 정렬 전의 추정값이에요.','dx',14,'#7b51cf')
 chart('조준 시간 · 얼마나 기다렸다 놓았나요?','막대가 높을수록 오래 기다렸어요. '+maxSec+'초를 넘는 값은 위쪽에 표시해요.','ms',maxSec*1000,'#138579')
 for(const [title,p] of [['최대 오차',worst],['최장 대기',longest]]){
  const b=el('button',title+' · '+p.floor+'층 '+(title==='최대 오차'?Math.abs(p.dx).toFixed(1):sec(p.ms)))
  b.onclick=()=>{cursor.value=p.floor;draw()};jump.append(b)
 }
 box.append(cursor,readout,jump,el('small','전체 아이템 사용 · 자석 '+points.filter(p=>p.mag).length+'회 · 모래시계 '+points.filter(p=>p.slow).length+'회'))
 const count=Math.min(length,128)
 let start=0
 function draw(){
  const index=Number(cursor.value)-1,p=points[index]
  start=Math.floor(index/count)*count
  const size=Math.min(length-start,count)
  readout.textContent=p.floor+'층  ·  '+(p.dx===0?'중앙':(p.dx>0?'오른쪽 ':'왼쪽 ')+Math.abs(p.dx).toFixed(2))+' (기준 ±'+p.width+')  ·  '+sec(p.ms)+(p.hit?'  ·  퍼펙트':'')+(p.mag?'  ·  자석':'')+(p.slow?'  ·  모래시계':'')
  for(const {c,field,limit,color} of graphs){
   const w=c.clientWidth,h=154
   if(!w)continue
   c.width=w*2;c.height=h*2
   const ctx=c.getContext('2d'),signed=field==='dx',base=signed?70:124,scale=signed?54:108
   const step=(w-56)/size,center=i=>48+(i+.5)*step
   ctx.scale(2,2);ctx.font='12px system-ui';ctx.textAlign='right'
   for(const [i,label] of (signed?[[1,'우 14'],[0,'중앙'],[-1,'좌 14']]:[[1,maxSec+'초'],[.5,maxSec/2+'초'],[0,'0초']])){
    const y=base-i*scale
    ctx.fillStyle='#685880';ctx.fillText(label,43,y+4)
    ctx.fillStyle=i?'#e9e3f6':'#a394bb';ctx.fillRect(48,y,w-56,1)
   }
   ctx.fillStyle='#eee7ff';ctx.fillRect(center(index-start)-4,8,8,120)
   for(let i=0;i<size;i++){
    const ratio=points[start+i][field]/limit,x=center(i),width=Math.min(9,Math.max(1,step*.78))
    const dy=-scale*Math.max(-1,Math.min(1,ratio))
    ctx.fillStyle=i===index-start?'#35204f':color
    ctx.fillRect(x-width/2,base,width,dy||-2)
    if(Math.abs(ratio)>1){
     const y=base+dy
     ctx.fillStyle='#dc6718';ctx.beginPath();ctx.moveTo(x,y-8*Math.sign(ratio));ctx.lineTo(x-4,y);ctx.lineTo(x+4,y);ctx.fill()
    }
   }
   ctx.fillStyle='#685880';ctx.textAlign='left';ctx.fillText((start+1)+'층',48,148)
   if(size>1){ctx.textAlign='right';ctx.fillText((start+size)+'층',w-8,148)}
   if(size>4){ctx.textAlign='center';ctx.fillText((start+1+Math.floor(size/2))+'층',center(Math.floor(size/2)),148)}
  }
 }
 cursor.oninput=draw
 chartObserver=new ResizeObserver(draw);chartObserver.observe(graphs[0].c)
 draw()
}
async function openGame(r,button){
 const rev=++revision
 selected=null;$('detail').hidden=true
 for(const b of $('list').children)b.setAttribute('aria-pressed',b===button)
 try{
  const d=await rpc('detail',r.game)
  if(rev!==revision)return
  $('title').textContent=r.nickname+' · '+r.floors+'층'
  $('reason').textContent='보류 사유 · '+(reasons[r.review]||'검토 필요')
  $('numbers').textContent='퍼펙트 '+r.perfect+'회 ('+(r.floors?100*r.perfect/r.floors:0).toFixed(1)+'%) · 최장 연속 '+(r.streak??'–')+'회'
  $('profile').textContent='총 '+d.plays+'판 · 랭킹 최고 '+(d.best??'–')+'층 / '+(d.longest??'–')+'연속 · 서버 경과 '+(r.elapsed_ms==null?'자료 없음':Math.round(r.elapsed_ms/1000)+'초')
  const a=analyze(r,d)
  summary(r,d,a)
  chartObserver?.disconnect()
  $('exclude').hidden=tab==='excluded'
  $('approve').textContent=tab==='excluded'?'순위 복구':'승인'
  selected=r;$('detail').hidden=false;graphs(a);note('')
 }catch{if(rev===revision)note('상세 정보를 불러오지 못했어요. 새로고침해 주세요.')}
}
async function load(){
 const rev=++revision
 selected=null;$('detail').hidden=true;note('불러오는 중…')
 $('list').replaceChildren()
 try{
  const data=await rpc(tab)
  if(rev!==revision)return
  if(!data.rows.length&&page){page--;return load()}
  $('gate').hidden=true;$('app').hidden=$('logout').hidden=false
  $('stats').replaceChildren()
  for(const [name,value] of [['등록 사용자',data.players],['전체 플레이',data.games],['랭킹 최고 층수',data.best],['랭킹 평균 층수',data.average]]){
   const card=el('div',name);card.append(el('b',value??'–'));$('stats').append(card)
  }
  for(const id of ['pending','excluded']){
   $(id).textContent=(id==='pending'?'검토 대기 ':'순위 제외 ')+data[id]
   $(id).setAttribute('aria-pressed',id===tab)
  }
  $('page').textContent=page+1+' / '+Math.max(1,Math.ceil(data[tab]/20))
  $('prev').disabled=!page;$('next').disabled=(page+1)*20>=data[tab]
  for(const r of data.rows){
   const b=el('button',r.nickname+' · '+r.floors+'층')
   b.append(el('small',reasons[r.review]||'검토 필요'),el('small',new Date(r.played_at).toLocaleString('ko-KR')))
   b.onclick=()=>openGame(r,b);$('list').append(b)
  }
  note('')
  if(data.rows.length)$('list').firstChild.click()
  else $('list').append(el('p','해당 기록이 없어요.'))
 }catch{if(rev===revision){lock();note('관리 페이지에 연결할 수 없어요. 다시 로그인해 주세요.')}}
}
for(const id of ['pending','excluded'])$(id).onclick=()=>{tab=id;page=0;load()}
$('refresh').onclick=load
$('prev').onclick=()=>{page--;load()}
$('next').onclick=()=>{page++;load()}
for(const id of ['approve','exclude'])$(id).onclick=async()=>{
 const r=selected
 if(!r||!confirm(r.nickname+'의 '+r.floors+'층 기록을 '+$(id).textContent+' 처리할까요?'))return
 selected=null
 try{await rpc(tab==='excluded'?'restore':id,r.game);if(token)load()}
 catch{if(token)note('처리 결과를 확인할 수 없어요. 새로고침해 주세요.')}
}
async function init(){
 const params=new URLSearchParams(location.search),code=params.get('code')
 history.replaceState(null,'',location.pathname)
 if(!code){if(params.has('error'))note('GitHub 로그인이 취소되었어요.');return}
 const code_verifier=sessionStorage.getItem('anu.pkce')
 sessionStorage.removeItem('anu.pkce')
 try{
  if(!code_verifier)throw Error()
  const res=await fetch(url+'/auth/v1/token?grant_type=pkce',{method:'POST',headers,body:JSON.stringify({auth_code:code,code_verifier})})
  if(!res.ok)throw Error()
  const session=await res.json()
  token=session.access_token
  timer=setTimeout(()=>{lock();note('로그인 시간이 만료되었어요.')},session.expires_in*1000)
  await load()
 }catch{lock();note('로그인에 실패했어요. 같은 탭에서 다시 시도해 주세요.')}
}
init()

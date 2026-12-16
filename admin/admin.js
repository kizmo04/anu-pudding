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
 clearTimeout(timer);token=null;revision++;selected=null
 $('app').hidden=$('logout').hidden=true
 $('gate').hidden=false
 for(const id of ['stats','list','charts','title','reason','profile','numbers'])$(id).replaceChildren()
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
function plot(title,values,color){
 const c=el('canvas',''),ctx=c.getContext('2d'),peak=Math.max(1,...values.map(Math.abs))
 c.width=1100;c.height=212
 const neg=values.some(v=>v<0),zero=neg?106:206
 ctx.strokeStyle='#ddd4f2';ctx.beginPath();ctx.moveTo(0,zero);ctx.lineTo(1100,zero);ctx.stroke()
 ctx.fillStyle=color
 values.forEach((v,i)=>ctx.fillRect(6+i*1088/values.length,zero,Math.min(12,Math.max(1,1088/values.length-1)),-v*(zero-6)/peak||2))
 c.setAttribute('aria-label',title)
 $('charts').append(el('small',title+' · 1~'+values.length+'층 · 최대 절댓값 '+peak.toFixed(1)),c)
}
function graphs({moves,seed}){
 $('charts').replaceChildren()
 if(!Array.isArray(moves)||!moves.length||moves.length>10000||!moves.every(m=>Array.isArray(m)&&m.length===6&&m.every(Number.isFinite)&&m[2]>0)){
  $('charts').append(el('p','이 판은 분석할 수 있는 층별 입력 자료가 없어요.'));return
 }
 // Reconstruct the landing offset before perfect snapping and rescue.
 let prev=0,lean=0
 const errors=moves.map(([,x,scale,mag],n)=>{
  seed=seed*16807%2147483647
  const roll=seed/2147483647,p=n<10?.5:n<20?.6:.7
  const flavor=!n?0:roll<p?5:Math.floor((roll-p)*5/(1-p))
  const dx=mag?0:(x-prev)/scale/(flavor===1?2:1)
  const limit=n?68-Math.min(18,Math.max(0,n-5)*.9):100
  const hit=Math.abs(dx)<(flavor===0?28:14)
  const tilt=!n||hit?lean*.42:lean*.84+dx/limit
  if(Math.abs(dx)>limit||(n>=3&&Math.abs(tilt)>=1.48))lean*=.42
  else{lean=Math.max(-1.45,Math.min(1.45,tilt));if(!hit)prev+=dx*scale}
  return dx
 })
 plot('착지 오차 추정 · 보정 전, 왼쪽 − / 오른쪽 +',errors,'#8050da')
 plot('놓기까지 걸린 시간 (ms)',moves.map(m=>m[0]),'#148d84')
 $('charts').append(el('small','자석 '+moves.filter(m=>m[3]).length+'회 · 모래시계 '+moves.filter(m=>m[4]).length+'회'))
}
async function openGame(r,button){
 const rev=++revision
 selected=null;$('detail').hidden=true
 for(const b of $('list').children)b.setAttribute('aria-pressed',b===button)
 try{
  const d=await rpc('detail',r.game)
  if(rev!==revision)return
  $('title').textContent=r.nickname+' · '+r.floors+'층'
  $('reason').textContent=reasons[r.review]||'검토 필요'
  $('numbers').textContent='퍼펙트 '+r.perfect+'회 ('+(r.floors?100*r.perfect/r.floors:0).toFixed(1)+'%) · 최장 연속 '+(r.streak??'–')+'회'
  $('profile').textContent='총 '+d.plays+'판 · 랭킹 최고 '+(d.best??'–')+'층 / '+(d.longest??'–')+'연속 · 서버 경과 '+(r.elapsed_ms==null?'자료 없음':Math.round(r.elapsed_ms/1000)+'초')
  graphs(d)
  $('exclude').hidden=tab==='excluded'
  $('approve').textContent=tab==='excluded'?'순위 복구':'승인'
  selected=r;$('detail').hidden=false;note('')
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
   b.append(el('small',new Date(r.played_at).toLocaleString('ko-KR')))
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

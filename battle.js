// Only a change signal travels over Realtime. Each browser fetches the authoritative room via RPC.
const battle=(()=>{
 const $=id=>document.getElementById(id)
 const dialog=$('arena'),notice=$('roomStatus'),hint=$('combatNote')
 let state,socket,joined=false,ref=0,offset=0,started=false,selected='',saved=false,epoch=0
 let chain=Promise.resolve(),poll,heartbeat,refresh,signature='',busy=false
 const now=()=>Date.now()+offset
 const mine=()=>state?.players[state.me]
 const running=()=>state?.phase==='play'
 const errors={need_two:'두 명 이상 모여야 시작할 수 있어요.',bad_room:'방 코드가 틀렸거나 방이 만료됐어요.',full_room:'이미 6명이 모였어요.',started:'이미 시작한 대전이에요.',bad_target:'다른 상대를 선택하세요.',immune:'무적 상태인 상대예요.',need_name:'기록장에서 닉네임을 다시 저장해 주세요.',not_member:'방에서 연결이 끊겼어요.'}
 function transmit(event,payload,topic='realtime:anu-'+state?.topic){
  if(socket?.readyState===1)socket.send(JSON.stringify({topic,event,payload,ref:String(++ref)}))
 }
 function listen(){
  const ws=socket=new WebSocket(records.socket)
  joined=false;ref=0
  ws.onopen=()=>{
   if(ws!==socket)return
   transmit('phx_join',{config:{broadcast:{ack:false,self:false},presence:{key:'',enabled:false},postgres_changes:[],private:false}})
  }
  ws.onmessage=e=>{
   if(ws!==socket||typeof e.data!=='string')return
   const msg=JSON.parse(e.data)
   if(msg.event==='phx_reply'&&msg.ref==='1'&&msg.payload.status==='ok'){
    joined=true;transmit('broadcast',{type:'broadcast',event:'changed',payload:{}});request('sync')
   }
   if(msg.event==='broadcast'&&!refresh){
    refresh=setTimeout(()=>{refresh=null;if(state)request('sync')},100)
   }
  }
  ws.onclose=()=>{if(ws===socket){joined=false;socket=null}}
 }
 function disconnect(){
  clearTimeout(refresh);clearInterval(poll);clearInterval(heartbeat)
  refresh=null;joined=false;socket?.close();socket=null
 }
 function watch(){
  listen()
  heartbeat=setInterval(()=>{if(joined)transmit('heartbeat',{},'phoenix')},20000)
  poll=setInterval(()=>{
   if(!state||state.phase==='done')return
   if(!socket)listen()
   request('sync')
  },4500)
 }
 function request(action,params={}){
  const ticket=epoch
  chain=chain.then(async()=>{
   if(ticket!==epoch||(!state&&!['create','join'].includes(action)))return
   const before=state
   try{
    const r=await records.battle(action,{room:before?.code||'',...params})
    if(ticket!==epoch)return
    state=r;offset=r.now-Date.now()
    if(!before)watch()
    if(joined&&(action!=='sync'||before?.phase!==r.phase))transmit('broadcast',{type:'broadcast',event:'changed',payload:{}})
    paint()
   }catch(err){
    const message=errors[err.message]||'연결이 불안정해요. 다시 시도해 주세요.'
    notice.textContent=hint.textContent=message
    if(['bad_room','not_member'].includes(err.message)&&state){reset();open();notice.textContent=message}
   }
  })
  return chain
 }
 function reset(){
  epoch++;disconnect()
  state=null;started=false;saved=false;selected='';signature='';busy=false
  document.body.classList.remove('fighting','invincible')
  $('fight').hidden=true;dialog.close()
  mode='menu';hud()
 }
 function leave(){
  if(busy)return
  const room=state?.code
  if(room&&state.phase!=='done'){
   busy=true
   request('leave').finally(reset)
  }else reset()
 }
 function open(code=''){
  $('entry').hidden=false;$('rules').hidden=false;$('lobby').hidden=true
  $('arenaTitle').textContent='푸딩 배틀'
  $('invite').value=code;notice.textContent=''
  $('exitRoom').textContent='닫기'
  dialog.showModal()
 }
 async function enter(action){
  if(busy)return
  busy=true
  notice.textContent='방에 연결 중…'
  await request(action,{room:$('invite').value.toUpperCase().trim()})
  busy=false
 }
 function roster(){
  return Object.entries(state.players).sort(([,a],[,b])=>Number(a.out)-Number(b.out)||b.score-a.score)
 }
 function paint(){
  const s=state
  if(!mine())return
  if(s.phase==='play'){
   dialog.close()
   document.body.classList.add('fighting');$('fight').hidden=false
   actions.hidden=true
   const rivals=roster().filter(([id])=>id!==s.me)
   if(!rivals.some(([id,v])=>id===selected&&!v.out))selected=rivals.find(([,v])=>!v.out)?.[0]||''
   const sig=JSON.stringify(rivals.map(([id,v])=>[id,v.name,v.score,v.out,v.ward,v.streak>=10,selected]))
   if(sig!==signature){
    signature=sig;$('rivals').replaceChildren()
    for(const [id,v] of rivals){
     const btn=document.createElement('button')
     btn.textContent=(v.streak>=10?'✨':v.ward?'🛡️':'')+v.name.slice(0,6)+' '+(v.out?'탈락':v.score+'층')
     btn.title=v.name;btn.disabled=v.out
     btn.setAttribute('aria-pressed',id===selected)
     btn.onclick=()=>{selected=id;paint()}
     $('rivals').append(btn)
    }
   }
   tick()
   return
  }
  const done=s.phase==='done',rows=roster(),winner=rows[0]?.[1]
  if(done){
   disconnect()
   if(started&&!saved){saved=true;records.finish(stack)}
   mode='menu';hud();actions.hidden=true
   document.body.classList.remove('fighting','invincible')
   $('fight').hidden=true
  }
  if(!dialog.open)dialog.showModal()
  $('entry').hidden=true;$('rules').hidden=done;$('lobby').hidden=false
  $('arenaTitle').textContent=done?'대전 결과':'대기실 · '+rows.length+'/6'
  $('copyRoom').hidden=done
  $('copyRoom').textContent=s.code+'  ·  초대 링크 복사'
  $('members').replaceChildren()
  for(const [id,v] of rows){
   const row=document.createElement('div'),badge=document.createElement('span')
   row.textContent=v.name+(id===s.me?' · 나':'')
   if(id===s.me)row.className='own'
   badge.textContent=done?((v.out?'탈락 · ':v.score===winner.score?'🏆 승리 · ':'')+v.score+'층'):(s.host===id?'방장':'참가')
   row.append(badge);$('members').append(row)
  }
  $('launch').hidden=done||s.host!==s.me
  $('launch').disabled=rows.length<2
  $('exitRoom').textContent=done?'처음으로':'방 나가기'
  notice.textContent=done?'생존자 중 가장 높은 층수가 승리해요.':rows.length<2?'친구에게 방 코드나 링크를 보내세요.':s.host===s.me?'모두 모이면 시작하세요.':'방장이 시작하면 함께 출발해요.'
 }
 function tick(){
  if(!running()||!mine())return
  const s=state,t=now(),me=mine()
  const wait=Math.ceil((s.start-t)/1000)
  if(!started&&wait<=0&&!me.out){
   started=true;beginRound()
  }
  $('clock').textContent=Math.max(0,Math.ceil((s.end-Math.max(t,s.start))/1000))+'초'
  $('myFloor').textContent=me.score+'층'
  const ended=t>=s.end
  const text=ended?'결과 집계 중':wait>0?String(wait):me.out?'탈락 · 관전 중':''
  $('countdown').hidden=!text;$('countdown').textContent=text
  if(ended&&!busy){busy=true;request('sync').finally(()=>{busy=false})}
  const locked=!started||ended||me.out||mode==='over'
  $('castWind').disabled=locked||!selected||me.attack>me.score
  $('castWard').disabled=locked||me.ward||me.defend>me.score
  $('castWind').textContent='🌪️ '+(me.attack>me.score?me.attack+'층 충전':'회오리 [3]')
  $('castWard').textContent='🛡️ '+(me.ward?'방어 중':me.defend>me.score?me.defend+'층 충전':'방어막 [4]')
  hint.textContent=me.wind>t&&me.streak<10?'🌪️ 속도 1.7배 · '+Math.ceil((me.wind-t)/1000)+'초':s.at>t-1800?s.msg:'공격 대상 · '+(s.players[selected]?.name||'없음')
 }
 setInterval(tick,180)
 $('battleBtn').onclick=()=>records.beforeStart(()=>open())
 $('createRoom').onclick=()=>enter('create')
 $('joinForm').onsubmit=e=>{e.preventDefault();enter('join')}
 $('launch').onclick=()=>request('start')
 $('copyRoom').onclick=async()=>{
  try{
   await navigator.clipboard.writeText(location.href.split('#')[0]+'#room='+state.code)
   notice.textContent='초대 링크를 복사했어요!'
  }catch{notice.textContent='방 코드를 공유하세요 · '+state.code}
 }
 $('exitRoom').onclick=leave
 dialog.oncancel=e=>{e.preventDefault();leave()}
 $('quitBattle').onclick=()=>{if(confirm('방을 나가면 탈락해요. 나갈까요?'))leave()}
 $('castWind').onclick=()=>request('wind',{target:selected})
 $('castWard').onclick=()=>request('ward')
 return {
  get open(){return dialog.open},
  get active(){return running()},
  get paused(){return dialog.open||running()&&(!started||mine()?.out||now()>=state.end)},
  get wind(){return running()&&mine()?.wind>now()&&streak<10},
  shortcut(key){if(key==='3')$('castWind').click();if(key==='4')$('castWard').click()},
  land(){if(running())request('score',{score:stack.length,streak})},
  out(){if(!saved){saved=true;records.finish(stack)}request('out')},
  invite(){
   const code=location.hash.match(/^#room=([A-F0-9]{8})$/i)?.[1]
   if(code&&mode==='menu'&&!records.open&&!modal.open&&!dialog.open)records.beforeStart(()=>open(code))
  }
 }
})()

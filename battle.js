// Realtime previews are cosmetic. Only room RPCs determine scores, targets and results.
const battle=(()=>{
 const $=id=>document.getElementById(id)
 const dialog=$('arena'),notice=$('roomStatus'),hint=$('combatNote')
 let state,socket,joined=false,ref=0,offset=0,started=false,selected='',saved=false,epoch=0
 let chain=Promise.resolve(),poll,heartbeat,refresh,signature='',busy=false
 const now=()=>Date.now()+offset
 const mine=()=>state?.players[state.me]
 const running=()=>state?.phase==='play'
 document.addEventListener('visibilitychange',()=>{
  if(!document.hidden&&state&&state.phase!=='done')request(state.phase==='lobby'?'join':'sync')
 })
 const errors={need_two:'두 명 이상 모여야 시작할 수 있어요.',bad_room:'방 코드가 틀렸거나 방이 만료됐어요.',full_room:'이미 6명이 모였어요.',started:'이미 시작한 대전이에요.',bad_target:'다른 상대를 선택하세요.',immune:'무적 상태인 상대예요.',need_name:'기록장에서 닉네임을 다시 저장해 주세요.',not_member:'방에서 연결이 끊겼어요.'}
 // Send only the visible tower and motion parameters, never a screen capture.
 const previews=new Map()
 let lastSent=0,lastPhase='',lastDraw=0
 function receiveBoard(raw){
  if(!running()||!raw||typeof raw.id!=='string'||!Object.hasOwn(state.players,raw.id)||raw.id===state.me)return
  if(!Array.isArray(raw.layers)||raw.layers.length>6||!raw.layers.every(l=>Array.isArray(l)&&Number.isInteger(l[0])&&l[0]>=0&&l[0]<6&&Number.isFinite(l[1])&&Math.abs(l[1])<=230))return
  if(![raw.x,raw.phase,raw.speed,raw.range,raw.target].every(v=>Number.isFinite(v)&&Math.abs(v)<1000)||!Number.isInteger(raw.flavor)||raw.flavor<0||raw.flavor>5)return
  previews.set(raw.id,{...raw,received:performance.now()})
 }
 function previewFrame(ms){
  if(!running()||!started)return
  const crowded=Object.keys(state.players).length>4
  const interval=crowded?1200:550
  if(joined&&!mine().out&&(ms-lastSent>=interval||mode!==lastPhase&&ms-lastSent>=(crowded?470:160))){
   lastSent=ms;lastPhase=mode
   transmit('broadcast',{type:'broadcast',event:'board',payload:{
    id:state.me,layers:stack.slice(-6).map(v=>[v.flavor,Math.round(v.x)]),
    x:piece.x,flavor:piece.flavor,phase:piece.phase%tau,range:min(187,W/2-79),
    speed:piece.speed||0,mode,age,target:piece.target??piece.x
   }})
  }
  if(ms-lastDraw<33)return
  lastDraw=ms
  for(const canvas of $('rivals').querySelectorAll('canvas')){
   const v=state.players[canvas.dataset.player],snap=previews.get(canvas.dataset.player)
   drawBoard(canvas,v,snap,ms)
  }
 }
 function drawBoard(canvas,v,snap,ms){
  const g=canvas.getContext('2d')
  g.setTransform(2,0,0,2,0,0)
  g.clearRect(0,0,130,112)
  const elapsed=snap?Math.max(0,ms-snap.received)/1000:99
  const layers=snap?.layers||[]
  canvas.dataset.layers=String(layers.length)
  function jelly(x,y,flavor,bump=0){
   const palette=flavors[flavor]||['#cefaff','#80dfff','#529bea','#7bcbff']
   g.save();g.translate(65+x*.224,y);g.scale(1+bump,1-bump)
   const color=g.createLinearGradient(0,-11,0,1)
   color.addColorStop(0,palette[1]);color.addColorStop(.45,palette[0]);color.addColorStop(1,palette[2])
   g.fillStyle=color
   g.fill(new Path2D('M-14 -10 Q0 -14 14 -10 L18 -2 C19 3 -19 3 -18 -2Z'))
   g.fillStyle=flavor?palette[3]:'#d97624'
   g.beginPath();g.ellipse(0,-10,14,2.4,0,0,tau);g.fill()
   g.fillStyle='#ffffffcd';g.fillRect(-12,-8,2,5);g.fillRect(-8,-11,6,1.5)
   g.restore()
  }
  g.fillStyle='#fff';g.beginPath();g.ellipse(65,105,37,5,0,0,tau);g.fill()
  g.fillStyle='#d4bcf8';g.beginPath();g.ellipse(65,105,28,3,0,0,tau);g.fill()
  layers.forEach(([f,x],i)=>jelly(x,103-i*10,f,snap.mode==='bounce'&&i===layers.length-1?.18*Math.sin(23*elapsed)*Math.exp(-5*elapsed):0))
  if(v.out||!snap||elapsed>3){
   g.fillStyle='#5c418a';g.font='15px Jua';g.textAlign='center'
   g.fillText(v.out?'탈락':'연결 중…',65,32)
   return
  }
  const moving=snap.mode==='aim'
  const x=moving?snap.range*Math.sin(snap.phase+elapsed*snap.speed):snap.x
  const f=snap.mode==='fall'?min(1,elapsed/.26):0
  if(moving||snap.mode==='fall')jelly(x+(snap.target-x)*f,31+(72-10*layers.length)*f*f,snap.flavor)
  g.translate(65+x*.224,11)
  const sheen=g.createLinearGradient(0,-9,0,9)
  sheen.addColorStop(0,'white');sheen.addColorStop(1,'#af74ff');g.fillStyle=sheen;g.fill(new Path2D('M0 -11 Q3 -3 12 0 Q3 4 0 11 Q-4 4 -12 0 Q-3 -3 0 -11'))
  g.fillStyle='#ff8da8';g.fillRect(-6,1,2,1.6);g.fillRect(4,1,2,1.6)
  g.fillStyle='#422777';g.fillRect(-3,-1,1.5,3);g.fillRect(2,-1,1.5,3)
 }
 function transmit(event,payload,topic='realtime:anu-'+state?.topic){
  if(socket?.readyState===1)socket.send(JSON.stringify({topic,event,payload,ref:String(++ref)}))
 }
 function listen(){
  let ws
  try{ws=socket=new WebSocket(records.socket)}catch{return}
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
   if(msg.event==='broadcast'&&msg.payload?.event==='board'){
    receiveBoard(msg.payload.payload)
    return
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
  },2500)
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
  epoch++;disconnect();previews.clear();lastSent=0;lastPhase=''
  $('rivals').replaceChildren()
  if(location.hash.startsWith('#room='))history.replaceState(null,'',location.pathname+location.search)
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
   const rivals=Object.entries(s.players).filter(([id])=>id!==s.me)
   if(!rivals.some(([id,v])=>id===selected&&!v.out))selected=rivals.find(([,v])=>!v.out)?.[0]||''
   const sig=JSON.stringify(rivals.map(([id,v])=>[id,v.name,v.score,v.out,v.ward,v.streak>=10,selected]))
   if(sig!==signature){
    signature=sig;$('rivals').replaceChildren()
    for(const [id,v] of rivals){
     const btn=document.createElement('button')
     const mini=document.createElement('canvas'),caption=document.createElement('span')
     mini.width=260;mini.height=224;mini.dataset.player=id
     mini.setAttribute('aria-hidden','true')
     btn.append(mini,caption)
     caption.textContent=(v.streak>=10?'✨':v.ward?'🛡️':'')+v.name.slice(0,6)+' '+(v.out?'탈락':v.score+'층')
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
  $('launch').textContent=rows.length<2?'친구 기다리는 중':'대전 시작 · '+rows.length+'명'
  $('exitRoom').textContent=done?'처음으로':'방 나가기'
  notice.textContent=done?'생존자 중 가장 높은 층수가 승리해요.':rows.length<2?'2명부터 시작할 수 있어요. 위 코드를 눌러 초대하세요.':s.host===s.me?'모두 모이면 시작하세요.':'참가 완료! 방장이 시작하면 자동으로 출발해요.'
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
   const base=location.protocol==='file:'?'https://kizmo04.github.io/anu-pudding/':location.href.split('#')[0]
   await navigator.clipboard.writeText(base+'#room='+state.code)
   notice.textContent='초대 링크를 복사했어요!'
  }catch{notice.textContent='방 코드를 공유하세요 · '+state.code}
 }
 $('exitRoom').onclick=leave
 dialog.oncancel=e=>{e.preventDefault();leave()}
 $('quitBattle').onclick=()=>{if(confirm('방을 나가면 탈락해요. 나갈까요?'))leave()}
 $('castWind').onclick=()=>request('wind',{target:selected})
 $('castWard').onclick=()=>request('ward')
 return {
  previewFrame,
  get open(){return dialog.open},
  get active(){return running()},
  get paused(){return dialog.open||running()&&(!started||mine()?.out||now()>=state.end)},
  get wind(){return running()&&mine()?.wind>now()&&streak<10},
  shortcut(key){if(key==='3')$('castWind').click();if(key==='4')$('castWard').click()},
  land(){if(running())request('score',{score:stack.length,streak})},
  out(){if(!saved){saved=true;records.finish(stack)}request('out')},
  invite(){
   const code=location.hash.match(/^#room=([A-F0-9]{8})$/i)?.[1]
   if(code&&mode==='menu'&&!records.open&&!modal.open&&!dialog.open)records.beforeStart(()=>{
    open(code.toUpperCase())
    enter('join')
   })
  }
 }
})()

const $=q=>document.querySelector(q), canvas=$('canvas'), c=canvas.getContext('2d')
const sky=document.createElement('canvas'), bg=sky.getContext('2d')
const {sin,cos,PI,abs,exp,min,max}=Math, tau=PI*2
let W,H,S
function gradient(g,colors){
 colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color))
 return g
}
const vertical=(y,h,...colors)=>gradient(c.createLinearGradient(0,y,0,y+h),colors)
const glow=(x,y,r,...colors)=>gradient(c.createRadialGradient(x,y,0,x,y,r),colors)
function shape(d,color,stroke,width){
 const p=new Path2D(d)
 if(color){c.fillStyle=color;c.fill(p)}
 if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke(p)}
}
function oval(x,y,w,h,color,angle=0){
 c.beginPath();c.ellipse(x,y,w,h,angle,0,tau);c.fillStyle=color;c.fill()
}
function local(x,y,f){c.save();c.translate(x,y);f();c.restore()}
function resize(){
 S=min(innerHeight/800,innerWidth/390)
 W=innerWidth/S;H=innerHeight/S
 const ratio=min(devicePixelRatio,2)
 canvas.width=sky.width=innerWidth*ratio;canvas.height=sky.height=innerHeight*ratio
 bg.setTransform(S*ratio,0,0,S*ratio,innerWidth*ratio/2,0)
 let seed=36
 const rand=()=>((seed=seed*16807%2147483647)/2147483647)
 for(let i=0;i<W*H/5200;i++){
  bg.beginPath();bg.arc((rand()-.5)*W,rand()*H,rand()*2.5+.6,0,tau)
  bg.fillStyle='#fff9';bg.fill()
 }
 function cloud(x,y,r,alpha){
  bg.save();bg.translate(x,y);bg.scale(r,r);bg.globalAlpha=alpha
  bg.beginPath();bg.moveTo(-165,24)
  bg.bezierCurveTo(-160,-5,-129,-23,-98,-20)
  bg.bezierCurveTo(-91,-57,-59,-73,-28,-61)
  bg.bezierCurveTo(10,-145,103,-106,99,-36)
  bg.bezierCurveTo(141,-38,163,-12,166,23)
  bg.quadraticCurveTo(0,48,-165,24)
  bg.fillStyle=gradient(bg.createLinearGradient(0,-97,0,37),['#fff','#fff7fa','#fff5f500']);bg.fill();bg.restore()
 }
 for(let side of [-1,1]){
  cloud(side*W*.43,H*(side<0?.39:.28),min(1.6,W/770),.58)
  cloud(side*W*.29,H*(side<0?.22:.48),min(.65,W/1100),.52)
 }
 for(let i=0;i<3;i++){
  for(let x=-W/2-80;x<W/2+150;x+=155){
   const y=H*(.83+i*.14)-min(abs(x)*.36,H*.24)+rand()*44
   cloud(x,y,1+rand()*.8,.65+i*.15)
  }
 }
}
onresize=resize;resize()
function sparkle(x,y,r,gold=false){
 local(x,y,()=>{
  c.scale(r,r)
  shape('M0 -1 Q.14 -.14 .84 0 Q.14 .14 0 1 Q-.14 .14 -.84 0 Q-.14 -.14 0 -1',gold?'#ffdf78':'white')
 })
}
function star(x,y,r,angle){
 if(studio)return studio.star(x,y,r,angle)
 local(x,y,()=>{
  c.rotate(angle);c.scale(r,r)
  let d=''
  for(let i=0;i<10;i++){
   const pt=j=>{let a=PI*j/5,k=j%2?.61:1.18;return [k*sin(a),-k*cos(a)]}
   const [x,y]=pt(i),[a,b]=pt(i-1),[u,v]=pt(i+1)
   d+=(i?'L':'M')+[(x+a)/2,(y+b)/2]+'Q'+[x,y]+' '+[(x+u)/2,(y+v)/2]
  }
  shape(d+'Z',vertical(-1,2,'#fffac1','#ffde63','#ffae41'),'#fffcdf',.07)
  oval(-.26,-.28,.22,.09,'#fffde1',-.55)
 })
}
function anu(x,y,size,mood,tilt){
 if(studio)return studio.anu(x,y,size,mood,tilt)
 local(x,y,()=>{
  c.rotate(tilt);c.scale(size/100,size/100)
  const d='M-15 -83 Q0 -111 15 -83 C39 -42 42 -39 84 -16 Q114 0 84 16 C42 37 38 42 16 83 Q0 111 -16 83 C-39 42 -42 37 -84 16 Q-114 0 -84 -16 C-42 -39 -39 -42 -15 -83Z'
  c.shadowColor='#8648de55';c.shadowBlur=15*S;c.shadowOffsetY=7*S
  shape(d,vertical(-96,194,'#fffaff','#f4ebff','#e5d3ff','#c09aff','#9b72f6'),'#fffaff',3)
  c.shadowColor='transparent'
  c.save();c.clip(new Path2D(d))
  c.shadowColor='#9652fb88';c.shadowBlur=14*S;c.shadowOffsetY=-4*S
  shape(d,null,'#fffaffbb',5);c.shadowColor='transparent'
  oval(-22,-26,87,87,glow(-22,-26,87,'#ffffff99','#ffffff00'))
  c.restore()
  oval(-10,-68,6,13,'#ffffffb8',.54)
  for(let s of [-1,1]){
   oval(38*s,8,21,15,glow(38*s,8,19,'#ff85b8','#ff9ec588','#ff92c000'))
   local(s*24,-5,()=>{
    if(mood==='happy')shape('M-6 1 Q0 -12 6 1',null,'#35275a',4)
    else if(time%4.3<.12 && mood==='idle')oval(0,0,6,1.6,'#332550')
    else{
     oval(0,0,5.8,10,vertical(-10,20,'#5d5085','#201839'))
     oval(-1.6,-5,1.7,2.6,'#fff')
     if(mood==='sad')oval(0,13,3,5,'#7ad6ff')
    }
   })
  }
  shape(mood==='sad'?'M-7 11Q0 4 7 11':'M-8 6Q0 15 8 6',null,'#31234e',3.6)
 })
}
const flavors=[
 ['#fff7ae','#ffda69','#ffae38','#ffb147','#d85d14','#ac4216'],
 ['#ffe0ee','#ffaccb','#ff77a9','#ff95b4','#f34879','#dc3266'],
 ['#dcfff1','#97eed4','#62c7b4','#9eefd6','#40c19d','#2aa68f'],
 ['#f7e5ff','#d1aeff','#a37bed','#c195ff','#8951de','#6832b5'],
 ['#ffe1b4','#e7aa83','#c87e5b','#bd7552','#874325','#642a22']
]
// Draw the base, custard and sauce separately so the top can lag behind the base.
function pudding(x,y,w,h,index,squash=0,shift=0,ripple=0,covered=false){
 if(studio)return studio.pudding(x,y,w,h,index,squash,shift,ripple,covered)
 local(x,y,()=>{
  c.scale(w/200,h/80)
  c.transform(1+squash*.48,0,-shift/80,1-squash,0,0)
  let [light,mid,dark,top,syrup,edge]=flavors[index]||flavors[0]
  // The middle bulges out on compression, then catches up with the rim.
  const bulge=39*squash, wave=ripple*7
  const body=`M-79 -78 Q-77 -89 0 -89 Q77 -89 79 -78
   Q${89+bulge-wave} -48 99 -14 C110 20 -110 20 -99 -14
   Q${-89-bulge-wave} -48 -79 -78Z`
  if(index!==0){
   const tint=['','#ff397e','#00cbb1','#a752ef','#ff881a','#92ceff'][index]
   const wobble=18*ripple+shift*.55
   shape(body,vertical(-89,103,tint+'88',tint+'ce',tint+'aa',tint+'75'),'#ffffffaa',1.4)
   c.save();c.clip(new Path2D(body))
   oval(0,-76,78,14,'#ffffff55',ripple*.08)
   oval(-39+wobble,-78,23,3,'#ffffffcf',-.08)
   oval(-59+wobble,-37+10*squash,5,18,'#ffffffac',.26+ripple*.22)
   oval(68-wobble,-29,3,12,'#ffffff88',-.22)
   shape(`M-88 -12 Q-25 ${-27+wobble} 10 -11 T86 -13`,null,'#ffffff60',3)
   for(let i=0;i<7;i++)oval(66*sin(i*4)+shift*.4,-14-(i*19)%49,1+i%2,1+i%2,'#ffffff99')
   c.restore()
   return
  }
  shape(body,vertical(-73,88,mid,light,mid,dark))
  c.save();c.clip(new Path2D(body))
  c.fillStyle=gradient(c.createLinearGradient(-100,0,100,0),[dark,light+'cc','#ffffff11','#ffffff00',dark+'66',mid])
  c.fillRect(-102,-90,204,110)
  oval(-67,-30,6,18,'#ffffffa6',.29);oval(-74,-9,4,4,'#ffffffaa')
  oval(76,-24,4,12,'#ffffff70',-.26)
  c.restore()
  local(0,-78,()=>{
   c.rotate(ripple*.066)
   c.transform(1,0,ripple*.14,1+squash*.28,0,0)
   const drip=`M-80 0 C-80 -23 80 -23 80 0 L84 13 Q85 20 76 20 Q69 20 69 29 C69 ${42+wave} 53 ${42+wave} 53 30 Q53 22 44 24 Q31 27 17 26 C10 26 14 36 4 36 C-6 36 -2 26 -11 26 L-35 24 C-46 22 -40 45 -53 43 C-66 ${41-wave} -54 22 -67 20 Q-90 18 -80 0Z`
   shape(drip,vertical(0,44,syrup,edge,syrup))
   oval(0,0,80,17,vertical(-17,34,top,syrup,top))
   oval(0,0,76,14,vertical(-14,28,syrup,top))
   oval(-48,-3,19,3,'#fff9d7cd',-.13);oval(-21,-6,5,2,'#fffbdbcc')
   oval(-53,29,2.6,6,'#ffffff80',.1)
   oval(60,27,2,4,'#ffffff77')
  })
 })
}
function plate(y){
 if(studio){
  local(0,y+32,()=>{c.scale(1,.21);oval(0,0,168,168,glow(0,0,168,'#8857b988','#936aca00'))})
  return studio.plate(y,mode==='menu'||stack.length>0)
 }
 local(0,y,()=>{
  oval(0,25,160,34,glow(0,25,160,'#9b6ad85c','#ac81db00'))
  shape('M-148 0 C-140 65 140 65 148 0',vertical(0,48,'#fff','#cfb8fa','#a484de'))
  oval(0,0,148,36,vertical(-36,72,'#fff','#fff4fb','#fff'))
  oval(0,1,125,26,vertical(-25,52,'#bfa4f1','#eee3ff','#fff'))
  oval(0,2,112,21,'#996aaf44')
 })
}
const studio=makeStudio()
let streak=0,longest=0,lean=0
let shield=false
let time=1,mode='menu',stack=[],piece,age=0,combo=0,best=0,muted=false,audio
const modal=$('dialog'),actions=$('#actions'),info=$('#info')
try{best=Number(localStorage.anuBest)||0;muted=localStorage.anuMuted==='true'}catch{}
const powers=[
 ['🍮 커스터드','퍼펙트 범위 2배','#a35606'],
 ['🍓 딸기','떨어질 때 중심 쪽으로 이동','#cc2861'],
 ['🌿 민트','중심 근처에서 속도 절반','#007967'],
 ['🍇 포도','퍼펙트 성공 시 콤보 +2','#7437c4'],
 ['🍊 오렌지','가장자리에서도 튕겨 착지','#bd4900'],
 ['🫧 소다','일반 푸딩 · 능력 없음','#295f9e']
]
const items={
 slow:{name:'⏳ 모래시계',effect:'속도 절반',interval:7,key:'1'},
 magnet:{name:'🧲 자석',effect:'자동 퍼펙트',interval:10,key:'2'}
}
let nextCharge={}
const center=()=>stack.at(-1)?.x??0
function updateTray(){
 const n=stack.length
 $('#tray').hidden=mode==='menu'
 if(mode==='menu')return
 for(const [id,item] of Object.entries(items)){
  const button=$('#'+id),wait=nextCharge[id]-n,active=mode!=='bounce'&&piece[id]
  button.disabled=mode!=='aim'||wait>0||active
  button.className=active?'active':wait>0?'empty':''
  const desc=active?'발동 중':wait>0?nextCharge[id]+'층에 충전':item.effect
  button.innerHTML='<div>'+item.name+' <kbd>'+item.key+'</kbd></div><span>'+desc+'</span>'
  button.title=item.effect+' ('+item.key+')'
 }
 $('#guard').className=shield?'active':''
 $('#guard').innerHTML='⭐ 수호별<span>'+(shield?'자동 구출 1회':'콤보 '+combo%3+' / 3')+'</span>'
}
function useItem(id){
 if(records.open||modal.open||mode!=='aim'||stack.length<nextCharge[id]||piece[id])return
 piece[id]=true
 nextCharge[id]=stack.length+items[id].interval
 pop(480,1100,.2)
 if(id==='magnet')drop()
 else updateTray()
}
for(const id of Object.keys(items))$('#'+id).onclick=()=>useItem(id)
$('#guide').onclick=panel
const guideTabs=[...document.querySelectorAll('#topics button')]
const guidePages=[...document.querySelectorAll('#pages article')]
const photos=['guide/custard.jpg?v=5', 'guide/berry.jpg?v=5', 'guide/mint.jpg?v=5', 'guide/grape.jpg?v=5', 'guide/orange.jpg?v=5','guide/soda.jpg?v=5']
const tips=['노란 원이 뜨는 범위가 두 배예요.','떨어지는 동안 중앙과의 거리가 절반으로 줄어요.','중앙 근처에서는 절반 속도로 움직여요.','퍼펙트 한 번에 콤보 2점을 얻어요.','가장자리를 살짝 벗어나도 안쪽으로 튕겨요.','특수능력이 없어요. 점선을 보고 중앙을 노리세요.']
$('#flavorList').innerHTML=powers.map(([name,,color],i)=>
 '<div class="flavor"><img alt="'+name+'" src="'+photos[i]+'"><div><strong style="color:'+color+'">'+name+'</strong>'+tips[i]+'</div></div>'
).join('')
function showTopic(index){
 guideTabs.forEach((button,i)=>{
  button.setAttribute('aria-pressed',String(i===index))
  guidePages[i].hidden=i!==index
 })
 $('#pages').scrollTop=0
}
guideTabs.forEach((button,i)=>button.onclick=()=>showTopic(i))
function hud(){
 updateTray()
 $('#best b').textContent=best+'층'
 $('#sound').setAttribute('aria-label',muted?'소리 켜기':'소리 끄기')
 $('#waves').setAttribute('d',muted?'M17 9L23 15M17 15L23 9':'M16 8Q20 12 16 16M19 5Q26 12 19 19')
 info.textContent=mode==='menu'?'?':'Ⅱ'
 info.setAttribute('aria-label',mode==='menu'?'게임 방법':'일시 정지')
 actions.hidden=mode!=='menu'
}
function pop(hz,end,duration=.15,delay=0){
 if(muted||!window.AudioContext)return
 audio??=new AudioContext()
 const osc=audio.createOscillator(),vol=audio.createGain(),t=audio.currentTime+delay
 osc.frequency.setValueAtTime(hz,t);osc.frequency.exponentialRampToValueAtTime(end,t+duration)
 vol.gain.setValueAtTime(.1,t);vol.gain.exponentialRampToValueAtTime(.001,t+duration)
 osc.connect(vol).connect(audio.destination);osc.start(t);osc.stop(t+duration)
}
function panel(){
 const help=mode==='menu',over=mode==='over'
 $('#roundState').hidden=$('#resultsRecords').hidden=!over
 $('h2').textContent=help?'게임 가이드':over?stack.length+'층 성공!':'잠깐 쉬어가기'
 $('p').hidden=!over
 if(over)$('p').innerHTML=(piece.collapse?'탑이 한쪽으로 기울어 무너졌어요.<br>':'')+'최고 기록 '+best+'층 · 최장 연속 퍼펙트 '+longest+'회'
 $('#help').hidden=over
 if(!over)showTopic(0)
 $('#resume').textContent=help?'닫기':over?'다시 도전':'계속하기'
 $('#home').hidden=help;modal.showModal();modal.scrollTop=0
}
function start(){
 records.beforeStart(beginRound)
}
let flavorSeed,nextGust
function beginRound(){
 flavorSeed=crypto.getRandomValues(new Uint32Array(1))[0]%2147483646+1
 records.begin(flavorSeed)
 nextGust=6+Math.floor(Math.random()*4)
 stack=[];combo=0;shield=false;lean=streak=longest=0;document.body.classList.remove('invincible');nextCharge={slow:0,magnet:0};mode='aim';age=0;spawn();hud();pop(400,880)
}
// First drop is forgiving. From floor 2 onwards the five special flavors share the remaining odds.
function drawFlavor(floor,roll=Math.random()){
 if(floor===1)return 0
 const plainChance=floor<=10?.5:floor<=20?.6:.7
 return roll<plainChance?5:Math.floor((roll-plainChance)*5/(1-plainChance))
}
function spawn(){
 const side=stack.length%2?1:-1
 const floor=stack.length+1,gust=!battle.active&&floor===nextGust
 if(gust)nextGust+=5+Math.floor(Math.random()*5)
 flavorSeed=flavorSeed*16807%2147483647
 piece={x:side*travel(),y:aimHeight(),phase:side*PI/2,flavor:drawFlavor(floor,flavorSeed/2147483647),
  gust,windSpeed:1.28+Math.random()*.32,offset:Math.random()*tau,
  variation:battle.active?0:min(.19,max(0,floor-3)*.009),frequency:2+Math.random()*2}
}
$('#start').onclick=start
$('#sound').onclick=()=>{muted=!muted;try{localStorage.anuMuted=muted}catch{}hud();pop(570,900)}
info.onclick=panel
$('#resume').onclick=()=>{modal.close();if(mode==='over')start()}
$('#home').onclick=()=>{modal.close();mode='menu';hud()}
modal.oncancel=e=>{if(mode==='over')e.preventDefault()}
document.onvisibilitychange=()=>{if(document.hidden&&!battle.active&&!battle.open&&!records.open&&!modal.open&&mode!=='menu')panel()}
function drop(){
 if(battle.paused||mode!=='aim'||modal.open||records.open)return
 piece.aimMs=Math.round(age*1000);piece.release=piece.x;piece.travel=max(abs(piece.x),travel())
 mode='fall';age=0;piece.from=piece.y;piece.fromX=piece.x
 piece.target=piece.magnet?center():piece.flavor===1?(piece.x+center())/2:piece.x
 updateTray();pop(540,180,.23)
}
canvas.onpointerdown=e=>{if(e.isPrimary&&e.button===0)drop()}
onkeydown=e=>{
 if(battle.open||battle.paused||records.open||modal.open||e.repeat||e.ctrlKey||e.metaKey||e.altKey)return
 if(battle.active){
  if(e.key==='Escape')return
  battle.shortcut(e.code.startsWith('Numpad')?e.code.slice(-1):e.key)
 }
 const shortcut=Object.entries(items).find(([,item])=>item.key===e.key||e.code==='Numpad'+item.key)
 if(shortcut&&mode==='aim'){e.preventDefault();useItem(shortcut[0]);return}
 if(e.code==='Space'){
  e.preventDefault()
  if(mode==='menu')start();else drop()
 }else if(e.key==='Escape'&&mode!=='menu'){e.preventDefault();panel()}
}
function label(str,x,y,size,color,outline=0){
 c.font=size+'px Jua,sans-serif';c.textAlign='center';c.textBaseline='middle'
 if(outline){c.lineWidth=outline;c.strokeStyle='white';c.strokeText(str,x,y)}
 c.fillStyle=color;c.fillText(str,x,y)
}
function menu(){
 local(0,H*.182,()=>{
  const k=min(1,W/435);c.scale(k,k)
  c.rotate(-.045)
  c.shadowColor='#9263be66';c.shadowBlur=0;c.shadowOffsetY=6*S
  label('아누의',0,-51,42,'#8455d2',11)
  label('푸딩',-90,22,88,'#c86121',18)
  label('쌓기',90,22,88,'#6639ae',18)
  c.shadowColor='transparent'
  label('푸딩',-90,27,88,'#c86121')
  label('푸딩',-90,21,88,vertical(-22,82,'#ffca41','#ff8a19'))
  label('쌓기',90,27,88,'#6639ae')
  label('쌓기',90,21,88,vertical(-22,84,'#ac7aff','#8649ed'))
  for(const s of [-1,1]){
   local(81*s,-55,()=>{c.scale(s,1);shape('M0 -4L15 -14 M4 6L22 5',null,'#fff',5)})
  }
 })
 const b=H*.701,scale=min(1.14,H/875,W/365)
 local(0,b,()=>{
  c.scale(scale,scale);plate(0)
  for(let i=0;i<3;i++){
   const t=time*3-i*.6
   pudding([0,-5,4][i],-i*65,228-i*21,67,[2,1,0][i],.027*sin(t),3*sin(t),.25*cos(t),i<2)
  }
  anu(2,-284+sin(time*2.6)*4,80,'idle',-.13+.075*sin(time*2))
  for(let s of [-1,1]){
   star(141*s,-193-52*s+sin(time*2+s)*7,s<0?23:30,.3*s+.15*sin(time))
   sparkle(113*s,-206+65*s,13)
   sparkle(145*s,-81+16*s,10,true)
   sparkle(126*s,-67+16*s,6)
  }
 })
}
const layer=54
function compactBattle(){return battle.active&&innerWidth<900}
function aimHeight(){return H*(compactBattle()?.445:.37)}
function topY(n){return H*(battle.active?.718:.76)-min(n,compactBattle()?3:4)*layer}
// Express accuracy in fractions of travel so a narrow screen gives the same timing window.
const travel=()=>min(187,W/2-79)
const tolerance=()=>travel()/187
const perfectWidth=()=>tolerance()*(piece.flavor===0?28:14)
const allowance=()=>tolerance()*(stack.length?68-min(18,max(0,stack.length-5)*.9):100)
const tippingPoint=1.48
function projectedLean(dx){
 if(!stack.length||abs(dx)<perfectWidth())return lean*.42
 return lean*.84+dx/allowance()
}
function land(){
 const prev=center(),dx=piece.x-prev
 piece.scale??=tolerance()
 const off=abs(dx)>allowance()
 const tipping=!off&&stack.length>=3&&abs(projectedLean(dx))>=tippingPoint
 if(off||tipping){
  if(off&&piece.flavor===4&&abs(dx)<=105*tolerance()){
   piece.rebound=true;piece.fromX=piece.x;mode='rescue';age=0;pop(330,820,.24);return
  }
  if(shield||streak>=10){
   if(streak>=10)piece.invincible=true;else shield=false
   piece.saved=true;piece.fromX=piece.x;updateTray()
   mode='rescue';age=0;pop(1050,530,.3);return
  }
  piece.collapse=tipping;mode='miss';age=0;piece.dir=Math.sign(dx);pop(260,65,.6);return
 }
 piece.perfect=!piece.saved&&!piece.rebound&&abs(dx)<perfectWidth()
 lean=max(-1.45,min(1.45,projectedLean(dx)))
 if(piece.perfect)piece.x=prev
 piece.dx=piece.saved?0:dx;stack.push(piece)
 streak=piece.perfect?streak+1:0
 longest=max(longest,streak)
 document.body.classList.toggle('invincible',streak>=10)
 if(streak===10){pop(550,1650,.5);pop(880,1760,.45,.18)}
 battle.land()
 const gain=piece.flavor===3?2:1
 combo=piece.perfect?combo+gain:0
 if(piece.perfect&&combo%3<gain&&!shield){
  piece.reward=true;shield=true;pop(860,1520,.28,.22)
 }
 mode='bounce';age=0;updateTray();pop(155,470,.28)
 if(combo)pop(650+min(combo,10)*45,1150,.24,.09)
 if(stack.length>best){best=stack.length;try{localStorage.anuBest=best}catch{}hud()}
}
function update(dt){
 age+=dt
 if(mode==='aim'){
  piece.chill=piece.flavor===2&&abs(piece.x-center())<56
  const rhythm=age*piece.frequency+piece.offset
  const variation=1+piece.variation*(.7*sin(rhythm)+.3*sin(rhythm*2.3))
  const wind=battle.wind?1.7:piece.gust&&streak<10?piece.windSpeed+.18*sin(age*6):1
  piece.speed=min(3.95,1.52+.13*stack.length)*variation*wind*(piece.slow?.5:1)*(piece.chill?.5:1)
  piece.phase+=dt*piece.speed
  piece.x=travel()*sin(piece.phase)
  piece.y=aimHeight()+5*sin(time*4)
 }else if(mode==='fall'){
  piece.y=piece.from+3000*age**2
  const progress=min(1,age/Math.sqrt(max(1,topY(stack.length)-piece.from)/3000))
  piece.x=piece.fromX+(piece.target-piece.fromX)*progress*progress*(3-2*progress)
  if(piece.y>=topY(stack.length))land()
 }else if(mode==='rescue'){
  const t=min(1,age/.55)
  piece.x=piece.fromX+(center()-piece.fromX)*t*t*(3-2*t)
  piece.y=topY(stack.length)-72*sin(PI*t)
  if(t===1)land()
 }else if(mode==='bounce'&&age>.58){spawn();mode='aim';age=0;updateTray()}
 else if(mode==='miss'&&age>.78){mode='over';if(battle.active)battle.out();else{records.finish(stack);panel()}}
}
function game(){
 const n=stack.length,bounce=mode==='bounce',last=stack.at(-1)
 const impact=bounce?age:mode==='aim'&&n?age+.58:10
 const scroll=n>(compactBattle()?3:4)&&bounce?layer*(1-min(1,age*2.8))**2:0
 const base=topY(n)+n*layer-scroll
 if(base<H+50)plate(base)
 let y=base-max(0,n-12)*layer
 for(let i=max(0,n-12);i<n;i++){
  const depth=n-i-1,t=max(0,impact-depth*.048)
  const amp=exp(-3.9*t-depth*.33)
  const squash=.31*amp*sin(t*23)
  const sway=amp*sin(t*17)*(last.dx*.42+3)
  const topple=mode==='miss'&&piece.collapse?max(0,age-depth*.06):0
  const tilt=lean*min(1,abs(lean))*sin(time*7)*max(0,4-depth)
  local(stack[i].x+sway*.3+tilt+(piece.dir||0)*topple**2*320,y+topple**2*540,()=>{
   c.rotate((piece.dir||0)*topple*2.4)
   pudding(0,0,156,56,stack[i].flavor,squash,sway,amp*sin(t*19-.25)*min(1,t*32),depth>0)
  })
  y-=layer*(1-squash)
 }
 if(mode==='aim'||mode==='fall'){
  if(mode==='aim'){
   const target=piece.flavor===1?(piece.x+center())/2:piece.x
   const unsafe=abs(target-center())>allowance()||(n>=3&&abs(projectedLean(target-center()))>=tippingPoint)
   c.save();c.setLineDash([3,10]);shape('M'+piece.x+' '+(piece.y+12)+' L'+target+' '+y,null,unsafe?'#ef648b':'#ffffffde',3);c.restore()
   oval(target,y,14,4,'#8546a944')
  }
  pudding(piece.x,piece.y,156,56,piece.flavor,mode==='fall'?-.1:.028*sin(time*6),5*cos(piece.phase),sin(piece.phase*3)*.34)
 }else if(mode==='rescue'){
  const t=age/.55
  pudding(piece.x,piece.y,156,56,piece.flavor,.1*sin(t*tau),8*sin(t*tau),.55*sin(t*tau))
  if(piece.saved)star(piece.x,piece.y+13,24*sin(PI*t),t*tau)
 }else if(mode==='miss'){
  local(piece.x+piece.dir*age*150,topY(n)+1200*age**2,()=>{
   c.rotate(piece.dir*age*5);pudding(0,0,156,56,piece.flavor)
  })
 }
 const sad=mode==='miss'||mode==='over'
 anu(piece.x,aimHeight()-106+5*sin(time*4),46,sad?'sad':bounce?'happy':'idle',mode==='aim'?-.15*cos(piece.phase):0)
 studio?.finish()
 if(!battle.active)label(n+'층',0,83,42,'#7942cc',9)
 if(streak){
  const immortal=streak>=10
  label(immortal?'무적 · '+streak+'연속':'연속 '+streak+'회',battle.active?0:113,battle.active?H*(compactBattle()?.51:.435):84,immortal?18:17,immortal?'#d57700':'#a44394',6)
  if(immortal)for(let i=0;i<14;i++)sparkle((i%2?1:-1)*(W/2-25-9*sin(i+time*3)),H*((i/14+time*.14)%1),10+4*sin(i+time*6),true)
 }
 const [name,effect,color]=powers[piece.flavor]
 const title=piece.collapse?'균형을 잃었어요!':piece.invincible?'✨ 무적 구출':piece.saved?'⭐ 수호별 · 자동 구출':piece.magnet?'🧲 자석 · 자동 퍼펙트':piece.rebound?'🍊 오렌지 · 튕겨 착지!':name+'  ·  '+effect
 label(title,0,compactBattle()?H*.238:125,battle.active?16:18,color,7)
 if(mode==='aim'){
  const range=perfectWidth()
  oval(center(),y,range,5,'#ffffffaa')
  oval(center(),y,range*.83,3,abs(center()-piece.x)<range*(piece.flavor===1?2:1)?'#ffb223':'#b697ec')
  if(!battle.active&&(piece.slow||piece.chill))label(piece.slow&&piece.chill?'속도 ¼':'속도 ½',piece.x,piece.y+35,20,'#007967',6)
  if(n&&!battle.active){
   const gust=piece.gust&&streak<10
   const warning=abs(lean)>=.55
   const advice=warning?(lean>0?'← 왼쪽으로 균형 잡기':'오른쪽으로 균형 잡기 →'):'균형 안정'
   label((gust?'🌪️ 회오리  ·  ':'')+advice,0,H*.835,19,warning?'#bf3155':gust?'#3856bf':'#7553ae',5)
   const gy=H*.861
   shape('M-92 '+gy+'H92',null,'#ee98b0',7)
   shape('M-43 '+gy+'H43',null,'#57d3b7',7)
   oval(lean*60,gy,8,8,'white');oval(lean*60,gy,5.5,5.5,warning?'#d63764':'#6032ac')
  }
  if(n&&battle.active&&abs(lean)>=.55)label(lean>0?'← 왼쪽으로':'오른쪽으로 →',0,H*.63,17,'#b82749',5)
  if(!n&&!battle.active)label('화면을 톡 눌러 떨어뜨리기',0,H*.849,20,'#8354b6',6)
 }
 if(impact<.88){
  c.save();c.globalAlpha=min(1,(.88-impact)*4)
  for(let i=0;i<10;i++){
   const a=i*tau/10,r=70+impact*108
   sparkle(last.x+r*cos(a),topY(n)+20+r*.55*sin(a)-impact*55,10,i%2)
  }
  label(last.invincible?'무적으로 구출!':last.rebound?'탱글! 다시 착지':last.saved?'수호별이 구했어요!':last.reward?'★ 수호별 획득!':combo?'PERFECT!'+(streak>1?' ×'+streak:''):'좋아요!',last.x*.4,topY(n)-scroll-15-impact*19,27,combo?'#ef8524':'#8751d9',8)
  c.restore()
 }
}
let before=performance.now()
function frame(now){
 const dt=min(.04,(now-before)/1000);before=now
 if(!battle.paused&&!records.open&&!modal.open){time+=dt;if(mode!=='menu')update(dt)}
 c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,canvas.width,canvas.height);c.drawImage(sky,0,0)
 c.setTransform(canvas.width/W,0,0,canvas.height/H,canvas.width/2,0);c.lineJoin=c.lineCap='round'
 for(let i=0;i<20;i++){
  const x=(i%2?1:-1)*(195+(W/2-195)*((i*37%101)/100))
  if(abs(x)<205)continue
  sparkle(x,H*((i*67%93)/100+.035),9+5*sin(time*2+i),i%4===0)
 }
 studio?.begin()
 if(mode==='menu'){menu();studio?.finish()}else game()
 battle.previewFrame(now)
 requestAnimationFrame(frame)
}
hud();requestAnimationFrame(frame)

function openGuideLink(){
 if(!battle.active&&!battle.open&&location.hash==='#guide'&&mode==='menu'&&!modal.open)panel()
}
window.addEventListener('hashchange',openGuideLink)
openGuideLink()
window.addEventListener('hashchange',battle.invite)
battle.invite()

// The publishable key selects the project. A separate random browser secret owns private games.
const records=(()=>{
 const url='https://bavxzvhsqbqjhvbjemzv.supabase.co',key='sb_publishable_GEwZjt-v-OI0azbeWncmjg_HjQamIh0'
 const el=id=>document.getElementById(id)
 const dialog=el('records'),status=el('recordStatus'),list=el('recordList'),more=el('moreRecords')
 let onRegistered,view,page,revision=0,guest=[],syncing,round
 const read=(key,otherwise='')=>{try{return localStorage.getItem(key)||otherwise}catch{return otherwise}}
 const nickname=()=>read('anu.name')
 function secret(){
  let id=read('anu.player')
  if(!id){
   id=Array.from(crypto.getRandomValues(new Uint8Array(32)),x=>x.toString(16).padStart(2,'0')).join('')
   localStorage.setItem('anu.player',id)
  }
  return id
 }
 function localGames(){
  try{return [...guest,...JSON.parse(read('anu.games','[]'))]}catch{return guest}
 }
 async function rpc(action,params={},endpoint="anu_records"){
  const response=await fetch(url+'/rest/v1/rpc/'+endpoint,{
   method:'POST',headers:{apikey:key,'Content-Type':'application/json'},
   body:JSON.stringify({action,secret:action==='ranking'?read('anu.player',null):secret(),...params}),
   signal:AbortSignal.timeout(10000)
  })
  const result=await response.json()
  if(!response.ok)throw Error(endpoint==='anu_records'?result.code:result.message)
  return result
 }
 async function upload(){
  while(nickname()){
   const batch=localGames().filter(g=>!g.synced).slice(0,50)
   if(!batch.length)return
   const reviews=await rpc('save',{games:batch})
   const ids=new Set(batch.map(g=>g.id))
   const updated=localGames().map(g=>{
    if(!ids.has(g.id))return g
    const {moves,ticket,...summary}=g
    return {...summary,synced:true,review:reviews[g.id]}
   })
   localStorage.setItem('anu.games',JSON.stringify(updated.filter((g,i)=>i<200||!g.synced)))
   guest=[]
  }
 }
 function sync(){
  if(!syncing)syncing=upload().finally(()=>{syncing=null})
  return syncing
 }
 function row(values,mine=false){
  const line=document.createElement('div')
  if(mine)line.className='mine'
  for(const text of values){
   const span=document.createElement('span')
   span.textContent=text
   line.append(span)
  }
  list.append(line)
 }
 async function load(){
  const current=++revision,ranking=view==='ranking'||view==='streaks'
  more.hidden=true
  status.textContent='기록을 불러오고 있어요…'
  let rows,offline=false
  try{
   if(nickname())await sync()
   rows=ranking||nickname()?await rpc(view,{page}):localGames().slice(page*20,page*20+21)
  }catch{
   if(current!==revision)return
   if(ranking){
    status.textContent='랭킹에 연결할 수 없어요. 잠시 후 다시 시도해 주세요.'
    return
   }
   offline=true
   rows=localGames().slice(page*20,page*20+21)
  }
  if(current!==revision)return
  status.textContent=ranking?(view==='streaks'?'최장 연속 퍼펙트 · 동점은 공동 순위':'플레이어별 최고 기록 · 동점은 공동 순위'):offline?'연결이 끊겨 이 기기의 기록만 보여 드려요.':nickname()?nickname()+' · 최근 플레이 순':'이 기기에 저장된 기록이에요.'
  if(!rows.length&&!page)status.textContent=ranking?'아직 등록된 기록이 없어요. 첫 순위에 도전하세요!':'아직 완료한 게임이 없어요.'
  for(const r of rows.slice(0,20)){
   if(ranking)row([r.place+'위',r.nickname+(r.mine?' · 나':''),r.best+(view==='streaks'?'회':'층')],r.mine)
   else row([new Date(r.played).toLocaleString('ko-KR',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false}), '퍼펙트 '+r.perfect+'회 · 연속 '+(r.streak??'–'),r.floors+'층'+(r.excluded?' · 순위 제외':r.review?' · 검토 중':'')])
  }
  more.hidden=rows.length<=20
 }
 function select(tab){
  revision++
  view=tab;page=0
  list.replaceChildren()
  status.textContent=''
  more.hidden=true
  el('recordBody').scrollTop=0
  for(const button of document.querySelectorAll('[data-view]'))button.setAttribute('aria-pressed',button.dataset.view===view)
  el('profile').hidden=view!=='name'
  el('profileShortcut').hidden=view==='name'
  el('profileShortcut').textContent=nickname()?nickname()+' · 이름 변경':'닉네임 설정하고 랭킹에 참여하기'
  if(view==='name')el('nickname').value=nickname()
  else load()
 }
 function show(tab,afterSave){
  onRegistered=afterSave
  el('recordTabs').hidden=!!afterSave
  el('recordTitle').textContent=afterSave?'닉네임을 정해 주세요':'푸딩 기록장'
  el('saveName').textContent=afterSave?'저장하고 시작':'닉네임 저장'
  select(tab)
  dialog.showModal()
  if(afterSave)el('nickname').focus()
 }
 el('profile').onsubmit=async e=>{
  e.preventDefault()
  if(el('saveName').disabled)return
  const name=el('nickname').value.trim().normalize('NFC')
  if(!/^[가-힣a-zA-Z0-9_]{2,12}$/.test(name)){
   status.textContent='한글, 영문, 숫자, 밑줄로 2~12자를 입력해 주세요.'
   return
  }
  const current=revision
  el('saveName').disabled=true
  el('nickname').readOnly=true
  status.textContent='닉네임을 저장하고 있어요…'
  try{
   await rpc('name',{name})
   localStorage.setItem('anu.name',name)
   el('roundState').textContent='내 기록에서 저장한 판을 확인하세요.'
   if(current===revision&&dialog.open&&onRegistered){
    const begin=onRegistered
    onRegistered=null
    dialog.close()
    sync().catch(()=>{})
    begin()
   }else if(current===revision&&dialog.open)select('ranking')
   else sync().catch(()=>{})
  }catch(err){
   if(current===revision)status.textContent=err.message==='23505'?'이미 사용 중인 닉네임이에요.':'저장하지 못했어요. 연결과 브라우저 저장 설정을 확인해 주세요.'
  }finally{el('saveName').disabled=false;el('nickname').readOnly=false}
 }
 for(const button of document.querySelectorAll('[data-view]'))button.onclick=()=>select(button.dataset.view)
 el('profileShortcut').onclick=()=>select('name')
 el('openRecords').onclick=()=>show('ranking')
 el('best').onclick=()=>show('history')
 el('resultsRecords').onclick=()=>show(nickname()?'ranking':'name')
 el('closeRecords').onclick=()=>dialog.close()
 more.onclick=()=>{page++;load()}
 addEventListener('online',()=>sync().catch(()=>{}))
 sync().catch(()=>{})
 return {
  socket:url.replace('https:','wss:')+'/realtime/v1/websocket?apikey='+key+'&vsn=1.0.0',
  battle:(action,data)=>rpc(action,data,'anu_battle'),
  get open(){return dialog.open},
  beforeStart(begin){
   if(nickname()&&read('anu.player'))begin()
   else show('name',begin)
  },
  begin(seed){
   const id=crypto.randomUUID()
   round={id,ticket:rpc('begin',{games:[{id,seed}]}).catch(()=>null)}
  },
  async finish(stack){
   const {id,ticket}=round
   const moves=stack.map(g=>[g.aimMs,g.release,g.scale,Number(!!g.magnet),Number(!!g.slow),g.travel])
   const result={id,moves,floors:stack.length,streak:longest,perfect:stack.filter(g=>g.perfect).length,played:new Date().toISOString()}
   const state=el('roundState')
   state.textContent='기록 확인 중…'
   result.ticket=await ticket
   try{
    localStorage.setItem('anu.games',JSON.stringify([result,...localGames()]))
    guest=[]
   }catch{guest.unshift(result)}
   if(!nickname())return
   try{
    await sync()
    if(!localGames().find(g=>g.id===id)?.synced)await sync()
    if(round.id===id)state.textContent=localGames().find(g=>g.id===id)?.review?'내 기록에 저장 · 랭킹 검토 중':nickname()+' · 기록 저장 완료'
   }catch{if(round.id===id)state.textContent='서버 저장 대기 중 · 내 기록에서 다시 시도하세요.'}
  }
 }
})()

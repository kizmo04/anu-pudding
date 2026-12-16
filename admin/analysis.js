'use strict'
// Display only. The moderator makes every ranking decision.
function analyze(r,{moves,seed}){
 const rate=r.floors?100*r.perfect/r.floors:0
 const invalid=['motion','landing','cooldown','bounds','duration','score'].includes(r.review)
 const missing=!Number.isInteger(seed)||seed<1||seed>=2147483647||!Array.isArray(moves)||
  moves.length!==r.floors||!moves.length||moves.length>10000||
  !moves.every(m=>Array.isArray(m)&&m.length===6&&m.every(Number.isFinite)&&m[0]>=0&&m[0]<=86400000&&
   Math.abs(m[1])<=188&&m[2]>=.62&&m[2]<=1&&[0,1].includes(m[3])&&[0,1].includes(m[4]))
 const result={rate,level:'unknown',label:'판단 보류',advice:'검토 대기 유지',facts:[],points:[]}
 if(invalid)Object.assign(result,{level:'warn',label:'기록 불일치',advice:'서버 검증 오류 확인'})
 if(missing||['incomplete','no_ticket','input','legacy_outlier'].includes(r.review)){
  result.facts.push('층별 입력을 확인할 수 없어 자동 플레이 여부를 판단하기 어려워요.')
  return result
 }
 let prev=0,lean=0
 const points=moves.map(([ms,x,scale,mag,slow],n)=>{
  seed=seed*16807%2147483647
  const roll=seed/2147483647,p=n<10?.5:n<20?.6:.7
  const flavor=!n?0:roll<p?5:Math.floor((roll-p)*5/(1-p))
  const dx=mag?0:(x-prev)/scale/(flavor===1?2:1)
  const limit=n?68-Math.min(18,Math.max(0,n-5)*.9):100
  const width=flavor===0?28:14,hit=Math.abs(dx)<width
  const tilt=!n||hit?lean*.42:lean*.84+dx/limit
  if(Math.abs(dx)>limit||(n>=3&&Math.abs(tilt)>=1.48))lean*=.42
  else{lean=Math.max(-1.45,Math.min(1.45,tilt));if(!hit)prev+=dx*scale}
  return {ms,dx,mag,slow,width,hit,floor:n+1}
 })
 result.points=points
 const manual=points.filter(p=>!p.mag&&!p.slow),n=manual.length
 const facts=result.facts
 if(invalid)facts.push('서버 규칙과 맞지 않는 기록이에요. 연결 상태와 게임 버전도 함께 확인하세요.')
 if(!n)facts.push('아이템 없이 놓은 층이 없어 분석할 수 없어요.')
 if(!n||invalid)return result
 const median=values=>{
  const s=values.sort((a,b)=>a-b)
  return (s[Math.floor((n-1)/2)]+s[Math.floor(n/2)])/2
 }
 const hits=manual.filter(p=>p.hit).length,near=manual.filter(p=>Math.abs(p.dx)<=2).length
 const times=manual.map(p=>p.ms),error=median(manual.map(p=>Math.abs(p.dx)))
 const typical=median(times),regular=times.filter(t=>t>=1000&&t<=1500).length
 const pct=v=>(100*v/n).toFixed(1)+'%'
 const accurate=n>=60&&hits/n>=.95
 const centered=n>=40&&near/n>=.6
 let run=1,repeat=1
 for(let i=1;i<n;i++){
  run=manual[i].floor===manual[i-1].floor+1&&Math.abs(manual[i].ms-manual[i-1].ms)<=2?run+1:1
  repeat=Math.max(repeat,run)
 }
 const pattern=repeat>=16||r.review==='pattern'
 if(n<20)facts.push('아이템을 쓰지 않은 층이 20개 미만이라 판단 자료가 부족해요.')
 else if((accurate&&centered)||(pattern&&(accurate||centered))){
  Object.assign(result,{level:'high',label:'높음',advice:'순위 제외 검토'})
 }else if(accurate||centered||pattern||['accuracy','jump'].includes(r.review)){
  Object.assign(result,{level:'warn',label:'주의',advice:'다른 판과 비교 후 결정'})
 }else Object.assign(result,{level:'low',label:'낮음',advice:'보류 사유 확인 후 승인 검토'})
 facts.push((accurate?'높은 성공률 · ':'')+'아이템 없이 놓은 '+n+'회 중 '+hits+'회 퍼펙트 ('+pct(hits)+')')
 facts.push((centered?'높은 정밀도 · ':'')+'중앙에서 오차 2 이내 '+near+'회 ('+pct(near)+') · 오차 중앙값 '+error.toFixed(2))
 if(repeat>=16)facts.push(repeat+'개 층에서 연속으로 이전 층과 조준 시간 차이가 0.002초 이내예요.')
 facts.push('참고 · 1~1.5초에 놓은 횟수 '+regular+'회 ('+pct(regular)+') · 시간 중앙값 '+(typical/1000).toFixed(2)+'초')
 return result
}

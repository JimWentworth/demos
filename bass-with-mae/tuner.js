(()=>{
// Estimate period from normalized autocorrelation of a short, downsampled input.
function detect(samples,rate){
 const stride=Math.max(1,Math.round(rate/6000)),fs=rate/stride
 const n=Math.floor(samples.length/stride),x=new Float32Array(n)
 let mean=0,power=0
 for(let i=0;i<n;i++){
  for(let j=0;j<stride;j++)x[i]+=samples[i*stride+j]/stride
  mean+=x[i]/n
 }
 for(let i=0;i<n;i++){x[i]-=mean;power+=x[i]*x[i]}
 if(power/n<0.00000025)return 0
 const max=Math.ceil(fs/32),r=new Float64Array(max+2)
 let best=0
 for(let k=1;k<=max+1;k++){
  let a=0,b=0,c=0
  for(let i=k;i<n;i++){
   a+=x[i]*x[i-k];b+=x[i]*x[i];c+=x[i-k]*x[i-k]
  }
  r[k]=a/Math.sqrt(b*c)
 }
 const peaks=[]
 for(let k=Math.floor(fs/250);k<=max;k++){
  if(r[k]>=r[k-1]&&r[k]>r[k+1]){
   peaks.push(k);best=Math.max(best,r[k])
  }
 }
 const k=peaks.find(i=>r[i]>=Math.max(.8,best-.035))
 if(!k)return 0
 const hz=fs/(k+.5*(r[k-1]-r[k+1])/(r[k-1]+r[k+1]-2*r[k]))
 return hz>=34&&hz<=116?hz:0
}
const strings=[28,33,38,43].map(m=>440*2**((m-69)/12))
const cents=(hz,i)=>1200*Math.log2(hz/strings[i])
if(typeof document==='undefined'){module.exports={detect,strings,cents};return}
const el=id=>document.getElementById(id)
const panel=el('tunePanel'),mic=el('micSwitch'),status=el('tuneStatus')
const buttons=[...panel.querySelectorAll('[data-string]')]
let selected=1,context,stream,timer,token=0,history=[]
let auto=false
const check=document.createElement('button')
check.id='checkStrings'
check.textContent='Check all strings'
check.setAttribute('aria-pressed','false')
el('targetPitch').before(check)
const confirmed=new Set()
function switchMode(on){
 auto=on
 confirmed.clear()
 buttons.forEach(b=>b.classList.remove('verified'))
 check.setAttribute('aria-pressed',String(on))
 check.textContent=on?'Single string':'Check all strings'
 el('tuneTitle').textContent=on?'Open string check':'Upright bass tuner'
 panel.querySelector('p').textContent=on?'Pluck E, A, D and G in any order. Mute each before the next. A check means the pitch held within 5 cents.':'Tap a note to hear it. Start listening, then pluck your open string.'
 if(on)reset(stream?'Pluck any open string':'Start listening to check all four')
 else choose(selected)
}
check.onclick=()=>{
 switchMode(!auto)
 if(auto&&!context)mic.click()
}
function reset(message){
 if(auto){
  highlight(-1)
  if(confirmed.size===4&&message==='Pluck one open string')message='All four checked · Play again to verify'
 }
 history=[]
 status.textContent=message
 el('tuneReading').textContent='— Hz'
 el('needle').hidden=true
 panel.classList.remove('matched')
}
const room=document.querySelector('main'),mae=el('mae')
mae.append(panel)
const markers=buttons.map((b,i)=>{
 b.setAttribute('aria-label','Play open '+'EADG'[i])
 const dot=document.createElement('span')
 dot.className='tuneLabel'
 dot.setAttribute('aria-hidden','true')
 room.append(dot)
 return dot
})
function layout(){
 if(!panel.hidden)markers.forEach((dot,i)=>position(dot,cue(28+i*5)))
}
new ResizeObserver(layout).observe(canvas)
let reference,quietUntil=0,scroll=0
function listenToString(i){
 if(auto)switchMode(false)
 setup()
 reference?.stop()
 const src=ctx.createBufferSource()
 src.buffer=sample(28+i*5,i)
 src.connect(out)
 src.start()
 src.stop(ctx.currentTime+1.8)
 reference=src
 quietUntil=performance.now()+2250
 choose(i)
 mark(i,0)
 if(stream)reset('Reference playing · wait to pluck')
}
function highlight(i){
 markers.forEach((m,j)=>{
  m.classList.toggle('active',j===i)
  pads.children[j].classList.toggle('tuningNote',!panel.hidden&&j===i)
 })
 buttons.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)))
 el('targetPitch').textContent=i<0?confirmed.size+' / 4 checked':'EADG'[i]+' · '+strings[i].toFixed(2)+' Hz'
}
function choose(i){
 selected=i
 highlight(i)
 reset(stream?'Pluck the selected string':'Microphone off')
}
buttons.forEach((b,i)=>b.onclick=()=>listenToString(i))
let practice=false,lastNote=-1,lastLevel=0,candidate=-1,repeats=0,attack=0,lastHit=-1000
const heard=el('heard'),listen=el('listenBass')
function practiceState(on){
 practice=on
 listen.textContent=on?'Stop mic':'Listen to me'
 listen.setAttribute('aria-pressed',String(on))
 heard.textContent=on?'Mic on · Use headphones':''
 lastNote=candidate=-1
 repeats=lastLevel=0
}
function listenFrame(hz,data,rate){
 const now=performance.now()
 if(now<quietUntil)return
 let power=0
 const len=Math.round(rate*.055)
 for(let i=data.length-len;i<data.length;i++)power+=data[i]*data[i]
 const level=Math.sqrt(power/len)
 if(level<.00065){lastNote=candidate=-1;lastLevel=level;return}
 if(level>lastLevel*2.1&&now-lastHit>340){lastNote=candidate=-1;attack=now}
 lastLevel=level
 if(!hz){candidate=-1;return}
 const midi=Math.round(69+12*Math.log2(hz/440))
 if(midi<28||midi>43||midi===lastNote){candidate=-1;return}
 if(candidate!==midi){candidate=midi;repeats=1;return}
 if(++repeats!==2||now-lastHit<260){if(repeats===2)repeats=1;return}
 lastNote=midi;lastHit=now
 const note=cue(midi)
 heard.textContent='Mic on · Heard '+note.name+' · '+hz.toFixed(1)+' Hz'
 mark(note.i,note.n)
 window.assess?.(note.i,note.n,now-attack<320?(now-attack+40)/1000:.17)
}
function stop(message='Microphone off'){
 if(practice){practiceState(false);heard.textContent=message}
 token++
 clearInterval(timer)
 stream?.getTracks().forEach(t=>t.stop())
 stream=null
 context?.close().catch(()=>{})
 context=null
 mic.textContent='Start listening'
 reset(message)
}
function update(hz){
 if(performance.now()<quietUntil){reset('Reference playing · wait to pluck');return}
 if(!hz){reset('Pluck one open string');return}
 history.push(hz)
 if(history.length>5)history.shift()
 if(history.length<3)return
 const mid=[...history].sort((a,b)=>a-b)[Math.floor(history.length/2)]
 if(Math.abs(1200*Math.log2(hz/mid))>24){reset('Let the note settle');return}
 if(auto){
  const found=strings.findIndex((_,i)=>Math.abs(cents(mid,i))<=65)
  if(found<0){reset('No open string match · Try manual tuning');return}
  selected=found
  highlight(found)
 }
 const diff=cents(mid,selected),d=Math.round(diff)
 el('tuneReading').textContent=mid.toFixed(2)+' Hz'
 if(Math.abs(diff)>150){
  el('needle').hidden=true
  panel.classList.remove('matched')
  status.textContent='Check the selected string and pluck again'
  return
 }
 el('tuneReading').textContent+=' · '+(d>0?'+':'')+d+' cents'
 el('needle').hidden=false
 el('needle').style.left=Math.min(99,Math.max(1,50+diff))+'%'
 const ok=Math.abs(diff)<=5
 if(auto&&history.length===5){
  const stable=history.every(f=>Math.abs(cents(f,selected))<=5)
  if(stable)confirmed.add(selected)
  else if(!ok)confirmed.delete(selected)
  buttons[selected].classList.toggle('verified',confirmed.has(selected))
 }
 panel.classList.toggle('matched',ok)
 if(auto&&ok&&confirmed.size===4){status.textContent='All four checked · In tune';return}
 status.textContent=ok?'In tune':diff<0?'Flat · raise pitch slightly':'Sharp · lower pitch slightly'
}
mic.onclick=async()=>{
 if(context){stop();return}
 const id=++token
 try{
  if(!navigator.mediaDevices?.getUserMedia){stop('Open this page in a browser over HTTPS to use the mic.');return}
  context=new AudioContext()
  mic.textContent='Cancel'
  if(practice)heard.textContent='Allow microphone access'
  reset('Allow microphone access in your browser')
  await context.resume()
  if(id!==token)return
  const input=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false}})
  if(id!==token){input.getTracks().forEach(t=>t.stop());return}
  stream=input
  stream.getAudioTracks()[0].onended=()=>{if(token===id)stop('Microphone disconnected')}
  const analyser=context.createAnalyser(),rate=context.sampleRate
  analyser.fftSize=Math.min(32768,2**Math.ceil(Math.log2(rate*.155)))
  const data=new Float32Array(analyser.fftSize)
  context.createMediaStreamSource(stream).connect(analyser)
  mic.textContent='Stop listening'
  reset(auto?'Pluck any open string':'Pluck the selected string')
  if(practice)practiceState(true)
  timer=setInterval(()=>{
   analyser.getFloatTimeDomainData(data)
   const hz=detect(data,rate)
   if(practice)listenFrame(hz,data,rate)
   else update(hz)
  },80)
 }catch(e){
  if(token===id)stop(e.name==='NotAllowedError'?'Allow microphone access in site settings and retry.':'Check your microphone connection and try again.')
 }
}
function close(keep=false){
 if(panel.hidden)return
 if(!keep)stop()
 switchMode(false)
 reference?.stop()
 reference=null
 quietUntil=performance.now()+350
 window.tuneString=null
 room.classList.remove('tuning')
 panel.hidden=true
 choose(selected)
 mae.scrollTop=scroll
 el('openTuner').textContent='Tune bass'
 el('openTuner').focus()
}
el('openTuner').onclick=()=>{
 if(!panel.hidden)return close()
 if(practice)stop()
 document.dispatchEvent(new Event('tuning'))
 piano.pause()
 voices.forEach((v,i)=>mute(i))
 scroll=mae.scrollTop
 panel.hidden=false
 room.classList.add('tuning')
 window.tuneString=listenToString
 mae.scrollTop=0
 el('openTuner').textContent='Exit tuner'
 switchMode(true)
 layout()
 mic.focus({preventScroll:true})
}
el('closeTuner').onclick=()=>close()
el('lessonTune').onclick=()=>el('openTuner').click()
window.endPracticeMic=()=>{if(practice)stop()}
listen.onclick=()=>{
 if(practice)return stop()
 practiceState(true)
 mic.click()
}
el('withBass').onclick=()=>{
 if(!room.classList.contains('training'))el('meet').click()
 close(true)
 practiceState(true)
 if(!context)mic.click()
}
document.addEventListener('keydown',e=>{if(e.key==='Escape')close()})
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()})
window.addEventListener('pagehide',()=>stop())
choose(1)
el('openTuner').click()
})()
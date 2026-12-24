(async()=>{
const voice=new Audio(),room=$('main'),talk=$('#speak'),tip=$('#tip')
async function read(id){
 const r=await fetch('lessons/'+id+'.json',{cache:'no-cache'})
 if(!r.ok)throw Error(id)
 return r.json()
}
const ids=await read('index'), courses=await Promise.all(ids.map(read))
const names=courses.map(c=>c.title),starts=[],steps=[],labels=['E','A','D','G']
const codes={E:0,A:1,D:2,G:3,Bb:11,B:21}
for(const course of courses){
 starts.push(steps.length)
 steps.push(...course.steps)
}
const scripts=steps.map(s=>s.text),clips=steps.map(s=>s.audio)
const targets=steps.map(s=>s.stringIndex!=null?[0,1,2,3].map(n=>s.stringIndex+10*n):s.notes?.trim().split(/\s+/).map(n=>codes[n]))
function mode(){return steps[stage].mode}
const pick=$('#course'),action=$('#action'),bar=$('#meter'),say=$('#say'),key='maePractice1'
let saved={}
try{saved=JSON.parse(localStorage.getItem(key))||{}}catch{}
// Convert the original positional bookmark to stable lesson IDs.
const legacy=['strings','descending','half-steps','pulse','easy-street','call-along','back-porch','pizzicato']
if(saved.id){
 const idx=ids.indexOf(saved.id)
 saved.stage=idx<0?0:starts[idx]+Math.min(saved.offset||0,courses[idx].steps.length-1)
 saved.done=(saved.completed||[]).map(id=>ids.indexOf(id)).filter(i=>i>=0)
}else if(saved.stage!=null){
 let k=saved.stage
 for(const id of legacy){
  const idx=ids.indexOf(id)
  if(idx<0)continue
  if(k<courses[idx].steps.length){saved.stage=starts[idx]+k;break}
  k-=courses[idx].steps.length
 }
 saved.done=(saved.done||[]).map(i=>ids.indexOf(legacy[i])).filter(i=>i>=0)
}
let stage=Number.isInteger(saved.stage)&&saved.stage>=0&&saved.stage<steps.length?saved.stage:0,done=new Set(saved.done||[]),count=0,ready=false,finished=false,running=false,frameId,origin,score,attempts,total,previous
function lesson(){return starts.findLastIndex(n=>n<=stage)}
function save(){
 const bookmark=finished&&stage<steps.length-1?stage+1:stage
 const index=starts.findLastIndex(n=>n<=bookmark)
 try{localStorage.setItem(key,JSON.stringify({id:ids[index],offset:bookmark-starts[index],completed:[...done].map(i=>ids[i])}))}catch{}
 pick.innerHTML=names.map((name,i)=>'<option value="'+i+'">'+(done.has(i)?'✓ ':'')+(ids[i]==='finger-placement'?'04B':String(i+1-Number(ids.slice(0,i).includes('finger-placement'))).padStart(2,'0'))+'  ·  '+name.replaceAll('&','&amp;').replaceAll('<','&lt;')+'</option>').join('')
 const split=ids.indexOf('pulse')
 if(split>0){
  const items=Array.from(pick.options)
  for(const [label,list] of [['Introduction',items.slice(0,split)],['Practice',items.slice(split)]]){
   const group=document.createElement('optgroup');group.label=label;group.append(...list);pick.append(group)
  }
 }
 pick.value=lesson()
 $('#prevLesson').disabled=lesson()===0
 $('#nextLesson').disabled=lesson()===starts.length-1
}
const countVoice=$('#countVoice'),pin=$('#pin')
const chart=()=>steps[stage].track!=null
const chartNote=j=>cue(parts[steps[stage].track][j][1])
function promptFor(note){
 return note.n?note.name+' on '+labels[note.i]+' · '+fingers[note.n]:labels[note.i]+' ('+(4-note.i)+')'
}
const guided=()=>chart()||ids[lesson()]==='call-along'
let counts,spoken,runId=0
function guideString(i,state){
 position(pin,cue(28+i*5))
 pin.className='open '+state
 pin.hidden=false
}
function countBeat(slot){
 if(spoken)spoken.stop()
 spoken=ctx.createBufferSource()
 spoken.buffer=counts
 spoken.connect(ctx.destination)
 spoken.start(0,slot,.8)
}
function clearTargets(){
 chartPin=null
 pin.className=''
 Array.from(pads.children).forEach(b=>b.classList.remove('target'))
 $('#pin').hidden=true
}
let countingIn=false,chartPin=null,paused=false,pausedAt=0,prepared=false
function stop(){
 paused=false;prepared=false
 runId++;countVoice.disabled=false;if(spoken){spoken.stop();spoken=null}
 running=false;cancelAnimationFrame(frameId);voice.pause();bed.pause();clearTargets()
 $('#mae').classList.remove('talking')
}
const bed=new Audio();bed.volume=.33
function speak(){
 voice.pause();voice.src=clips[stage];voice.play().catch(()=>{if(voice.paused&&!finished&&!running)talk.textContent='Retry voice'})
}
voice.onplay=()=>{$('#mae').classList.add('talking');talk.textContent='Pause'}
voice.onpause=()=>{if(!voice.paused)return;$('#mae').classList.remove('talking');if(ready&&!finished)talk.textContent=voice.ended?'Replay':'Resume'}
voice.onended=()=>{if(ready&&!finished)talk.textContent='Replay'}
const demo=document.createElement('a')
demo.href='https://www.youtube.com/watch?v=IU1dKbun_1E'
demo.textContent='▶ Watch a bassist demonstrate pizzicato ↗'
demo.target='_blank'
demo.rel='noopener'
demo.style.color='#ffda8e'
demo.onclick=()=>voice.pause()
say.before(demo)
const hand=$('#handMap'),repeat=$('#repeatRun'),lap=$('#lap')
let round=0
const fingers=['Open','1 · Index','2 · Middle','4 · Pinky']
function drawHand(){
 hand.replaceChildren()
 const rows=steps.filter(s=>s.stringIndex!=null)
 for(let n=0;n<4;n++){
  const label=document.createElement('span')
  label.textContent=fingers[n]
  hand.append(label)
  for(const row of rows){
   const btn=document.createElement('button'),i=row.stringIndex
   btn.textContent=row.notes.split(' ')[n]
   btn.setAttribute('aria-label',labels[i]+' string, '+btn.textContent+', '+fingers[n])
   btn.setAttribute('aria-current',String(ready&&!finished&&steps[stage]===row&&count===n))
   btn.onclick=()=>pluck(i,n)
   hand.append(btn)
  }
 }
}
function target(){
 const t=targets[stage][count],i=t%10,n=Math.floor(t/10)
 clearTargets()
 if(steps[stage].hint){
  if(!n)guideString(i,'pluck')
  if(!n)pads.children[i].classList.add('target')
  else{position(pin,cue(28+i*5+n));pin.hidden=false}
 }
 if(steps[stage].stringIndex!=null){
  drawHand()
  const name=steps[stage].notes.split(' ')[n]
  pin.textContent=name
  tip.textContent=labels[i]+' string · '+name+' · '+fingers[n]+' · Play or tap the marked note.'
  return
 }
 tip.textContent=steps[stage].prompt+' · '+count+' / '+targets[stage].length
}
function show(k,begin=true){
 stop();stage=k;count=0;finished=false;ready=begin;save()
 $('#topic').textContent=done.size+' of '+names.length+' complete'
 bar.textContent='';talk.hidden=false;action.hidden=!begin||!mode()
 action.textContent=mode()==='pulse'?'Start pulse':'Start piano'
 say.textContent=begin?scripts[k]:courses[lesson()].intro
 tip.textContent='Use the round buttons or number keys 1–4.'
 talk.textContent=begin?'Replay':(k===starts[lesson()]?'▶ Begin':'▶ Resume')
 $('#countChoice').lastChild.textContent=chart()?' Spoken count 1–4':' Count 1–4 instead of note calls'
 hand.hidden=steps[k].stringIndex==null
 if(!hand.hidden)drawHand()
 $('#repeatBox').hidden=!mode()
 lap.textContent=''
 demo.hidden=!steps[k].demo
 if(steps[k].demo){
  tip.textContent='Use Listen to me or confirm each set yourself.'
  if(begin){
   action.hidden=false
   action.textContent='I played four on my bass'
  }
 }
 if(chart()){
  $('#countChoice').hidden=false
  guideString(chartNote(0).i,'prepare')
  tip.textContent=steps[k].handTip?steps[k].handTip:steps[k].memoryBars?'Play from memory in bars 3–4 and 7–8. Pluck on one and three.':'Gold = pluck · Mint = get ready. Tap the string or use G (1), D (2), A (3), E (4).'
  talk.textContent=begin?'Show intro':'▶ Begin'
  action.textContent='Start practice'
  return
 }
 $('#countChoice').hidden=!guided()
 if(guided()){
  guideString(2,'prepare')
  tip.textContent='Open strings · No left-hand pressure. Tap the glowing string or use D (2) and A (3).'
  if(countVoice.checked){
   say.textContent='Count in for four beats. Pluck D on one, let it ring, then switch to A for the next bar. Mint means get ready. Gold means play.'
   talk.textContent=begin?'Show intro':'▶ Begin'
   action.textContent='Start practice'
   return
  }
 }
 if(!begin)return
 if(!mode())target()
 else tip.textContent=mode()==='pulse'?'Count four flashes. Then tap D (2) eight times.':steps[k].backing?'Hear the name on 4. Pluck on 1.':'Count four clicks. Play D (2), A (3), D, A on the downbeats.'
 if(clips[k])speak();else talk.hidden=true
}
function complete(){
 stop();finished=true;hand.hidden=true;$('#repeatBox').hidden=true;done.add(lesson());save();$('#topic').textContent=done.size+' of '+names.length+' complete'
 say.textContent=courses[lesson()].finish;talk.hidden=false
 if(!mode())tip.textContent='Lesson complete'
 bar.textContent='';talk.textContent='Repeat';action.hidden=false;action.textContent=mode()==='piano'&&stage===steps.length-1?'Free play':stage===steps.length-1?(steps[stage].demo?'Easy Street':'Review course'):'Start next lesson'
}
countVoice.onchange=()=>show(stage,ready&&!finished)
talk.onclick=()=>{
 if((chart()||guided()&&countVoice.checked)&&ready&&!finished)return show(stage,false)
 setup()
 if(finished)return show(starts[lesson()])
 if(!ready)return show(stage)
 if(!voice.paused)voice.pause()
 else if(voice.ended||voice.error)speak()
 else voice.play().catch(()=>speak())
}
function chooseLesson(index){
 if(index<0||index>=starts.length)return
 show(starts[index],false)
 $('#mae').scrollTop=0
}
pick.onchange=()=>{chooseLesson(+pick.value);pick.blur()}
$('#prevLesson').onclick=()=>chooseLesson(lesson()-1)
$('#nextLesson').onclick=()=>chooseLesson(lesson()+1)
function elapsed(){
 if(steps[stage].leadIn)return countingIn?(performance.now()-origin)*(steps[stage].tempo||60)/60000:4+bed.currentTime/steps[stage].beatSeconds
 return mode()==='piano'?bed.currentTime/(steps[stage].beatSeconds||1):(performance.now()-origin)/1000}
function memoryNote(j){
 const s=steps[stage]
 return s.memoryBars?.includes(1+Math.floor(j*s.beatsPerNote/4))
}
function tick(){
 if(!running||paused)return
 if(countingIn&&elapsed()>=4){
  countingIn=false
  const id=runId
  bed.play().catch(()=>{if(id===runId&&running&&!paused)cancelRun()})
 }
 const t=elapsed(),beat=Math.floor(t),slot=beat%4
 if((!countingIn&&mode()==='piano'&&bed.ended)||t>=(mode()==='pulse'?12:4+(steps[stage].beatsPerNote||4)*total)){
  stop();talk.hidden=false;talk.textContent=chart()?'Show intro':'Replay';action.textContent='Try again'
  tip.textContent=score.size+' / '+total+' on time · '+(attempts-score.size)+' extra'
  if(steps[stage].memoryBars){
   const test=Array.from({length:total},(_,j)=>j).filter(memoryNote)
   tip.textContent+=' · Memory '+test.filter(j=>score.has(j)).length+' / '+test.length
  }
  const pass=score.size>=total*.75&&attempts-score.size<=2
  if(repeat.checked){
   if(pass){done.add(lesson());save()}
   lap.textContent='Round '+round+' · '+tip.textContent
   startRound()
   return
  }
  if(pass)complete()
  else tip.textContent+=' · Aim for '+Math.ceil(total*.75)+' with at most two extras.'
  return
 }
 if(beat!==previous){
  previous=beat;clearTargets()
  bar.innerHTML=[0,1,2,3].map(v=>'<b class="'+(v===slot?'lit':'')+'">'+(v+1)+'</b>').join('')
  if(chart()){
   const step=steps[stage].beatsPerNote
   const j=Math.max(0,Math.floor((beat-4)/step))
   const attack=beat>=4&&(beat-4)%step===0
   const preview=beat<4||(!attack&&j+1<total)
   const next=beat<4?0:preview?j+1:j
   const note=chartNote(next),i=note.i
   if(countVoice.checked)countBeat(slot)
   if(memoryNote(next)){
    say.textContent='Bar '+Math.floor(beat/4)+' of '+steps[stage].bars+' · '+(attack?'Pluck from memory':memoryNote(j)?'Let it ring':'Next two bars from memory')
   }else{
   guideString(i,preview?'prepare':attack?'pluck':'ring')
   if(note.n){chartPin=note;position(pin,note)}
   else if(attack)pads.children[i].classList.add('target')
   say.textContent=(beat<4?'Count in · ':('Bar '+Math.floor(beat/4)+' of '+steps[stage].bars+' · '))+(attack?'Pluck ':preview?'Get ready for ':'Let it ring · ')+promptFor(note)
   }
  }else{
  const i=mode()==='pulse'||beat%8>=4?2:1
  if(guided()||mode()==='piano'){
   if(guided()&&countVoice.checked)countBeat(slot)
   const preview=slot===3&&beat<4*total
   guideString(beat<4?2:preview?(i===2?1:2):i,beat<4||preview?'prepare':slot===0?'pluck':'ring')
  }
  say.textContent=beat<4?'Count in · Start on D after four.':mode()==='pulse'?'Play D on every beat.':(slot===0?'Pluck ':'Let it ring · ')+labels[i]+'   ·   Bar '+Math.floor(beat/4)+' of '+total
  if(steps[stage].backing&&slot===3&&beat<4*total)
   say.textContent='Get ready · '+(beat%8===3?'D (2)':'A (3)')+' on the next beat'
  if(mode()==='pulse')guideString(2,beat<4?'prepare':'pluck')
  if(beat>=4&&(mode()==='pulse'||!slot))pads.children[i].classList.add('target')
  }
 }
 frameId=requestAnimationFrame(tick)
}
function cancelRun(){
 stop();talk.hidden=false;talk.textContent='Replay';action.textContent='Restart'
 bar.textContent='';say.textContent=chart()?scripts[stage]:guided()&&countVoice.checked?'Pluck on one. Let it ring through four.':scripts[stage];tip.textContent='Ready for a fresh count-in.'
}
action.onclick=async()=>{
 if(paused)return command("mae resume")
 if(finished){
  if(steps[stage].demo&&stage===steps.length-1)return chooseLesson(ids.indexOf('call-along'))
  if(mode()!=='piano'||stage<steps.length-1)return show((stage+1)%steps.length)
  const track=steps[stage].track??1;$('#leave').click();song.selectedIndex=track;follow.selectedIndex=1;follow.onchange();song.onchange();return
 }
 if(steps[stage].demo){
  if(starts.includes(stage+1)||stage===steps.length-1)complete()
  else show(stage+1)
  return
 }
 if(running)return cancelRun()
 round=0;lap.textContent=''
 return startRound()
}
async function startRound(){
 round++
 stop();setup();score=new Set();attempts=0;total=mode()==='pulse'?8:chart()?steps[stage].bars*4/steps[stage].beatsPerNote:(steps[stage].bars||4);previous=-1;running=true
 tip.textContent='Watch the count.';talk.hidden=true;action.textContent='Stop'
 const token=runId, counting=guided()&&countVoice.checked
 countVoice.disabled=true
 if(counting&&!counts){
  try{
   const bytes=Uint8Array.from(atob(countData),ch=>ch.charCodeAt(0))
   counts=await ctx.decodeAudioData(bytes.buffer)
  }catch{
   if(token===runId){cancelRun();tip.textContent='Count unavailable. Uncheck the count to continue.'}
   return
  }
  if(token!==runId)return
 }
 prepared=true;countingIn=!!steps[stage].leadIn;origin=performance.now()
 if(mode()==='piano'){bed.src=chart()?tracks[steps[stage].track]:counting?tracks[1]:steps[stage].backing||tracks[1];bed.defaultPlaybackRate=bed.playbackRate=(steps[stage].beatSeconds||1)*(steps[stage].tempo||60)/60;bed.load();bed.onended=()=>{if(token===runId&&running&&elapsed()>=total*(steps[stage].beatsPerNote||4)+3.95){cancelAnimationFrame(frameId);tick()}};if(!countingIn)bed.play().catch(()=>{if(token===runId&&running){cancelRun();tip.textContent='Piano unavailable. Try restarting.'}})}
 tick()
}
window.assess=(i,n,lag=0)=>{
 if(!room.classList.contains('training')||!ready||finished)return
 if(mode()){
  if(!running||paused)return
  const t=elapsed()-lag*(steps[stage].tempo||60)/60,step=mode()==='pulse'?1:(steps[stage].beatsPerNote||4),j=Math.round((t-4)/step),delta=t-4-j*step
  if(t<3.65)return
  attempts++
  const want=chart()?chartNote(Math.max(0,Math.min(total-1,j))):{i:mode()==='pulse'||j%2===0?2:1,n:0}
  if(n!==want.n||i!==want.i)tip.textContent='Try '+promptFor(want)
  else if(j>=total||Math.abs(delta)>.35)tip.textContent=delta<0?'A little early':'A little late'
  else if(score.has(j))tip.textContent='One pluck is enough.'
  else{score.add(j);tip.textContent='On time · '+score.size+' / '+total}
  return
 }
 const t=targets[stage][count]
 if(i+10*n!==t){
 if(steps[stage].stringIndex!=null){tip.textContent='Try '+steps[stage].notes.split(' ')[count]+' on '+labels[t%10]+' · '+fingers[count];return}
 tip.textContent=targets[stage].some(v=>v>=10)?'Try '+steps[stage].notes.trim().split(/\s+/)[count]+' next.':n?'Try an open string.':'You played '+labels[i]+'. Try a '+(i<t?'higher':'lower')+' string.'
 return
 }
 if(++count<targets[stage].length)return target()
 if(stage+1<steps.length&&!starts.includes(stage+1))show(stage+1);else complete()
}
$('#leave').onclick=()=>{window.endPracticeMic?.();stop();room.classList.remove('training');refresh()}
$('#meet').onclick=()=>{piano.pause();$('details').open=false;room.classList.add('training');show(stage,false)}
document.addEventListener('tuning',()=>{if(running)cancelRun();voice.pause()})
document.addEventListener('visibilitychange',()=>{if(document.hidden){if(running)cancelRun();voice.pause()}})
new ResizeObserver(()=>{if(chartPin)position(pin,chartPin);else if(pin.classList.contains('open')&&!pin.hidden)position(pin,cue(28+5*labels.indexOf(pin.textContent)));if(ready&&!finished&&!mode()&&targets[stage][count]>=10)target()}).observe(canvas)
// Four isolated spoken numbers, one second per word, from Sound.
const countData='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'
const commandButton=$('#commands'),feedback=$('#commandStatus')
let recognition=null
function disableSpeech(message=''){
 const old=recognition
 recognition=null
 old?.abort()
 commandButton.textContent='Voice'
 commandButton.setAttribute('aria-pressed','false')
 feedback.textContent=message
}
function command(words){
 const m=words.toLowerCase().replace(/[^a-z ]/g,'').trim().match(/^(?:hey )?(?:mae|may|mai) (start|pause|resume|stop|repeat|restart|loop on|loop off|next lesson|previous lesson|voice off)$/)
 if(!m)return
 const cmd=m[1]
 feedback.textContent='Mae · '+cmd
 if(cmd==='voice off')return disableSpeech()
 if(cmd.endsWith('lesson'))return chooseLesson(lesson()+(cmd==='next lesson'?1:-1))
 if(cmd.startsWith('loop ')){repeat.checked=cmd==='loop on';return}
 if(cmd==='stop'){if(running)cancelRun();else voice.pause();return}
 if(cmd==='pause'){
  if(!running){voice.pause();return}
  if(!prepared||paused)return
  paused=true;pausedAt=performance.now();cancelAnimationFrame(frameId);bed.pause();spoken?.stop()
  tip.textContent='Paused · Say “Mae, resume” or press Resume.'
  action.textContent='Resume'
  return
 }
 if(paused&&(cmd==='resume'||cmd==='start')){
  paused=false;origin+=performance.now()-pausedAt
  action.textContent='Stop';tip.textContent='Follow the count.'
  const id=runId
  if(mode()==='piano'&&!countingIn)bed.play().catch(()=>{if(id===runId)cancelRun()})
  tick();return
 }
 if(cmd==='resume'){if(!running&&clips[stage]&&ready&&!finished)talk.click();return}
 if(running&&cmd==='start')return
 if(!mode())return show(finished?starts[lesson()]:stage)
 if(!ready||finished)show(stage,true)
 round=0;lap.textContent='';startRound()
}
if(commandButton){
 commandButton.onclick=()=>{
  if(recognition)return disableSpeech()
  const Engine=window.SpeechRecognition||window.webkitSpeechRecognition
  if(!Engine){feedback.textContent='Voice commands unavailable in this browser.';return}
  if(!confirm('Enable voice commands? Your browser may send microphone audio, including practice sounds, to its speech service. Say “Mae, start”, “Mae, pause” or “Mae, resume”.'))return
  setup()
  const rec=recognition=new Engine()
  rec.lang='en-US';rec.continuous=true;rec.interimResults=false
  rec.onresult=e=>{
   for(let i=e.resultIndex;i<e.results.length&&recognition===rec;i++)
    if(e.results[i].isFinal)command(e.results[i][0].transcript)
  }
  rec.onerror=e=>{if(recognition===rec&&e.error!=='no-speech')disableSpeech('Voice off · '+e.error)}
  function begin(){
   if(recognition!==rec)return
   try{rec.start()}catch{disableSpeech('Voice unavailable · Try again')}
  }
  rec.onend=()=>{if(recognition===rec)setTimeout(begin,500)}
  commandButton.textContent='Voice off'
  commandButton.setAttribute('aria-pressed','true')
  feedback.textContent='Say “Mae, start”, “Mae, pause”, “Mae, resume” or “Mae, repeat”.'
  begin()
 }
 document.addEventListener('tuning',()=>disableSpeech())
 document.addEventListener('visibilitychange',()=>{if(document.hidden)disableSpeech()})
 window.addEventListener('pagehide',()=>disableSpeech())
 $('#leave').addEventListener('click',()=>disableSpeech())
}
const linkedLesson=ids.indexOf(location.hash.slice(1))
if(linkedLesson>=0)stage=starts[linkedLesson]
$('#meet').click()
})().catch(err=>{console.error(err);$('#meet').textContent='Lessons unavailable · Reload';$('#meet').onclick=()=>location.reload()})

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
const targets=steps.map(s=>s.notes?.trim().split(/\s+/).map(n=>codes[n]))
function mode(){return steps[stage].mode}
const pick=$('#course'),action=$('#action'),bar=$('#meter'),say=$('#say'),key='maePractice1'
let saved={}
try{saved=JSON.parse(localStorage.getItem(key))||{}}catch{}
let stage=Number.isInteger(saved.stage)&&saved.stage>=0&&saved.stage<steps.length?saved.stage:0,done=new Set(saved.done||[]),count=0,ready=false,finished=false,running=false,frameId,origin,score,attempts,total,previous
function lesson(){return starts.findLastIndex(n=>n<=stage)}
function save(){
 try{localStorage.setItem(key,JSON.stringify({stage:finished&&stage<steps.length-1?stage+1:stage,done:[...done]}))}catch{}
 pick.innerHTML=names.map((name,i)=>'<option value="'+i+'">'+(done.has(i)?'✓ ':'')+String(i+1).padStart(2,'0')+'  ·  '+name.replaceAll('&','&amp;').replaceAll('<','&lt;')+'</option>').join('')
 pick.value=lesson()
 $('#prevLesson').disabled=lesson()===0
 $('#nextLesson').disabled=lesson()===starts.length-1
}
function clearTargets(){
 Array.from(pads.children).forEach(b=>b.classList.remove('target'))
 $('#pin').hidden=true
}
function stop(){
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
function target(){
 const t=targets[stage][count],i=t%10,n=Math.floor(t/10)
 clearTargets()
 if(steps[stage].hint){
  if(!n)pads.children[i].classList.add('target')
  else{position($('#pin'),cue(33+n));$('#pin').hidden=false}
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
 if(!begin)return
 if(!mode())target()
 else tip.textContent=mode()==='pulse'?'Count four flashes. Then tap D (3) eight times.':steps[k].backing?'Hear the name on 4. Pluck on 1.':'Count four clicks. Play D (3), A (2), D, A on the downbeats.'
 if(clips[k])speak();else talk.hidden=true
}
function complete(){
 stop();finished=true;done.add(lesson());save();$('#topic').textContent=done.size+' of '+names.length+' complete'
 say.textContent=courses[lesson()].finish;talk.hidden=false
 if(!mode())tip.textContent='Lesson complete'
 bar.textContent='';talk.textContent='Repeat';action.hidden=false;action.textContent=mode()==='piano'&&stage===steps.length-1?'Free play':stage===steps.length-1?'Review course':'Start next lesson'
}
talk.onclick=()=>{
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
function elapsed(){return mode()==='piano'?bed.currentTime:(performance.now()-origin)/1000}
function tick(){
 if(!running)return
 const t=elapsed(),beat=Math.floor(t),slot=beat%4
 if((mode()==='piano'&&bed.ended)||t>=(mode()==='pulse'?12:4+4*total)){
  stop();talk.hidden=false;talk.textContent='Replay';action.textContent='Try again'
  tip.textContent=score.size+' / '+total+' on time · '+(attempts-score.size)+' extra'
  if(score.size>=total*.75&&attempts-score.size<=2)complete()
  else tip.textContent+=' · Aim for '+Math.ceil(total*.75)+' with at most two extras.'
  return
 }
 if(beat!==previous){
  previous=beat;clearTargets()
  const i=mode()==='pulse'||beat%8<4?2:1
  bar.innerHTML=[0,1,2,3].map(v=>'<b class="'+(v===slot?'lit':'')+'">'+(v+1)+'</b>').join('')
  say.textContent=beat<4?'Count in · Start on D after four.':mode()==='pulse'?'Play D on every beat.':(slot===0?'Pluck ':'Let it ring · ')+labels[i]+'   ·   Bar '+Math.floor(beat/4)+' of '+total
  if(steps[stage].backing&&slot===3&&beat<4*total)
   say.textContent='Get ready · '+(beat%8===3?'D (3)':'A (2)')+' on the next beat'
  if(beat>=4&&(mode()==='pulse'||!slot))pads.children[i].classList.add('target')
 }
 frameId=requestAnimationFrame(tick)
}
function cancelRun(){
 stop();talk.hidden=false;talk.textContent='Replay';action.textContent='Restart'
 bar.textContent='';say.textContent=scripts[stage];tip.textContent='Ready for a fresh count-in.'
}
action.onclick=()=>{
 if(finished){
  if(mode()!=='piano'||stage<steps.length-1)return show((stage+1)%steps.length)
  $('#leave').click();song.selectedIndex=1;follow.selectedIndex=1;follow.onchange();song.onchange();return
 }
 if(running)return cancelRun()
 stop();setup();score=new Set();attempts=0;total=mode()==='pulse'?8:(steps[stage].bars||4);previous=-1;running=true
 tip.textContent='Watch the count.';talk.hidden=true;action.textContent='Stop'
 origin=performance.now()
 if(mode()==='piano'){bed.src=steps[stage].backing||tracks[1];bed.onended=()=>{if(running&&bed.currentTime>=total*4+3.95){cancelAnimationFrame(frameId);tick()}};bed.play().catch(()=>{if(running){cancelRun();tip.textContent='Piano unavailable. Try restarting.'}})}
 tick()
}
window.assess=(i,n)=>{
 if(!room.classList.contains('training')||!ready||finished)return
 if(mode()){
  if(!running)return
  const t=elapsed(),step=mode()==='pulse'?1:4,j=Math.round((t-4)/step),delta=t-4-j*step
  if(t<3.65)return
  attempts++
  const want=mode()==='pulse'||j%2===0?2:1
  if(n||i!==want)tip.textContent='Use open '+labels[want]
  else if(j>=total||Math.abs(delta)>.35)tip.textContent=delta<0?'A little early':'A little late'
  else if(score.has(j))tip.textContent='One pluck is enough.'
  else{score.add(j);tip.textContent='On time · '+score.size+' / '+total}
  return
 }
 const t=targets[stage][count]
 if(i+10*n!==t){
 tip.textContent=targets[stage].some(v=>v>=10)?'Try '+steps[stage].notes.trim().split(/\s+/)[count]+' next.':n?'Try an open string.':'You played '+labels[i]+'. Try a '+(i<t?'higher':'lower')+' string.'
 return
 }
 if(++count<targets[stage].length)return target()
 if(stage+1<steps.length&&!starts.includes(stage+1))show(stage+1);else complete()
}
$('#leave').onclick=()=>{stop();room.classList.remove('training');refresh()}
$('#meet').onclick=()=>{piano.pause();$('details').open=false;room.classList.add('training');show(stage,false)}
document.addEventListener('visibilitychange',()=>{if(document.hidden){if(running)cancelRun();voice.pause()}})
new ResizeObserver(()=>{if(ready&&!finished&&!mode()&&targets[stage][count]>=10)target()}).observe(canvas)
const linkedLesson=ids.indexOf(location.hash.slice(1))
if(linkedLesson>=0)stage=starts[linkedLesson]
$('#meet').click()
})().catch(err=>{console.error(err);$('#meet').textContent='Lessons unavailable · Reload';$('#meet').onclick=()=>location.reload()})

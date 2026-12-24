
const $=s=>document.querySelector(s),canvas=$('canvas'),c=canvas.getContext('2d'),pads=$('#pads'),song=$('select'),play=$('#play'),piano=$('audio')
const tracks=["audio/song1.mp3", "audio/song2.mp3", "audio/song3.mp3", "audio/song4.mp3", "audio/song5.mp3", "audio/song6.mp3"]
let ctx,out,bank={},voices=[],held=new Map()
function setup(){
 if(!ctx){
 ctx=new AudioContext()
 out=ctx.createDynamicsCompressor();out.threshold.value=-16;out.ratio.value=4;out.attack.value=.004;out.release.value=.18;out.connect(ctx.destination)
 }
 if(ctx.state==='suspended')ctx.resume()
}
function sample(midi,s){
 const id=midi+'-'+s
 if(bank[id])return bank[id]
 const rate=24000,b=ctx.createBuffer(1,rate*3,rate),a=b.getChannelData(0),f=440*2**((midi-69)/12),pi=2*Math.PI
 function mode(hz,amp,decay,phase=0){
 let w=pi*hz/rate,r=Math.exp(-decay/rate),k=2*r*Math.cos(w),q=r*r,u=amp*Math.sin(phase-w)/r,v=amp*Math.sin(phase)
 for(let i=0;i<Math.min(a.length,rate*8/decay);i++){a[i]+=v;let next=k*v-q*u;u=v;v=next}
 }
 for(let h=1;h<=38;h++){
 const hz=f*h*Math.sqrt(1+.000022*h*h),res=1+.42*Math.exp(-(((hz-109)/24)**2))+.26*Math.exp(-(((hz-211)/40)**2))
 mode(hz,.49*res*Math.sin(Math.PI*h*(.194+s*.014))/h**1.43,1.55+f*.003+h**1.6*.21,.21*h)
 }
 for(let hz of [68,101,119,174,221,318,485,830])mode(hz, .041,20+hz*.06,Math.random()*6)
 let noise=0
 for(let i=0;i<4800;i++){noise=.72*noise+.28*(Math.random()-.5);a[i]=(a[i]+noise*.23*Math.exp(-i/410))*Math.min(1,i/72)}
 return bank[id]=b
}
function mute(s){
 const v=voices[s];if(!v)return
 v.g.gain.setTargetAtTime(.0001,ctx.currentTime,.023);v.src.stop(ctx.currentTime+.14);voices[s]=null
}
function pluck(s,n,power=1){
 if(window.tuneString){window.tuneString(s);return}
 setup();mute(s)
 const src=ctx.createBufferSource(),g=ctx.createGain(),now=ctx.currentTime
 src.buffer=sample(28+5*s+n,s);src.detune.setValueAtTime(14+Math.random()*4,now);src.detune.setTargetAtTime(Math.random()*2-1,now,.035)
 g.gain.value=power;src.connect(g).connect(out);src.start();voices[s]={src,g}
 mark(s,n);window.assess?.(s,n)
}

const x=(i,y)=>800-[370,388,406,425][i]-[-11,-4,3.5,10][i]*y/359
let w,h,scale,offset,raf,notes=[],timers=[],clearNote
new ResizeObserver(()=>{
 w=canvas.clientWidth;h=canvas.clientHeight;scale=h/450;offset=w/2-400*scale
 canvas.width=w*devicePixelRatio;canvas.height=h*devicePixelRatio
 c.setTransform(devicePixelRatio*scale,0,0,devicePixelRatio*scale,devicePixelRatio*offset,0)
}).observe(canvas)
function mark(i,n){
 notes[i]={start:performance.now(),y:n?18+480*(1-2**(-n/12)):319}
 let m=28+i*5+n
 $('output').textContent='C C♯ D E♭ E F F♯ G A♭ A B♭ B'.split(' ')[m%12]+(Math.floor(m/12)-1)
 clearTimeout(clearNote);clearNote=setTimeout(()=>$('output').textContent='',1800)
 let b=pads.children[i];b.classList.add('hit');clearTimeout(timers[i]);timers[i]=setTimeout(()=>b.classList.remove('hit'),230)
 if(!raf)raf=requestAnimationFrame(frame)
}
function frame(now){
 c.clearRect(-1000,-10,3000,500);raf=0
 notes.forEach(({start,y},i)=>{
 let t=(now-start)/1000;if(t>1.3)return
 let k=Math.exp(-3*t);c.globalAlpha=Math.min(1,k*2);c.strokeStyle='#ffebbd';c.lineWidth=1;c.beginPath()
 for(let j=0;j<=359;j+=2)c.lineTo(x(i,j)+4*k*Math.sin(j/359*Math.PI)*Math.sin(93*t),j)
 c.stroke();c.beginPath();c.arc(x(i,y),y,4+9*(1-k),0,Math.PI*2);c.stroke();c.globalAlpha=1
 if(!raf)raf=requestAnimationFrame(frame)
 })
}
for(let i=0;i<4;i++){
 const b=document.createElement('button');b.textContent='EADG'[i];b.dataset.key=4-i;b.title='Open '+b.textContent+' · '+(4-i)
 b.onpointerdown=e=>{if(e.button===0)pluck(i,0)};b.onclick=e=>{if(!e.detail)pluck(i,0)};pads.append(b)
}
function hit(e){
 const r=canvas.getBoundingClientRect(),y=(e.clientY-r.top)/scale,u=(e.clientX-r.left-offset)/scale
 if(y>386||u<x(3,y)-15||u>x(0,y)+15)return
 const s=[0,1,2,3].sort((a,b)=>Math.abs(u-x(a,y))-Math.abs(u-x(b,y)))[0]
 const n=y>=267?0:Math.max(0,Math.min(12,Math.round(-12*Math.log2(1-(y-18)/480))))
 return {s,n}
}
function touch(e){
 let a=hit(e),b=held.get(e.pointerId)
 if(!a)return
 if(b&&b.s===a.s&&b.n===a.n)return
 if(b&&b.s!==a.s)for(let i=b.s+Math.sign(a.s-b.s);i!==a.s;i+=Math.sign(a.s-b.s))pluck(i,a.n,.8)
 pluck(a.s,a.n,e.pointerType==='pen'?.5+e.pressure:1);held.set(e.pointerId,a)
}
canvas.onpointerdown=e=>{if(e.button===0){canvas.setPointerCapture(e.pointerId);touch(e)}}
canvas.onpointermove=e=>{canvas.style.cursor=hit(e)?'crosshair':'default';if(canvas.hasPointerCapture(e.pointerId))touch(e)}
canvas.onlostpointercapture=e=>held.delete(e.pointerId)
window.onkeydown=e=>{
 if(e.key==='Escape')$('details').open=false
 if(e.repeat||e.metaKey||e.altKey||e.ctrlKey||e.target.tagName==="SELECT")return
 let j='awsedftgyhujk'.indexOf(e.key.toLowerCase())
 if(j>=0)pluck(Math.floor(j/5),j%5)
 if(/^[1-4]$/.test(e.key))pluck(4-Number(e.key),0)
 if(e.code==='Space'&&!e.target.matches('button,summary')){e.preventDefault();voices.forEach((_,i)=>mute(i));notes=[]}
}
const parts=[[[3.2, 38], [4.8, 33], [6.4, 38], [8.0, 33], [9.6, 38], [11.2, 33], [12.8, 38], [14.4, 33], [16.0, 43], [17.6, 38], [19.2, 43], [20.8, 38], [22.4, 38], [24.0, 33], [25.6, 38], [27.2, 33], [28.8, 33], [30.4, 28], [32.0, 43], [33.6, 38], [35.2, 38], [36.8, 33], [38.4, 33], [40.0, 28], [41.6, 38], [43.2, 33], [44.8, 38], [46.4, 33], [48.0, 38], [49.6, 33], [51.2, 38], [52.8, 33], [54.4, 43], [56.0, 38], [57.6, 43], [59.2, 38], [60.8, 38], [62.4, 33], [64.0, 38], [65.6, 33], [67.2, 33], [68.8, 28], [70.4, 43], [72.0, 38], [73.6, 38], [75.2, 33], [76.8, 33], [78.4, 28]],[[4, 38], [8, 33], [12, 38], [16, 33], [20, 38], [24, 33], [28, 38], [32, 33], [36, 38], [40, 33], [44, 38], [48, 33], [52, 38], [56, 33], [60, 38], [64, 33]],[[0, 36], [0.9941, 43], [2.0045, 33], [3.0035, 40], [3.9947, 38], [4.9991, 45], [5.9988, 31], [6.9961, 38], [7.9984, 36], [8.995, 43], [9.9993, 38], [10.9952, 45], [12.0043, 31], [13.0041, 38], [13.9957, 36], [15.0007, 43], [16.0046, 36], [17.0003, 43], [18.0004, 33], [19.0047, 40], [20.0027, 38], [20.9995, 45], [21.995, 31], [22.9997, 38], [23.9953, 41], [24.995, 36], [26.0002, 42], [26.9978, 36], [27.9993, 36], [29.0046, 43], [29.9984, 31], [31.0057, 38], [31.9952, 41], [32.9949, 36], [34.0001, 41], [34.9972, 36], [35.9974, 36], [36.9961, 43], [37.9981, 36], [39.0002, 43], [40.0007, 38], [40.9983, 45], [42.001, 38], [42.9956, 45], [43.9986, 31], [45.004, 38], [46.006, 36], [47.0052, 43], [48.0006, 41], [48.9946, 36], [50.0042, 42], [50.9982, 36], [51.999, 36], [53.0037, 43], [54.0025, 33], [54.9993, 40], [56.003, 38], [57.0033, 45], [58.0018, 31], [59.0009, 38], [59.9979, 36], [61.0025, 43], [61.9975, 36], [62.996, 43]], [[0, 38], [1.9945, 34], [4.0011, 41], [5.9972, 36], [7.9943, 31], [9.995, 33], [12.001, 38], [14.006, 33], [16.0033, 38], [18.0036, 34], [19.9943, 41], [21.9988, 36], [23.9961, 31], [25.9983, 33], [28.0032, 38], [30.0003, 38], [31.9987, 38], [34.0004, 34], [36.0016, 41], [38.0012, 36], [39.9943, 31], [41.9982, 33], [44.0003, 38], [46.0036, 33], [48.0048, 38], [50.004, 34], [52.0005, 41], [54.0028, 36], [56.0026, 31], [58.0059, 33], [60.0014, 38], [61.9973, 38]], [[0, 36], [0.4957, 43], [0.9941, 46], [1.5048, 43], [1.9969, 41], [2.5001, 48], [3.0011, 51], [3.4986, 48], [3.9974, 36], [4.4964, 43], [5.0046, 46], [5.4985, 43], [5.9964, 36], [6.495, 43], [6.9942, 46], [7.5, 43], [7.9947, 41], [8.5013, 48], [8.9972, 51], [9.506, 48], [10.0033, 41], [10.4982, 48], [11.001, 51], [11.4988, 48], [11.9951, 36], [12.4952, 43], [12.9943, 46], [13.5037, 43], [14.0043, 43], [14.502, 50], [15.0041, 53], [15.4946, 50], [16.0013, 36], [16.4983, 43], [17.0007, 46], [17.495, 43], [18.0026, 41], [18.5046, 48], [18.9952, 51], [19.5003, 48], [19.9987, 36], [20.4998, 43], [21.0004, 46], [21.4943, 43], [21.9976, 36], [22.5026, 43], [23.0024, 46], [23.4999, 43], [24.0045, 41], [24.5012, 48], [25.0021, 51], [25.4948, 48], [25.998, 41], [26.4941, 48], [27.0011, 51], [27.5058, 48], [28.0053, 36], [28.4985, 43], [28.9996, 46], [29.4984, 43], [30.0036, 43], [30.497, 50], [31.0013, 53], [31.4947, 50], [32.0056, 36], [32.4978, 43], [33.0013, 46], [33.4982, 43], [33.9988, 41], [34.496, 48], [34.9963, 51], [35.5019, 48], [36.0005, 36], [36.4942, 43], [36.9996, 46], [37.4979, 43], [37.9945, 36], [38.496, 43], [39.0039, 46], [39.5018, 43], [39.9962, 41], [40.5044, 48], [40.9941, 51], [41.4942, 48], [41.9968, 41], [42.503, 48], [43.0012, 51], [43.5051, 48], [43.9966, 36], [44.5022, 43], [45.0042, 46], [45.5052, 43], [46.005, 43], [46.495, 50], [47.0047, 53], [47.5056, 50], [48.001, 36], [48.504, 43], [48.9956, 46], [49.4944, 43], [50.002, 41], [50.501, 48], [51.0035, 51], [51.4958, 48], [52.0056, 36], [52.497, 43], [53.0054, 46], [53.4942, 43], [53.9977, 36], [54.4961, 43], [55.0052, 46], [55.5017, 43], [56.0025, 41], [56.5007, 48], [56.9949, 51], [57.5025, 48], [58.0002, 41], [58.4944, 48], [58.9978, 51], [59.4975, 48], [59.9994, 36], [60.5054, 43], [61.0054, 46], [61.5018, 43], [62.0058, 43], [62.4944, 50], [62.9941, 53], [63.5009, 50]]]
const guide=$('#guide'),follow=$('#follow'),slow=$('#slow')
let enabled=true,rate=1,current='',loop=0

parts.push([[0.0, 43], [1.3333, 38], [2.6667, 43], [4.0, 38], [5.3333, 43], [6.6667, 38], [8.0, 43], [9.3333, 38], [10.6667, 36], [12.0, 43], [13.3333, 36], [14.6667, 43], [16.0, 43], [17.3333, 38], [18.6667, 43], [20.0, 35], [21.3333, 38], [22.6667, 33], [24.0, 36], [25.3333, 43], [26.6667, 43], [28.0, 38], [29.3333, 43], [30.6667, 38]]);
function cue(m){
 let i=Math.min(3,Math.floor((m-28)/5)),n=m-28-i*5
 return {i,n,y:n?18+480*(1-2**(-n/12)):319,name:'C C♯ D E♭ E F F♯ G A♭ A B♭ B'.split(' ')[m%12]}
}
function position(el,a){
 el.style.left=offset+scale*x(a.i,a.y)+'px';el.style.top=scale*a.y+'px';el.textContent=a.name
}
let lastCue='',autoVoice=null
function hush(){
 if(autoVoice && voices[autoVoice.s]===autoVoice.v)mute(autoVoice.s)
 autoVoice=null
}
function demonstrate(list,t){
 if(follow.selectedIndex!==2||piano.paused||piano.seeking||piano.readyState<2)return
 const i=list.findLastIndex(row=>row[0]<=t)
 if(i<0){lastCue='';return}
 const key=song.selectedIndex+'-'+i
 if(key===lastCue)return
 lastCue=key
 if(t-list[i][0]>.16)return
 const {s,n}=finger(list[i][1])
 hush();pluck(s,n,.92)
 autoVoice={s,v:voices[s]}
}
function finger(m){const a=cue(m);return {s:a.i,n:a.n}}
function refresh(){
 cancelAnimationFrame(loop)
 const list=parts[song.selectedIndex],t=piano.currentTime
 demonstrate(list,t)
 const blues=song.selectedIndex===0,easy=song.selectedIndex<2
 if(easy){
  const clock=t/(blues?.8:1),pulse=Math.floor(clock),beat=pulse%4,intro=pulse<4,attack=beat===0||(blues&&beat===2)
  const i=Math.max(0,Math.floor((pulse-4)/(blues?2:4)))%list.length
  const a=cue(list[i][1]),b=cue(list[(i+1)%list.length][1])
  const chord='DDDDGGDDAGDA'[Math.floor(i/2)%12]
  guide.hidden=!enabled||!piano.src
  const id=['easy',blues,pulse,w,h,guide.hidden].join('/')
  if(current!==id){
   current=id
   $('#guide small').textContent=intro?'Count in':(blues?chord+'7 · ':'')+(attack?'Pluck once':'Let it ring')
   $('#guide b').textContent=intro?String(4-beat):'Open '+a.name
   $('#guide em').textContent=intro?'Start on D · key 2':'Beat '+(beat+1)+' / 4 · Next '+b.name+' ('+(4-b.i)+')'
   $('#now').hidden=intro||!attack
   $('#after').hidden=false
   position($('#now'),a);position($('#after'),intro?a:b)
   Array.from(pads.children).forEach((btn,k)=>btn.classList.toggle('cue',!guide.hidden&&!intro&&attack&&k===a.i))
  }
  guide.style.setProperty('--beat',1+clock%1);guide.style.setProperty('--fade',1-clock%1)
  if(enabled&&!piano.paused)loop=requestAnimationFrame(refresh)
  return
 }
 let j=list.findIndex(a=>a[0]>t)-1
 if(j<0)j=list.length-1
 const next=(j+1)%list.length,a=cue(list[j][1]),b=cue(list[next][1])
 guide.hidden=!enabled||!piano.src
 const id=[song.selectedIndex,j,w,h,guide.hidden].join('/')
 if(current!==id){
 current=id
 $('#now').hidden=false;$('#guide small').textContent='Play now'
 Array.from(pads.children).forEach((btn,i)=>btn.classList.toggle('cue',!guide.hidden&&i===a.i))
 position($('#now'),a);position($('#after'),b)
 $('#after').hidden=a.i===b.i&&Math.abs(a.y-b.y)*scale<30
 $('#guide b').textContent=(a.n?a.name+' on '+'EADG'[a.i]:'Open '+a.name)
 $('#guide em').textContent='Next  '+(b.n?b.name+' on '+'EADG'[b.i]:'open '+b.name)
 }
 const phase=(t-list[j][0])/((next?list[next][0]:(piano.duration||64))-list[j][0])
 guide.style.setProperty('--beat',1+phase*.7);guide.style.setProperty('--fade',1-phase)
 if(enabled&&!piano.paused)loop=requestAnimationFrame(refresh)
}
follow.onchange=()=>{
 hush();lastCue='';enabled=follow.selectedIndex!==0
 if(follow.selectedIndex===2)setup()
 follow.blur();refresh()
}
piano.addEventListener('pause',hush)
piano.addEventListener('seeking',()=>{hush();lastCue=''})
slow.onclick=()=>{rate=rate===1?.65:1;piano.playbackRate=rate;slow.textContent=rate===1?'Slow down':'Resume speed';slow.setAttribute('aria-pressed',rate!==1)}
for(const event of ['play','pause','seeked','loadedmetadata'])piano.addEventListener(event,refresh)
new ResizeObserver(refresh).observe(canvas)
piano.volume=.33
function load(){hush();lastCue="";piano.src=tracks[song.selectedIndex]}
function start(){if(follow.selectedIndex===2)setup();piano.playbackRate=rate;piano.play().catch(e=>{if(e.name!=='AbortError')$('output').textContent='Retry'})}
play.onclick=()=>{if(!piano.src)load();if(piano.paused)start();else piano.pause()}
song.onchange=()=>{$('#lesson').textContent=['12-bar blues · 75 BPM','Open D & A · 60 BPM'][song.selectedIndex]||(song.selectedIndex===5?'G blues · 90 BPM':'Piano rolls');load();start();song.blur()}
piano.onplay=piano.onpause=()=>{play.textContent=piano.paused?'▶':'Ⅱ';play.classList.toggle('on',!piano.paused);play.setAttribute('aria-label',piano.paused?'Play piano':'Pause piano')}
document.onvisibilitychange=()=>{if(document.hidden)piano.pause()}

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
function reset(message){
 history=[]
 status.textContent=message
 el('tuneReading').textContent='— Hz'
 el('needle').hidden=true
 panel.classList.remove('matched')
}
function choose(i){
 selected=i
 buttons.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)))
 el('targetPitch').textContent='EADG'[i]+' · '+strings[i].toFixed(2)+' Hz'
 reset(stream?'Pluck the selected string':'Microphone off')
}
buttons.forEach((b,i)=>b.onclick=()=>choose(i))
function stop(message='Microphone off'){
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
 if(!hz){reset('Pluck one open string');return}
 history.push(hz)
 if(history.length>5)history.shift()
 if(history.length<3)return
 const mid=[...history].sort((a,b)=>a-b)[Math.floor(history.length/2)]
 if(Math.abs(1200*Math.log2(hz/mid))>24){reset('Let the note settle');return}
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
 panel.classList.toggle('matched',ok)
 status.textContent=ok?'In tune':diff<0?'Flat · raise pitch slightly':'Sharp · lower pitch slightly'
}
mic.onclick=async()=>{
 if(context){stop();return}
 const id=++token
 try{
  if(!navigator.mediaDevices?.getUserMedia){reset('Open this page in a browser over HTTPS to use the mic.');return}
  context=new AudioContext()
  mic.textContent='Cancel'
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
  reset('Pluck the selected string')
  timer=setInterval(()=>{analyser.getFloatTimeDomainData(data);update(detect(data,rate))},80)
 }catch(e){
  if(token===id)stop(e.name==='NotAllowedError'?'Allow microphone access in site settings and retry.':'Check your microphone connection and try again.')
 }
}
el('openTuner').onclick=()=>{
 document.dispatchEvent(new Event('tuning'))
 piano.pause()
 panel.showModal()
}
el('closeTuner').onclick=()=>panel.close()
panel.addEventListener('close',()=>stop())
panel.addEventListener('keydown',e=>e.stopPropagation())
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()})
window.addEventListener('pagehide',()=>stop())
choose(1)
if(location.hash==='#tuner')el('openTuner').click()
})()
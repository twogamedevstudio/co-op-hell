'use strict';
// Render the web game's oscillator and deterministic band-pass noise recipes to
// short stereo PCM clips. No microphone, device audio capture or network asset.
const path=require('node:path'),fs=require('node:fs');
const hz=32000;
const monoNoise=Float32Array.from({length:22050},((seed)=>()=>{
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2147483648-1;
})(0x2fa7));
const TAU=Math.PI*2;
function recipe(score,name,words){
  const tracks=[];
  let offset=0;
  const tone=(start,delay,length,wave='triangle',gain=.12,end=start,pan=0)=>
    tracks.push({start,at:offset+delay,length,wave,gain,end,pan});
  const scrape=(start,end,length,gain)=>tone(start,0,length,'noise',gain,end);
  if(words){
    if(words.role==='narrator')return tracks;
    for(const beat of words.beats??[]){
      offset=beat.at/1000;score.word(words.role,beat,tone);
    }
  }else score.play(name,tone,scrape);
  return tracks;
}
function render(tracks){
  const duration=Math.max(.04,...tracks.map(t=>t.at+t.length+.024));
  if(!Number.isFinite(duration)||duration>30)throw Error('Invalid audio length '+duration);
  const frames=Math.ceil(duration*hz),pcm=new Float32Array(frames*2);
  for(const {start,end,wave,at,length,gain,pan} of tracks){
    if(![start,end,at,length,gain,pan].every(Number.isFinite)||Math.min(start,end,length,gain)<=0||at<0)
      throw Error('Invalid tone values');
    const first=Math.round(at*hz),count=Math.ceil(length*hz);
    const left=Math.cos((pan+1)*Math.PI/4),right=Math.sin((pan+1)*Math.PI/4);
    const attack=wave==='noise'?.018:.008;
    let phase=0,x1=0,x2=0,y1=0,y2=0;
    for(let j=0;j<count;j++){
      const t=j/hz,f=start*(end/start)**(t/length);
      const level=.0001*(gain/.0001)**(t<=attack?t/attack:(length-t)/(length-attack));
      let sample;
      if(wave==='noise'){
        const u=t*22050,i=Math.floor(u),a=monoNoise[i%22050];
        const x=a+(monoNoise[(i+1)%22050]-a)*(u-i);
        const w=TAU*f/hz,alpha=Math.sin(w)/(2*.85);
        sample=(alpha*(x-x2)+2*Math.cos(w)*y1-(1-alpha)*y2)/(1+alpha);
        x2=x1;x1=x;y2=y1;y1=sample;
      }else{
        sample=wave==='triangle'?1-4*Math.abs(phase-.5):wave==='square'?(phase<.5?1:-1):
          wave==='sawtooth'?2*phase-1:Math.sin(phase*TAU);
        phase=(phase+f/hz)%1;
      }
      const write=(first+j)*2,scaled=sample*level;
      pcm[write]+=scaled*left;pcm[write+1]+=scaled*right;
    }
  }
  return pcm;
}
function waveFile(samples){
  const b=Buffer.alloc(44+samples.length*2);
  b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);
  b.writeUInt16LE(1,20);b.writeUInt16LE(2,22);b.writeUInt32LE(hz,24);
  b.writeUInt32LE(hz*4,28);b.writeUInt16LE(4,32);b.writeUInt16LE(16,34);
  b.write('data',36);b.writeUInt32LE(b.length-44,40);
  let peak=0;
  for(let i=0;i<samples.length;i++){
    const value=samples[i];
    if(!Number.isFinite(value))throw Error('Invalid PCM sample');
    peak=Math.max(Math.abs(value),peak);
    b.writeInt16LE(Math.round(Math.max(-1,Math.min(1,value))*32767),44+2*i);
  }
  if(peak<.0005||peak>1)throw Error('Silent or clipped sound: '+peak);
  return b;
}
function clips(w,write){
  const s=w.HellScore,story=w.HellMoonStory;
  const ids=new Set(['note0','note1','note2','click',...Array.from(s.play.toString().matchAll(/case '([A-Za-z0-9]+)'/g),m=>m[1])]);
  let count=0;
  function save(name,shot){
    const tracks=recipe(s,name,shot);
    if(!tracks.length)return;
    write(name,waveFile(render(tracks)));count++;
  }
  for(const key of ids)save(key);
  for(const shot of [...story.introShots,...story.outroShots,...story.restoredShots,story.encore]){
    for(const signal of shot.signals)if(!ids.has(signal.sound))throw Error('Missing cue '+signal.sound);
    save('line_'+(shot===story.encore?'encore':shot.id),shot);
  }
  return count;
}
function exportAudio(w,folder){
  fs.mkdirSync(folder,{recursive:true});
  const count=clips(w,(name,bytes)=>fs.writeFileSync(path.join(folder,name+'.wav'),bytes));
  console.log(count+' effects and dialogue rhythms exported');
}
module.exports={clips,hz,recipe,render,waveFile,exportAudio};

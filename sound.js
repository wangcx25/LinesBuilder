'use strict';
// A small Web Audio score and a separate cab mixer. The audio clock stays in
// real time even when the timetable runs at 50x.
const soundscape=(()=>{
  let ac,master,music,cab,fx,noiseBuffer,motor,roll,air,brakes,rain,hum;
  let beat=0,nextNote=0,nextJoint=0,lastMode='',lastPassing=null;
  const volume=(name)=>((state?.[name]??(name==='music'?55:75))/100)**1.45;
  function bus(output){
    const g=ac.createGain();g.gain.value=0;g.connect(output);return g
  }
  function glide(param,value,t=.07){
    param.setTargetAtTime(value,ac.currentTime,t)
  }
  function noiseSource(hz,q,loop,out){
    const src=ac.createBufferSource(),filter=ac.createBiquadFilter();
    filter.type='bandpass';filter.frequency.value=hz;filter.Q.value=q;
    src.buffer=noiseBuffer;src.loop=loop;
    const gain=bus(out);src.connect(filter);filter.connect(gain);
    if(loop)src.start(0,Math.random()*1.8);
    return {src,filter,gain:gain.gain}
  }
  function oscillator(hz,type,out){
    const src=ac.createOscillator(),gain=bus(out);
    src.type=type;src.frequency.value=hz;src.connect(gain);
    return {src,gain:gain.gain}
  }
  function pulse(v,at,duration,amp,attack){
    v.gain.setValueAtTime(0,at);
    v.gain.linearRampToValueAtTime(amp,at+attack);
    v.gain.exponentialRampToValueAtTime(.00001,at+duration);
    v.src.start(at);v.src.stop(at+duration+.01)
  }
  function note(hz,at,duration,amp,type='sine',out=fx,attack=.012,end=hz){
    const v=oscillator(hz,type,out);
    if(hz!==end){
      v.src.frequency.setValueAtTime(hz,at);
      v.src.frequency.exponentialRampToValueAtTime(end,at+duration*.72)
    }
    pulse(v,at,duration,amp,attack)
  }
  function burst(hz,at,duration,amp,out=fx,q=.9){
    pulse(noiseSource(hz,q,false,out),at,duration,amp,.004)
  }
  function unlock(){
    if(!ac){
      const Audio=window.AudioContext||window.webkitAudioContext;
      if(!Audio)return;
      try{ac=new Audio()}catch{return}
      const limiter=ac.createDynamicsCompressor();limiter.connect(ac.destination);
      master=bus(limiter);music=bus(master);cab=bus(master);fx=bus(master);
      noiseBuffer=ac.createBuffer(1,ac.sampleRate*3,ac.sampleRate);
      const samples=noiseBuffer.getChannelData(0);
      for(let i=0;i<samples.length;i++)samples[i]=2*Math.random()-1;
      motor=oscillator(42,'triangle',cab);motor.src.start();
      hum=oscillator(80,'sine',cab);hum.src.start();
      roll=noiseSource(140,.7,true,cab);air=noiseSource(620,.55,true,cab);
      brakes=noiseSource(2750,6,true,cab);rain=noiseSource(2600,.6,true,cab);
      setInterval(update,65);
    }
    if(ac.state==='suspended')ac.resume().catch(()=>{});
    update()
  }
  // Broken chords with a softly struck upper partial.
  const chords=[[146.83,220,293.66,369.99],[123.47,185,293.66,369.99],
    [98,146.83,246.94,329.63],[110,164.81,246.94,293.66],
    [146.83,220,329.63,369.99],[110,185,220,293.66],
    [98,146.83,220,246.94],[110,164.81,220,329.63]];
  function score(at){
    const step=beat%8,chord=chords[Math.floor(beat/8)%chords.length];
    if(!step){
      chord.forEach((hz,i)=>note(hz,at+i*.064,6,.045,'sine',music,.82));
      note(chord[0]/2,at,5,.049,'sine',music,.31)
    }
    const key=[1,2,3,-1,2,1,-1,3][step];
    if(key!==-1&&(step<3||Math.random()>.27)){
      const hz=chord[key]*(beat%16>=8&&step===2?2:1);
      note(hz,at,2.9,.087,'sine',music,.024);
      note(hz*2.003,at,1.37,.023,'sine',music,.009);
      note(hz*3,at,.43,.008,'sine',music,.005)
    }
    beat++
  }
  function joint(at,tunnel,bridge,speed,out=cab){
    const tone=tunnel?101:bridge?176:133;
    for(const delay of [0,.135-.055*speed]){
      const a=at+delay,g=(delay?.78:1)*(.42+.58*speed);
      burst(930,a,.105,g*.33,out);burst(238,a,.21,g*.63,out);
      note(tone,a,.18,g*.136,'sine',out,.003,tone*.61);
      note(bridge?1250:786,a,.12,g*.036,'sine',out,.002);
      if(tunnel||bridge)burst(444,a+.097,.27,g*.24,out)
    }
  }
  function update(){
    if(!ac)return;
    const now=ac.currentTime,active=state?.sound&&!document.hidden;
    const mode=!active?'off':!driving?'map':trip.paused?'off':'cab';
    if(lastMode!==mode){
      glide(master.gain,mode==='off'?0:.85,.025);
      nextNote=now+.075;nextJoint=now+.08;lastMode=mode
    }
    glide(fx.gain,volume('effects'));
    glide(music.gain,mode==='map'?volume('music'):0,.23);
    glide(cab.gain,mode==='cab'?volume('effects'):0,.04);
    if(mode==='map'&&volume('music')){
      if(nextNote<now)nextNote=now;
      while(nextNote<now+.18){score(nextNote);nextNote+=.53}
    }
    if(mode!=='cab')return;
    const v=trip.v,k=sat(v/112),t=trip.l.points[sceneIndex(trip.l,trip.d)].t;
    const tunnel=t===2,bridge=t===3||t===9;
    glide(motor.src.frequency,38+125*k);glide(hum.src.frequency,72+256*k);
    glide(motor.gain,.014+.04*k+(trip.power?.034:0));glide(hum.gain,.011+.016*k);
    glide(roll.filter.frequency,106+180*k);
    glide(roll.gain,Math.sqrt(k)*(tunnel?.56:bridge?.44:.31));
    glide(air.gain,k*(tunnel?.19:.114)+(tunnel?0:weatherLevel('暴风雪')*(.19+.057*Math.sin(trip.clock*2.4))));
    glide(brakes.gain,trip.brake&&v>2?.089:0);
    glide(rain.gain,tunnel?0:.043*weatherLevel('雨'));
    if(v<2)nextJoint=now+.06;
    else{
      nextJoint=clamp(nextJoint,now,now+max(.31,31/v));
      while(nextJoint<now+.145){
        joint(nextJoint,tunnel,bridge,k);nextJoint+=clamp(38/v,.29,1.25)
      }
    }
    for(const train of trip.traffic.opposing){
      const gap=(train.initial/OPTICAL-trip.d-trip.elapsed*train.speed/3600)*1000;
      if(train!==lastPassing&&gap<max(30,state.rate*5)&&gap>-40){
        lastPassing=train;burst(410,now,.81,.44,cab);burst(145,now+.06,.86,.46,cab)
      }
    }
  }
  function cue(kind,side=0){
    if(!ac||!state?.sound||document.hidden)return;
    const at=ac.currentTime+.007;
    const bells=(list,volume=.112)=>list.forEach((hz,i)=>{
      note(hz,at+i*.105,.63,volume);
      note(hz*2.01,at+i*.105,.21,volume*.25)
    });
    // Route outdoor sounds through the cab bus, including mute and pause.
    function outside(){
      if(!ac.createStereoPanner||!side)return cab;
      const node=ac.createStereoPanner();node.pan.value=side*.64;node.connect(cab);
      setTimeout(()=>node.disconnect(),3200);
      return node
    }
    switch(kind){
      case 'ship':{
        const dest=outside();
        for(const hz of [109,146,218,292])note(hz,at,2.46,hz<160?.15:.048,'triangle',dest,.19,hz*.976);
        burst(280,at,.94,.146,dest);
        break
      }
      case 'oncoming':{
        const dest=outside();
        for(const hz of [370,440,554]){
          note(hz,at,1.18,.077,'triangle',dest,.065,hz*.88);
          note(hz,at+.32,.88,.042,'sine',dest,.08,hz*.85)
        }
        break
      }
      case 'bell':
        for(let j=0;j<4;j++){
          note(812,at+j*.41,.64,.072,'sine',cab);
          note(1312,at+j*.41,.41,.047,'sine',cab)
        }
        break;
      case 'chirp':{
        const dest=outside();
        for(let j=0;j<3;j++)note(2430+j*124,at+j*.155,.124,.017,'sine',dest,.035,3520);
        break
      }
      case 'town':bells([392,493.88],.068);break;
      case 'survey':burst(1790,at,.105,.12);note(620,at,.14,.073,'triangle',fx,.006,890);break;
      case 'store':bells([587.33,739.99,880]);break;
      case 'station':bells([440,554.37,659.26]);break;
      case 'built':
        for(let k=0;k<3;k++)joint(at+k*.17,false,true,.52,fx);
        bells([293.66,369.99,440,587.33]);break;
      case 'points':
        joint(at,false,true,.8);joint(at+.195,false,false,.64);
        burst(1820,at+.044,.15,.19,cab);break;
      case 'arrive':bells([659.26,523.25,587.33,392]);break;
      case 'depart':bells([392,523.25,659.26]);burst(1690,at+.2,.66,.16);break;
      case 'horn':
        for(const f of [311.13,369.99,466.16]){
          note(f,at,1.52,.142,'triangle',fx,.12,f*.988);
          note(f*2,at,1.3,.043,'sine',fx,.094)
        }
        burst(750,at,.97,.17);break;
      case 'down':burst(1480,at,.58,.23);break;
      case 'up':note(146,at,.13,.117,'triangle',fx,.004,82);burst(433,at,.085,.2);break;
      default:burst(1190,at,.075,.127);note(533,at,.085,.048,'sine',fx,.003,372)
    }
  }
  document.addEventListener('visibilitychange',update);
  for(const event of ['pointerdown','keydown'])document.addEventListener(event,unlock,true);
  document.addEventListener('click',e=>{
    const button=e.target.closest('button');
    if(!button||button.dataset.key||button.id==='horn'||button.id==='sound')return;
    cue(button.classList.contains('town')?'town':button.dataset.action?.startsWith('append')?'survey':'click')
  },true);
  return {cue,update,unlock}
})();

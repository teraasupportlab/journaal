"use strict";
const CHANNELS = [
  {channel:"UC5xziMuoFAOpX9mwUVhe2Jw", name:"NOS Nieuws", count:3, url:"https://www.youtube.com/@NOS/videos"},
  {channel:"UCch2JvY2ZSwcjf5gb93HGQw", name:"NOS Journaal in Makkelijke Taal", count:1, url:"https://www.youtube.com/@NOSJournaalinMakkelijkeTaal/videos"}
];
const $=id=>document.getElementById(id);
const valid=id=>/^[\w-]{11}$/.test(id||"");
let player, ready=false, source=0, phase="boot", candidates=[], seen=new Set(), completed=0, active="", title="";
let serial=0, timer=0, poll=0, reloader=0, oldList="", cued=false, attempt=0, havePlayed=false;
let lastTime=-1, lastMovement=Date.now(), failures=0, sourceSuccesses=0;
let playlistOptions=[], playlistIndex=0, playlistOffset=0, lastPlaylistKey="", playlistKey="";
let playlistError=false, lastPlaylistSource=1;
const regularLists=[
  {listType:"playlist",list:"UULF5xziMuoFAOpX9mwUVhe2Jw",label:"reguliere NOS-video's"},
  {listType:"playlist",list:"UU5xziMuoFAOpX9mwUVhe2Jw",label:"alle NOS-uploads"},
  {listType:"user_uploads",list:"NOS",label:"NOS-kanaal"}
];
const offsets=[0,1,3];
let wantSound=new URLSearchParams(location.search).get("geluid")==="aan", muted=!wantSound;
const status=s=>$("status").textContent=s;
const clear=()=>{clearTimeout(timer);clearInterval(poll);timer=0;poll=0;};
function now(){
  const time=new Date(), zone="Europe/Amsterdam";
  $("clock").textContent=new Intl.DateTimeFormat("nl-NL",{timeZone:zone,hour:"2-digit",minute:"2-digit"}).format(time);
  $("date").textContent=new Intl.DateTimeFormat("nl-NL",{timeZone:zone,weekday:"short",day:"numeric",month:"long",year:"numeric"}).format(time);
}
now();setInterval(now,1000);
function progress(p){p=Math.round(Math.min(100,Math.max(0,p||0)));$("bar").style.width=p+"%";$("progress").setAttribute("aria-valuenow",p);}
function applySound(){
  if(ready){try{muted?player.mute():player.unMute();}catch{}}
  $("sound").textContent=muted?"Geluid aan":"Geluid uit";
  $("sound").setAttribute("aria-label",muted?"Geluid aanzetten":"Geluid uitzetten");
}
function display(){
  const step=source===0?Math.min(completed,2):3;
  $("now").textContent=source===0?"NOS Nieuws · "+(step+1)+"/3":"Journaal in Makkelijke Taal";
  $("description").textContent=source===0?"Recente nieuwsfragmenten, geen volledige reguliere uitzending.":"De recentste beschikbare uitzending op het officiële NOS-kanaal.";
  $("next").textContent=source===0&&completed<2?"Volgend NOS-nieuwsfragment":source===0?"Journaal in Makkelijke Taal":"NOS Nieuws";
  $("source").href=active?"https://www.youtube.com/watch?v="+active:CHANNELS[source].url;
  $("source").textContent="Open op YouTube ↗";
  for(let i=0;i<4;i++)$("dot"+i).classList.toggle("active",i===step);
  progress(0);
}
function getData(){try{return player.getVideoData()||{}}catch{return {}}}
function getList(){try{return (player.getPlaylist()||[]).filter(valid)}catch{return []}}
function cycleSource(i){
  if(!ready)return;
  clear();++serial;
  source=i;phase="playlist";completed=0;active="";title="";seen=new Set();candidates=[];cued=false;sourceSuccesses=0;
  playlistOptions=i===0?regularLists:[{listType:"playlist",list:CHANNELS[i].channel.replace(/^UC/,"UU"),label:"Makkelijke Taal"}];
  playlistIndex=0;playlistOffset=0;
  display();requestPlaylist();
}
function requestPlaylist(){
  clear();
  if(playlistIndex>=playlistOptions.length)return finishSource();
  const choice=playlistOptions[playlistIndex];
  const index=source===0?offsets[playlistOffset]:0;
  playlistKey=choice.listType+":"+choice.list;
  const token=++serial;
  phase="playlist";cued=false;playlistError=false;active="";title="";
  oldList=getList().join(",");
  status("Nieuwste video's zoeken · "+choice.label+"…");
  try{
    player.cuePlaylist({listType:choice.listType,list:choice.list,index,startSeconds:0});
  }catch{return tryNextPlaylist();}
  poll=setInterval(()=>{
    if(token!==serial||phase!=="playlist")return;
    const ids=getList();
    // A previous cue may return the old list for a moment. Wait for a new
    // list or for confirmation that the requested list has been cued.
    const different=ids.join(",")!==oldList;
    const sameConfirmed=lastPlaylistSource===source&&cued;
    if(ids.length&&((different&&(cued||playlistError))||sameConfirmed||(cued&&!lastPlaylistKey))){
      lastPlaylistKey=playlistKey;lastPlaylistSource=source;clear();
      candidates=[...new Set(ids)].filter(v=>!seen.has(v)).slice(0,40);
      if(!candidates.length)return tryNextPlaylist(true);
      pickNext();
    }else if(playlistError && source===0){
      // An unavailable first upload need not make the entire channel unusable.
      // Let the player publish the new list before retrying at another index.
      if(Date.now()-lastMovement>1500)tryNextPlaylist();
    }
  },300);
  timer=setTimeout(()=>{if(token===serial&&phase==="playlist")tryNextPlaylist();},source===0?10000:18000);
}
function tryNextPlaylist(exhausted=false){
  clear();++serial;phase="between";
  if(source===0&& !exhausted && playlistOffset+1<offsets.length){
    playlistOffset++;
  }else{
    playlistIndex++;playlistOffset=0;
  }
  if(playlistIndex>=playlistOptions.length)return sourceFailed("Geen afspeelbare video's uit deze bron.");
  requestPlaylist();
}
function skipTitle(t, data){
  // Skip obvious trailers, live streams and supplementary formats. Do not select by sensitive topics.
  const text=(t||"").toLowerCase();
  if(data.isLive===true|| /\blivestream\b|\bliveblog\b|\blive\s*[:|]/i.test(text))return true;
  if(source===0)return /rondje binnenhof|kijk op het koningshuis|verkiezingsdebat|jaaroverzicht|trailer|aflevering \d+|zo maken we|achter de schermen|abonneer/i.test(text);
  return /zo wordt het journaal|hoe (maken|wordt)|achter de schermen|herdenken we|wat vieren we|trailer|promo|uitleg over het journaal/i.test(text);
}
function pickNext(){
  clear();
  if(completed>=CHANNELS[source].count)return finishSource();
  const id=candidates.find(v=>!seen.has(v));
  if(!id)return source===0?tryNextPlaylist(true):finishSource();
  active=id;seen.add(id);title="";phase="cue";attempt=0;cued=false;havePlayed=false;
  const token=++serial;display();status("Video voorbereiden…");
  try{player.cueVideoById({videoId:id,startSeconds:0});}
  catch{return candidateFailed("Video niet beschikbaar.");}
  // Wait for the individual video to be actually cued, not an earlier player's response.
  poll=setInterval(()=>{
    if(token!==serial||phase!=="cue")return;
    const data=getData();const match=data.video_id===id;
    if(match&&data.title&&(cued||player.getPlayerState?.()===5)){
      title=data.title;clear();
      if(skipTitle(title,data)){status("Extra video overgeslagen.");pickNext();}
      else playActive();
    }
  },250);
  timer=setTimeout(()=>{
    if(token!==serial||phase!=="cue")return;
    clear();const data=getData();
    if(data.video_id===active&&data.title){title=data.title;if(skipTitle(title,data))return pickNext();}
    // Some official players do not publish title data until playback begins.
    playActive();
  },6500);
}
function playActive(){
  clear();phase="loading";attempt=0;havePlayed=false;lastTime=-1;lastMovement=Date.now();
  const token=++serial;applySound();status(title||"Video wordt gestart…");
  try{player.loadVideoById({videoId:active,startSeconds:0});}
  catch{return candidateFailed("Video kan niet worden gestart.");}
  timer=setTimeout(()=>{if(token===serial&&phase==="loading")recoverPlayback("Start duurde te lang.");},25000);
}
function recoverPlayback(message){
  if(!["loading","playing","retry"].includes(phase))return;
  clear();const token=++serial;
  if(attempt++>=2)return candidateFailed(message);
  phase="retry";muted=true;applySound();
  status(message+" Automatische nieuwe poging…");
  timer=setTimeout(()=>{
    if(token!==serial||phase!=="retry")return;
    phase="loading";lastMovement=Date.now();
    const nextToken=serial;
    try{player.playVideo();}catch{return candidateFailed("Afspelen mislukt.");}
    timer=setTimeout(()=>{if(nextToken===serial&&phase==="loading")recoverPlayback("Afspelen lukt niet.");},18000);
  },3000);
}
function candidateFailed(message){
  clear();++serial;phase="failed";
  status(message+" Volgende video wordt geladen…");
  timer=setTimeout(pickNext,2000);
}
function sourceFailed(message){status(message);finishSource();}
function finishSource(){
  clear();++serial;phase="between";active="";
  if(sourceSuccesses===0)failures++;else failures=0;
  const next=1-source;
  if(failures>=2){
    status("Beide bronnen tijdelijk niet bereikbaar. Nieuwe ronde over 35 seconden.");
    timer=setTimeout(()=>cycleSource(0),35000);
  }else{
    status(next===0?"Nieuwe ronde: actuele video's ophalen…":"Journaal in Makkelijke Taal wordt opgehaald…");
    timer=setTimeout(()=>cycleSource(next),350);
  }
}
function onState(e){
  const s=e.data;
  if(["playlist","cue"].includes(phase)){if(s===5)cued=true;return;}
  if(!["loading","playing","retry"].includes(phase))return;
  const data=getData();
  if(data.video_id&&data.video_id!==active)return;
  if(s===1){
    clear();phase="playing";havePlayed=true;lastMovement=Date.now();
    title=data.title||title;
    if(skipTitle(title,data)){candidateFailed("Geen nieuwsuitzending.");return;}
    status(title||CHANNELS[source].name);
  }else if(s===0&&havePlayed){
    clear();havePlayed=false;completed++;sourceSuccesses++;failures=0;phase="next";progress(100);
    timer=setTimeout(pickNext,300);
  }else if(s===2 && havePlayed){
    // No unattended stall on an otherwise playable video. Respect the viewer's pause briefly.
    phase="loading";status("Gepauzeerd · automatische hervatting");
    clear();const token=++serial;
    timer=setTimeout(()=>{if(token===serial&&phase==="loading"){try{player.playVideo();}catch{return recoverPlayback("Hervatten mislukt.");} timer=setTimeout(()=>{if(token===serial&&phase==="loading")recoverPlayback("Hervatten duurde te lang.");},18000);}},15000);
  }
}
function onError(e){
  if(phase==="playlist"){
    if(source===0){
      playlistError=true;lastMovement=Date.now();status("NOS-video niet beschikbaar · alternatieve video zoeken…");
    }else sourceFailed("YouTube-videolijst niet beschikbaar.");
  }
  else if(["cue","loading","retry","playing"].includes(phase))candidateFailed("Deze video kan niet worden ingesloten (YouTube "+e.data+").");
}
function onBlocked(){
  if(phase==="loading"||phase==="playing")recoverPlayback("Autoplay niet toegestaan.");
}
function startApi(){
  if(location.protocol==="file:"){status("Open de pagina via GitHub Pages (HTTPS), niet als los bestand.");return;}
  // Explicit iframe with a valid HTTPS referring origin for YouTube error 153 prevention.
  const url=new URL("https://www.youtube.com/embed");
  const opts={enablejsapi:"1",origin:location.origin,listType:"playlist",list:CHANNELS[1].channel.replace(/^UC/,"UU"),autoplay:"0",playsinline:"1",rel:"0",cc_load_policy:"1",cc_lang_pref:"nl"};
  for(const [k,v] of Object.entries(opts))url.searchParams.set(k,v);
  $("player").src=url.href;
  window.onYouTubeIframeAPIReady=()=>{
    try{
      player=new YT.Player("player",{events:{
        onReady:()=>{ready=true;clearTimeout(reloader);lastPlaylistKey="playlist:"+CHANNELS[1].channel.replace(/^UC/,"UU");applySound();cycleSource(0);},
        onStateChange:onState,onError,onAutoplayBlocked:onBlocked
      }});
    }catch{status("Videospeler kon niet openen. Nieuwe poging volgt.");}
  };
  const script=document.createElement("script");script.src="https://www.youtube.com/iframe_api";script.async=true;
  script.onerror=()=>status("YouTube niet bereikbaar. Automatische nieuwe poging volgt.");
  document.head.appendChild(script);
  reloader=setTimeout(()=>{if(!ready){status("Speler nog niet beschikbaar. Pagina wordt vernieuwd…");location.reload();}},45000);
}
$("sound").addEventListener("click",()=>{muted=!muted;wantSound=!muted;applySound();if(phase==="loading"||phase==="retry"){try{player.playVideo();}catch{}}});
$("skip").addEventListener("click",()=>{if(["playing","loading","retry","cue"].includes(phase)){if(havePlayed&&phase==="playing"){completed++;sourceSuccesses++;}havePlayed=false;pickNext();}});
$("fullscreen").addEventListener("click",async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch{status("Volledig scherm niet beschikbaar.");}});
setInterval(()=>{
  if(!ready||phase!=="playing")return;
  try{
    const t=player.getCurrentTime(), d=player.getDuration(), state=player.getPlayerState();
    if(d>0)progress(t/d*100);
    if(t>lastTime+.2){lastTime=t;lastMovement=Date.now();}
    if(state===0&&havePlayed)onState({data:0});
    else if(Date.now()-lastMovement>90000&&state!==2)recoverPlayback("Video reageert niet.");
  }catch{}
},1500);
display();applySound();startApi();

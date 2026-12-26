"use strict";
const CHANNELS=[
  {name:"NOS Nieuws", count:3, url:"https://www.youtube.com/@NOS/videos", lists:["UULF5xziMuoFAOpX9mwUVhe2Jw","UU5xziMuoFAOpX9mwUVhe2Jw"]},
  {name:"Journaal in Makkelijke Taal", count:1, url:"https://www.youtube.com/@NOSJournaalinMakkelijkeTaal/videos", lists:["UUch2JvY2ZSwcjf5gb93HGQw"]}
];
const $=id=>document.getElementById(id);
let player=null, apiReady=false, ready=false, source=0, completed=0, listIndex=0, position=0, phase="boot";
let session=0, timer=0, watchdog=0, retries=0, skipped=0, missing=0, failures=0, active="", title="", played=false, seen=new Set(), tried=new Set();
let lastTime=-1, lastMovement=0, everPlayed=false;
let muted=new URLSearchParams(location.search).get("geluid")!=="aan";
const status=s=>$("status").textContent=s;
const clearTimer=()=>{clearTimeout(timer);timer=0;};
const later=(fn,ms)=>{clearTimer();const token=session;timer=setTimeout(()=>{if(token===session)fn();},ms);};
function now(){
  const time=new Date(), zone="Europe/Amsterdam";
  $("clock").textContent=new Intl.DateTimeFormat("nl-NL",{timeZone:zone,hour:"2-digit",minute:"2-digit"}).format(time);
  $("date").textContent=new Intl.DateTimeFormat("nl-NL",{timeZone:zone,weekday:"short",day:"numeric",month:"long",year:"numeric"}).format(time);
}
now();setInterval(now,1000);
function progress(p){p=Math.round(Math.min(100,Math.max(0,p||0)));$("bar").style.width=p+"%";$("progress").setAttribute("aria-valuenow",p);}
function applySound(){
  if(ready&&player){try{muted?player.mute():player.unMute();}catch{}}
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
function getPosition(){try{const n=player.getPlaylistIndex();return Number.isInteger(n)&&n>=0?n:position;}catch{return position;}}
function getList(){try{return player.getPlaylist()||[];}catch{return [];}}
function skipTitle(t,data){
  const text=(t||"").toLowerCase();
  if(data.isLive===true|| /\blivestream\b|\bliveblog\b|\blive\s*[:|]/i.test(text))return true;
  if(source===0)return /rondje binnenhof|kijk op het koningshuis|verkiezingsdebat|jaaroverzicht|trailer|aflevering \d+|zo maken we|achter de schermen|abonneer/i.test(text);
  return /zo wordt het journaal|hoe (maken|wordt)|achter de schermen|herdenken we|wat vieren we|trailer|promo|uitleg over het journaal/i.test(text);
}
function resetCandidate(){active="";title="";played=false;lastTime=-1;lastMovement=Date.now();display();}
function startSource(i){
  if(!apiReady)return;
  source=i;completed=0;listIndex=0;position=0;retries=0;skipped=0;missing=0;everPlayed=false;seen=new Set();tried=new Set();
  createPlayer();
}
// A new player is created for EVERY switch of source. Its own playlist is
// specified in the embed URL instead of being swapped with cuePlaylist/loadVideoById.
function createPlayer(){
  clearTimer();const token=++session;phase="loading";ready=false;resetCandidate();
  const old=$("player");const parent=old?old.parentNode:document.querySelector(".video-area");
  if(player){try{player.destroy();}catch{}}
  if(old&&old.parentNode)old.remove();
  player=null;
  const frame=document.createElement("iframe");
  frame.id="player";frame.title="Officiële YouTube-videospeler";
  frame.setAttribute("allow","autoplay; encrypted-media; fullscreen; picture-in-picture");
  frame.setAttribute("allowfullscreen","");
  frame.setAttribute("referrerpolicy","strict-origin-when-cross-origin");
  const url=new URL("https://www.youtube.com/embed/videoseries");
  const params={list:CHANNELS[source].lists[listIndex],index:String(position),enablejsapi:"1",origin:location.origin,
    autoplay:"1",mute:muted?"1":"0",playsinline:"1",rel:"0",cc_load_policy:"1",cc_lang_pref:"nl"};
  for(const [k,v] of Object.entries(params))url.searchParams.set(k,v);
  frame.src=url.href;parent.appendChild(frame);
  status("Nieuwe "+CHANNELS[source].name+"-speler wordt gestart…");
  try{
    player=new YT.Player(frame.id,{events:{
      onReady:e=>{if(token===session)onReady(e);},
      onStateChange:e=>{if(token===session)onState(e);},
      onError:e=>{if(token===session)onError(e);},
      onAutoplayBlocked:()=>{if(token===session)retryStart("Autoplay niet toegestaan.");}
    }});
  }catch{return later(()=>retryStart("Speler kon niet openen."),1000);}
  if(phase==="loading")later(()=>retryStart("Videospeler start niet."),20000);
}
function onReady(e){
  player=e.target||player;ready=true;applySound();
  if(phase==="playing"||phase==="between")return;
  phase="loading";status("Video wordt automatisch gestart…");
  // The iframe is already pointing to the correct playlist and has autoplay/mute.
  // Never cue or load that same video again; simply request playback.
  try{
    if(position>0&&getPosition()!==position){player.playVideoAt(position);}
    else if(player.getPlayerState()===1){onState({data:1});return;}
    else player.playVideo();
  }catch{}
  if(phase==="loading")later(()=>retryStart("Start duurde te lang."),15000);
}
function retryStart(message){
  if(!["loading","playing"].includes(phase))return;
  clearTimer();muted=true;applySound();
  if(retries===0&&ready&&player){
    retries=1;phase="loading";status(message+" Nieuwe gedempte poging…");
    try{player.playVideo();}catch{}
    if(phase==="loading")later(()=>retryStart("Afspelen lukt niet."),12000);
    return;
  }
  if(retries<2){
    retries=2;status(message+" Speler wordt opnieuw opgebouwd…");
    later(createPlayer,500);return;
  }
  failCandidate(message);
}
function nextCandidate(){
  clearTimer();phase="between";const list=getList();
  position++;
  if(position>=Math.min(list.length||1000,30)||skipped>=12)return fallbackOrFinish();
  retries=0;resetCandidate();
  if(!ready||!player)return createPlayer();
  phase="loading";applySound();status("Volgende video wordt gestart…");
  // Move within this player's native playlist. No source switching or repeat cuing.
  try{player.playVideoAt(position);}
  catch{return createPlayer();}
  if(phase==="loading")later(()=>retryStart("Volgende video start niet."),15000);
}
function failCandidate(message){
  if(phase==="between")return;
  clearTimer();played=false;skipped++;phase="between";status(message+" Volgende video zoeken…");
  // If the player never became ready and gave no playlist, change playlist instead
  // of repeating many unavailable positions on a broken player.
  if(!ready&&!everPlayed){missing++;if(missing>=2)return fallbackOrFinish();}
  later(nextCandidate,800);
}
function fallbackOrFinish(){
  clearTimer();phase="between";
  if(listIndex+1<CHANNELS[source].lists.length&&completed<CHANNELS[source].count){
    listIndex++;position=0;retries=0;skipped=0;missing=0;
    status("Alternatieve NOS-afspeellijst wordt geopend…");later(createPlayer,400);
  }else finishSource();
}
function finishSource(){
  clearTimer();phase="between";ready=false;
  if(everPlayed)failures=0;else failures++;
  const next=1-source;
  if(failures>=2){status("Beide nieuwsbronnen tijdelijk niet beschikbaar. Nieuwe poging over 30 seconden.");later(()=>startSource(0),30000);}
  else{status(next===1?"Journaal in Makkelijke Taal wordt geopend…":"Nieuwe ronde · NOS Nieuws wordt geopend…");later(()=>startSource(next),600);}
}
function beginPlaying(data){
  const actualIndex=getPosition();
  // Drop late events from a video that we already moved away from.
  if(actualIndex<position)return;
  position=actualIndex;
  const id=data.video_id||"";
  if(!id){phase="loading";later(()=>retryStart("Video-informatie ontbreekt."),12000);return;}
  if(played&&active===id){phase="playing";clearTimer();return;}
  active=id;title=data.title||"";
  if(seen.has(id)||tried.has(id)||skipTitle(title,data)){
    tried.add(id);skipped++;phase="between";status("Extra of eerder getoonde video overgeslagen.");later(nextCandidate,300);return;
  }
  clearTimer();phase="playing";played=true;everPlayed=true;retries=0;
  lastTime=-1;lastMovement=Date.now();display();
  status(title||CHANNELS[source].name);
}
function completedVideo(){
  if(!played)return;
  clearTimer();played=false;seen.add(active);completed++;failures=0;phase="between";progress(100);
  if(completed>=CHANNELS[source].count)return finishSource();
  later(nextCandidate,250);
}
function onState(e){
  if(phase==="between"||phase==="boot")return;
  if(!ready&&e.target){player=e.target;ready=true;applySound();}
  const s=e.data,data=getData();
  if(s===1){
    // Native playlists may advance before the separate ended event arrives.
    if(played&&data.video_id&&data.video_id!==active){seen.add(active);completed++;played=false;if(completed>=CHANNELS[source].count)return finishSource();}
    beginPlaying(data);
  }else if(s===0&&played){completedVideo();}
  else if(s===2&&played){
    phase="loading";status("Gepauzeerd · automatische hervatting");
    later(()=>{try{player.playVideo();}catch{}if(phase==="loading")later(()=>retryStart("Hervatten lukt niet."),15000);},15000);
  }
}
function onError(e){
  if(phase==="between")return;
  const d=getData();if(d.video_id)tried.add(d.video_id);
  failCandidate("Video niet beschikbaar (YouTube "+e.data+").");
}
function init(){
  if(location.protocol==="file:"){status("Open de pagina via GitHub Pages (HTTPS), niet als los bestand.");return;}
  window.onYouTubeIframeAPIReady=()=>{apiReady=true;clearTimeout(watchdog);startSource(0);};
  const script=document.createElement("script");script.src="https://www.youtube.com/iframe_api";script.async=true;
  script.onerror=()=>status("YouTube-speler kon niet laden. Nieuwe poging volgt.");
  document.head.appendChild(script);
  watchdog=setTimeout(()=>{if(!apiReady)location.reload();},25000);
}
$("sound").addEventListener("click",()=>{muted=!muted;applySound();if(phase==="loading"&&ready){try{player.playVideo();}catch{}}});
$("skip").addEventListener("click",()=>{if(phase==="playing"&&played)completedVideo();else if(phase==="loading"){skipped++;nextCandidate();}});
$("fullscreen").addEventListener("click",async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch{status("Volledig scherm niet beschikbaar.");}});
setInterval(()=>{
  if(!ready||!player||!["playing","loading"].includes(phase))return;
  try{
    const t=player.getCurrentTime(),d=player.getDuration(),s=player.getPlayerState(),data=getData();
    if(phase==="loading"){if(s===1&&data.video_id)onState({data:1});return;}
    if(data.video_id&&data.video_id!==active){onState({data:1});return;}
    if(d>0)progress(t/d*100);
    if(t>lastTime+.2){lastTime=t;lastMovement=Date.now();}
    if(s===0&&played)completedVideo();
    else if(Date.now()-lastMovement>60000&&s!==2)retryStart("Video reageert niet.");
  }catch{}
},1500);
display();applySound();init();

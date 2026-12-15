'use strict';
const toggle = document.getElementById('toggle');
const navigation = document.getElementById('nav');
function menu(open) {
  document.body.classList.toggle('menu',open);
  toggle.setAttribute('aria-expanded',String(open));
  toggle.setAttribute('aria-label',open?'Close navigation':'Open navigation');
}
toggle.addEventListener('click',()=>menu(!document.body.classList.contains('menu')));
document.addEventListener('click',event=>{ if(!toggle.contains(event.target)) menu(false); });
document.addEventListener('keydown',event=>{
  if(event.key==='Escape' && document.body.classList.contains('menu')){ menu(false); toggle.focus(); }
});
matchMedia('(max-width:790px)').addEventListener('change',()=>menu(false));
const reel = document.getElementById('reel');
if(reel){
  const play = document.getElementById('play'), seek = document.getElementById('seek');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let requested = !reduced.matches, onscreen = true;
  reel.muted = true;
  reel.defaultMuted = true;
  const portraitDialog=document.getElementById('about-viewer');
  if(portraitDialog)portraitDialog.addEventListener('toggle',updatePlayback);
  function updatePlayback(){
    if (requested && onscreen && !document.hidden && !portraitDialog?.open) reel.play().catch(()=>renderButton());
    else reel.pause();
  }
  function renderButton(){
    play.classList.toggle('paused',reel.paused);
    play.setAttribute('aria-label',reel.paused?'Play film':'Pause film');
  }
  const captions = Array.from(document.querySelectorAll('.scene'));
  const cuts = [0,96,198,336,432,540,648,792,912,1056,1272];
  let currentShot = -1;
  function setShot(time) {
    const frame = Math.floor(time * 24 + .00005);
    let index = 0;
    while(index < cuts.length - 1 && frame >= cuts[index+1]) index++;
    if(index === currentShot) return;
    const focusCaption = captions.includes(document.activeElement);
    captions.forEach((caption, i) => caption.hidden = i !== index);
    currentShot = index;
    if(focusCaption) captions[index].focus({preventScroll:true});
  }
  reel.addEventListener('seeked',()=>setShot(reel.currentTime));
  if(reel.requestVideoFrameCallback) {
    const onFrame = (_,frame) => {setShot(frame.mediaTime); reel.requestVideoFrameCallback(onFrame)};
    reel.requestVideoFrameCallback(onFrame);
  }

  function move(){
    setShot(reel.currentTime);
    if(!reel.duration) return;
    const ratio = reel.currentTime/reel.duration;
    seek.value=Math.round(ratio*1000);
    seek.style.setProperty('--fill',ratio*100+'%');
    seek.setAttribute('aria-valuetext',Math.round(reel.currentTime)+' seconds of '+Math.round(reel.duration));
  }
  play.addEventListener('click',()=>{requested=reel.paused;updatePlayback()});
  reel.addEventListener('pause',renderButton);
  reel.addEventListener('play',renderButton);
  reel.addEventListener('timeupdate',move);
  reel.addEventListener('loadedmetadata',move);
  seek.addEventListener('input',()=>{if(reel.duration){reel.currentTime=reel.duration*seek.value/1000; move()}});
  reduced.addEventListener('change',()=>{requested=!reduced.matches;updatePlayback()});
  document.addEventListener('visibilitychange',updatePlayback);
  new IntersectionObserver(entries=>{onscreen=entries[0].isIntersecting;updatePlayback()}).observe(reel);
  if(!requested) reel.removeAttribute('autoplay');
  updatePlayback(); renderButton(); move();
  const links = Array.from(navigation.querySelectorAll('a')).filter(a=>a.hash);
  const sections = links.map(link=>document.querySelector(link.hash));
  function scrollState(){
    document.body.classList.toggle('scrolled',window.scrollY>30);
    let current=-1;
    for(let i=0;i<sections.length;i++){ if(sections[i].getBoundingClientRect().top<=125)current=i; }
    if(Math.ceil(window.scrollY+window.innerHeight)>=document.documentElement.scrollHeight-2) current=links.length-1;
    links.forEach((link,i)=>{if(i===current)link.setAttribute('aria-current','location');else link.removeAttribute('aria-current');});
  }
  window.addEventListener('scroll',scrollState,{passive:true});
  window.addEventListener('pageshow',scrollState);scrollState();
} else {
  navigation.querySelector('a[href$="#research"]').setAttribute('aria-current','page');
  document.querySelectorAll('video').forEach(movie=>movie.addEventListener('play',()=>{
    document.querySelectorAll('video').forEach(other=>{if(other!==movie)other.pause()});
  }));
}

const portrait=document.getElementById('about-portrait');
if(portrait){
  const viewer=document.getElementById('about-viewer');
  const original=viewer.querySelector('img');
  const preview=portrait.querySelector('img');
  portrait.addEventListener('click',()=>{
    original.src=preview.src;
    original.alt=preview.alt;
    original.hidden=false;
    viewer.showModal();
  });
  viewer.querySelector('button').addEventListener('click',()=>viewer.close());
  viewer.addEventListener('click',event=>{if(event.target===viewer)viewer.close()});
  viewer.addEventListener('close',()=>{
    original.hidden=true;
    original.removeAttribute('src');
  });
  window.addEventListener('hashchange',()=>{if(viewer.open)viewer.close()});
}

const drainFilm=document.getElementById('drain-film');
if(drainFilm){
  const tests=document.getElementById('drain-tests');
  const original=drainFilm.getAttribute('src');
  let fileRequest=null, pendingCue=null, localFile=null;
  // Obtain one seekable copy on the first chapter request. Some static hosts
  // restart an MP4 at zero when the browser requests a later byte range.
  async function seekableFile(){
    const response=await fetch(original);
    if(!response.ok) throw new Error('Could not load the demonstration.');
    const data=await response.blob();
    return URL.createObjectURL(new Blob([data],{type:'video/mp4'}));
  }
  function revealCaptions(){
    const header=document.querySelector('header');
    if(!header || document.fullscreenElement)return;
    const top=header.getBoundingClientRect().bottom;
    const rect=drainFilm.getBoundingClientRect();
    if(rect.top>=top && rect.bottom<=window.innerHeight)return;
    const figure=drainFilm.closest('figure');
    const block=figure.getBoundingClientRect().height+top>window.innerHeight?'start':'center';
    figure.scrollIntoView({behavior:'instant',block,inline:'nearest'});
  }
  function playCue(){
    if(pendingCue===null)return;
    const time=pendingCue;
    pendingCue=null;
    tests.removeAttribute('aria-busy');
    drainFilm.currentTime=time;
    drainFilm.play().catch(()=>{});
  }
  drainFilm.addEventListener('loadedmetadata',playCue);
  for(const segment of tests.querySelectorAll('button')){
    segment.addEventListener('click',async()=>{
      revealCaptions();
      pendingCue=Number(segment.dataset.time);
      if(!original.startsWith('data:') && !localFile){
        tests.setAttribute('aria-busy','true');
        drainFilm.pause();
        try{
          if(!fileRequest)fileRequest=seekableFile();
          const url=await fileRequest;
          if(localFile || pendingCue===null)return;
          localFile=url;
          drainFilm.src=url;
          drainFilm.load();
        }catch{
          fileRequest=null;
          tests.removeAttribute('aria-busy');
        }
      }
      if(drainFilm.readyState>=1)playCue();
      else drainFilm.play().catch(()=>{});
    });
  }
  window.addEventListener('hashchange',()=>{
    pendingCue=null;
    tests.removeAttribute('aria-busy');
  });
}

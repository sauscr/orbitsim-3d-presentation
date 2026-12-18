/* OrbitSim mobile control wiring */
const mobileStop=e=>{e.preventDefault();e.stopPropagation();unlock()};
$('#mb-prev').addEventListener('click',e=>{mobileStop(e);prev()});
$('#mb-next').addEventListener('click',e=>{mobileStop(e);next()});
$('#mb-play').addEventListener('click',e=>{mobileStop(e);setAuto(!(auto||cueState.running))});
$('#mb-over').addEventListener('click',e=>{mobileStop(e);ov(true)});
$('#mb-full').addEventListener('click',async e=>{mobileStop(e);try{if(!document.fullscreenElement)await document.documentElement.requestFullscreen();if(screen.orientation&&screen.orientation.lock)await screen.orientation.lock('landscape').catch(()=>{})}catch{toast('Fullscreen недоступен в этом браузере')}});
$('#rotate-ok').addEventListener('click',e=>{mobileStop(e);document.body.classList.add('rotate-ok')});
setInterval(()=>{const el=$('#mb-count');if(el&&cur>=0)el.textContent=(cur+1)+'/'+slides.length},250);

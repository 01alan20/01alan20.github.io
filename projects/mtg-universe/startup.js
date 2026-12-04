/* Loading state stays visible until shared data and the renderer are ready. */
(()=>{
 const panel=document.getElementById('startup-loader'),bar=document.getElementById('startup-bar'),phase=document.getElementById('startup-phase'),percent=document.getElementById('startup-percent');let progress=0,failed=false;
 document.getElementById('startup-retry').onclick=()=>location.reload();
 function update(value,message){if(failed)return;progress=Math.max(progress,Math.min(100,value));bar.value=progress;percent.textContent=Math.floor(progress)+'%';if(message)phase.textContent=message;}
 window.AtlasStartup=Object.freeze({update,download:p=>update(3+p.ratio*85,'Loading map and deck data…'),async done(){update(100,'Ready to explore');await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));panel.hidden=true;document.querySelector('main').removeAttribute('aria-busy');document.querySelector('main').removeAttribute('inert');document.querySelector('header').removeAttribute('inert');},fail(error){failed=true;phase.textContent='The atlas could not finish loading.';document.getElementById('startup-note').textContent='Check your connection and retry. Your saved decks remain on this device.';document.getElementById('startup-retry').hidden=false;panel.setAttribute('data-error','true');}});
})();

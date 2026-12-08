const word=document.querySelector('#changing-word');
const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
const words=['complexity','connections','decisions'];let index=0,timer;
function schedule(){clearTimeout(timer);if(reduced.matches)return;timer=setTimeout(()=>{word.classList.add('changing');setTimeout(()=>{index=(index+1)%words.length;word.textContent=words[index];word.classList.remove('changing');schedule()},300)},4500)}
reduced.addEventListener('change',schedule);schedule();

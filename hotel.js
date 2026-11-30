const $=s=>document.querySelector(s);
document.querySelectorAll('[data-hotel]').forEach(button=>button.addEventListener('click',()=>{
 document.querySelectorAll('[data-hotel]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
 document.querySelectorAll('.exact-score').forEach(s=>s.hidden=false);
 $('#rounding-reveal').hidden=false;$('#guess-section').hidden=false;
}));
$('#show-data').onclick=()=>{$('#data-reveal').hidden=false;$('#show-data').setAttribute('aria-expanded','true');$('#data-title').focus({preventScroll:true});$('#data-title').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'});};
try{const r=await fetch('data/half-a-bubble/chart-data.json');if(!r.ok)throw Error('Chart data unavailable');const data=await r.json();
 const signed=n=>(n>0?'+':'')+n.toFixed(3);
 $('#interval-note').textContent=`The notebook fit uses ${data.hotels_in_window} hotels within ${data.window.toFixed(2)} score points of ${data.cutoff}. Estimated change: ${signed(data.jump)} concurrent viewers per listing; approximate 95% uncertainty interval: ${signed(data.ci_low)} to ${signed(data.ci_high)}. The data are compatible with a decrease or an increase—not proof of exactly zero effect.`;
 for(const side of data.sides)for(const bin of side.bins){const tr=document.createElement('tr');for(const value of [side.above?'4½':'4',bin.score.toFixed(4),bin.views.toFixed(4)]){const td=document.createElement('td');td.textContent=value;tr.append(td);}$('#chart-rows').append(tr);}
}catch(e){$('#table-status').textContent='The chart values table could not load. The chart and notebook interval remain available above.';}

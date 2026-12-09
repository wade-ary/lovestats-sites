const $=s=>document.querySelector(s);
document.querySelectorAll('[data-restaurant]').forEach(button=>button.addEventListener('click',()=>{
 document.querySelectorAll('[data-restaurant]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
 document.querySelectorAll('.exact-score').forEach(s=>s.hidden=false);
 $('#rounding-reveal').hidden=false;$('#guess-section').hidden=false;
}));
$('#show-data').onclick=()=>{$('#data-reveal').hidden=false;$('#show-data').setAttribute('aria-expanded','true');$('#data-title').focus({preventScroll:true});$('#data-title').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'});};
$('#evidence').addEventListener('toggle',()=>{const frame=$('#evidence iframe');if($('#evidence').open&&!frame.src)frame.src=frame.dataset.src;});

const incomingChoice = new URLSearchParams(location.search).get('choice');
for (const option of document.querySelectorAll('[data-restaurant]')) {
  if (option.dataset.restaurant === incomingChoice) option.click();
}

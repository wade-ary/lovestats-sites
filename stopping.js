const $=s=>document.querySelector(s);let d,buyer,offer,sold,busy=false,seen=[],step;
const money=x=>'$'+x.toFixed(2),fmt=x=>x.toFixed(1);
// Rejection sampling avoids modulo bias; every integer in the exported range is equally likely.
function draw(){const n=d.offer_max-d.offer_min+1,limit=Math.floor(2**32/n)*n,a=new Uint32Array(1);do{crypto.getRandomValues(a);}while(a[0]>=limit);return d.offer_min+a[0]%n;}
function game(){ $('#buyer-label').textContent=`Buyer ${buyer} of ${d.default_buyers}`;$('#offer').textContent='$'+offer;$('#sale').textContent=sold?`Sold for $${offer}.${buyer===d.default_buyers?' The final buyer buys automatically.':''}`:'';$('#take').hidden=$('#pass').hidden=sold;$('#take').disabled=$('#pass').disabled=busy;$('#replay').hidden=!sold;$('#open-walk').hidden=!sold;$('#seen').textContent=seen.length?'Passed: '+seen.map((v,i)=>`buyer ${buyer-seen.length+i} · $${v}`).join(' / '):'';}
function replay(){buyer=1;offer=draw();sold=false;seen=[];busy=false;$('#walk').hidden=$('#human').hidden=true;game();$('#take').focus({preventScroll:true});}
function act(take){if(sold||busy)return;busy=true;if(take)sold=true;else{seen.push(offer);buyer++;offer=draw();sold=buyer===d.default_buyers;}game();setTimeout(()=>{busy=false;game();if(document.activeElement===document.body||document.activeElement.id==='take'||document.activeElement.id==='pass')$(sold?'#replay':'#pass').focus({preventScroll:true});},250);}
$('#take').onclick=()=>act(true);$('#pass').onclick=()=>act(false);$('#replay').onclick=replay;
function saleStep(){return d.worked_example.findIndex((o,i)=>o>=d.policy.find(p=>p.buyers_including_current===d.default_buyers-i).minimum_accept)+1;}
function walk(){const n=d.default_buyers-step+1,p=d.policy.find(p=>p.buyers_including_current===n),o=d.worked_example[step-1],atSale=step===saleStep(),remaining=['zero','one','two','three','four'][n-1]??String(n-1);
 $('#walk-count').textContent=`Buyer ${step} of ${d.default_buyers}`;$('#forward-buyer').disabled=atSale;
 const change=atSale?`Same $${o} offer. Last time, passing was worth ${money(d.policy.find(p=>p.buyers_including_current===n+1).pass_value)}. Now it’s worth $${p.pass_value}.`:'';
 $('#walk-content').innerHTML=`<div class="walk-offer">Buyer ${step} offers $${o}.</div><p>With ${remaining} ${n===2?'buyer':'buyers'} still to come, passing is worth ${money(p.pass_value)} on average.</p><p class="walk-verdict"><strong>${atSale?'Take':'Pass'}</strong></p>${atSale?`<p class="walk-verdict">${change}</p><p>Sold for $${o}. The walkthrough ends here.</p>`:''}<dl class="value-pair"><div><dt>Value of passing</dt><dd>${money(p.pass_value)}</dd><p>Expected payout from the remaining buyers, playing optimally.</p></div><div><dt>Expected payout before seeing this offer</dt><dd>${money(p.expected_before_offer)}</dd><p>Average over every possible current offer, taking it or passing optimally.</p></div></dl>`;
 $('#backward-calculation').hidden=step!==1;$('#backward-calculation').open=false;$('#open-study').hidden=!atSale;
 $('#backward-title').textContent=`Where does ${money(d.policy.find(p=>p.buyers_including_current===d.default_buyers).pass_value)} come from?`;
 $('#backward-steps').innerHTML=d.policy.filter(p=>p.buyers_including_current<d.default_buyers).map(p=>`<li><b>Buyer ${d.default_buyers-p.buyers_including_current+1}:</b> ${p.pass_value===null?`The final buyer buys automatically. Before seeing that offer, the expected payout is ${money(p.expected_before_offer)}.`:`Passing is worth ${money(p.pass_value)}. Average the better of that and each possible offer: ${money(p.expected_before_offer)} before seeing the offer.`}</li>`).join('')+`<li><b>Buyer 1:</b> Passing takes you to the four-buyer game, worth ${money(d.policy.find(p=>p.buyers_including_current===d.default_buyers).pass_value)}.</li>`;
 const cutoff=d.policy.find(p=>p.buyers_including_current===3).minimum_accept,total=d.offer_max-d.offer_min+1,low=cutoff-d.offer_min,high=d.offer_max-cutoff+1,avg=(cutoff+d.offer_max)/2,continuation=d.policy.find(p=>p.buyers_including_current===2).expected_before_offer;
 $('#calculation').textContent=`Offers $${d.offer_min}–$${cutoff-1} pass to the two-buyer game, worth ${money(continuation)}. Offers $${cutoff}–$${d.offer_max} sell immediately, averaging ${money(avg)}. Before seeing buyer 3: (${low}/${total} × ${money(continuation)}) + (${high}/${total} × ${money(avg)}) = ${money(d.policy.find(p=>p.buyers_including_current===3).expected_before_offer)}. That becomes the value of passing at buyer 2.`;
}
function restartWalk(){step=1;walk();$('#forward-buyer').focus({preventScroll:true});}
$('#open-walk').onclick=()=>{$('#walk').hidden=false;restartWalk();};$('#restart-walk').onclick=restartWalk;$('#forward-buyer').onclick=()=>{if(step<saleStep()){step++;walk();}};
$('#open-study').onclick=()=>{$('#human').hidden=false;$('#human-reveal').hidden=true;document.querySelectorAll('[data-human]').forEach(b=>b.removeAttribute('aria-pressed'));$('#human-question').focus();};
function reveal(choice){$('#human-reveal').hidden=false;document.querySelectorAll('[data-human]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.human===choice)));$('#human-choice').textContent=`You chose ${choice.toLowerCase()}. Taking ${d.reveal_offer} points beats the ${d.final_buyer_mean}-point expected value of waiting. What did people in the study do?`;}
document.querySelectorAll('[data-human]').forEach(b=>b.onclick=()=>reveal(b.dataset.human));
function human(){const groups=d.human_thresholds,min=Math.floor((d.final_buyer_mean-15)/10)*10,max=Math.ceil((Math.max(...groups.map(g=>g.mean_cutoff))+10)/10)*10,pos=v=>100*(v-min)/(max-min);$('#human-question').textContent=`You’re offered ${d.reveal_offer} points. One buyer remains. Take it?`;$('#wait-key').textContent=d.final_buyer_mean;$('#offer-key').textContent=d.reveal_offer;
 $('#human-chart').innerHTML=groups.map(g=>`<div class="human-row"><div class="human-row-label">Started with ${g.starting_buyers} offers<small>Group estimate</small></div><div class="human-track"><span class="human-guide" style="left:${pos(d.final_buyer_mean)}%"></span><span class="human-guide offer" style="left:${pos(d.reveal_offer)}%"></span><span class="human-dot" style="left:${pos(g.mean_cutoff)}%"><b>${fmt(g.mean_cutoff)}</b></span></div></div>`).join('')+`<div class="human-axis">${Array.from({length:(max-min)/10+1},(_,i)=>min+i*10).map(v=>`<span style="left:${pos(v)}%">${v}</span>`).join('')}</div><div class="human-axis-title">Cutoff · points</div>`;
 $('#human-chart').setAttribute('aria-label',groups.map(g=>`Started with ${g.starting_buyers} offers: estimated cutoff ${fmt(g.mean_cutoff)} points, ${g.mean_cutoff<d.reveal_offer?'below':'above'} the ${d.reveal_offer}-point offer.`).join(' ')+` Waiting is worth ${d.final_buyer_mean} points.`);
 $('#human-table').innerHTML=groups.map(g=>`<tr><th scope="row">${g.starting_buyers}</th><td>${g.participants}</td><td>${g.mean_cutoff.toFixed(2)}</td></tr>`).join('');$('#human-reading').textContent=`The ${d.reveal_offer}-point offer is above the ${groups[0].starting_buyers}-offer group’s estimated cutoff (${fmt(groups[0].mean_cutoff)}), but below the ${groups[1].starting_buyers}- and ${groups[2].starting_buyers}-offer groups’ cutoffs (${fmt(groups[1].mean_cutoff)} and ${fmt(groups[2].mean_cutoff)}).`;
 $('#figure-source').href=d.figure;$('#paper-source').href=d.paper;
}
try{const r=await fetch('data/optimal-stopping/optimal-stopping.json');if(!r.ok)throw Error('Data unavailable');d=await r.json();if(d.schema_version!==1||d.worked_example.length!==d.default_buyers)throw Error('Invalid data');$('#rules').textContent=`Sell your ticket. Offers are $${d.offer_min}–$${d.offer_max}, equally likely and independent; passing is final. Aim to earn the most money on average.`;human();
  const choice = new URLSearchParams(location.search).get('choice');
  if (choice === 'take' || choice === 'wait') {
    buyer = d.default_buyers - 1;
    offer = 90;
    sold = false;
    act(choice === 'take');
  } else {
    buyer = 1;
    offer = draw();
    sold = false;
    game();
  }
}catch(e){$('#load-error').hidden=false;console.error(e);}

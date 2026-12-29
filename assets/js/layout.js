(function(){
function arrange(){
var ann=document.getElementById('tagAnnouncement');
var ref=document.getElementById('tagReferralBox');
var dw=document.getElementById('tagDW');
var claim=document.getElementById('tagClaim');
if(!ann||!ref||!dw||!claim)return;
var daily=claim.closest('.panel');
var card=document.querySelector('.stat-card');
var stats=card?card.parentElement:null;
var main=ann.parentElement;
if(!document.getElementById('tagTopIcons')){
var top=document.querySelector('.top');
if(top){var d=document.createElement('div');d.id='tagTopIcons';
d.innerHTML='<span>🔔</span><span>👤</span>';top.appendChild(d);}
var logo=document.querySelector('.logo');
if(logo&&!document.getElementById('tagBrand')){
var b=document.createElement('div');b.id='tagBrand';
b.innerHTML='<strong>TAG</strong><small>Platform</small>';
logo.after(b);}
}
if(!ann.querySelector('.ann-badge')){var bd=document.createElement('div');bd.className='ann-badge';bd.textContent='📣 ANNOUNCEMENT';ann.prepend(bd);}
var order=[ann,stats,ref,daily,dw];
var mark=document.getElementById('tagOrderMark');
if(!mark){mark=document.createElement('div');mark.id='tagOrderMark';mark.style.display='none';ann.before(mark);}
var anchor=mark;
order.forEach(function(el){if(el){anchor.after(el);anchor=el;}});
if(daily)daily.style.display='block';
var h=dw.querySelector('h2');
if(h&&h.textContent.indexOf('Deposit Funds')<0)h.textContent='Deposit Funds';
var nav=document.querySelectorAll('aside a');
var labels=[['🏠','Home'],['▦','Package'],['👥','Team'],['💼','Business'],['🖼️','Flyer'],['👤','Profile']];
nav.forEach(function(a,i){if(labels[i])a.innerHTML='<span class="nav-ico">'+labels[i][0]+'</span>'+labels[i][1];});
}
var n=0;var t=setInterval(function(){arrange();if(++n>12)clearInterval(t);},600);
})();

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
ann.innerHTML='<div class="ann-badge">📣 ANNOUNCEMENT</div><h2>Barka da zuwa<br>TAG Platform.</h2><p>Ka duba daily reward dinka a kasa.</p><div class="ann-coins">🪙📈</div>';
var order=[ann,stats,ref,daily,dw];
order.forEach(function(el){if(el&&el.parentElement===main)main.appendChild(el);});
if(daily&&daily.parentElement!==main)ref.after(daily);
if(daily)daily.style.display='block';
var h=dw.querySelector('h2');
if(h&&h.textContent.indexOf('Deposit Funds')<0)h.textContent='Deposit Funds';
var nav=document.querySelectorAll('aside a');
var labels=[['🏠','Home'],['▦','Package'],['👥','Team'],['👤','Profile']];
nav.forEach(function(a,i){if(labels[i])a.innerHTML='<span class="nav-ico">'+labels[i][0]+'</span>'+labels[i][1];});
}
var n=0;var t=setInterval(function(){arrange();if(++n>12)clearInterval(t);},600);
})();

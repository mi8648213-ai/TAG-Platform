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
var tc=document.querySelectorAll('.stat-card')[2];
if(tc&&!tc.dataset.click){tc.dataset.click=1;tc.style.cursor='pointer';tc.onclick=function(){var a=document.querySelector('aside a[href="#tagReferralBox"]');if(a)a.click();};}
var nav=document.querySelectorAll('aside a');
var labels={'#top':['🏠','Home'],'#tagDW':['▦','Package'],'#tagTasks':['📋','Tasks'],'#tagReferralBox':['🔗','Referral'],'#tagBusiness':['💼','Business'],'#tagFlyer':['🖼️','Flyer'],'#profilePanel':['👤','Profile']};
nav.forEach(function(a){var l=labels[a.getAttribute('href')];if(l){var html='<span class="nav-ico">'+l[0]+'</span>'+l[1];if(a.innerHTML!==html)a.innerHTML=html;}});
}
var n=0;var t=setInterval(function(){arrange();if(++n>12)clearInterval(t);},600);
})();

// Fix horizontal overflow on mobile
(function(){
 const st=document.createElement('style');
 st.textContent=`
 *{box-sizing:border-box!important}
 html,body{overflow-x:hidden!important;max-width:100vw!important}
 body{width:100%!important}
 .dash,.dash-main,.panel,.stats,main,section{
  max-width:100%!important;min-width:0!important}
 .dash-main{width:100%!important;padding-left:12px!important;
  padding-right:12px!important}
 .panel{width:100%!important;overflow:hidden!important;
  overflow-wrap:anywhere!important}
 .panel div{max-width:100%!important;min-width:0!important}
 img{max-width:100%!important}
 table{display:block;overflow-x:auto;max-width:100%}
 @media(max-width:768px){
  aside{max-width:100vw!important;width:100%!important;
   left:0!important;right:0!important}
  aside a{flex:1 1 0!important;min-width:0!important;
   padding-left:2px!important;padding-right:2px!important;
   font-size:11px!important;text-align:center!important;
   overflow:hidden!important}
  aside a span{display:block;white-space:nowrap;
   overflow:hidden;text-overflow:ellipsis}
 }
 `;
 document.head.append(st);
})();

(function(){
var MAP={'Deposit & Withdraw':'dw','My History':'history','My Referral Link':'team','VIP Levels':'package','Account Information':'profile'};
var TITLES={dw:'Deposit & Withdraw',history:'My History',team:'My Team',package:'Package',profile:'Profile',business:'Business',level:'Current Level',members:'Team Members',flyer:'Flyer'};
var style=document.createElement('style');
style.textContent='#tagSheetWrap{position:fixed;inset:0;z-index:9998;background:rgba(0,0,0,.55);opacity:0;pointer-events:none;transition:opacity .25s}#tagSheetWrap.open{opacity:1;pointer-events:auto}#tagSheet{position:absolute;left:0;right:0;bottom:0;height:74vh;background:#0b1220;border-radius:22px 22px 0 0;transform:translateY(105%);transition:transform .3s ease;display:flex;flex-direction:column;overflow:hidden}#tagSheetWrap.open #tagSheet{transform:translateY(0)}#tagSheetHead{padding:10px 16px 8px;text-align:center;flex:none;touch-action:none}#tagSheetHandle{width:44px;height:5px;border-radius:99px;background:#475569;margin:0 auto 8px}#tagSheetTitle{color:#fff;font-weight:800;font-size:17px}#tagSheetClose{position:absolute;right:14px;top:12px;width:32px;height:32px;border-radius:50%;border:0;background:#1e293b;color:#fff;font-size:16px}#tagSheetBody{overflow-y:auto;padding:6px 14px 90px;-webkit-overflow-scrolling:touch}#tagSheetBody .panel{display:block!important;margin:0}.tagQuick{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:14px 0}.tagQuick button{padding:14px;border:0;border-radius:14px;background:linear-gradient(135deg,#f59e0b,#f97316);color:#fff;font-weight:800;font-size:15px}';
document.head.appendChild(style);
var wrap=document.createElement('div');wrap.id='tagSheetWrap';
wrap.innerHTML='<div id="tagSheet"><div id="tagSheetHead"><div id="tagSheetHandle"></div><div id="tagSheetTitle"></div><button id="tagSheetClose">✕</button></div><div id="tagSheetBody"></div></div>';
document.body.appendChild(wrap);
var body=wrap.querySelector('#tagSheetBody'),title=wrap.querySelector('#tagSheetTitle');
var current=null,placeholder=null;
function panels(){return Array.prototype.slice.call(document.querySelectorAll('.dash-main .panel, main .panel'));}
function keyOf(p){
 if(p.id==='profilePanel')return'profile';
 if(p.id==='tagDW')return'dw';
 if(p.id==='tagReferralBox')return'team';
 if(p.id==='tagBusiness')return'business';
 if(p.id==='tagFlyer')return'flyer';
 if(p.id==='tagLevelsBox')return'level';
 if(p.id==='tagAllMembers')return'members';
 var h=p.querySelector('h2');if(!h)return null;
 return MAP[h.textContent.trim()]||null;
}
function classify(){
 var seen={};
 panels().forEach(function(p){
  var k=keyOf(p);if(!k)return;
  if(seen[k]&&p.parentNode!==body){p.remove();return;}
  seen[k]=1;p.dataset.sheetKey=k;
  if(p.parentNode!==body)p.style.display='none';
 });
}
function findPanel(k){classify();return document.querySelector('[data-sheet-key="'+k+'"]');}
function close(){
 if(current&&placeholder){current.style.display='none';placeholder.parentNode.insertBefore(current,placeholder);placeholder.remove();}
 current=null;placeholder=null;wrap.classList.remove('open');
}
function open(k){
 var p=findPanel(k);if(!p)return;
 if(current===p)return;
 close();
 placeholder=document.createComment('sheet');p.parentNode.insertBefore(placeholder,p);
 current=p;p.style.display='block';body.appendChild(p);body.scrollTop=0;
 title.textContent=TITLES[k]||k;wrap.classList.add('open');
}
window.tagOpenSheet=open;window.tagCloseSheet=close;
wrap.addEventListener('click',function(e){if(e.target===wrap)close();});
wrap.querySelector('#tagSheetClose').addEventListener('click',close);
var startY=null,head=wrap.querySelector('#tagSheetHead');
head.addEventListener('touchstart',function(e){startY=e.touches[0].clientY;},{passive:true});
head.addEventListener('touchmove',function(e){if(startY!==null&&e.touches[0].clientY-startY>80){close();startY=null;}},{passive:true});
document.addEventListener('click',function(e){
 var b=e.target.closest('button,a');if(!b)return;
 var href=b.getAttribute('href')||'';
 var nav={'#top':'home','#tagDW':'package','#tagReferralBox':'team','#tagBusiness':'business','#tagFlyer':'flyer','#profilePanel':'profile'};
 var key=nav[href]||null;
 if(!key)return;
 if(key==='home'){close();return;}
 e.preventDefault();e.stopPropagation();open(key);
},true);
function quick(){
 if(document.querySelector('.tagQuick'))return;
 var stats=document.querySelector('.stats');if(!stats)return;
 var d=document.createElement('div');d.className='tagQuick';
 d.style.gridTemplateColumns='1fr';d.innerHTML='<button type="button">🧾 My History</button>';
 d.children[0].onclick=function(){open('history');};
 stats.parentNode.insertBefore(d,stats.nextSibling);
}
setInterval(function(){classify();quick();},800);
})();

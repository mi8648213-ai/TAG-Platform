const levels=[15000,20000,30000,40000,50000,60000,72000,84000,96000,108000];
const grid=document.getElementById('levelGrid');
if(grid){grid.innerHTML=levels.map((v,i)=>`<article class="level"><small>TAG MEMBERSHIP</small><h3>Level ${i+1}</h3><strong>₦${v.toLocaleString()}</strong><small>Terms & eligibility apply</small></article>`).join('')}
function openModal(type){const m=document.getElementById('modal');const c=document.getElementById('modalContent');if(!m)return;
c.innerHTML=type==='login'?`<h2>Login to TAG</h2><input placeholder="Phone or Email"><input type="password" placeholder="Password"><button class="btn primary" style="width:100%;margin-top:8px" onclick="demo()">Login</button>`:`<h2>Create TAG Account</h2><input placeholder="Full Name"><input placeholder="Phone Number"><input type="email" placeholder="Email"><input type="password" placeholder="Password"><input placeholder="Referral Code (optional)"><button class="btn primary" style="width:100%;margin-top:8px" onclick="demo()">Register</button>`;
m.style.display='grid'}
function closeModal(){const m=document.getElementById('modal');if(m)m.style.display='none'}
function demo(){alert('Demo only: connect a secure backend before accepting real payments or user data.')}
function copyText(t){navigator.clipboard?.writeText(t);alert('Copied: '+t)}
function copyReferral(){copyText(document.getElementById('refCode')?.textContent||'TAG-USER01')}

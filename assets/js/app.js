import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './supabase-config.js';

const configured = SUPABASE_URL.startsWith('https://') && SUPABASE_ANON_KEY.length > 20 && !SUPABASE_URL.includes('YOUR_') && !SUPABASE_ANON_KEY.includes('YOUR_');
const supabase = configured ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null;
const levels = [15000,20000,30000,40000,50000,60000,72000,84000,96000,108000];
const grid = document.getElementById('levelGrid');
if (grid) grid.innerHTML = levels.map((v,i)=>`<article class="level"><small>TAG MEMBERSHIP</small><h3>Level ${i+1}</h3><strong>₦${v.toLocaleString('en-NG')}</strong><small>Review official terms before joining</small></article>`).join('');

function showMessage(message, type='info') {
  let box = document.getElementById('appMessage');
  if (!box) { box = document.createElement('div'); box.id='appMessage'; box.className='app-message'; document.body.appendChild(box); }
  box.textContent = message; box.dataset.type = type; box.style.display='block';
}
window.openModal = (type) => {
  const modal=document.getElementById('modal'); const content=document.getElementById('modalContent'); if(!modal||!content)return;
  content.innerHTML = type==='login'
    ? `<h2>Login to TAG</h2><form id="loginForm"><label>Email address</label><input name="email" type="email" autocomplete="email" required placeholder="you@example.com"><label>Password</label><input name="password" type="password" autocomplete="current-password" required minlength="8"><button class="btn primary form-submit" type="submit">Login</button></form><p class="form-note">Use the email and password you registered with.</p>`
    : `<h2>Create TAG Account</h2><form id="registerForm"><label>Full name</label><input name="full_name" required maxlength="100" autocomplete="name" placeholder="Full name"><label>Phone number</label><input name="phone" required maxlength="25" autocomplete="tel" placeholder="Phone number"><label>Email address</label><input name="email" type="email" required autocomplete="email" placeholder="you@example.com"><label>Password (at least 8 characters)</label><input name="password" type="password" required minlength="8" autocomplete="new-password" placeholder="Create password"><label>Referral code (optional)</label><input name="referral_code" maxlength="20" placeholder="Referral code"><button class="btn primary form-submit" type="submit">Create account</button></form><p class="form-note">Never share your password or one-time verification code.</p>`;
  modal.style.display='grid';
  document.getElementById(type==='login'?'loginForm':'registerForm').addEventListener('submit', type==='login'?login:register);
};
window.closeModal=()=>{const m=document.getElementById('modal');if(m)m.style.display='none'};
async function login(e){e.preventDefault();if(!supabase){showMessage('Backend not configured yet. Follow SETUP.md to connect your Supabase project.','error');return;}const f=new FormData(e.currentTarget);const {error}=await supabase.auth.signInWithPassword({email:f.get('email'),password:f.get('password')});if(error){showMessage(error.message,'error');return;}location.href='dashboard.html';}
async function register(e){e.preventDefault();if(!supabase){showMessage('Backend not configured yet. Follow SETUP.md to connect your Supabase project.','error');return;}const f=new FormData(e.currentTarget);const full_name=String(f.get('full_name')).trim();const phone=String(f.get('phone')).trim();const referral_code=String(f.get('referral_code')||'').trim().toUpperCase();const {data,error}=await supabase.auth.signUp({email:f.get('email'),password:f.get('password'),options:{data:{full_name,phone,referral_code}}});if(error){showMessage(error.message,'error');return;}showMessage(data.session?'Account created. You can now log in.':'Registration received. Check your email to confirm your account.','success');closeModal();}
window.copyText=async(t)=>{try{await navigator.clipboard.writeText(t);showMessage('Copied to clipboard.','success')}catch{showMessage('Copy was not available on this browser.','error')}};
window.copyReferral=()=>window.copyText(document.getElementById('refCode')?.textContent||'');

async function initDashboard(){
  if(!document.body.classList.contains('dash')||document.body.dataset.page==='admin')return;
  const gate=document.getElementById('authGate');
  if(!supabase){if(gate)gate.textContent='Backend setup is required. Follow SETUP.md, then refresh this page.';return;}
  const {data:{session}}=await supabase.auth.getSession();
  if(!session){location.href='index.html';return;}
  const {data:profile,error}=await supabase.from('profiles').select('full_name,phone,referral_code,current_level,wallet_balance').eq('id',session.user.id).single();
  if(error){if(gate)gate.textContent='Your account profile is being prepared. Refresh in a moment or contact the administrator.';return;}
  document.getElementById('memberName')?.replaceChildren(document.createTextNode(profile.full_name||'Member'));
  document.getElementById('memberEmail')?.replaceChildren(document.createTextNode(session.user.email||''));
  document.getElementById('dashRef')?.replaceChildren(document.createTextNode(profile.referral_code||'Pending'));
  const stats=document.querySelectorAll('.stats strong'); if(stats[0])stats[0].textContent=`₦${Number(profile.wallet_balance||0).toLocaleString('en-NG',{minimumFractionDigits:2})}`;if(stats[1])stats[1].textContent=String(profile.current_level||0);
  document.getElementById('signOut')?.addEventListener('click',async()=>{await supabase.auth.signOut();location.href='index.html'});
  if(gate)gate.remove();
}
async function initAdmin(){
  if(document.body.dataset.page!=='admin')return;
  const gate=document.getElementById('adminGate');if(!supabase){if(gate)gate.textContent='Backend setup is required. Follow SETUP.md.';return;}
  const {data:{session}}=await supabase.auth.getSession();if(!session){location.href='index.html';return;}
  const {data:profile}=await supabase.from('profiles').select('role').eq('id',session.user.id).single();
  if(!['admin','super_admin'].includes(profile?.role)){if(gate)gate.textContent='Access denied. This account is not an administrator.';return;}
  const {count:users}=await supabase.from('profiles').select('*',{count:'exact',head:true});
  const stats=document.querySelectorAll('.stats strong');if(stats[0])stats[0].textContent=String(users??'—');
  if(gate)gate.remove();document.getElementById('adminContent')?.classList.remove('hidden');
  if(profile?.role==='super_admin'){document.getElementById('superAdminPanel')?.classList.remove('hidden');document.getElementById('superAdminPanel')?.classList.add('panel');}
  document.getElementById('signOut')?.addEventListener('click',async()=>{await supabase.auth.signOut();location.href='index.html'});
}
initDashboard();initAdmin();


// Admin-managed content: announcements, images and programming examples.
const escapeHtml = (value='') => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
async function loadPublicContent(){
  const host=document.getElementById('publicContent'); if(!host || !supabase)return;
  const {data,error}=await supabase.from('tag_content').select('id,title,kind,body,language,image_url,created_at').eq('published',true).order('created_at',{ascending:false}).limit(30);
  if(error){host.textContent='Content is not available yet.';return;}
  host.innerHTML='';
  for(const item of (data||[])){
    const card=document.createElement('article'); card.className='level';
    const title=document.createElement('h3'); title.textContent=item.title; card.append(title);
    if(item.kind==='image' && item.image_url){const im=document.createElement('img');im.src=item.image_url;im.alt=item.title;im.loading='lazy';im.style='width:100%;height:auto;border-radius:12px;margin:8px 0';card.append(im);}
    if(item.kind==='code'){
      const lang=document.createElement('small');lang.textContent=item.language||'Code';card.append(lang);
      const pre=document.createElement('pre');pre.style='white-space:pre-wrap;overflow-wrap:anywhere;background:#172033;color:#fff;padding:14px;border-radius:10px';pre.textContent=item.body||'';card.append(pre);
    } else if(item.body){const para=document.createElement('p');para.textContent=item.body;para.style='white-space:pre-wrap;color:#667085';card.append(para);}
    host.append(card);
  }
  if(!data?.length)host.textContent='No updates have been published yet.';
}
async function loadAdminContent(){
 const host=document.getElementById('contentList');if(!host||!supabase)return;
 const {data,error}=await supabase.from('tag_content').select('id,title,kind,created_at').order('created_at',{ascending:false}).limit(50);
 if(error){host.textContent='Could not load content: '+error.message;return;}
 host.innerHTML='<h3>Published / saved content</h3>';
 for(const item of data||[]){const row=document.createElement('div');row.className='refrow';row.style='justify-content:space-between;padding:10px 0;border-bottom:1px solid #edf0f4';const label=document.createElement('span');label.textContent=item.title+' ('+item.kind+')';const del=document.createElement('button');del.className='btn';del.textContent='Delete';del.addEventListener('click',async()=>{if(!confirm('Delete this content?'))return;const {error}=await supabase.from('tag_content').delete().eq('id',item.id);if(error){showMessage(error.message,'error');return;}showMessage('Content deleted.','success');loadAdminContent();});row.append(label,del);host.append(row);}
}
const contentForm=document.getElementById('contentForm');
if(contentForm)contentForm.addEventListener('submit',async e=>{
 e.preventDefault();const status=document.getElementById('contentStatus');
 if(!supabase){status.textContent='Connect Supabase first using SETUP.md.';return;}
 const {data:{session}}=await supabase.auth.getSession();if(!session){status.textContent='Please sign in again.';return;}
 const f=new FormData(contentForm);const kind=String(f.get('kind'));const title=String(f.get('title')).trim();const body=String(f.get('body')||'');const language=String(f.get('language')||'').trim();let image_url=null;
 if(kind==='image'){
  const file=f.get('image');if(!(file instanceof File)||!file.size){status.textContent='Choose an image file.';return;}
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>5*1024*1024){status.textContent='Use JPG, PNG or WebP up to 5 MB.';return;}
  const path=session.user.id+'/'+crypto.randomUUID()+'-'+file.name.replace(/[^a-zA-Z0-9._-]/g,'_');
  const {error:upErr}=await supabase.storage.from('tag-media').upload(path,file,{contentType:file.type,upsert:false});if(upErr){status.textContent=upErr.message;return;}
  image_url=supabase.storage.from('tag-media').getPublicUrl(path).data.publicUrl;
 }
 const {error}=await supabase.from('tag_content').insert({title,kind,body,language,image_url,created_by:session.user.id,published:true});
 if(error){status.textContent=error.message;return;}
 contentForm.reset();status.textContent='Published successfully.';loadAdminContent();showMessage('Content published.','success');
});
// Extend the existing admin initializer after the admin role gate succeeds.
const adminContentObserver=new MutationObserver(()=>{if(document.getElementById('adminContent')&&!document.getElementById('adminContent').classList.contains('hidden'))loadAdminContent();});
const adminRoot=document.getElementById('adminContent');if(adminRoot)adminContentObserver.observe(adminRoot,{attributes:true,attributeFilter:['class']});
loadPublicContent();

const adminRoleForm=document.getElementById('adminRoleForm');
if(adminRoleForm)adminRoleForm.addEventListener('submit',async e=>{
 e.preventDefault();const status=document.getElementById('roleStatus');const f=new FormData(adminRoleForm);
 const userId=String(f.get('user_id')).trim();const makeAdmin=String(f.get('make_admin'))==='true';
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(userId)){status.textContent='Enter a valid Supabase user UUID.';return;}
 const {error}=await supabase.rpc('set_tag_admin',{target_user:userId,make_admin:makeAdmin});
 status.textContent=error?error.message:(makeAdmin?'Admin access granted.':'Admin access revoked; account is now a Member.');
 if(!error)adminRoleForm.reset();
});

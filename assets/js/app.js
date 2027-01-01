import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './supabase-config.js';

const configured = SUPABASE_URL.startsWith('https://') && SUPABASE_ANON_KEY.length > 20 && !SUPABASE_URL.includes('YOUR_') && !SUPABASE_ANON_KEY.includes('YOUR_');
const supabase = configured ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null;
const levels = [15000,20000,30000,40000,50000,60000,72000,84000,96000,108000];
const grid = document.getElementById('levelGrid');
if (grid) grid.innerHTML = levels.map((v,i)=>`<article class="level"><small>TAG MEMBERSHIP</small><h3>VIP ${i+1}</h3><strong>₦${v.toLocaleString('en-NG')}</strong><small>Review official terms before joining</small></article>`).join('');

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
  window.TAG_ADMIN_ROLE=profile?.role||'member';
  initCodeManager();
  initBankAccountManager();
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
  const safeName=file.name.replace(/[^a-zA-Z0-9._-]/g,'_');
  const path=session.user.id+'/'+Date.now()+'-'+safeName;
  status.textContent='Uploading image…';
  const {error:upErr}=await supabase.storage.from('tag-media').upload(path,file,{contentType:file.type,cacheControl:'3600',upsert:false});
  if(upErr){status.textContent='Image upload failed: '+upErr.message;return;}
  const publicResult=supabase.storage.from('tag-media').getPublicUrl(path);
  image_url=publicResult?.data?.publicUrl||null;
  if(!image_url){status.textContent='Upload completed, but Supabase did not return a public image URL. Check the tag-media bucket is public.';return;}
 }
 status.textContent='Saving content…';
 const {error}=await supabase.from('tag_content').insert({title,kind,body,language,image_url,created_by:session.user.id,published:true});
 if(error){status.textContent='File uploaded but content record was not saved: '+error.message;return;}
 contentForm.reset();status.textContent='Published successfully. Refresh the homepage to view it.';await loadAdminContent();showMessage('Content published.','success');
});
// Extend the existing admin initializer after the admin role gate succeeds.
const adminContentObserver=new MutationObserver(()=>{if(document.getElementById('adminContent')&&!document.getElementById('adminContent').classList.contains('hidden'))loadAdminContent();});
const adminRoot=document.getElementById('adminContent');if(adminRoot)adminContentObserver.observe(adminRoot,{attributes:true,attributeFilter:['class']});
loadPublicContent();
loadPublicBankAccount();

const adminRoleForm=document.getElementById('adminRoleForm');
if(adminRoleForm)adminRoleForm.addEventListener('submit',async e=>{
 e.preventDefault();const status=document.getElementById('roleStatus');const f=new FormData(adminRoleForm);
 const userId=String(f.get('user_id')).trim();const makeAdmin=String(f.get('make_admin'))==='true';
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(userId)){status.textContent='Enter a valid Supabase user UUID.';return;}
 const {error}=await supabase.rpc('set_tag_admin',{target_user:userId,make_admin:makeAdmin});
 status.textContent=error?error.message:(makeAdmin?'Admin access granted.':'Admin access revoked; account is now a Member.');
 if(!error)adminRoleForm.reset();
});


// Public bank account display and administrator editor.
async function loadPublicBankAccount(){
 const host=document.getElementById('publicBankAccount');if(!host||!supabase)return;
 const {data,error}=await supabase.from('tag_bank_account').select('bank_name,account_name,account_number').eq('active',true).maybeSingle();
 if(error){host.textContent='Bank account details are temporarily unavailable.';return;}
 if(!data){host.textContent='Bank account details have not been published yet.';return;}
 host.innerHTML='';
 for(const [label,value] of [['Bank Name',data.bank_name],['Account Name',data.account_name],['Account Number',data.account_number]]){
  const item=document.createElement('div');const b=document.createElement('b');b.textContent=label;const p=document.createElement('p');p.textContent=value;item.append(b,p);host.append(item);
 }
 const copy=document.createElement('button');copy.className='btn primary';copy.textContent='Copy Account Number';copy.addEventListener('click',()=>window.copyText(data.account_number));host.append(copy);
}
async function initBankAccountManager(){
 const form=document.getElementById('bankAccountForm');if(!form||!supabase)return;
 const status=document.getElementById('bankAccountStatus');
 const {data:existing,error:readError}=await supabase.from('tag_bank_account').select('bank_name,account_name,account_number').eq('id',1).maybeSingle();
 if(existing){form.elements.bank_name.value=existing.bank_name;form.elements.account_name.value=existing.account_name;form.elements.account_number.value=existing.account_number;}
 if(readError)status.textContent=readError.message;
 form.addEventListener('submit',async e=>{
  e.preventDefault();const f=new FormData(form);const bank_name=String(f.get('bank_name')).trim();const account_name=String(f.get('account_name')).trim();const account_number=String(f.get('account_number')).trim();
  if(!/^\d{10}$/.test(account_number)){status.textContent='Account number must contain exactly 10 digits.';return;}
  const {data:{session}}=await supabase.auth.getSession();
  const {error}=await supabase.from('tag_bank_account').upsert({id:1,bank_name,account_name,account_number,active:true,updated_at:new Date().toISOString(),updated_by:session?.user?.id},{onConflict:'id'});
  status.textContent=error?error.message:'Bank account saved successfully.';
  if(!error)await loadPublicBankAccount();
 });
}

// Runtime website code: HTML is sanitized, CSS is scoped to a dedicated style tag.
function safeHTML(source){
 const template=document.createElement('template');template.innerHTML=String(source||'');
 template.content.querySelectorAll('script,iframe,object,embed,link,meta,base').forEach(n=>n.remove());
 template.content.querySelectorAll('*').forEach(el=>{
  [...el.attributes].forEach(a=>{const n=a.name.toLowerCase(),v=a.value.trim().toLowerCase();
   if(n.startsWith('on')||((n==='href'||n==='src'||n==='xlink:href')&&(v.startsWith('javascript:')||v.startsWith('data:text/html'))))el.removeAttribute(a.name);
  });
 });return template.innerHTML;
}
async function loadRuntimeCode(){
 if(!supabase)return;
 const {data,error}=await supabase.from('tag_code').select('kind,code').eq('active',true);
 if(error){console.warn('TAG runtime code:',error.message);return;}
 const records=data||[];
 const html=records.filter(x=>x.kind==='html').map(x=>x.code||'').join('\n');
 const css=records.filter(x=>x.kind==='css').map(x=>x.code||'').join('\n');
 const js=records.filter(x=>x.kind==='javascript').map(x=>x.code||'').join('\n');
 let style=document.getElementById('tag-dynamic-css');
 if(!style){style=document.createElement('style');style.id='tag-dynamic-css';document.head.append(style);}
 style.textContent=css;
 let mount=document.getElementById('tag-dynamic-html');
 if(html.trim()){
  if(!mount){mount=document.createElement('div');mount.id='tag-dynamic-html';document.body.append(mount);}
  mount.innerHTML=safeHTML(html);
 } else if(mount){mount.remove();}
 // Only Super Admins can write JavaScript (enforced by RLS); the saved script runs on site pages.
 const previous=document.getElementById('tag-dynamic-js');if(previous)previous.remove();
 if(js.trim()){
  const script=document.createElement('script');script.id='tag-dynamic-js';script.textContent=js+'\n//# sourceURL=tag-admin-code.js';
  document.body.append(script);
 }
}

async function initCodeManager(){
 const form=document.getElementById('codeForm');if(!form||!supabase)return;
 const role=window.TAG_ADMIN_ROLE||'member';const kindSelect=document.getElementById('codeKind');const status=document.getElementById('codeStatus');
 const refresh=async()=>{
  const host=document.getElementById('codeList');const {data,error}=await supabase.from('tag_code').select('kind,updated_at').order('kind');
  if(error){host.textContent='Code records: '+error.message;return;}
  host.innerHTML='<h3>Saved code</h3>';
  for(const item of data||[]){const row=document.createElement('div');row.className='refrow';row.style='justify-content:space-between;padding:10px 0;border-bottom:1px solid #edf0f4';const label=document.createElement('span');label.textContent=item.kind.toUpperCase()+' — '+new Date(item.updated_at).toLocaleString();const edit=document.createElement('button');edit.className='btn';edit.textContent='Edit';edit.onclick=async()=>{const {data:record}=await supabase.from('tag_code').select('kind,code').eq('kind',item.kind).single();if(record){kindSelect.value=record.kind;document.getElementById('codeValue').value=record.code;status.textContent='Loaded '+record.kind+' for editing.';}};const del=document.createElement('button');del.className='btn';del.textContent='Remove';del.onclick=async()=>{if(!confirm('Remove '+item.kind+' code?'))return;const {error}=await supabase.from('tag_code').delete().eq('kind',item.kind);status.textContent=error?error.message:'Removed. Refreshing website code…';if(!error){await refresh();await loadRuntimeCode();}};row.append(label,edit,del);host.append(row);}
 };
 kindSelect.addEventListener('change',()=>{if(kindSelect.value==='javascript'&&role!=='super_admin'){status.textContent='JavaScript is restricted to Super Admin.';kindSelect.value='html';}});
 form.addEventListener('submit',async e=>{e.preventDefault();const kind=kindSelect.value;const code=document.getElementById('codeValue').value;
  if(kind==='javascript'&&role!=='super_admin'){status.textContent='Only Super Admin can save JavaScript.';return;}
  if(!code.trim()){status.textContent='Enter code first.';return;}
  const {error}=await supabase.from('tag_code').upsert({kind,code,active:true,updated_at:new Date().toISOString()},{onConflict:'kind'});
  status.textContent=error?error.message:'Saved to Supabase. Reloading website code…';if(!error){await refresh();await loadRuntimeCode();}
 });
 await refresh();
}
loadRuntimeCode();

// Keep open TAG pages in sync with administrator-published content and code.
if(supabase){
 try{
  supabase.channel('tag-live-public-updates')
   .on('postgres_changes',{event:'*',schema:'public',table:'tag_code'},()=>loadRuntimeCode())
   .on('postgres_changes',{event:'*',schema:'public',table:'tag_content'},()=>loadPublicContent())
   .subscribe();
 }catch(err){console.warn('TAG live updates unavailable; reload the page to fetch changes.',err);}
}
// TAG extra features: daily reward, deposit, referral link, unlimited signup
const tagRefParam=new URLSearchParams(location.search).get('ref');
if(tagRefParam){const obs=new MutationObserver(()=>{const i=document.querySelector('input[name="referral_code"]');if(i&&!i.value)i.value=tagRefParam.toUpperCase();});obs.observe(document.body,{childList:true,subtree:true});}
const tagDailyCodes=[
{lang:'JavaScript',code:"console.log('TAG Daily Reward');"},
{lang:'Python',code:"print('TAG Daily Reward')"},
{lang:'JavaScript',code:"const reward = 10;\nconsole.log(reward);"},
{lang:'Python',code:"reward = 10\nprint(reward)"},
{lang:'HTML',code:"<h1>TAG Platform</h1>"},
{lang:'CSS',code:".tag { color: green; }"},
{lang:'JavaScript',code:"let level = 1;\nlevel++;\nconsole.log(level);"}];
window.tagDepositAllowed=async(session,msg)=>{
  let limit=1;
  try{const {data}=await supabase.from('tag_dashboard_settings').select('config').eq('id',1).single();
  limit=Math.max(1,parseInt(data?.config?.deposit_daily_limit)||1);}catch(e){}
  const start=new Date();start.setHours(0,0,0,0);
  const {count,error}=await supabase.from('deposit_requests').select('id',{count:'exact',head:true})
    .eq('user_id',session.user.id).neq('status','rejected').gte('created_at',start.toISOString());
  if(error){msg.textContent='Could not check deposit limit: '+error.message;return false;}
  if((count||0)>=limit){msg.textContent="You have reached today's deposit limit ("+limit+"). Try again tomorrow.";return false;}
  return true;
};
async function tagExtraDashboard(){
  const refEl=document.getElementById('dashRef');
  if(!refEl||refEl.textContent.trim()==='—'||document.getElementById('tagExtra')){setTimeout(tagExtraDashboard,700);return;}
  const code=refEl.textContent.trim();
  const link=location.origin+location.pathname.replace(/dashboard\.html$/,'index.html')+'?ref='+encodeURIComponent(code);
  const today=tagDailyCodes[new Date().getDay()];
  const box=document.createElement('div');box.id='tagExtra';
  box.innerHTML=`<div class="panel" id="tagReferralBox"><h2>My Referral Link</h2><p>Share this link. Unlimited people can create a TAG account with it.</p><input id="tagRefLink" readonly style="width:100%;padding:12px;margin:8px 0" value="${link}"><button class="btn primary" id="tagCopyLink">Copy Link</button> <button class="btn" id="tagShareLink">Share Link</button></div>
  <div class="panel"><h2>Daily Programming Reward</h2><button class="btn primary" id="tagClaim">Claim Daily Reward</button><p id="tagClaimMsg"></p></div>
  <div class="panel"><h2>Deposit</h2><p>Enter amount and payment reference. Admin will confirm it before your wallet is credited.</p><input id="tagDepAmount" type="number" min="100" placeholder="Amount e.g. 1000" style="width:100%;padding:12px;margin:6px 0"><input id="tagDepRef" placeholder="Payment reference / sender name" style="width:100%;padding:12px;margin:6px 0"><button class="btn primary" id="tagDeposit">Submit Deposit</button><p id="tagDepMsg"></p></div>`;
  document.querySelector('.stats')?.after(box);
  document.getElementById('tagCopyLink').onclick=()=>window.copyText(link);
  document.getElementById('tagShareLink').onclick=async()=>{if(navigator.share)await navigator.share({title:'Join TAG',text:'Create your TAG account',url:link});else window.copyText(link);};
  document.getElementById('tagClaim').onclick=async()=>{
    const msg=document.getElementById('tagClaimMsg');
    const {data,error}=await supabase.rpc('claim_daily_reward');
    msg.textContent=error?('Could not claim: '+error.message):('Claimed successfully. Total points: '+data);
  };
  document.getElementById('tagDeposit').onclick=async()=>{
    const msg=document.getElementById('tagDepMsg');
    const amount=Number(document.getElementById('tagDepAmount').value);
    const reference=document.getElementById('tagDepRef').value.trim();
    if(!amount||amount<100||!reference){msg.textContent='Enter amount (minimum 100) and payment reference.';return;}
    const {data:{session}}=await supabase.auth.getSession();
    if(!await window.tagDepositAllowed(session,msg))return;
    const {error}=await supabase.from('deposit_requests').insert({user_id:session.user.id,amount,reference});
    msg.textContent=error?('Could not submit: '+error.message):'Deposit submitted. Status: pending admin confirmation.';
  };
}
if(document.body.dataset.page==='member')tagExtraDashboard();

// TAG manager contact and direct deposit account
if(false && document.body.dataset.page==='member' && !document.getElementById('tagManagerBtn')){
  const a=document.createElement('a');
  a.id='tagManagerBtn';a.href='https://t.me/chloeAndy01';a.target='_blank';a.rel='noopener';
  a.innerHTML='<svg width="20" height="20" viewBox="0 0 24 24" fill="#fff" aria-hidden="true"><path d="M21.94 4.4 18.9 18.72c-.23 1.02-.84 1.27-1.7.79l-4.7-3.47-2.27 2.18c-.25.25-.46.46-.95.46l.34-4.86 8.85-8c.38-.34-.08-.53-.6-.19L7.2 12.37 2.5 10.9c-1.02-.32-1.04-1.02.21-1.51l18.4-7.1c.85-.32 1.6.2 1.83 1.11z"/></svg> Contact Manager';
  a.style='position:fixed;right:16px;bottom:16px;z-index:9999;background:#172033;color:#fff;padding:12px 16px;border-radius:999px;text-decoration:none;font-weight:700;display:flex;align-items:center;gap:8px;box-shadow:0 4px 18px rgba(0,0,0,.25)';
  document.body.append(a);
}
async function tagFillBankAccount(){
  if(!supabase)return;
  const {data}=await supabase.from('tag_bank_account').select('bank_name,account_name,account_number').eq('active',true).maybeSingle();
  if(!data)return;
  window.TAG_BANK_ACCOUNT=data.account_number;
  document.querySelectorAll('[data-bank-name]').forEach(e=>e.textContent=data.bank_name);
  document.querySelectorAll('[data-bank-number]').forEach(e=>e.textContent=data.account_number);
  document.querySelectorAll('[data-bank-account-name]').forEach(e=>e.textContent=data.account_name);
  document.querySelectorAll('[data-bank-initial]').forEach(e=>e.textContent=(data.bank_name||'B').trim().charAt(0).toUpperCase());
}
function tagDepositAccount(){
  const btn=document.getElementById('tagDeposit');
  if(!btn){setTimeout(tagDepositAccount,700);return;}
  if(document.getElementById('tagAccountBox'))return;
  const box=document.createElement('div');box.id='tagAccountBox';
  box.style='background:#f4f7fb;padding:14px;border-radius:10px;margin:10px 0';
  box.innerHTML=`<b>Pay Deposit Directly To:</b><br>Bank: <span data-bank-name>Loading…</span><br>Account Number: <b data-bank-number>Loading…</b><br>Account Name: <span data-bank-account-name>Loading…</span><br><button class="btn" id="tagCopyAccount" type="button">Copy Account Number</button><p>After payment, enter the amount and your payment reference / sender name below, then submit.</p>`;
  btn.before(box);
  document.getElementById('tagCopyAccount').onclick=()=>window.copyText(window.TAG_BANK_ACCOUNT||'');tagFillBankAccount();
}
/* Deposit account is shown inside the Deposit & Withdraw panel. */

// TAG reward levels: member view + admin open/close
async function tagLevels(){
 const {data:levels}=await supabase.from('reward_levels').select('*').order('level');
 if(!levels)return;
 const money=n=>'₦'+Number(n).toLocaleString('en-NG');
 if(document.body.dataset.page==='member'){
  const btn=document.getElementById('tagClaim');
  if(!btn){setTimeout(tagLevels,700);return;}
  if(document.getElementById('tagLevelsBox'))return;
  const {data:{session}}=await supabase.auth.getSession(); if(!session)return;
  const {data:deps}=await supabase.from('deposit_requests').select('amount').eq('user_id',session.user.id).eq('status','approved');
  const total=(deps||[]).reduce((s,d)=>s+Number(d.amount),0);
  const mine=[...levels].reverse().find(l=>l.is_open&&l.price<=total);
  const box=document.createElement('div');box.id='tagLevelsBox';box.className='panel';
  const cl=document.getElementById('tagCurrentLevel'); if(cl)cl.textContent=mine?('VIP '+mine.level):'None'; box.innerHTML='<h2>Upgrade Level</h2><p>Your approved deposit: <b>'+money(total)+'</b>'+(mine?' | Your VIP Level: <b>VIP '+mine.level+'</b> | Daily Reward: <b>'+money(mine.daily_reward)+'</b>':' | You have no VIP level yet. VIP 1 starts at '+money(15000)+'.')+'</p>'+levels.map(l=>'<div style="display:flex;justify-content:space-between;padding:10px;border:1px solid #e5e7eb;border-radius:10px;margin:6px 0;'+(mine&&mine.level===l.level?'background:#e8f7ee;font-weight:700':'')+'"><span>VIP '+l.level+' - '+money(l.price)+'</span><span>'+money(l.daily_reward)+' / day</span><span>'+(l.is_open?(mine&&mine.level===l.level?'Your VIP Level':(l.price>total?'<button class="btn primary" data-upgrade="'+l.level+'" data-amount="'+(l.price-total)+'">Upgrade +'+money(l.price-total)+'</button>':'Open')):'Closed / Coming Soon')+'</span></div>').join('');
  box.style.display='none';
  btn.closest('.panel').before(box);
  const card=document.getElementById('tagUpgradeCard');
  if(card)card.onclick=()=>{box.style.display='block';setTimeout(()=>box.scrollIntoView({behavior:'smooth',block:'start'}),60);};
  box.querySelectorAll('[data-upgrade]').forEach(b=>b.onclick=()=>{
   const amt=document.getElementById('tagDepAmount'),ref=document.getElementById('tagDepRef'),dep=document.getElementById('tagDeposit');
   if(amt)amt.value=b.dataset.amount;
   if(ref)ref.value='Upgrade to VIP '+b.dataset.upgrade+' - ';
   if(window.tagOpenSheet)window.tagOpenSheet('dw');
   const depTab=document.getElementById('tagTabDep');if(depTab)depTab.click();
   setTimeout(()=>{const a2=document.getElementById('tagDepAmount'),r2=document.getElementById('tagDepRef');if(a2)a2.value=b.dataset.amount;if(r2){r2.value='Upgrade to VIP '+b.dataset.upgrade+' - ';r2.focus();}},350);
  });
  if(mine){btn.textContent='Claim '+money(mine.daily_reward)+' (Level '+mine.level+')';}
  else{btn.textContent='Claim Daily Reward';}
  btn.onclick=async()=>{
   const msg=document.getElementById('tagClaimMsg');
   const {data,error}=await supabase.rpc('claim_daily_reward');
   msg.textContent=error?('Could not claim: '+error.message):('Claimed successfully: '+money(data)+' added to your wallet.');
  };
 }
 if(document.body.dataset.page==='admin'){
  const {data:isAdmin}=await supabase.rpc('is_tag_admin'); if(!isAdmin)return;
  const main=document.querySelector('.dash-main'); if(!main||document.getElementById('tagLevelsAdmin'))return;
  const box=document.createElement('div');box.id='tagLevelsAdmin';box.className='panel';
  box.innerHTML='<h2>VIP Levels Control</h2><p>Edit the price and daily reward of each level, then press Save. Open or close each level one by one.</p>'+levels.map(l=>'<div style="padding:12px;border:1px solid #d7e2f2;border-radius:12px;margin:8px 0"><b>VIP '+l.level+'</b> <span>'+(l.is_open?'Open':'Closed')+'</span><label>Price (₦)</label><input type="number" min="0" step="100" value="'+l.price+'" data-price="'+l.level+'"><label>Daily Reward (₦)</label><input type="number" min="0" step="50" value="'+l.daily_reward+'" data-reward="'+l.level+'"><div style="display:flex;gap:10px;margin-top:10px"><button class="btn primary" data-save="'+l.level+'" style="flex:1">Save VIP '+l.level+'</button><button class="btn '+(l.is_open?'':'primary')+'" data-lvl="'+l.level+'" data-open="'+l.is_open+'" style="flex:1">'+(l.is_open?'Close':'Open')+' VIP '+l.level+'</button></div></div>').join('')+'<p id="tagLevelsMsg"></p>';
  main.append(box);
  box.querySelectorAll('button[data-lvl]').forEach(b=>b.onclick=async()=>{
   const open=b.dataset.open!=='true';
   const {error}=await supabase.from('reward_levels').update({is_open:open}).eq('level',Number(b.dataset.lvl));
   document.getElementById('tagLevelsMsg').textContent=error?error.message:('VIP '+b.dataset.lvl+(open?' opened.':' closed.'));
   if(!error)setTimeout(()=>location.reload(),800);
  });
  box.querySelectorAll('button[data-save]').forEach(b=>b.onclick=async()=>{
   const lvl=Number(b.dataset.save);
   const price=Number(box.querySelector('[data-price="'+lvl+'"]').value);
   const reward=Number(box.querySelector('[data-reward="'+lvl+'"]').value);
   const msg=document.getElementById('tagLevelsMsg');
   if(!(price>=0)||!(reward>=0)){msg.textContent='Enter valid amounts.';return;}
   b.disabled=true;b.textContent='Saving...';
   const {error}=await supabase.from('reward_levels').update({price:price,daily_reward:reward}).eq('level',lvl);
   msg.textContent=error?error.message:('VIP '+lvl+' saved: '+money(price)+' = '+money(reward)+'/day.');
   if(!error)setTimeout(()=>location.reload(),900);else{b.disabled=false;b.textContent='Save VIP '+lvl;}
  });
 }
}
tagLevels();

// TAG Deposit and Withdraw panel
setInterval(()=>{
  const btn=document.getElementById('tagDeposit');
  if(!btn||document.getElementById('tagDW'))return;
  const panel=btn.closest('.panel'); if(!panel)return;
  const old=document.getElementById('tagDepAccount'); if(old)old.style.display='none';
  panel.id='tagDW';
  panel.innerHTML=`
  <h2>Deposit & Withdraw</h2>
  <div style="display:flex;gap:10px;margin:12px 0">
    <button class="btn primary" id="tagTabDep" style="flex:1">Deposit</button>
    <button class="btn" id="tagTabWit" style="flex:1">Withdraw</button>
  </div>
  <div id="tagDepBox" style="display:none">
    <div style="display:flex;align-items:center;gap:12px;background:#eef4ff;padding:14px;border-radius:12px">
      <div style="width:48px;height:48px;border-radius:50%;background:#0057ff;color:#fff;display:flex;align-items:center;justify-content:center;font-size:24px;font-weight:800" data-bank-initial>B</div>
      <div><strong data-bank-name>Loading…</strong><br><span data-bank-number>Loading…</span><br><span data-bank-account-name>Loading…</span></div>
    </div>
    <button class="btn" id="tagCopyAcct" style="margin:10px 0">Copy Account Number</button>
    <input id="tagDepAmount" type="number" min="100" placeholder="Amount e.g. 1000" style="width:100%;padding:12px;margin:6px 0">
    <input id="tagDepRef" placeholder="Payment reference / sender name" style="width:100%;padding:12px;margin:6px 0">
    <button class="btn primary" id="tagDeposit">Submit Deposit</button>
    <p id="tagDepMsg"></p>
  </div>
  <div id="tagWitBox" style="display:none">
    <p>Withdrawal time: <strong>12:00 PM - 4:00 PM</strong> every day.</p>
    <p>Choose amount:</p>
    <div id="tagWitAmounts" style="display:flex;flex-wrap:wrap;gap:8px;margin:10px 0"></div>
    <input id="tagWitBank" placeholder="Your bank e.g. Moniepoint" style="width:100%;padding:12px;margin:6px 0">
    <input id="tagWitAcct" inputmode="numeric" maxlength="10" placeholder="10-digit account number" style="width:100%;padding:12px;margin:6px 0">
    <input id="tagWitName" placeholder="Account name" style="width:100%;padding:12px;margin:6px 0">
    <button class="btn primary" id="tagWithdraw">Withdraw</button>
    <p id="tagWitMsg"></p>
  </div>`;
  const dep=document.getElementById('tagDepBox'), wit=document.getElementById('tagWitBox');
  document.getElementById('tagTabDep').onclick=()=>{dep.style.display='block';wit.style.display='none';};
  document.getElementById('tagTabWit').onclick=()=>{wit.style.display='block';dep.style.display='none';};
  document.getElementById('tagCopyAcct').onclick=()=>window.copyText(window.TAG_BANK_ACCOUNT||'');tagFillBankAccount();
  document.getElementById('tagDeposit').onclick=async()=>{
    const msg=document.getElementById('tagDepMsg');
    const amount=Number(document.getElementById('tagDepAmount').value);
    const reference=document.getElementById('tagDepRef').value.trim();
    if(!amount||amount<100||!reference){msg.textContent='Enter amount (minimum 100) and payment reference.';return;}
    const {data:{session}}=await supabase.auth.getSession();
    if(!await window.tagDepositAllowed(session,msg))return;
    const {error}=await supabase.from('deposit_requests').insert({user_id:session.user.id,amount,reference});
    msg.textContent=error?('Could not submit: '+error.message):'Deposit submitted. Status: pending admin confirmation.';
  };
  let witAmount=0;
  [500,1000,1500,2000,3000,5000,10000].forEach(a=>{
    const b=document.createElement('button'); b.className='btn'; b.textContent='NGN '+a.toLocaleString();
    b.onclick=()=>{witAmount=a;document.querySelectorAll('#tagWitAmounts .btn').forEach(x=>x.classList.remove('primary'));b.classList.add('primary');};
    document.getElementById('tagWitAmounts').appendChild(b);
  });
  document.getElementById('tagWithdraw').onclick=async()=>{
    const msg=document.getElementById('tagWitMsg');
    if(!witAmount){msg.textContent='Choose a withdrawal amount first.';return;}
    const {error}=await supabase.rpc('request_withdrawal',{p_amount:witAmount,p_bank:document.getElementById('tagWitBank').value,p_account_number:document.getElementById('tagWitAcct').value,p_account_name:document.getElementById('tagWitName').value});
    msg.textContent=error?error.message:'Withdrawal submitted. Status: pending.';
  };
},700);

// TAG Reward tab: VIP level + Daily Reward, hidden until clicked
setInterval(async()=>{
  const dw=document.getElementById('tagDW');
  if(!dw||document.getElementById('tagTabRew'))return;
  const claim=document.getElementById('tagClaim'); if(!claim)return;
  const dailyPanel=claim.closest('.panel');
  const tabRow=dw.querySelector('div');
  const rewBtn=document.createElement('button');
  rewBtn.className='btn'; rewBtn.id='tagTabRew'; rewBtn.style.flex='1'; rewBtn.textContent='VIP Level';
  tabRow.appendChild(rewBtn);
  const box=document.createElement('div');
  box.id='tagRewBox'; box.style.display='none';
  box.innerHTML='<div style="background:#fff7e6;padding:14px;border-radius:12px;margin:10px 0"><strong id="tagVipLevel">VIP Level: ...</strong><br><span id="tagVipTotal"></span></div>';
  dw.appendChild(box);
  if(dailyPanel&&dailyPanel!==dw){dailyPanel.style.boxShadow='none';dailyPanel.style.padding='0';box.appendChild(dailyPanel);}
  const dep=document.getElementById('tagDepBox'), wit=document.getElementById('tagWitBox');
  const show=(el)=>{[dep,wit,box].forEach(x=>x.style.display=x===el?'block':'none');};
  document.getElementById('tagTabDep').onclick=()=>show(dep);
  document.getElementById('tagTabWit').onclick=()=>show(wit);
  rewBtn.onclick=()=>show(box);
  const {data:{session}}=await supabase.auth.getSession();
  if(session){
    const {data}=await supabase.from('profiles').select('vip_level,total_deposit').eq('id',session.user.id).single();
    const vip=data?.vip_level||0;
    document.getElementById('tagVipLevel').textContent=vip>0?('VIP Level: VIP '+vip):'VIP Level: No VIP yet';
    document.getElementById('tagVipTotal').textContent='Total deposit: NGN '+Number(data?.total_deposit||0).toLocaleString();
  }
},700);

// TAG Admin: members who deposited, with VIP level
setInterval(async()=>{
  const anchor=document.getElementById('bankAccountManager');
  if(!anchor||document.getElementById('tagAdminDeposits'))return;
  const panel=document.createElement('div');
  panel.className='panel'; panel.id='tagAdminDeposits';
  panel.innerHTML='<h2>Members Who Deposited</h2><p>Deposit, VIP level and approval.</p><div id="tagAdminDepList">Loading...</div>';
  anchor.before(panel);
  const list=document.getElementById('tagAdminDepList');
  const {data,error}=await supabase.rpc('admin_deposit_list');
  if(error){list.textContent='Could not load: '+error.message;return;}
  if(!data.filter(d=>d.status!=='rejected').length){list.textContent='No deposits yet.';return;}
  list.innerHTML='';
  data.filter(d=>d.status!=='rejected').forEach(d=>{
    const row=document.createElement('div');
    row.style.cssText='border:1px solid #ddd;border-radius:10px;padding:12px;margin:8px 0';
    row.innerHTML='<strong></strong><br>Amount: NGN '+Number(d.amount).toLocaleString()+'<br>VIP Level: '+(d.vip_level>0?'VIP '+d.vip_level:'No VIP')+'<br>Total deposit: NGN '+Number(d.total_deposit||0).toLocaleString()+'<br>Status: '+d.status+'<br><small></small> ';
    row.querySelector('strong').textContent=d.email;
    row.querySelector('small').textContent='Reference: '+(d.reference||'-');
    if(d.status==='pending'){
      const b=document.createElement('button');
      b.className='btn primary'; b.textContent='Approve Deposit';
      b.onclick=async()=>{b.disabled=true;const {error:e}=await supabase.rpc('approve_deposit',{p_id:d.id});if(e){alert(e.message);b.disabled=false;}else location.reload();};
      row.appendChild(document.createElement('br')); row.appendChild(b);
      const rj=document.createElement('button');
      rj.className='btn'; rj.textContent='Reject Deposit'; rj.style.marginLeft='8px';
      rj.onclick=async()=>{if(!confirm('Reject this deposit? Make sure the money did not enter your account.'))return;rj.disabled=true;const {error:e}=await supabase.rpc('reject_deposit',{p_id:d.id});if(e){alert(e.message);rj.disabled=false;}else location.reload();};
      row.appendChild(rj);
    }else if(d.status==='approved'){
      const rm=document.createElement('button');
      rm.className='btn'; rm.textContent='Remove Approved';
      rm.style.cssText='background:#b91c1c;color:#fff;margin-top:8px';
      rm.onclick=async()=>{
        if(!confirm('Remove this approved deposit of NGN '+Number(d.amount).toLocaleString()+' for '+d.email+'? His balance and total deposit will reduce. Use this only if the alert did not enter your account.'))return;
        rm.disabled=true;
        const {error:e}=await supabase.rpc('reverse_approved_deposit',{p_id:d.id});
        if(e){alert(e.message);rm.disabled=false;}else location.reload();
      };
      row.appendChild(document.createElement('br')); row.appendChild(rm);
    }
    list.appendChild(row);
  });
},700);

// TAG Referral: capture ?ref=CODE and show my referral link
(function(){
  const ref=new URLSearchParams(location.search).get('ref');
  if(ref)localStorage.setItem('tag_ref',ref);
})();
setInterval(async()=>{
  try{
    if(document.body.dataset.page!=='member' || window.TAG_REF_DONE)return;
    const {data:{user}}=await supabase.auth.getUser();
    if(!user)return;
    const saved=localStorage.getItem('tag_ref');
    if(saved){await supabase.rpc('set_referrer',{p_code:saved});localStorage.removeItem('tag_ref');}
    window.TAG_REF_DONE=!!document.getElementById('tagExtra');
    if(document.getElementById('tagReferralBox'))return;
    const heads=[...document.querySelectorAll('h1,h2,h3')];
    const anchor=heads.find(h=>/daily reward|reward/i.test(h.textContent));
    if(!anchor)return;
    const {data:p}=await supabase.from('profiles').select('referral_code,vip_level').eq('id',user.id).single();
    if(!p||!p.referral_code)return;
    const link=new URL('index.html',location.href).href+'?ref='+p.referral_code;
    const box=document.createElement('div');
    box.id='tagReferralBox';
    box.style.cssText='border:1px solid #ddd;border-radius:10px;padding:12px;margin:10px 0;word-break:break-all';
    box.innerHTML='<strong>My Referral Link</strong><br><small>Share this link. When the person you invited deposits and admin approves it, you earn a bonus according to your level.</small><br><br><span></span><br><br>';
    box.querySelector('span').textContent=link;
    const b=document.createElement('button');
    b.className='btn primary'; b.textContent='Copy Referral Link';
    b.onclick=async()=>{await navigator.clipboard.writeText(link);b.textContent='Copied';};
    box.appendChild(b);
    anchor.parentElement.appendChild(box);
  }catch(e){}
},900);

// TAG Admin: withdrawal requests, mark paid or reject with refund
setInterval(async()=>{
  const anchor=document.getElementById('bankAccountManager');
  if(!anchor||document.getElementById('tagAdminWithdrawals'))return;
  const panel=document.createElement('div');
  panel.className='panel'; panel.id='tagAdminWithdrawals';
  panel.innerHTML='<h2>Withdrawal Requests</h2><p>Send the money to the member bank account first, then click Mark Paid. Reject refunds the wallet.</p><div id="tagAdminWitList">Loading...</div>';
  anchor.before(panel);
  const list=document.getElementById('tagAdminWitList');
  const {data,error}=await supabase.rpc('admin_withdrawal_list');
  if(error){list.textContent='Could not load: '+error.message;return;}
  if(!data.filter(w=>w.status!=='rejected').length){list.textContent='No withdrawal requests yet.';return;}
  list.innerHTML='';
  data.filter(w=>w.status!=='rejected').forEach(w=>{
    const row=document.createElement('div');
    row.style.cssText='border:1px solid #ddd;border-radius:10px;padding:12px;margin:8px 0';
    row.innerHTML='<strong></strong><br>Amount: NGN '+Number(w.amount).toLocaleString()+'<br>Bank: <span class="b"></span><br>Account number: <span class="n"></span><br>Account name: <span class="a"></span><br>Status: '+w.status+'<br>';
    row.querySelector('strong').textContent=w.email;
    row.querySelector('.b').textContent=w.bank_name||'-';
    row.querySelector('.n').textContent=w.account_number||'-';
    row.querySelector('.a').textContent=w.account_name||'-';
    if(w.status==='pending'){
      const paid=document.createElement('button');
      paid.className='btn primary'; paid.textContent='Mark Paid';
      paid.onclick=async()=>{if(!confirm('Have you sent NGN '+Number(w.amount).toLocaleString()+' to this account?'))return;paid.disabled=true;const {error:e}=await supabase.rpc('approve_withdrawal',{p_id:w.id});if(e){alert(e.message);paid.disabled=false;}else location.reload();};
      const rej=document.createElement('button');
      rej.className='btn'; rej.textContent='Reject and Refund'; rej.style.marginLeft='8px';
      rej.onclick=async()=>{if(!confirm('Reject this withdrawal and refund the wallet?'))return;rej.disabled=true;const {error:e}=await supabase.rpc('reject_withdrawal',{p_id:w.id});if(e){alert(e.message);rej.disabled=false;}else location.reload();};
      row.appendChild(paid); row.appendChild(rej);
    }
    list.appendChild(row);
  });
},700);

// TAG member history: my deposits and withdrawals with status
setInterval(async()=>{
  const dw=document.getElementById('tagDW');
  const hist=document.getElementById('tagHistory');
  if(!dw)return;
  if(hist){var q=document.querySelector('.tagQuick');if(q&&hist.closest('#tagWalletWrap'))q.after(hist);return;}
  const {data:{user}}=await supabase.auth.getUser();
  if(!user)return;
  const panel=document.createElement('div');
  panel.className='panel'; panel.id='tagHistory';
  panel.innerHTML='<h2>My History</h2><h3>Deposits</h3><div id="tagHistDep">Loading...</div><h3>Withdrawals</h3><div id="tagHistWit">Loading...</div>';
  (document.querySelector('.tagQuick')||document.querySelector('.stats')||dw).after(panel);
  const depBox=document.getElementById('tagHistDep');
  const witBox=document.getElementById('tagHistWit');
  const {data:deps,error:de}=await supabase.from('deposit_requests').select('amount,reference,status,created_at').eq('user_id',user.id).neq('status','rejected').order('created_at',{ascending:false}).limit(20);
  depBox.innerHTML=de?('Could not load: '+de.message):(!deps.length?'No deposits yet.':deps.map(d=>'<div style="display:flex;justify-content:space-between;padding:8px;border:1px solid #e5e7eb;border-radius:8px;margin:6px 0"><span>NGN '+Number(d.amount).toLocaleString()+'</span><span>'+new Date(d.created_at).toLocaleDateString()+'</span><b>'+d.status+'</b></div>').join(''));
  const {data:wits,error:we}=await supabase.from('withdrawal_requests').select('amount,bank_name,account_number,status,created_at').eq('user_id',user.id).neq('status','rejected').order('created_at',{ascending:false}).limit(20);
  witBox.innerHTML=we?('Could not load: '+we.message):(!wits.length?'No withdrawals yet.':wits.map(w=>'<div style="display:flex;justify-content:space-between;padding:8px;border:1px solid #e5e7eb;border-radius:8px;margin:6px 0"><span>NGN '+Number(w.amount).toLocaleString()+'</span><span>'+new Date(w.created_at).toLocaleDateString()+'</span><b>'+w.status+'</b></div>').join(''));
},700);

// TAG admin search: find member by name or phone, promote without UUID
setInterval(()=>{
  const form=document.getElementById('adminRoleForm');
  if(!form||document.getElementById('tagAdminSearch'))return;
  const box=document.createElement('div');
  box.id='tagAdminSearch'; box.style.marginBottom='16px';
  box.innerHTML='<h3>Find Member</h3><div style="display:flex;gap:8px"><input id="tagAdminQ" placeholder="Name or phone number" style="flex:1"><button class="btn" id="tagAdminBtn" type="button">Search</button></div><div id="tagAdminResults"></div><h3>Current Admins</h3><div id="tagAdminList">Loading...</div>';
  form.before(box);
  async function loadAdmins(){
    const list=document.getElementById('tagAdminList');
    const {data,error}=await supabase.from('profiles').select('id,full_name,phone,role').in('role',['admin','super_admin']);
    if(error){list.textContent='Could not load: '+error.message;return;}
    list.innerHTML=data.length?'':'No admins yet.';
    data.forEach(p=>{
      const row=document.createElement('div');
      row.style.cssText='display:flex;justify-content:space-between;align-items:center;padding:8px;border:1px solid #e5e7eb;border-radius:8px;margin:6px 0';
      const sp=document.createElement('span');const bb=document.createElement('b');bb.textContent=p.full_name||'No name';sp.append(bb,document.createTextNode(' '+(p.phone||'')),document.createElement('br'));const sm=document.createElement('small');sm.textContent=p.role;sp.appendChild(sm);row.appendChild(sp);
      if(p.role==='admin'){
        const b=document.createElement('button');
        b.className='btn'; b.textContent='Revoke';
        b.onclick=async()=>{if(!confirm('Remove admin access for '+(p.full_name||p.phone)+'?'))return;b.disabled=true;const {error:e}=await supabase.rpc('set_tag_admin',{target_user:p.id,make_admin:false});if(e){alert(e.message);b.disabled=false;}else loadAdmins();};
        row.appendChild(b);
      }
      list.appendChild(row);
    });
  }
  loadAdmins();
  document.getElementById('tagAdminBtn').onclick=async()=>{
    const q=document.getElementById('tagAdminQ').value.replace(/[,()%]/g,' ').trim();
    const out=document.getElementById('tagAdminResults');
    if(q.length<3){out.textContent='Type at least 3 characters.';return;}
    out.textContent='Searching...';
    const {data,error}=await supabase.from('profiles').select('id,full_name,phone,role').or('full_name.ilike.%'+q+'%,phone.ilike.%'+q+'%').limit(10);
    if(error){out.textContent='Could not search: '+error.message;return;}
    out.innerHTML=data.length?'':'No member found.';
    data.forEach(p=>{
      const row=document.createElement('div');
      row.style.cssText='display:flex;justify-content:space-between;align-items:center;padding:8px;border:1px solid #e5e7eb;border-radius:8px;margin:6px 0';
      const sp=document.createElement('span');const bb=document.createElement('b');bb.textContent=p.full_name||'No name';sp.append(bb,document.createTextNode(' '+(p.phone||'')),document.createElement('br'));const sm=document.createElement('small');sm.textContent=p.role;sp.appendChild(sm);row.appendChild(sp);
      const b=document.createElement('button');
      b.className='btn';
      b.textContent=p.role==='member'?'Make Admin':'Already '+p.role;
      b.disabled=p.role!=='member';
      b.onclick=async()=>{if(!confirm('Make '+(p.full_name||p.phone)+' an admin? They will see deposits, withdrawals and members.'))return;b.disabled=true;const {error:e}=await supabase.rpc('set_tag_admin',{target_user:p.id,make_admin:true});if(e){alert(e.message);b.disabled=false;}else{b.textContent='Now Admin';loadAdmins();}};
      row.appendChild(b);
      out.appendChild(row);
    });
  };
},700);

// TAG platform lock: weekend lock and maintenance lock, super admin only
(async()=>{
  if(window.TAG_LOCK_CHECKED)return; window.TAG_LOCK_CHECKED=true;
  const {data:lock}=await supabase.from('tag_platform_lock').select('locked,weekend_lock,weekend_message,maintenance_message').eq('id',1).single();
  if(!lock)return;
  const {data:{user}}=await supabase.auth.getUser();
  if(!user)return;
  const {data:profile}=await supabase.from('profiles').select('role').eq('id',user.id).single();
  const isSuper=profile?.role==='super_admin';
  const day=new Intl.DateTimeFormat('en-US',{weekday:'short',timeZone:'Africa/Lagos'}).format(new Date());
  const isWeekend=(day==='Sat'||day==='Sun');
  const weekendActive=!!lock.weekend_lock&&isWeekend;
  const defWeekend='Thank you for being part of the TAG family. Our platform rests every Saturday and Sunday so our team can recharge and serve you better. Your account and your money are safe with us. We will warmly welcome you back on Monday morning. Please enjoy your weekend with your loved ones.';
  const defMaint='Thank you for your patience and for trusting TAG. We are briefly carrying out maintenance to make your experience safer, faster and better. Your account and your money are completely safe. We will be back very soon, and we truly appreciate you standing with us.';
  if((lock.locked||weekendActive)&&!isSuper){
    const maint=!!lock.locked;
    const o=document.createElement('div');
    o.style.cssText='position:fixed;inset:0;background:linear-gradient(160deg,#0b3d2e,#111827);color:#fff;z-index:99999;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:28px';
    const h=document.createElement('h1');h.style.cssText='font-size:30px;margin:0 0 14px';h.textContent=maint?'We Are Making Things Better For You':'We Are Resting This Weekend';
    const p=document.createElement('p');p.style.cssText='max-width:520px;line-height:1.7;font-size:16px;opacity:.92';p.textContent=maint?(lock.maintenance_message||defMaint):(lock.weekend_message||defWeekend);
    const b=document.createElement('button');
    b.className='btn';b.style.marginTop='22px';b.textContent='Log Out';
    b.onclick=async()=>{await supabase.auth.signOut();location.href='index.html';};
    o.append(h,p,b);
    document.body.appendChild(o);
    return;
  }
  if(isSuper&&document.body.dataset.page==='admin'){
    const host=document.querySelector('.dash-main');
    if(!host||document.getElementById('tagLockPanel'))return;
    const wrap=document.createElement('div');
    wrap.className='panel';wrap.id='tagLockPanel';
    wrap.innerHTML='<h2>Platform Lock</h2><p>Only you, the Super Admin, can control these locks.</p>';
    function section(title,status,btnText,msgValue,msgPlaceholder,onToggle,onSave){
      const box=document.createElement('div');
      box.style.cssText='border:1px solid #e5e7eb;border-radius:12px;padding:14px;margin:12px 0';
      const h=document.createElement('h3');h.textContent=title;
      const st=document.createElement('p');st.innerHTML='Status: <strong>'+status+'</strong>';
      const ta=document.createElement('textarea');
      ta.rows=4;ta.style.cssText='width:100%;margin:8px 0';ta.value=msgValue||'';ta.placeholder=msgPlaceholder;
      const save=document.createElement('button');save.className='btn';save.type='button';save.textContent='Save Message';
      save.onclick=async()=>{save.disabled=true;const {error}=await onSave(ta.value.trim());if(error){alert(error.message);save.disabled=false;}else{save.textContent='Saved';setTimeout(()=>{save.textContent='Save Message';save.disabled=false;},1500);}};
      const b=document.createElement('button');b.className='btn primary';b.type='button';
      b.style.cssText='width:100%;padding:14px;font-size:16px;font-weight:800;margin-top:10px';
      b.textContent=btnText;
      b.onclick=async()=>{if(!confirm(btnText+'?'))return;b.disabled=true;const {error}=await onToggle();if(error){alert(error.message);b.disabled=false;}else{b.textContent='Done. Reloading...';setTimeout(()=>location.reload(),600);}};
      box.append(h,st,ta,save,b);
      return box;
    }
    wrap.appendChild(section(
      'Weekend Lock (Saturday and Sunday)',
      lock.weekend_lock?('ON - platform closes every Saturday and Sunday'+(isWeekend?' (closed right now)':'')):'OFF - platform stays open on weekends',
      lock.weekend_lock?'TURN OFF WEEKEND LOCK':'TURN ON WEEKEND LOCK',
      lock.weekend_message,defWeekend,
      ()=>supabase.from('tag_platform_lock').update({weekend_lock:!lock.weekend_lock,updated_at:new Date().toISOString()}).eq('id',1),
      v=>supabase.from('tag_platform_lock').update({weekend_message:v||null,updated_at:new Date().toISOString()}).eq('id',1)
    ));
    wrap.appendChild(section(
      'Maintenance Lock',
      lock.locked?'LOCKED - only you can enter':'OPEN - everyone can enter',
      lock.locked?'UNLOCK PLATFORM':'LOCK PLATFORM FOR MAINTENANCE',
      lock.maintenance_message,defMaint,
      ()=>supabase.from('tag_platform_lock').update({locked:!lock.locked,updated_at:new Date().toISOString()}).eq('id',1),
      v=>supabase.from('tag_platform_lock').update({maintenance_message:v||null,updated_at:new Date().toISOString()}).eq('id',1)
    ));
    host.prepend(wrap);
  }
})();

// Dashboard Editor: admin-controlled member dashboard settings.
async function tagApplyDashboardSettings(attempt){
  attempt = attempt || 0;
  if(document.body.dataset.page !== 'member' || !supabase) return;
  if((!document.getElementById('tagExtra') || !document.getElementById('tagDW')) && attempt < 20){
    setTimeout(()=>tagApplyDashboardSettings(attempt+1), 700); return;
  }
  try{
    const {data,error} = await supabase.from('tag_dashboard_settings')
      .select('config').eq('id',1).single();
    if(error || !data) return;
    const c = data.config || {};
    const panelOf = id => document.getElementById(id)?.closest('.panel');
    const setPanel = (btnId,title,text,on,btnText)=>{
      const p = panelOf(btnId); if(!p) return;
      p.style.display = on === false ? 'none' : '';
      if(title){ const h=p.querySelector('h2'); if(h) h.textContent=title; }
      if(text){ const t=p.querySelector('p'); if(t) t.textContent=text; }
      if(btnText){ const b=document.getElementById(btnId); if(b) b.textContent=btnText; }
    };
    setPanel('tagCopyLink', c.referral_title, c.referral_text, c.referral_on);
    setPanel('tagClaim', c.daily_title, c.daily_text, c.daily_on, c.daily_button);
    setPanel('tagTabDep', null, null, c.deposit_on);
    let ann = document.getElementById('tagAnnouncement');
    if(c.announcement_on && c.announcement){
      if(!ann){
        ann = document.createElement('div'); ann.id='tagAnnouncement';
        ann.className='panel';
        ann.style='margin:16px auto;max-width:1100px;font-weight:600';
        document.querySelector('.stats')?.before(ann);
      }
      ann.textContent = c.announcement; ann.style.display='';
    } else if(ann){ ann.style.display='none'; }
    const mgr = document.getElementById('tagManagerBtn');
    if(mgr){
      mgr.style.display = c.manager_on === false ? 'none' : '';
      if(c.manager_text) mgr.textContent = c.manager_text;
      if(c.manager_link) mgr.href = c.manager_link;
    }
    if(c.primary_color){
      let st = document.getElementById('tag-editor-css');
      if(!st){ st=document.createElement('style'); st.id='tag-editor-css'; document.head.append(st); }
      st.textContent = '.btn.primary{background:'+c.primary_color+' !important}.logo{background:'+c.primary_color+' !important}';
    }
  }catch(err){ console.warn('Dashboard settings:', err); }
}
tagApplyDashboardSettings();
if(supabase){
  try{
    supabase.channel('tag-dashboard-settings')
      .on('postgres_changes',{event:'*',schema:'public',table:'tag_dashboard_settings'},
        ()=>tagApplyDashboardSettings())
      .subscribe();
  }catch(err){ console.warn('Dashboard settings live updates unavailable.', err); }
}

// Dashboard Editor form (admin page).
async function tagInitDashboardEditor(){
  const host = document.getElementById('codeManager');
  if(!host || !supabase || document.getElementById('dashboardEditor')) return;
  const panel = document.createElement('div');
  panel.className='panel'; panel.id='dashboardEditor';
  panel.innerHTML = `
    <h2>Dashboard Editor</h2>
    <p>Edit the member dashboard. Changes appear for members immediately.</p>
    <form id="dashboardEditorForm">
      <label>Announcement</label>
      <textarea name="announcement" rows="2" maxlength="500" placeholder="Message shown at the top of member dashboard"></textarea>
      <label><input type="checkbox" name="announcement_on"> Show announcement</label>
      <label>Referral panel title</label>
      <input name="referral_title" maxlength="80">
      <label>Referral panel text</label>
      <textarea name="referral_text" rows="2" maxlength="500"></textarea>
      <label><input type="checkbox" name="referral_on"> Show referral panel</label>
      <label>Daily panel title</label>
      <input name="daily_title" maxlength="80">
      <label>Daily panel text</label>
      <textarea name="daily_text" rows="2" maxlength="500"></textarea>
      <label>Daily button text</label>
      <input name="daily_button" maxlength="40">
      <label><input type="checkbox" name="daily_on"> Show daily panel</label>
      <label>Deposit panel title</label>
      <input name="deposit_title" maxlength="80">
      <label>Deposit panel text</label>
      <textarea name="deposit_text" rows="2" maxlength="500"></textarea>
      <label>Deposit button text</label>
      <input name="deposit_button" maxlength="40">
      <label><input type="checkbox" name="deposit_on"> Show deposit panel</label>
      <label>Deposits per day (per member)</label>
      <input name="deposit_daily_limit" type="number" min="1" max="20" value="1">
      <label>Manager button text</label>
      <input name="manager_text" maxlength="40">
      <label>Manager link</label>
      <input name="manager_link" maxlength="300" placeholder="https://t.me/...">
      <label><input type="checkbox" name="manager_on"> Show manager button</label>
      <label>Primary color</label>
      <input name="primary_color" type="color" value="#172033">
      <button class="btn primary form-submit" type="submit">Save Dashboard Settings</button>
    </form>
    <p id="dashboardEditorStatus" class="form-note"></p>`;
  host.before(panel);
  const form = panel.querySelector('#dashboardEditorForm');
  const status = panel.querySelector('#dashboardEditorStatus');
  const defaults = {announcement_on:false,referral_on:true,daily_on:true,
    deposit_on:true,manager_on:true,deposit_daily_limit:1};
  try{
    const {data} = await supabase.from('tag_dashboard_settings')
      .select('config').eq('id',1).single();
    const c = Object.assign({}, defaults, data?.config || {});
    for(const [k,v] of Object.entries(c)){
      const el = form.elements[k]; if(!el) continue;
      if(el.type==='checkbox') el.checked = !!v; else el.value = v ?? '';
    }
  }catch(err){ status.textContent = 'Could not load settings: '+err.message; }
  form.addEventListener('submit', async e=>{
    e.preventDefault();
    const config = {};
    for(const el of form.elements){
      if(!el.name) continue;
      config[el.name] = el.type==='checkbox' ? el.checked : el.value.trim();
    }
    const {data:{session}} = await supabase.auth.getSession();
    const {error} = await supabase.from('tag_dashboard_settings').upsert(
      {id:1, config, updated_at:new Date().toISOString(),
       updated_by:session?.user?.id}, {onConflict:'id'});
    status.textContent = error ? error.message
      : 'Saved. Member dashboard updated.';
  });
}
tagInitDashboardEditor();

async function showAdminLink(){const links=document.querySelectorAll('#adminNavLink,#adminTopLink');if(!links.length||!supabase)return;const {data:{session}}=await supabase.auth.getSession();if(!session)return;const {data:profile}=await supabase.from('profiles').select('role').eq('id',session.user.id).single();if(profile?.role==='super_admin')links.forEach(l=>l.style.display='');}
showAdminLink();

// TAG Withdraw settings: admin edit per VIP, member day/time/amount check
const TAG_DAYS=['','Monday','Tuesday','Wednesday','Thursday','Friday'];
setInterval(async()=>{
 if(document.body.dataset.page!=='admin'||document.getElementById('tagWitAdmin'))return;
 const {data:isAdmin}=await supabase.rpc('is_tag_admin'); if(!isAdmin)return;
 const main=document.querySelector('.dash-main'); if(!main)return;
 const {data:levels}=await supabase.from('reward_levels').select('*').order('level'); if(!levels)return;
 const box=document.createElement('div');box.id='tagWitAdmin';box.className='panel';
 box.innerHTML='<h2>Withdraw Settings</h2><p>Set withdraw day, time and amount for each VIP. Two VIPs can share the same day.</p>'+levels.map(l=>'<div style="padding:12px;border:1px solid #d7e2f2;border-radius:12px;margin:8px 0"><b>VIP '+l.level+'</b> <span>'+(l.withdraw_enabled===false?'OFF':'ON')+'</span><button class="btn '+(l.withdraw_enabled===false?'primary':'')+'" data-wtoggle="'+l.level+'" data-won="'+(l.withdraw_enabled!==false)+'" style="width:100%;margin:8px 0">'+(l.withdraw_enabled===false?'Turn ON':'Turn OFF')+' VIP '+l.level+' Withdraw</button><label>Withdraw Day</label><select data-wday="'+l.level+'" style="width:100%;padding:10px">'+[1,2,3,4,5].map(d=>'<option value="'+d+'"'+(l.withdraw_day===d?' selected':'')+'>'+TAG_DAYS[d]+'</option>').join('')+'</select><label>Start Time</label><input type="time" data-wstart="'+l.level+'" value="'+String(l.withdraw_start||'12:00').slice(0,5)+'"><label>End Time</label><input type="time" data-wend="'+l.level+'" value="'+String(l.withdraw_end||'16:00').slice(0,5)+'"><label>Minimum Amount (₦)</label><input type="number" data-wmin="'+l.level+'" value="'+(l.withdraw_min??500)+'"><label>Maximum Amount (₦)</label><input type="number" data-wmax="'+l.level+'" value="'+(l.withdraw_max??10000)+'"><button class="btn primary" data-wsave="'+l.level+'" style="width:100%;margin-top:10px">Save VIP '+l.level+' Withdraw</button></div>').join('')+'<p id="tagWitAdminMsg"></p>';
 main.append(box);
 box.querySelectorAll('button[data-wtoggle]').forEach(b=>b.onclick=async()=>{
  const lvl=Number(b.dataset.wtoggle),on=b.dataset.won==='true';
  b.disabled=true;b.textContent='Saving...';
  const {error}=await supabase.from('reward_levels').update({withdraw_enabled:!on}).eq('level',lvl);
  if(error){document.getElementById('tagWitAdminMsg').textContent=error.message;b.disabled=false;}
  else setTimeout(()=>location.reload(),600);
 });
 box.querySelectorAll('button[data-wsave]').forEach(b=>b.onclick=async()=>{
  const lvl=Number(b.dataset.wsave), q=s=>box.querySelector('[data-'+s+'="'+lvl+'"]').value;
  const {error}=await supabase.from('reward_levels').update({withdraw_day:Number(q('wday')),withdraw_start:q('wstart'),withdraw_end:q('wend'),withdraw_min:Number(q('wmin')),withdraw_max:Number(q('wmax'))}).eq('level',lvl);
  document.getElementById('tagWitAdminMsg').textContent=error?error.message:('VIP '+lvl+' withdraw saved: '+TAG_DAYS[Number(q('wday'))]+' '+q('wstart')+' - '+q('wend')+'.');
 });
},900);
setInterval(async()=>{
 const wit=document.getElementById('tagWitBox');
 if(!wit||wit.dataset.witLoaded)return; wit.dataset.witLoaded='1';
 const {data:{session}}=await supabase.auth.getSession(); if(!session)return;
 const {data:levels}=await supabase.from('reward_levels').select('*').order('level'); if(!levels)return;
 const {data:deps}=await supabase.from('deposit_requests').select('amount').eq('user_id',session.user.id).eq('status','approved');
 const total=(deps||[]).reduce((s,d)=>s+Number(d.amount),0);
 const mine=[...levels].reverse().find(l=>l.is_open&&l.price<=total);
 window.TAG_WIT=mine||null;
 if(mine&&mine.withdraw_enabled===false){wit.style.display='none';return;}
 const info=wit.querySelector('p');
 if(info)info.innerHTML=mine?('Your VIP '+mine.level+' withdraw day: <strong>'+TAG_DAYS[mine.withdraw_day]+'</strong>, <strong>'+String(mine.withdraw_start).slice(0,5)+' - '+String(mine.withdraw_end).slice(0,5)+'</strong>. Amount: ₦'+Number(mine.withdraw_min).toLocaleString()+' - ₦'+Number(mine.withdraw_max).toLocaleString()+'.'):'You need a VIP level before you can withdraw.';
 const btn=document.getElementById('tagWithdraw');
 btn.addEventListener('click',e=>{
  const msg=document.getElementById('tagWitMsg'); const m=window.TAG_WIT;
  const stop=t=>{e.stopImmediatePropagation();e.preventDefault();msg.textContent=t;};
  if(!m)return stop('You need a VIP level before you can withdraw.');
  const now=new Date(new Date().toLocaleString('en-US',{timeZone:'Africa/Lagos'}));
  const day=now.getDay(), mins=now.getHours()*60+now.getMinutes();
  const toMin=t=>{const[a,b]=String(t).split(':').map(Number);return a*60+b;};
  if(day!==m.withdraw_day)return stop('Today is not your withdraw day. VIP '+m.level+' withdraws on '+TAG_DAYS[m.withdraw_day]+'.');
  if(mins<toMin(m.withdraw_start)||mins>toMin(m.withdraw_end))return stop('Withdraw time for VIP '+m.level+' is '+String(m.withdraw_start).slice(0,5)+' - '+String(m.withdraw_end).slice(0,5)+' on '+TAG_DAYS[m.withdraw_day]+'.');
  const sel=document.querySelector('#tagWitAmounts .primary');
  const amt=sel?Number(sel.textContent.replace(/[^0-9]/g,'')):0;
  if(amt&&(amt<Number(m.withdraw_min)||amt>Number(m.withdraw_max)))return stop('Amount must be between ₦'+Number(m.withdraw_min).toLocaleString()+' and ₦'+Number(m.withdraw_max).toLocaleString()+' for VIP '+m.level+'.');
 },true);
},900);

// TAG Team: referral link + share + my members inside Team box
setInterval(async()=>{
 const box=document.getElementById('tagReferralBox');
 if(!box||box.dataset.teamLoaded)return; box.dataset.teamLoaded='1';
 const h=box.querySelector('h2'); if(h)h.textContent='My Team';
 const share=document.createElement('button');share.className='btn';share.textContent='Share Referral Link';share.style.marginLeft='8px';
 share.onclick=async()=>{const link=document.getElementById('tagRefLink').value;
  if(navigator.share){try{await navigator.share({title:'TAG Platform',text:'Join TAG Platform with my referral link:',url:link});}catch(e){}}
  else window.copyText(link);};
 const copyBtn=document.getElementById('tagCopyRef'); if(copyBtn)copyBtn.after(share);
 const list=document.createElement('div');list.innerHTML='<h3 style="margin:16px 0 6px">My Team Members</h3><p>Loading...</p>';box.append(list);
 const {data,error}=await supabase.rpc('my_team');
 if(error){list.innerHTML='<h3 style="margin:16px 0 6px">My Team Members</h3><p>'+error.message+'</p>';return;}
 const tc=document.getElementById('tagTeamCount'); if(tc)tc.textContent=data.length;
 const vip=data.filter(m=>m.is_vip).length;
 const fmt=d=>d?new Date(d).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'}):'';
 list.innerHTML='<h3 style="margin:16px 0 6px">My Team Members ('+data.length+')</h3><p style="margin:0 0 10px">✅ VIP Active: <b>'+vip+'</b> &nbsp; ⏳ Registered: <b>'+(data.length-vip)+'</b></p>'+(data.length?data.map(m=>'<div style="display:flex;align-items:center;gap:12px;background:#0b1e3f;color:#fff;padding:14px;border-radius:16px;margin:8px 0"><span style="width:52px;height:52px;flex:none;border-radius:50%;background:#2b6cb0;display:grid;place-items:center;font-size:22px;font-weight:800">'+((m.full_name||'M').trim().charAt(0).toUpperCase())+'</span><span style="flex:1;min-width:0"><b>'+(m.full_name||'Member')+'</b><br><small style="color:#a9bcd9">Joined: '+fmt(m.joined_at)+'</small></span>'+(m.is_vip?'<span style="background:#14532d;color:#4ade80;padding:6px 12px;border-radius:999px;font-size:12px;font-weight:700;white-space:nowrap">✅ VIP Active</span>':'<span style="background:#4a2f0b;color:#fbbf24;padding:6px 12px;border-radius:999px;font-size:12px;font-weight:700;white-space:nowrap">⏳ Registered</span>')+'</div>').join(''):'<p>No team members yet. Share your referral link to invite people.</p>');
},900);

// TAG Team page: referral box hidden until Team icon is clicked
setInterval(()=>{
 const box=document.getElementById('tagReferralBox');
 if(!box||box.dataset.teamPage)return; box.dataset.teamPage='1';
 box.style.display='none';
 const show=()=>{box.style.display='block';box.scrollIntoView({behavior:'smooth'});};
 const hide=()=>{box.style.display='none';};
 document.querySelectorAll('aside a').forEach(a=>{
  if(a.getAttribute('href')==='#tagReferralBox')a.addEventListener('click',e=>{e.preventDefault();show();});
  else a.addEventListener('click',hide);
 });
},900);

// TAG Team fix: delegation so Team tap always shows referral box
if(!window.TAG_TEAM_FIX){window.TAG_TEAM_FIX=1;
 document.addEventListener('click',e=>{
  const a=e.target.closest('a'); if(!a)return;
  const box=document.getElementById('tagReferralBox'); if(!box)return;
  if(a.getAttribute('href')==='#tagReferralBox'||a.textContent.trim().includes('Team')){
   e.preventDefault();
   box.style.setProperty('display','block','important');
   setTimeout(()=>box.scrollIntoView({behavior:'smooth',block:'start'}),50);
  }else if(a.closest('aside')){
   box.style.setProperty('display','none','important');
  }
 },true);
}

// TAG site images
async function tagSiteImages(){
 const {data}=await supabase.from('site_images')
  .select('id,section,image_data').order('id');
 return data||[];
}
setInterval(async()=>{
 if(document.body.dataset.page!=='member')return;
 if(document.getElementById('tagSlideshow'))return;
 const stats=document.querySelector('.stats');
 if(!stats)return;
 const imgs=await tagSiteImages();
 const show=imgs.filter(i=>i.section==='slideshow');
 const box=document.createElement('div');
 box.id='tagSlideshow';box.className='panel';
 box.style.cssText='padding:0;overflow:hidden;border-radius:16px';
 box.innerHTML=show.length
  ?'<img style="width:100%;height:220px;object-fit:cover;display:block;transition:opacity .6s">'
  :'<p style="padding:16px">TAG Platform</p>';
 stats.after(box);
 if(show.length){
  const im=box.querySelector('img');let n=0;
  im.src=show[0].image_data;
  if(show.length>1)setInterval(()=>{
   im.style.opacity=0;
   setTimeout(()=>{n=(n+1)%show.length;
    im.src=show[n].image_data;im.style.opacity=1;},600);
  },3500);
 }
 window.TAG_IMGS=imgs;
},900);
setInterval(()=>{
 if(!window.TAG_IMGS)return;
 if(document.getElementById('tagBusiness'))return;
 const main=document.querySelector('.dash-main');
 if(!main)return;
 [['tagBusiness','Business','business'],
  ['tagFlyer','Flyer','flyer']].forEach(([id,title,sec])=>{
  const list=window.TAG_IMGS.filter(i=>i.section===sec);
  const panel=document.createElement('div');
  panel.id=id;panel.className='panel';
  panel.style.display='none';
  panel.innerHTML='<h2>'+title+'</h2>'+(list.length
   ?list.map(i=>'<img src="'+i.image_data+'" style="width:100%;border-radius:12px;margin:8px 0;display:block">').join('')
   :'<p>No '+title.toLowerCase()+' pictures yet.</p>');
  main.append(panel);
 });
 document.addEventListener('click',e=>{
  const a=e.target.closest('aside a');if(!a)return;
  const href=a.getAttribute('href');
  ['tagBusiness','tagFlyer'].forEach(id=>{
   const el=document.getElementById(id);if(!el)return;
   if(href==='#'+id){e.preventDefault();
    el.style.display='block';
    setTimeout(()=>el.scrollIntoView({behavior:'smooth'}),50);
   }else el.style.display='none';
  });
 },true);
},900);
setInterval(async()=>{
 if(document.body.dataset.page!=='admin')return;
 if(document.getElementById('tagImagesAdmin'))return;
 const {data:isAdmin}=await supabase.rpc('is_tag_admin');
 if(!isAdmin)return;
 const main=document.querySelector('.dash-main');
 if(!main)return;
 const imgs=await tagSiteImages();
 window.TAG_IMGS=imgs;
 const box=document.createElement('div');
 box.id='tagImagesAdmin';box.className='panel';
 let html='<h2>Site Pictures v113</h2><p id="tagImagesMsg" style="font-weight:700;color:#c00"></p>';
 html+='<p>Maximum 10 pictures per section.</p>';
 [['slideshow','Slideshow (home)'],
  ['business','Business'],
  ['flyer','Flyer']].forEach(([sec,title])=>{
  const list=imgs.filter(i=>i.section===sec);
  html+='<div style="padding:12px;border:1px solid #d7e2f2;'
   +'border-radius:12px;margin:8px 0">';
  html+='<b>'+title+' ('+list.length+'/10)</b>';
  html+='<div style="display:flex;flex-wrap:wrap;'
   +'gap:8px;margin:8px 0">';
  html+=list.map(i=>'<span style="display:inline-block;width:80px;vertical-align:top">'
   +'<img src="'+i.image_data+'" style="width:80px;'
   +'height:80px;object-fit:cover;border-radius:8px">'
   +'<button data-delimg="'+i.id+'" style="display:block;width:80px;margin-top:4px;background:#c00;color:#fff;border:0;border-radius:8px;padding:7px 0;font-weight:700">Remove</button>'
   +'</span>').join('');
  html+='</div>';
  html+='<input type="file" accept="image/*" multiple '
   +'data-up="'+sec+'">';
  html+='<button class="btn primary" data-upbtn="'+sec
   +'" style="width:100%;margin-top:8px">Upload '
   +title+'</button></div>';
 });
 box.innerHTML=html;
 main.append(box);
},900);
setInterval(()=>{
 const box=document.getElementById('tagImagesAdmin');
 if(!box||box.dataset.bound)return;
 box.dataset.bound='1';
 const msg=()=>document.getElementById('tagImagesMsg');
 box.querySelectorAll('button[data-delimg]')
 .forEach(b=>b.onclick=async()=>{
  if(!confirm('Delete this picture?'))return;
  const {error}=await supabase.from('site_images')
   .delete().eq('id',Number(b.dataset.delimg));
  if(error)msg().textContent=error.message;
  else{b.textContent='Done. Reloading...';setTimeout(()=>location.reload(),600);}
 });
 window.TAG_QUEUE=window.TAG_QUEUE||{};
 box.querySelectorAll('input[data-up]').forEach(inp=>inp.onchange=async()=>{const sec=inp.dataset.up;window.TAG_QUEUE[sec]=window.TAG_QUEUE[sec]||[];msg().textContent='Reading picture...';for(const f of [...inp.files]){const data=await new Promise(res=>{const img=new Image();img.onload=()=>{const c=document.createElement('canvas');const sc=Math.min(1,720/img.width);c.width=Math.round(img.width*sc);c.height=Math.round(img.height*sc);c.getContext('2d').drawImage(img,0,0,c.width,c.height);res(c.toDataURL('image/jpeg',0.6));};img.onerror=()=>{const r=new FileReader();r.onload=()=>res(r.result);r.onerror=()=>res(null);r.readAsDataURL(f);};img.src=URL.createObjectURL(f);});if(data)window.TAG_QUEUE[sec].push(data);}inp.value='';msg().textContent=window.TAG_QUEUE[sec].length+' picture(s) ready. Add more or tap Upload.';});
 box.querySelectorAll('button[data-upbtn]')
 .forEach(b=>b.onclick=async()=>{
  const sec=b.dataset.upbtn;
  const files=(window.TAG_QUEUE&&window.TAG_QUEUE[sec]&&window.TAG_QUEUE[sec].length)?window.TAG_QUEUE[sec]:[...box.querySelector('[data-up="'+sec+'"]').files];
  if(!files.length){
   msg().textContent='Choose pictures first.';return;}
  const cur=(window.TAG_IMGS||[])
   .filter(i=>i.section===sec).length;
  if(cur+files.length>10){
   msg().textContent='Maximum 10. You have '+cur
    +', delete some first.';return;}
  b.disabled=true;
  let done=0;
  const rows=await Promise.all(files.map(async f=>{
   if(typeof f==='string'){done++;b.textContent='Uploading '+done+'/'+files.length+'...';return {section:sec,image_data:f};}
   const data=await new Promise(res=>{
    const img=new Image();
    img.onload=()=>{
     const c=document.createElement('canvas');
     const sc=Math.min(1,720/img.width);
     c.width=Math.round(img.width*sc);c.height=Math.round(img.height*sc);
     c.getContext('2d').drawImage(img,0,0,c.width,c.height);
     URL.revokeObjectURL(img.src);
     res(c.toDataURL('image/jpeg',0.6));
    };
    img.onerror=()=>{const r=new FileReader();r.onload=()=>res(r.result);r.onerror=()=>res(null);r.readAsDataURL(f);};
    img.src=URL.createObjectURL(f);
   });
   done++;b.textContent='Uploading '+done+'/'+files.length+'...';
   return data?{section:sec,image_data:data}:null;
  }));
  const valid=rows.filter(Boolean);
  if(!valid.length){alert('Could not read that picture. Try a JPG or PNG.');b.disabled=false;b.textContent='Upload again';return;}
  if(valid.length){
   const {error}=await supabase.from('site_images').insert(valid);
   if(error){msg().textContent=error.message;alert('Upload error: '+error.message);b.disabled=false;b.textContent='Upload again';return;}
  }
  if(window.TAG_QUEUE)window.TAG_QUEUE[sec]=[];
  msg().textContent='Uploaded. Reloading...';
  setTimeout(()=>location.reload(),800);
 });
},900);

// TAG Daily Withdraw: admin control, hidden until saved
setInterval(async()=>{
 if(document.body.dataset.page!=='admin')return;
 if(document.getElementById('tagDailyWitAdmin'))return;
 const {data:isAdmin}=await supabase.rpc('is_tag_admin');
 if(!isAdmin)return;
 const main=document.querySelector('.dash-main');
 if(!main)return;
 const {data:row}=await supabase
  .from('daily_withdraw_settings')
  .select('*').eq('id',1).maybeSingle();
 const box=document.createElement('div');
 box.id='tagDailyWitAdmin';box.className='panel';
 box.innerHTML='<h2>Daily Withdraw</h2>'
  +'<p>'+(row?'Saved. It is showing on member dashboard.'
   :'Not saved yet. Members cannot see it.')+'</p>'
  +'<label style="display:flex;gap:10px;align-items:center">'
  +'<input type="checkbox" id="dwEnabled" '
  +(row&&row.enabled?'checked':'')
  +' style="width:22px;height:22px">'
  +'<b>Daily Withdraw ON</b></label>'
  +'<label>Start Time</label>'
  +'<input type="time" id="dwStart" value="'
  +String(row?row.start_time:'12:00').slice(0,5)+'">'
  +'<label>End Time</label>'
  +'<input type="time" id="dwEnd" value="'
  +String(row?row.end_time:'16:00').slice(0,5)+'">'
  +'<label>Amounts (comma separated)</label>'
  +'<input id="dwAmounts" value="'
  +(row?row.amounts
   :'1850,15000,40000,100000,150000,250000,500000')+'">'
  +'<label>Notice to members</label>'
  +'<input id="dwNotice" value="'
  +(row&&row.notice?row.notice:'')+'">'
  +'<button class="btn primary" id="dwSave" '
  +'style="width:100%;margin-top:10px">'
  +'Save Daily Withdraw</button>'
  +'<button class="btn" id="dwRemove" '
  +'style="width:100%;margin-top:8px">'
  +'Remove from Member Dashboard</button>'
  +'<p id="dwAdminMsg"></p>';
 main.append(box);
},900);
setInterval(()=>{
 const box=document.getElementById('tagDailyWitAdmin');
 if(!box||box.dataset.bound)return;
 box.dataset.bound='1';
 const msg=document.getElementById('dwAdminMsg');
 document.getElementById('dwSave').onclick=async()=>{
  const amounts=document.getElementById('dwAmounts')
   .value.split(',').map(x=>Number(x.trim()))
   .filter(x=>x>0).join(',');
  if(!amounts){msg.textContent='Enter amounts.';return;}
  const {error}=await supabase
   .from('daily_withdraw_settings').upsert({
    id:1,
    enabled:document.getElementById('dwEnabled').checked,
    start_time:document.getElementById('dwStart').value,
    end_time:document.getElementById('dwEnd').value,
    amounts:amounts,
    notice:document.getElementById('dwNotice').value.trim()
   });
  if(error)msg.textContent=error.message;
  else{msg.textContent='Saved. Reloading...';
   setTimeout(()=>location.reload(),800);}
 };
 document.getElementById('dwRemove').onclick=async()=>{
  if(!confirm('Remove Daily Withdraw from members?'))return;
  const {error}=await supabase
   .from('daily_withdraw_settings').delete().eq('id',1);
  if(error)msg.textContent=error.message;
  else{b.textContent='Done. Reloading...';setTimeout(()=>location.reload(),600);}
 };
},900);
setInterval(async()=>{
 if(document.body.dataset.page!=='member')return;
 const wit=document.getElementById('tagWitBox');
 if(!wit||document.getElementById('tagDailyWit'))return;
 if(wit.dataset.dwChecked)return;
 wit.dataset.dwChecked='1';
 const {data:row}=await supabase
  .from('daily_withdraw_settings')
  .select('*').eq('id',1).maybeSingle();
 if(!row){wit.dataset.dwChecked='';return;}
 wit.innerHTML='';
 const sec=document.createElement('div');
 sec.id='tagDailyWit';
 sec.style.cssText='margin-top:16px;padding:14px;'
  +'border:1px solid #d7e2f2;border-radius:12px';
 let html='<h3>Daily Withdraw</h3>';
 html+='<p>Time: <strong>'
  +String(row.start_time).slice(0,5)+' - '
  +String(row.end_time).slice(0,5)+'</strong></p>';
 if(row.notice)html+='<p>'+row.notice+'</p>';
 if(!row.enabled){
  html+='<p><strong>Daily Withdraw is closed.</strong></p>';
 }else{
  html+='<p>Choose amount:</p>'
   +'<div id="dwAmountsBox" style="display:flex;'
   +'flex-wrap:wrap;gap:8px;margin:10px 0"></div>'
   +'<input id="dwBank" placeholder="Your bank" '
   +'style="width:100%;padding:12px;margin:6px 0">'
   +'<input id="dwAcct" inputmode="numeric" '
   +'maxlength="10" placeholder="10-digit account number" '
   +'style="width:100%;padding:12px;margin:6px 0">'
   +'<input id="dwName" placeholder="Account name" '
   +'style="width:100%;padding:12px;margin:6px 0">'
   +'<button class="btn primary" id="dwWithdraw">'
   +'Daily Withdraw</button><p id="dwMsg"></p>';
 }
 sec.innerHTML=html;
 wit.append(sec);
 window.TAG_DW=row;
},900);
setInterval(()=>{
 const sec=document.getElementById('tagDailyWit');
 if(!sec||sec.dataset.bound||!window.TAG_DW)return;
 const box=document.getElementById('dwAmountsBox');
 if(!box)return;
 sec.dataset.bound='1';
 let chosen=0;
 String(window.TAG_DW.amounts).split(',')
 .forEach(a=>{
  const amt=Number(a.trim());if(!amt)return;
  const b=document.createElement('button');
  b.className='btn';
  b.textContent='NGN '+amt.toLocaleString();
  b.onclick=()=>{chosen=amt;
   box.querySelectorAll('.btn').forEach(
    x=>x.classList.remove('primary'));
   b.classList.add('primary');};
  box.append(b);
 });
 document.getElementById('dwWithdraw')
 .onclick=async()=>{
  const msg=document.getElementById('dwMsg');
  const row=window.TAG_DW;
  const now=new Date();
  const mins=now.getHours()*60+now.getMinutes();
  const toMin=t=>{const p=String(t).split(':');
   return Number(p[0])*60+Number(p[1]);};
  if(mins<toMin(row.start_time)
   ||mins>toMin(row.end_time)){
   msg.textContent='Daily Withdraw time is '
    +String(row.start_time).slice(0,5)+' - '
    +String(row.end_time).slice(0,5)+'.';return;}
  if(!chosen){
   msg.textContent='Choose an amount first.';return;}
  const {error}=await supabase.rpc('request_withdrawal',{
   p_amount:chosen,
   p_bank:document.getElementById('dwBank').value,
   p_account_number:document.getElementById('dwAcct').value,
   p_account_name:document.getElementById('dwName').value});
  msg.textContent=error?error.message
   :'Daily Withdraw submitted. Status: pending.';
 };
},900);

// TAG dedupe: remove duplicated panels (keep first)
setInterval(()=>{
 const seen=new Set();
 document.querySelectorAll('[id]').forEach(el=>{
  if(seen.has(el.id))el.remove();else seen.add(el.id);
 });
},400);

// TAG Registration Settings: admin fee + once/every
async function tagRegSettings(){
 if(document.body.dataset.page!=='admin')return;
 const main=document.querySelector('.dash-main')||document.getElementById('adminContent');
 if(!main||document.getElementById('tagRegBox'))return;
 const {data}=await supabase.from('tag_registration_settings').select('*').eq('id',1).single();
 const box=document.createElement('div');box.id='tagRegBox';box.className='panel';
 box.innerHTML='<h2>Registration Settings</h2><p>Fee deducted from a deposit when admin approves it. Example: deposit 15000, fee 5000, wallet gets 10000. VIP level uses the full deposit.</p><label>Registration Fee (NGN)</label><input type="number" id="tagRegFee" min="0" step="100" value="'+(data?.fee??5000)+'"><label>Deduct</label><select id="tagRegMode" style="width:100%;padding:10px"><option value="once">Once - first approved deposit only</option><option value="every">Every deposit</option></select><button class="btn primary" id="tagRegSave" style="width:100%;margin-top:10px">Save Registration Settings</button><p id="tagRegMsg"></p>';
 main.prepend(box);
 box.querySelector('#tagRegMode').value=data?.mode||'once';
 box.querySelector('#tagRegSave').onclick=async()=>{
  const fee=Number(box.querySelector('#tagRegFee').value);
  const mode=box.querySelector('#tagRegMode').value;
  const msg=box.querySelector('#tagRegMsg');
  if(!(fee>=0)){msg.textContent='Enter a valid fee.';return;}
  const {error}=await supabase.from('tag_registration_settings').upsert({id:1,fee:fee,mode:mode,updated_at:new Date().toISOString()});
  msg.textContent=error?error.message:('Saved: fee NGN '+fee.toLocaleString()+', deduct '+(mode==='once'?'once only.':'on every deposit.'));
 };
}
setTimeout(tagRegSettings,800);

// TAG Package image: admin upload, member tap icon to view, no text
async function tagPackageImage(){
 const link=document.querySelector('aside a[href="#tagDW"]');
 if(link && document.body.dataset.page!=='admin'){
  link.addEventListener('click',async e=>{
   e.preventDefault();
   const {data}=await supabase.from('tag_package_image').select('image_url').eq('id',1).single();
   document.getElementById('tagPkgView')?.remove();
   const view=document.createElement('div');view.id='tagPkgView';
   view.style='position:fixed;inset:0;background:#000;z-index:9999;display:flex;align-items:center;justify-content:center';
   view.innerHTML=(data?.image_url?'<img src="'+data.image_url+'" style="max-width:100%;max-height:100%;object-fit:contain">':'')+'<button id="tagPkgClose" style="position:absolute;top:14px;right:14px;width:42px;height:42px;border-radius:50%;border:0;font-size:22px;background:#fff">×</button>';
   document.body.appendChild(view);
   view.querySelector('#tagPkgClose').onclick=()=>view.remove();
   view.onclick=ev=>{if(ev.target===view)view.remove();};
  });
 }
 if(document.body.dataset.page!=='admin')return;
 const main=document.querySelector('.dash-main')||document.getElementById('adminContent');
 if(!
main||document.getElementById('tagPkgBox'))return;
 const {data}=await supabase.from('tag_package_image').select('image_url').eq('id',1).single();
 const box=document.createElement('div');box.id='tagPkgBox';box.className='panel';
 box.innerHTML='<h2>Package Image</h2><p>Upload the photo members will see when they tap the Package icon. No text will show, photo only.</p>'+(data?.image_url?'<img src="'+data.image_url+'" style="width:100%;border-radius:12px;margin:8px 0">':'')+'<input type="file" id="tagPkgFile" accept="image/jpeg,image/png,image/webp"><button class="btn primary" id="tagPkgUpload" style="width:100%;margin-top:10px">Upload Package Photo</button><p id="tagPkgMsg"></p>';
 main.prepend(box);
 box.querySelector('#tagPkgUpload').onclick=async()=>{
  const file=box.querySelector('#tagPkgFile').files[0];
  const msg=box.querySelector('#tagPkgMsg');
  if(!file){msg.textContent='Choose a photo first.';return;}
  if(file.size>5*1024*1024){msg.textContent='Photo must be under 5 MB.';return;}
  msg.textContent='Uploading...';
  const path='package/'+Date.now()+'-'+file.name.replace(/[^a-zA-Z0-9._-]/g,'_');
  const {error:upErr}=await supabase.storage.from('tag-media').upload(path,file,{contentType:file.type,cacheControl:'3600',upsert:false});
  if(upErr){msg.textContent='Upload failed: '+upErr.message;return;}
  const url=supabase.storage.from('tag-media').getPublicUrl(path)?.data?.publicUrl;
  const {error}=await supabase.from('tag_package_image').upsert({id:1,image_url:url,updated_at:new Date().toISOString()});
  msg.textContent=error?error.message:'Package photo uploaded. Members will see it when they tap the Package icon.';
 };
}
setTimeout(tagPackageImage,900);

// TAG Package icon: photo only, block old VIP sheet
document.addEventListener('click',async e=>{
 const link=e.target.closest('aside a[href="#tagDW"]');
 if(!link||document.body.dataset.page==='admin')return;
 e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();
 const {data}=await supabase.from('tag_package_image').select('image_url').eq('id',1).single();
 document.getElementById('tagPkgView')?.remove();
 const view=document.createElement('div');view.id='tagPkgView';
 view.style='position:fixed;left:0;right:0;bottom:0;height:55vh;background:#fff;border-radius:24px 24px 0 0;box-shadow:0 -8px 30px rgba(0,0,0,.35);z-index:99999;display:flex;align-items:center;justify-content:center;overflow:hidden';
 view.innerHTML=(data?.image_url?'<img src="'+data.image_url+'" style="max-width:100%;max-height:100%;object-fit:contain">':'')+'<button id="tagPkgClose2" style="position:absolute;top:14px;right:14px;width:42px;height:42px;border-radius:50%;border:0;font-size:22px;background:#fff">×</button>';
 document.body.appendChild(view);view.animate([{transform:'translateY(100%)'},{transform:'translateY(0)'}],{duration:320,easing:'ease-out'});
 view.querySelector('#tagPkgClose2').onclick=()=>view.remove();
},true);

// TAG Admin members lists: deposited members + all joined members
function tagAdminMembers(){
 if(document.body.dataset.page!=='admin')return;
 const main=document.querySelector('.dash-main')||document.getElementById('adminContent');
 if(!main||document.getElementById('tagMembersBox'))return;
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const money=v=>'₦'+Number(v||0).toLocaleString();
 const box=document.createElement('div');box.id='tagMembersBox';box.className='panel';
 box.innerHTML='<h2>Members</h2><div style="display:grid;grid-template-columns:1fr 1fr;gap:10px"><button class="btn primary" id="tagDepBtn">💰<br>Deposit Members</button><button class="btn primary" id="tagJoinBtn">👥<br>Joined Members</button></div><div id="tagMembersList" style="margin-top:12px"></div>';
 main.prepend(box);
 async function show(type){
  const list=box.querySelector('#tagMembersList');
  list.innerHTML='<p>Loading...</p>';
  let q=supabase.from('profiles').select('*').order('created_at',{ascending:false});
  if(type==='deposit')q=q.gt('total_deposit',0);
  const {data,error}=await q;
  if(error){list.innerHTML='<p>'+esc(error.message)+'</p>';return;}
  if(!data||!data.length){list.innerHTML='<p>No members yet.</p>';return;}
  list.innerHTML='<h3>'+(type==='deposit'?'Deposit Members':'Joined Members')+' ('+data.length+')</h3>'+data.map(m=>{
   const details=Object.entries(m).filter(([k])=>k!=='id').map(([k,v])=>'<div style="display:flex;justify-content:space-between;gap:10px;padding:6px 0;border-bottom:1px solid #eee"><span>'+esc(k)+'</span><b style="text-align:right;word-break:break-all">'+esc(v)+'</b></div>').join('');
   return '<details style="border:1px solid #ddd;border-radius:12px;padding:12px;margin:8px 0"><summary style="cursor:pointer"><b>'+esc(m.full_name||m.name||m.email||'Member')+'</b><br><small>Wallet: '+money(m.wallet_balance)+' | Deposit: '+money(m.total_deposit)+'</small></summary><div style="margin-top:10px">'+details+'</div></details>';
  }).join('');
 }
 box.querySelector('#tagDepBtn').onclick=()=>show('deposit');
 box.querySelector('#tagJoinBtn').onclick=()=>show('joined');
}
setTimeout(tagAdminMembers,1000);

// TAG Tasks admin
function tagTasksAdmin(){
 if(document.body.dataset.page!=='admin')return;
 const main=document.querySelector('.dash-main')||document.getElementById('adminContent');
 if(!main||document.getElementById('tagTasksBox'))return;
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const money=v=>'₦'+Number(v||0).toLocaleString();
 const fmt=v=>v?new Date(v).toLocaleString():'-';
 const box=document.createElement('div');box.id='tagTasksBox';box.className='panel';
 box.innerHTML='<h2>Tasks</h2>'
 +'<input id="ttTitle" placeholder="Title (optional)" style="width:100%;margin:6px 0;padding:10px">'
 +'<textarea id="ttDesc" placeholder="Description" style="width:100%;margin:6px 0;padding:10px"></textarea>'
 +'<input id="ttReward" type="number" placeholder="Reward" style="width:100%;margin:6px 0;padding:10px">'
 +'<input id="ttLink" placeholder="Link (optional)" style="width:100%;margin:6px 0;padding:10px">';
 box.innerHTML+='<label>VIP Level</label><select id="ttVip" style="width:100%;margin:6px 0;padding:10px">'
 +[1,2,3,4,5,6,7,8,9,10].map(n=>'<option value="'+n+'">VIP '+n+'</option>').join('')+'</select>'
 +'<label>Claim starts</label><input id="ttStart" type="datetime-local" style="width:100%;margin:6px 0;padding:10px">'
 +'<label>Claim ends</label><input id="ttEnd" type="datetime-local" style="width:100%;margin:6px 0;padding:10px">'
 +'<label><input type="checkbox" id="ttActive" checked> Active</label>'
 +'<button class="btn primary" id="ttSave" style="width:100%;margin-top:10px">Add Task</button><p id="ttMsg"></p><div id="ttList"></div>';
 main.prepend(box);
 let editId=null;
 const $=id=>box.querySelector('#'+id);
 async function load(){
  const {data,error}=await supabase.from('tag_tasks').select('*').order('created_at',{ascending:false});
  if(error){$('ttList').innerHTML='<p>'+esc(error.message)+'</p>';return;}
  $('ttList').innerHTML=(data||[]).map(t=>'<div style="border:1px solid #ddd;border-radius:12px;padding:12px;margin:8px 0"><b>'+esc(t.title||'Task')+'</b> (VIP '+esc(t.vip_level)+')<br>'+esc(t.description||'')+'<br>Reward: '+money(t.reward)+'<br><small>'+fmt(t.claim_start)+' to '+fmt(t.claim_end)+'</small>'
  +'<div style="display:flex;gap:8px;margin-top:8px"><button class="btn" data-edit="'+t.id+'">Edit</button><button class="btn" data-del="'+t.id+'">Delete</button></div></div>').join('')||'<p>No tasks yet.</p>';
  box.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>{
   const t=data.find(x=>x.id===b.dataset.edit);editId=t.id;
   $('ttTitle').value=t.title||'';$('ttDesc').value=t.description||'';
   $('ttReward').value=t.reward||'';$('ttLink').value=t.link||'';
   $('ttVip').value=t.vip_level||1;
   $('ttStart').value=t.claim_start?t.claim_start.slice(0,16):'';
   $('ttEnd').value=t.claim_end?t.claim_end.slice(0,16):'';
   $('ttActive').checked=!!t.is_active;
   $('ttSave').textContent='Save Changes';window.scrollTo(0,0);
  });
  box.querySelectorAll('[data-del]').forEach(b=>b.onclick=async()=>{
   if(!confirm('Delete this task?'))return;
   await supabase.from('tag_tasks').delete().eq('id',b.dataset.del);load();
  });
 }
 $('ttSave').onclick=async()=>{
  const row={title:$('ttTitle').value.trim()||null,
   description:$('ttDesc').value.trim()||null,
   reward:Number($('ttReward').value||0),
   link:$('ttLink').value.trim()||null,
   vip_level:Number($('ttVip').value),
   claim_start:$('ttStart').value?new Date($('ttStart').value).toISOString():null,
   claim_end:$('ttEnd').value?new Date($('ttEnd').value).toISOString():null,
   is_active:$('ttActive').checked};
  const {error}=editId?await supabase.from('tag_tasks').update(row).eq('id',editId)
   :await supabase.from('tag_tasks').insert(row);
  $('ttMsg').textContent=error?error.message:(editId?'Task updated.':'Task added.');
  if(!error){editId=null;$('ttSave').textContent='Add Task';
   ['ttTitle','ttDesc','ttReward','ttLink','ttStart','ttEnd'].forEach(id=>$(id).value='');load();}
 };
 load();
}
setTimeout(tagTasksAdmin,1100);

// TAG Tasks member: icon beside Package, claim all
function tagTasksMember(){
 if(document.body.dataset.page==='admin')return;
 const pkg=document.querySelector('aside a[href="#tagDW"]');
 if(!pkg)return;
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const money=v=>'₦'+Number(v||0).toLocaleString();
 const fmt=v=>v?new Date(v).toLocaleString():'-';
 const icon=document.getElementById('tagTasksIcon')||document.createElement('a');
 if(icon.dataset.ready)return; icon.dataset.ready='1';
 icon.id='tagTasksIcon';icon.href='#tagTasks';icon.className=pkg.className;
 icon.innerHTML='<span style="font-size:20px;line-height:1">📋</span><span>Tasks</span>';icon.style='';
 pkg.after(icon);
 icon.addEventListener('click',async e=>{
  e.preventDefault();e.stopPropagation();
  document.getElementById('tagTasksView')?.remove();
  const view=document.createElement('div');view.id='tagTasksView';
  view.style='position:fixed;left:0;right:0;bottom:0;max-height:70vh;overflow:auto;background:#fff;border-radius:24px 24px 0 0;box-shadow:0 -8px 30px rgba(0,0,0,.35);z-index:99999;padding:22px';
  view.innerHTML='<button id="ttClose" style="float:right;width:38px;height:38px;border-radius:50%;border:0;font-size:20px">×</button><div id="ttBody"><p>Loading...</p></div>';
  document.body.appendChild(view);
  view.animate([{transform:'translateY(100%)'},{transform:'translateY(0)'}],{duration:320,easing:'ease-out'});
  view.querySelector('#ttClose').onclick=()=>view.remove();
  const body=view.querySelector('#ttBody');
  const {data:{session}}=await supabase.auth.getSession();
  const user=session?.user; if(!user){body.innerHTML='<p>Please log in again.</p>';return;}
  const [{data:profile},{data:claims}]=await Promise.all([
   supabase.from('profiles').select('*').eq('id',user.id).single(),
   supabase.from('tag_task_claims').select('task_id').eq('user_id',user.id)
  ]);
  const vip=parseInt(String(profile?.vip_level||profile?.vip||profile?.level||1).replace(/\D/g,''))||1;
  const {data:tasks}=await supabase.from('tag_tasks').select('*').eq('is_active',true).eq('vip_level',vip).order('created_at',{ascending:false});
  const claimed=new Set((claims||[]).map(c=>c.task_id));
  const mine=(tasks||[]).filter(t=>!claimed.has(t.id));
  if(!mine.length){
   body.innerHTML='<div style="text-align:center;padding:24px 8px"><div style="font-size:52px">🎁</div><h2>New tasks are coming!</h2><p>Get ready, exciting tasks are coming very soon. Do not be left behind!</p></div>';
   return;
  }
  const now=new Date();
  const open=mine.filter(t=>(!t.claim_start||new Date(t.claim_start)<=now)&&(!t.claim_end||new Date(t.claim_end)>=now));
  const list=mine.map(t=>'<div style="border:1px solid #ddd;border-radius:12px;padding:12px;margin:8px 0">'
   +(t.title?'<b>'+esc(t.title)+'</b><br>':'')+esc(t.description||'')
   +'<br>Reward: <b>'+money(t.reward)+'</b>'
   +(t.link?'<br><a href="'+esc(t.link)+'" target="_blank">Open</a>':'')
   +'<br><small>'+fmt(t.claim_start)+' to '+fmt(t.claim_end)+'</small></div>').join('');
  if(!open.length){
   const next=mine.filter(t=>t.claim_start&&new Date(t.claim_start)>now).sort((a,b)=>new Date(a.claim_start)-new Date(b.claim_start))[0];
   body.innerHTML='<h2>Tasks</h2>'+list+'<p style="text-align:center">⏰ Claiming opens '+(next?fmt(next.claim_start):'very soon')+'. Get ready!</p>';
   return;
  }
  const total=open.reduce((s,t)=>s+Number(t.reward||0),0);
  body.innerHTML='<h2>Tasks</h2>'+list+'<button class="btn primary" id="ttClaim" style="width:100%;margin-top:10px">Claim All '+money(total)+'</button><p id="ttClaimMsg"></p>';
  body.querySelector('#ttClaim').onclick=async()=>{
   const btn=body.querySelector('#ttClaim');btn.disabled=true;btn.textContent='Claiming...';
   const {error}=await supabase.from('tag_task_claims').insert(open.map(t=>({task_id:t.id,user_id:user.id,amount:t.reward})));
   if(error){body.querySelector('#ttClaimMsg').textContent=error.message;btn.disabled=false;return;}
   await supabase.from('profiles').update({wallet_balance:Number(profile.wallet_balance||0)+total}).eq('id',user.id);
   body.innerHTML='<div style="text-align:center;padding:24px 8px"><div style="font-size:52px">🎉</div><h2>An yi claiming!</h2><p>'+money(total)+' ya shiga wallet dinka.</p></div>';
  };
 });
}
tagTasksMember();setInterval(tagTasksMember,300);

// TAG remove duplicate platform name outside header brand
setInterval(()=>{
 if(document.body.dataset.page!=='member')return;
 document.querySelectorAll('body *').forEach(el=>{
  if(el.closest('.brand')||el.children.length)return;
  if(el.textContent.trim()==='TAG Platform')el.remove();
 });
},800);

// TAG Super Admin header link
(async()=>{
 if(!supabase||document.getElementById('tagSuperAdminLink'))return;
 const {data:{user}}=await supabase.auth.getUser();
 if(!user)return;
 const {data:profile}=await supabase.from('profiles').select('role').eq('id',user.id).single();
 if(profile?.role!=='super_admin')return;
 const host=document.querySelector('.header-actions')||document.querySelector('.top');
 if(!host||document.getElementById('tagSuperAdminLink'))return;
 const a=document.createElement('a');
 a.id='tagSuperAdminLink';a.href='admin.html';a.textContent='Super Admin';
 a.className='btn primary';
 a.style.cssText='padding:9px 14px;font-size:13px;font-weight:800;white-space:nowrap';
 host.prepend(a);
})();

// TAG Super Admin header link v2 (retry)
setInterval(async()=>{
 if(document.getElementById('tagSuperAdminLink2')||!supabase)return;
 const host=document.querySelector('.header-actions');
 if(!host)return;
 const {data:{session}}=await supabase.auth.getSession();
 if(!session)return;
 const {data:profile}=await supabase.from('profiles').select('role').eq('id',session.user.id).single();
 if(!['super_admin','admin'].includes(profile?.role))return;
 if(document.getElementById('tagSuperAdminLink2'))return;
 const a=document.createElement('a');
 a.id='tagSuperAdminLink2';a.href='admin.html';
 a.textContent=profile.role==='super_admin'?'Super Admin':'Admin';
 a.style.cssText='background:#172033;color:#fff;padding:9px 14px;border-radius:999px;font-size:13px;font-weight:800;white-space:nowrap;text-decoration:none';
 host.prepend(a);
},1000);

// TAG remove duplicate brand/header v2
setInterval(()=>{
 document.querySelectorAll('header.top').forEach((e,i)=>{if(i>0)e.remove();});
 document.querySelectorAll('header.top .brand').forEach((e,i)=>{if(i>0)e.remove();});
},800);

// TAG keep only Super Admin link v2
setInterval(()=>{document.getElementById('tagSuperAdminLink')?.remove();},500);

// TAG admin organizer v1: group panels into sections, move nothing
(function(){
 if(document.body.dataset.page!=='admin')return;
 let current='overview';
 const groups=[
  ['overview','🏠 Overview'],['members','👥 Members'],['money','💰 Money'],
  ['vip','⭐ VIP & Tasks'],['content','🖼️ Content & Site'],
  ['settings','⚙️ Settings'],['other','📂 Others'],['all','📋 All']
 ];
 function classify(p){
  const id=p.id||'';
  const h=(p.querySelector('h2')?.textContent||'').toLowerCase();
  if(['superAdminPanel','tagMembersBox','tagAdminDeposits'].includes(id)||/members|administrator/.test(h))return 'members';
  if(['bankAccountManager','tagDailyWitAdmin','tagWitAdmin'].includes(id)||/bank|withdraw|deposit/.test(h))return 'money';
  if(['tagLevelsAdmin','tagTasksBox'].includes(id)||/vip levels|tasks|reward/.test(h))return 'vip';
  if(['codeManager','tagImagesAdmin','tagPkgBox'].includes(id)||/content|code manager|site pictures|package|dashboard editor|business|flyer/.test(h))return 'content';
  if(['tagRegBox','tagLockPanel'].includes(id)||/registration|platform lock|security/.test(h))return 'settings';
  return 'other';
 }
 function panels(){
  return [...document.querySelectorAll('.dash-main .panel')].filter(p=>
   p.id!=='adminGate'&&p.id!=='tagAdminNav'&&
   !p.parentElement.closest('.panel'));
 }
 function apply(){
  panels().forEach(p=>{
   if(p.classList.contains('hidden')){p.style.display='none';return;}
   const g=classify(p);
   p.style.display=(current==='all'||g===current)?'':'none';
  });
  document.querySelectorAll('#tagAdminNav button').forEach(b=>{
   const on=b.dataset.g===current;
   b.className='btn'+(on?' primary':'');
   const n=b.dataset.g==='all'?panels().length:
     panels().filter(p=>classify(p)===b.dataset.g).length;
   b.textContent=b.dataset.label+(b.dataset.g==='overview'?'':' ('+n+')');
  });
 }
 setInterval(()=>{
  const content=document.getElementById('adminContent');
  if(!content||content.classList.contains('hidden'))return;
  if(!document.getElementById('tagAdminNav')){
   const nav=document.createElement('div');
   nav.id='tagAdminNav';nav.className='panel';
   nav.innerHTML='<h2>Admin Sections</h2><p>Tap a section to see its tools.</p>';
   const wrap=document.createElement('div');
   wrap.style.cssText='display:grid;grid-template-columns:1fr 1fr;gap:10px';
   groups.forEach(([g,label])=>{
    const b=document.createElement('button');
    b.className='btn';b.dataset.g=g;b.dataset.label=label;
    b.style.cssText='padding:16px 8px;font-weight:800';
    b.onclick=()=>{current=g;apply();
     nav.scrollIntoView({behavior:'smooth',block:'start'});};
    wrap.append(b);
   });
   nav.append(wrap);
   const stats=content.querySelector('.stats');
   if(stats)stats.after(nav);else content.prepend(nav);
  }
  apply();
 },700);
})();

// TAG admin: member details and all transactions
setInterval(async()=>{
  if(document.body.dataset.page!=='admin'||!supabase)return;
  const host=document.getElementById('adminContent');
  if(!host||document.getElementById('tagTxPanel'))return;
  const panel=document.createElement('div');
  panel.className='panel';panel.id='tagTxPanel';
  panel.innerHTML='<h2>Deposit & Withdrawal Transactions</h2>'
    +'<div style="display:flex;gap:8px;flex-wrap:wrap;margin:10px 0">'
    +'<input id="tagTxQ" placeholder="Search name or phone" style="flex:1;min-width:160px">'
    +'<button class="btn primary" data-txf="all">All</button>'
    +'<button class="btn" data-txf="deposit">Deposits</button>'
    +'<button class="btn" data-txf="withdrawal">Withdrawals</button>'
    +'<button class="btn" id="tagTxRefresh">Refresh</button></div>'
    +'<div id="tagTxSummary" style="margin:8px 0"></div>'
    +'<div id="tagTxList">Loading...</div>';
  host.appendChild(panel);
  const list=panel.querySelector('#tagTxList');
  const summary=panel.querySelector('#tagTxSummary');
  const qInput=panel.querySelector('#tagTxQ');
  let rows=[],filter='all';
  const money=n=>'NGN '+Number(n||0).toLocaleString();
  function render(){
    const q=qInput.value.trim().toLowerCase();
    const shown=rows.filter(r=>String(r.status).toLowerCase()==='approved'&&(filter==='all'||r.kind===filter)
      &&(!q||(r.name+' '+r.phone).toLowerCase().includes(q)));
    const depTotal=shown.filter(r=>r.kind==='deposit').reduce((s,r)=>s+Number(r.amount||0),0);
    const witTotal=shown.filter(r=>r.kind==='withdrawal').reduce((s,r)=>s+Number(r.amount||0),0);
    summary.textContent=shown.length+' approved transactions | Deposits: '+money(depTotal)+' | Withdrawals: '+money(witTotal);
    list.innerHTML='';
    if(!shown.length){list.textContent='No transactions found.';return;}
    shown.slice(0,200).forEach(r=>{
      const row=document.createElement('div');
      row.style.cssText='padding:10px;border:1px solid #e5e7eb;border-radius:8px;margin:6px 0';
      const top=document.createElement('div');
      top.style.cssText='display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap';
      const left=document.createElement('b');
      left.textContent=(r.kind==='deposit'?'Deposit':'Withdrawal')+' - '+r.name;
      const right=document.createElement('b');
      right.textContent=money(r.amount);
      right.style.color=r.kind==='deposit'?'#15803d':'#b91c1c';
      top.append(left,right);
      const sub=document.createElement('div');
      sub.style.cssText='color:#475569;font-size:13px;margin-top:4px';
      sub.textContent=[r.phone,r.status,r.detail,
        r.created_at?new Date(r.created_at).toLocaleString():''].filter(Boolean).join(' | ');
      row.append(top,sub);
      list.appendChild(row);
    });
  }
  async function load(){
    list.textContent='Loading...';
    const [pRes,dRes,wRes]=await Promise.all([
      supabase.from('profiles').select('id,full_name,phone'),
      supabase.from('deposit_requests').select('*').order('created_at',{ascending:false}).limit(200),
      supabase.from('withdrawal_requests').select('*').order('created_at',{ascending:false}).limit(200)
    ]);
    const err=pRes.error||dRes.error||wRes.error;
    if(err){list.textContent='Could not load: '+err.message;return;}
    const people={};
    (pRes.data||[]).forEach(p=>people[p.id]={name:p.full_name||'No name',phone:p.phone||''});
    const person=id=>people[id]||{name:'Unknown member',phone:''};
    rows=[
      ...(dRes.data||[]).map(d=>({kind:'deposit',amount:d.amount,status:d.status,
        detail:d.reference?'Ref: '+d.reference:'',created_at:d.created_at,...person(d.user_id)})),
      ...(wRes.data||[]).map(w=>({kind:'withdrawal',amount:w.amount,status:w.status,
        detail:[w.bank_name,w.account_number].filter(Boolean).join(' '),
        created_at:w.created_at,...person(w.user_id)}))
    ].sort((a,b)=>new Date(b.created_at)-new Date(a.created_at));
    render();
  }
  panel.querySelectorAll('[data-txf]').forEach(b=>b.onclick=()=>{
    filter=b.dataset.txf;
    panel.querySelectorAll('[data-txf]').forEach(x=>x.classList.toggle('primary',x===b));
    render();
  });
  qInput.addEventListener('input',render);
  panel.querySelector('#tagTxRefresh').onclick=load;
  load();
},700);

// TAG wallet sheet: flexible (earnings) vs deposit wallet, slides from top
(function(){
  if(document.body.dataset.page!=='member')return;
  var style=document.createElement('style');
  style.textContent='#tagWalletWrap{position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.55);opacity:0;pointer-events:none;transition:opacity .25s}'
  +'#tagWalletWrap.open{opacity:1;pointer-events:auto}'
  +'#tagWalletSheet{position:absolute;left:0;right:0;top:0;height:94vh;background:#0b1220;border-radius:0 0 22px 22px;transform:translateY(-105%);transition:transform .35s ease;padding:18px 16px;color:#fff;overflow-y:auto}'
  +'#tagWalletWrap.open #tagWalletSheet{transform:translateY(0)}'
  +'#twDW{margin-top:16px}#twDW .btn{white-space:nowrap;font-size:14px;padding-left:6px;padding-right:6px}#twDW .panel{display:block!important;margin:0;background:#fff;color:#111;border-radius:16px;padding:16px}'
  +'.twTabs{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:14px 0}'
  +'.twTabs button{padding:12px;border:0;border-radius:12px;background:#1e293b;color:#cbd5e1;font-weight:800}'
  +'.twTabs button.on{background:linear-gradient(135deg,#f59e0b,#f97316);color:#fff}'
  +'.twAmt{font-size:34px;font-weight:900;text-align:center;margin:16px 0 4px}'
  +'.twSub{text-align:center;color:#94a3b8;font-size:13px}'
  +'.twBtns{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:22px}'
  +'.twBtns button{padding:15px;border:0;border-radius:14px;background:linear-gradient(135deg,#f59e0b,#f97316);color:#fff;font-weight:800;font-size:15px}';
  document.head.appendChild(style);
  var wrap=document.createElement('div');wrap.id='tagWalletWrap';
  wrap.innerHTML='<div id="tagWalletSheet">'
    +'<div style="display:flex;justify-content:space-between;align-items:center"><b style="font-size:18px">My Wallet</b>'
    +'<button id="twClose" style="width:32px;height:32px;border-radius:50%;border:0;background:#1e293b;color:#fff">✕</button></div>'
    +'<div class="twTabs"><button id="twFlex" class="on">Flexible Wallet</button><button id="twDep">Deposit Wallet</button></div>'
    +'<div class="twAmt" id="twAmt">₦0.00</div><div class="twSub" id="twSub"></div>'
    +'<div class="twBtns"><button id="twRecharge">Deposit</button><button id="twWithdraw">Withdraw</button></div>'
    +'<div id="twDW"></div></div>';
  document.body.appendChild(wrap);
  var tab='flex',flexAmt=0,depAmt=0;
  var money=function(n){return '₦'+Number(n||0).toLocaleString('en-NG',{minimumFractionDigits:2});};
  function render(){
    wrap.querySelector('#twFlex').classList.toggle('on',tab==='flex');
    wrap.querySelector('#twDep').classList.toggle('on',tab==='dep');
    wrap.querySelector('#twAmt').textContent=money(tab==='flex'?flexAmt:depAmt);
    wrap.querySelector('#twSub').textContent=tab==='flex'
      ?'Earnings you can withdraw':'Your deposit after registration fee, plus approved withdrawals returned here';
  }
  async function load(){
    if(!supabase)return;
    var s=await supabase.auth.getSession();
    var user=s.data&&s.data.session&&s.data.session.user;
    if(!user)return;
    var p=await supabase.from('profiles').select('wallet_balance,total_deposit').eq('id',user.id).single();
    if(p.error||!p.data)return;
    var w=await supabase.from('withdrawal_requests').select('amount,status').eq('user_id',user.id);
    var withdrawn=(w.data||[]).filter(function(x){return String(x.status).toLowerCase()==='approved';})
      .reduce(function(sum,x){return sum+Number(x.amount||0);},0);
    var principal=Math.max(Number(p.data.total_deposit||0)-(Number(p.data.total_deposit||0)>0?5000:0),0);
    depAmt=principal+withdrawn;
    flexAmt=Math.max(Number(p.data.wallet_balance||0)-principal,0);
    var stats=document.querySelectorAll('.stats strong');
    if(stats[0])stats[0].textContent=money(flexAmt);
    render();
  }
  function showDW(which){
    var dw=document.getElementById('tagDW');if(!dw)return;
    dw.style.display='block';
    wrap.querySelector('#twDW').appendChild(dw);
    var t=document.getElementById(which==='wit'?'tagTabWit':'tagTabDep');
    if(t)t.click();
    dw.scrollIntoView({behavior:'smooth'});
  }
  wrap.querySelector('#twClose').onclick=function(){wrap.classList.remove('open');};
  wrap.onclick=function(e){if(e.target===wrap)wrap.classList.remove('open');};
  wrap.querySelector('#twFlex').onclick=function(){tab='flex';render();};
  wrap.querySelector('#twDep').onclick=function(){tab='dep';render();};
  wrap.querySelector('#twRecharge').onclick=function(){showDW('dep');};
  wrap.querySelector('#twWithdraw').onclick=function(){showDW('wit');};
  var tries=0;
  var iv=setInterval(function(){
    var card=document.querySelector('.stats .stat-card');
    if(card){card.style.cursor='pointer';
      card.onclick=function(){tab='flex';load();wrap.classList.add('open');};
      clearInterval(iv);}
    if(++tries>20)clearInterval(iv);
  },500);
  load();setInterval(load,8000);
})();


// TAG: tap Team card -> show member names
document.addEventListener('click',e=>{
 const card=e.target.closest('.stat-card');
 if(!card||!card.querySelector('#tagTeamCount'))return;
 const box=document.getElementById('tagReferralBox');
 if(box){box.style.display='block';box.scrollIntoView({behavior:'smooth'});}
});

// TAG fix: Current Level scroll + Team count and member names
document.addEventListener('click',e=>{
 if(e.target.closest('#tagUpgradeCard')){
  const h=[...document.querySelectorAll('h2')].find(x=>x.textContent.trim()==='Upgrade Level');
  const t=h?h.parentElement:document.body;
  t.style.display='block';
  setTimeout(()=>{(h||t).scrollIntoView({behavior:'smooth',block:'start'});},300);
 }
 if(e.target.closest('.stat-card')&&e.target.closest('.stat-card').querySelector('#tagTeamCount')){
  const p=document.getElementById('tagTeamNames');
  if(p){p.style.display='block';setTimeout(()=>p.scrollIntoView({behavior:'smooth',block:'start'}),300);}
 }
});
setInterval(async()=>{
 const c=document.getElementById('tagTeamCount');
 if(!c||c.dataset.loaded)return; c.dataset.loaded='1';
 const {data,error}=await supabase.rpc('my_team');
 if(error||!data){c.dataset.loaded='';return;}
 c.textContent=data.length;
 let p=document.getElementById('tagTeamNames');
 if(!p){p=document.createElement('div');p.id='tagTeamNames';p.style.cssText='display:none;background:#fff;border-radius:16px;padding:16px;margin:12px;box-shadow:0 2px 10px rgba(0,0,0,.08)';
  c.closest('.stat-card').parentElement.after(p);}
 p.innerHTML='<h3>My Team Members ('+data.length+')</h3>'+(data.length?data.map(m=>'<p><b>'+(m.full_name||'Member')+'</b>'+(m.is_vip?' ✅ VIP Active':' ⏳ Registered')+'</p>').join(''):'<p>No team members yet.</p>');
},1000);

// TAG final: styled team card, no referral, smooth scroll both cards
document.addEventListener('click',async e=>{
 const up=e.target.closest('#tagUpgradeCard');
 const team=e.target.closest('.stat-card')?.querySelector('#tagTeamCount');
 return;
 e.stopPropagation();e.stopImmediatePropagation();
 if(up){
  const h=[...document.querySelectorAll('h2')].find(x=>x.textContent.trim()==='Upgrade Level');
  if(h){let t=h;while(t.parentElement&&t.parentElement!==document.body)t=t.parentElement;
   t.style.display='block';h.parentElement.style.display='block';
   setTimeout(()=>window.scrollTo({top:h.getBoundingClientRect().top+window.scrollY-80,behavior:'smooth'}),400);}
 }
 if(team){
  const r=document.getElementById('tagReferralBox');if(r)r.style.display='none';
  const {data}=await supabase.rpc('my_team');if(!data)return;
  document.getElementById('tagTeamCount').textContent=data.length;
  let p=document.getElementById('tagTeamNames');
  if(!p){p=document.createElement('div');p.id='tagTeamNames';
   document.getElementById('tagTeamCount').closest('.stat-card').parentElement.after(p);}
  const fmt=d=>d?new Date(d).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'}):'';
  p.style.cssText='display:block;background:#fff;border-radius:20px;padding:18px;margin:12px;box-shadow:0 2px 12px rgba(0,0,0,.08)';
  p.innerHTML='<h3 style="margin:0 0 6px">My Team Members ('+data.length+')</h3><p style="margin:0 0 10px">✅ VIP Active: <b>'+data.filter(m=>m.is_vip).length+'</b> &nbsp; ⏳ Registered: <b>'+data.filter(m=>!m.is_vip).length+'</b></p>'+data.map(m=>'<div style="display:flex;align-items:center;gap:12px;background:#0b1e3f;color:#fff;padding:14px;border-radius:16px;margin:8px 0"><span style="width:52px;height:52px;flex:none;border-radius:50%;background:#2b6cb0;display:grid;place-items:center;font-size:22px;font-weight:800">'+((m.full_name||'M').trim().charAt(0).toUpperCase())+'</span><span style="flex:1;min-width:0"><b>'+(m.full_name||'Member')+'</b><br><small style="color:#a9bcd9">Joined: '+fmt(m.joined_at)+'</small></span>'+(m.is_vip?'<span style="background:#14532d;color:#4ade80;padding:6px 12px;border-radius:999px;font-size:12px;font-weight:700;white-space:nowrap">✅ VIP Active</span>':'<span style="background:#4a2f0b;color:#fbbf24;padding:6px 12px;border-radius:999px;font-size:12px;font-weight:700;white-space:nowrap">⏳ Registered</span>')+'</div>').join('');
  setTimeout(()=>window.scrollTo({top:p.getBoundingClientRect().top+window.scrollY-80,behavior:'smooth'}),300);
 }
},true);

// TAG top sheet: slides down from top, covers half screen
function tagSheet(title){
 document.getElementById('tagSheet')?.remove();
 const o=document.createElement('div');o.id='tagSheet';
 o.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,.55);z-index:9999;display:flex;align-items:flex-end';
 o.innerHTML='<div style="background:#0a1730;color:#fff;width:100%;max-height:88vh;overflow:auto;border-radius:28px 28px 0 0;padding:22px 18px 30px;animation:tagDown .35s ease"><style>@keyframes tagDown{from{transform:translateY(100%)}to{transform:translateY(0)}}</style><div style="display:flex;justify-content:space-between;align-items:center"><h2 style="margin:0;font-size:24px">'+title+'</h2><button id="tagSheetClose" style="width:42px;height:42px;border:0;border-radius:50%;background:#1c2b47;color:#fff;font-size:20px">✕</button></div><div id="tagSheetBody" style="margin-top:16px"></div></div>';
 ['tagReferralBox','tagTeamNames'].forEach(id=>{const x=document.getElementById(id);if(x)x.style.display='none';});document.body.append(o);
 const close=()=>{const b=document.getElementById('tagSheetBody');const moved=b?.firstElementChild;
  if(moved?.dataset.tagHome){document.getElementById(moved.dataset.tagHome)?.append(moved);}o.remove();};
 o.onclick=e=>{if(e.target===o)close();};
 o.querySelector('#tagSheetClose').onclick=close;
 return o.querySelector('#tagSheetBody');
}
document.addEventListener('pointerdown',async e=>{
 const up=e.target.closest('#tagUpgradeCard');
 const team=e.target.closest('.stat-card')?.querySelector('#tagTeamCount');
 if(!up&&!team)return;
 e.stopPropagation();e.stopImmediatePropagation();
 if(up){
  const h=[...document.querySelectorAll('h2')].find(x=>x.textContent.trim()==='Upgrade Level');
  const body=tagSheet('Current Level');
  if(h){const box=h.parentElement;if(!box.parentElement.id)box.parentElement.id='tagUpgradeHome';
   box.dataset.tagHome=box.parentElement.id;box.style.display='block';body.append(box);}
 }
 if(team){
  const body=tagSheet('Team Members');
  body.innerHTML='<p>Loading...</p>';
  const {data}=await supabase.rpc('my_team');if(!data){body.innerHTML='<p>Could not load members.</p>';return;}
  document.getElementById('tagTeamCount').textContent=data.length;
  const fmt=d=>d?new Date(d).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'}):'';
  body.innerHTML='<p style="margin:0 0 12px">Total Joined: <b>'+data.length+'</b> &nbsp; ✅ VIP Active: <b>'+data.filter(m=>m.is_vip).length+'</b> &nbsp; ⏳ Registered: <b>'+data.filter(m=>!m.is_vip).length+'</b></p>'+(data.length?data.map(m=>'<div style="display:flex;align-items:center;gap:12px;background:#12244a;padding:14px;border-radius:16px;margin:8px 0"><span style="width:52px;height:52px;flex:none;border-radius:50%;background:#2b6cb0;display:grid;place-items:center;font-size:22px;font-weight:800">'+((m.full_name||'M').trim().charAt(0).toUpperCase())+'</span><span style="flex:1;min-width:0"><b>'+(m.full_name||'Member')+'</b><br><small style="color:#a9bcd9">Joined: '+fmt(m.joined_at)+'</small></span>'+(m.is_vip?'<span style="background:#14532d;color:#4ade80;padding:6px 12px;border-radius:999px;font-size:12px;font-weight:700">✅ VIP Active</span>':'<span style="background:#4a2f0b;color:#fbbf24;padding:6px 12px;border-radius:999px;font-size:12px;font-weight:700">⏳ Registered</span>')+'</div>').join(''):'<p>No team members yet.</p>');
 }
},true);

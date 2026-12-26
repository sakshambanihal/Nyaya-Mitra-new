let token=sessionStorage.token||'', courts=[], voice=null, rec=null;
const api=async(u,d)=>{try{return await call(u,d,token)}catch(e){if(e.status===401){logout();}throw e;}};
const CATS=['Domestic Violence','Sexual Offence','Child Protection','Property Dispute','Labour / Wages','Victim Compensation','Undertrial / Custody','Family / Maintenance','Other'];
function landing(){
  $('#nav').innerHTML='<button id="menu" aria-label="Menu">☰</button>'+[['top','Home'],['about','About Us'],['services','Services'],['how','How It Works'],['centres','Legal Aid Centres'],['contact','Contact Us'],['logins','Login']].map(x=>`<button data-s="${x[0]}">${x[1]}</button>`).join('');
  const art=`<svg viewBox="0 0 320 260" role="img" aria-label="Scales of justice, law book, courthouse and location pin"><circle cx="160" cy="130" r="122" fill="#1d5fbf" opacity=".35"/><path d="M34 150l46-30 46 30zM42 156h10v46H42zm22 0h10v46H64zm22 0h10v46H86zm22 0h10v46h-10zM34 206h92v10H34z" fill="#7db7ee" opacity=".6"/><g stroke="#fff" stroke-width="6" fill="none" stroke-linecap="round"><path d="M175 50v140M105 70h140M105 70l-27 55h54zM245 70l-27 55h54z"/></g><path d="M105 225q35-22 70 0 35-22 70 0v-35q-35-22-70 0-35-22-70 0z" fill="#fff"/><path d="M270 160c-32 0-32 40 0 66 32-26 32-66 0-66z" fill="#ffb547"/><circle cx="270" cy="184" r="9" fill="#0b2a5b"/></svg>`;
  const cards=a=>`<div class="grid">${a.map(x=>`<div class="tile"><b>${x[0]}</b><br><small>${x[1]}</small></div>`).join('')}</div>`;
  app.innerHTML=`<div class="hero split" id="top"><div><span class="badge">LEGAL AID CONNECT</span><h1>Every Citizen Deserves Access to Justice.</h1><p>Connecting citizens with legal assistance, support services and nearby legal aid centres through one simple digital platform.</p><button class="btn" data-s="logins">Get Legal Help</button><button class="btn light" data-s="services">Explore Services</button></div>${art}</div>
  <div class="doors" id="logins"><button class="door" id="cit"><span class="ico">👤</span><b>Citizen Login</b><span>Register complaints and access legal assistance.</span><em>Continue as Citizen</em></button><a class="door admin" href="/admin"><span class="ico">🛡️</span><b>Admin Login</b><span>Review complaints and manage cases.</span><em>Continue as Admin</em></a></div>
  <section class="impact"><h2>Our Impact in Numbers</h2><div class="grid" id="stats">Loading…</div><small>Live count from this prototype’s database, including sample demo cases.</small></section>
  <h2 id="about">About NYAYA MITRA</h2><p>NYAYA MITRA is a digital platform that aims to bridge the gap between citizens and legal assistance. It connects people with legal aid centres, NGOs, and support services while providing features for complaint registration, document submission, and case tracking.</p><p>Our goal is to make legal support more accessible, transparent, and convenient for everyone.</p>
  <h2 id="services">Our Services</h2>${cards([['Complaint registration','Get a unique Case ID'],['Case tracking','See every status change'],['Document upload','Attach papers or a voice note'],['NGO support','Shelter, counselling, medical']])}
  <h2 id="how">How It Works</h2><ol class="steps">${['Register','Submit Complaint','Find Assistance','Admin Reviews Case','Track Case Progress'].map(x=>`<li><b>${x}</b></li>`).join('')}</ol>
  <h2 id="centres">Legal Aid Centres</h2><p>Explore District Legal Services Authority (DLSA) centres across Jammu &amp; Kashmir. Find district-wise office locations, contact details, and available legal assistance services.</p><button class="btn" id="find">Find a centre</button>
  <h2 id="contact">Contact Us</h2><section><p>For real legal help call NALSA 15100.</p><label>Your name<input id="cn"></label><label>Phone or email<input id="cc"></label><label>Message<textarea id="cm" rows="3"></textarea></label><button class="btn" id="send">Send message</button></section>
  <h2 id="privacy">Privacy Policy</h2><p>This is a student prototype, not a government website, and is not connected to NALSA or any DLSA. OTP and NGO alerts are demo features. Data you enter is stored and visible to demo staff accounts, so do not enter real or sensitive information.</p>`;
  const go=id=>document.getElementById(id)?.scrollIntoView({behavior:'smooth'});
  $('#menu').onclick=()=>$('#nav').classList.toggle('open');
  document.querySelectorAll('[data-s]').forEach(b=>b.onclick=()=>{$('#nav').classList.remove('open');go(b.dataset.s)});
  $('#cit').onclick=guard(async()=>token?after():login());$('#find').onclick=()=>{centres();app.insertAdjacentHTML('afterbegin','<button class="btn" onclick="landing()">Back to home</button>');scrollTo(0,0)};
  $('#send').onclick=guard(async()=>{await call('contact',{name:$('#cn').value,contact:$('#cc').value,message:$('#cm').value});alert('Message saved. The demo admin can see it.');landing()});
  call('stats').then(d=>{if($('#stats'))$('#stats').innerHTML=[['Cases registered',d.total],['In progress',d.open],['Resolved',d.resolved],['Citizens joined',d.citizens]].map(x=>tile(x[0],x[1])).join('')}).catch(()=>{});
  go(location.hash.slice(1));
}
function logout(){token='';delete sessionStorage.token;landing();}
function login(){
  $('#nav').innerHTML='';
  app.innerHTML=`<section class="narrow"><h2>Citizen login</h2><label>Mobile number</label><div class="row"><b>+91</b><input id="m" maxlength="10" inputmode="numeric" autocomplete="tel-national"></div>
  <button class="btn" id="send">Send OTP</button><button class="btn" id="home">Back to home</button><p><small>Privacy notice: your number and complaint details are used only to handle your request in this prototype. Please enter sample data only.</small></p></section>`;
  $('#home').onclick=landing;
  $('#send').onclick=guard(async()=>{const mobile=$('#m').value,r=await call('otp',{mobile});
    app.innerHTML=`<section class="narrow"><h2>Verify OTP</h2><p>Sent to +91 ${esc(mobile)}. Demo OTP: <b>${r.demoOtp}</b></p><input id="c" maxlength="6" inputmode="numeric" aria-label="OTP"><button class="btn" id="v">Verify</button><button class="btn" id="back">Change number</button></section>`;
    $('#back').onclick=login;
    $('#v').onclick=guard(async()=>{token=(await call('verify',{mobile,otp:$('#c').value})).token;sessionStorage.token=token;await after();});});
}
const PAGES={home:'Dashboard',complaint:'New Complaint',mine:'My Complaints',track:'Track My Case',centres:'Legal Aid Centres',ngo:'NGO Support',upload:'Upload Documents',profile:'Profile Settings'};
async function track(id){
  const l=await api('cases');
  app.innerHTML='<h1>Track your case</h1>'+(l.filter(c=>typeof id!=='string'||c.id===id).map(c=>`<article class="${c.priority}"><h3>${c.id}: ${esc(c.category)}</h3><p><b>${c.status}</b>, DLSA ${esc(c.district)}</p><p>${esc(c.details)}</p><p>Files: ${files(c)}</p>${history(c)}<button class="btn noprint" onclick="print()">Print</button></article>`).join('')||'<p>No cases yet.</p>');
}
const nearest=(a,b)=>courts.reduce((x,y)=>Math.hypot(x.lat-a,x.lng-b)<Math.hypot(y.lat-a,y.lng-b)?x:y);
const PIN={180:'Jammu',181:'Jammu',182:'Udhampur',184:'Kathua',185:'Rajouri',190:'Srinagar',191:'Ganderbal',192:'Anantnag',193:'Baramulla'};
const picker=()=>`<button class="btn" id="gps">Use my location</button><label>or PIN code<input id="pin" maxlength="6"></label><label>District (please check)<select id="district">${opts(courts.map(c=>c.district),'Jammu')}</select></label>`;
function locate(done){
  const set=d=>{$('#district').value=d;done(d)};
  $('#gps').onclick=()=>navigator.geolocation.getCurrentPosition(p=>{const {latitude:a,longitude:b}=p.coords;
    a>32&&a<35.5&&b>73.5&&b<76.8?set(nearest(a,b).district):alert('Outside J&K. Choose a district.');},()=>alert('Location not available. Use PIN or district.'));
  $('#pin').oninput=e=>{const v=e.target.value,d=PIN[v.slice(0,3)];if(v.length===6)d?set(d):alert('PIN not recognised. Choose a district.')};
  $('#district').onchange=e=>done(e.target.value);
}
function centres(){
  app.innerHTML=`<h1>Legal aid centres</h1><section>${picker()}</section><section id="list"></section>`;
  const draw=d=>$('#list').innerHTML='<table>'+courts.find(c=>c.district===d).centres.map(x=>`<tr><td>${esc(x.name)}<td>${esc(x.phone||'Number not available, call 15100')}`).join('')+'</table>';
  locate(draw);draw('Jammu');
}
const read=f=>new Promise(ok=>{const r=new FileReader();r.onload=()=>ok({name:f.name,data:r.result});r.readAsDataURL(f)});
async function complaint(){
  voice=null;const p=await api('profile');
  app.innerHTML=`<h1>Submit a complaint</h1><section>${picker()}<label>Mobile number<input value="+91 ${esc(p.mobile)}" readonly></label><label>Full name<input id="name"></label><label>Gender<select id="gender">${opts(['Female','Male','Other'])}</select></label>
  <label>Address<input id="address"></label><label>Category<select id="category">${opts(CATS)}</select></label><label><input type="checkbox" id="danger">This is urgent or I am in danger</label>
  <label>Details<textarea id="details" rows="4"></textarea></label><p>NGO support: ${['Shelter','Counselling','Medical'].map(x=>`<label><input type="checkbox" class="need" value="${x}">${x}</label>`).join('')}</p>
  <label>Documents (up to 2, 5 MB total)<input type="file" id="files" multiple></label><button class="btn" id="mic">Record voice note</button><button class="btn" id="submit">Submit complaint</button></section>`;
  locate(()=>{});$('#name').value=p.name;$('#address').value=p.address;$('#district').value=p.district;
  $('#mic').onclick=guard(async()=>{
    if(rec){rec.stop();rec=null;$('#mic').textContent='Voice note added';return;}
    const s=await navigator.mediaDevices.getUserMedia({audio:true}),parts=[];
    rec=new MediaRecorder(s);rec.ondataavailable=e=>parts.push(e.data);
    rec.onstop=async()=>{s.getTracks().forEach(t=>t.stop());voice=await read(new File(parts,'voice-note.webm',{type:'audio/webm'}))};
    rec.start();$('#mic').textContent='Stop recording';});
  $('#submit').onclick=guard(async()=>{
    if(rec)throw Error('Stop the recording first.');
    const d={};['district','name','gender','address','category','details'].forEach(k=>d[k]=$('#'+k).value.trim());
    d.danger=$('#danger').checked;d.needs=[...document.querySelectorAll('.need:checked')].map(x=>x.value);
    d.files=await Promise.all([...$('#files').files].slice(0,2).map(read));if(voice)d.files.push(voice);
    const r=await api('cases',d);alert('Submitted. Case ID: '+r.id);show('track');});
}
async function after(){const p=await api('profile');show(p.name?'home':'profile')}
async function home(){
  const [p,l]=await Promise.all([api('profile'),api('cases')]),n=x=>l.filter(c=>c.status===x).length;
  app.innerHTML=`<h1>Welcome, ${esc(p.name||'citizen')}</h1><div class="grid">${tile('Total Requests',l.length)}${tile('Pending',n('Pending'))}${tile('Under Review',n('Under Review'))}${tile('Resolved',n('Resolved'))}</div><div class="grid">${Object.entries(PAGES).slice(1).map(([k,t])=>`<button class="tile" data-go="${k}"><b>${t}</b></button>`).join('')}</div>`;
  app.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>show(b.dataset.go));
}
async function mine(){
  const l=await api('cases');
  app.innerHTML='<h1>My Complaints</h1>'+(l.map(c=>`<article class="${c.priority}"><b>${c.id}</b>: ${esc(c.category)}, ${c.status}<br><button class="btn" data-id="${c.id}">Track case</button></article>`).join('')||'<p>No complaints yet. Choose “New Complaint”.</p>');
  app.querySelectorAll('[data-id]').forEach(b=>b.onclick=guard(()=>track(b.dataset.id)));
}
function ngo(){app.innerHTML=`<h1>NGO Support</h1><p><b>Demo data.</b> These organisations are fictional and nobody is contacted. In an emergency call 112 or 181.</p>${[['Sample Shelter Trust','Temporary shelter'],['Demo Counselling Circle','Counselling'],['Example Health Volunteers','Medical help']].map(x=>`<article><b>${x[0]}</b><br>${x[1]}</article>`).join('')}<p>To request support, tick the option in “New Complaint”.</p>`;}
async function upload(){
  const l=await api('cases');
  app.innerHTML=`<h1>Upload Documents</h1><section>${l.length?`<label>Case<select id="uc">${opts(l.map(c=>c.id))}</select></label><label>Document (max 5 MB)<input type="file" id="uf"></label><button class="btn" id="ub">Upload</button>`:'<p>Submit a complaint first.</p>'}</section>`;
  if(l.length)$('#ub').onclick=guard(async()=>{const f=$('#uf').files[0];if(!f)throw Error('Choose a file.');await api('cases/'+$('#uc').value+'/files',await read(f));alert('Uploaded');show('mine')});
}
async function profile(){
  const p=await api('profile');
  app.innerHTML=`<section class="narrow"><h2>${p.name?'Profile Settings':'Complete your registration'}</h2><label>Mobile number<input value="+91 ${esc(p.mobile)}" readonly></label><label>Full name<input id="pn" value="${esc(p.name)}"></label><label>District<select id="pd">${opts(courts.map(c=>c.district),p.district)}</select></label><label>Address<input id="pa" value="${esc(p.address)}"></label><button class="btn" id="ps">Save</button></section>`;
  $('#ps').onclick=guard(async()=>{await api('profile',{name:$('#pn').value,district:$('#pd').value,address:$('#pa').value});show('home')});
}
const views={home,complaint,mine,track,centres,ngo,upload,profile};
const show=guard(async v=>{
  $('#nav').innerHTML=Object.entries(PAGES).map(([k,t])=>`<button data-v="${k}" class="${k===v?'on':''}">${t}</button>`).join('')+'<button id="out">Log out</button>';
  document.querySelectorAll('[data-v]').forEach(b=>b.onclick=()=>show(b.dataset.v));$('#out').onclick=logout;
  await views[v]();});
guard(async()=>{courts=await call('courts');landing()})();

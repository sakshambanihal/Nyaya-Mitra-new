const $=s=>document.querySelector(s), app=$('#app');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const opts=(a,sel)=>a.map(x=>`<option ${x===sel?'selected':''}>${esc(x)}</option>`).join('');
const guard=f=>async(...a)=>{try{await f(...a)}catch(e){alert(e.message)}};
const tile=(label,n)=>`<div class="tile"><strong>${n}</strong>${label}</div>`;
async function call(url,data,token){
  const r=await fetch('/api/'+url,{method:data?'POST':'GET',headers:{'x-token':token||''},body:data&&JSON.stringify(data)});
  const j=await r.json().catch(()=>({detail:'Server error'}));
  if(!r.ok)throw Object.assign(Error(j.detail),{status:r.status});
  return j;
}
const files=c=>c.files.filter(f=>f.data.startsWith('data:')).map(f=>`<a download="${esc(f.name)}" href="${esc(f.data)}">${esc(f.name)}</a>`).join(', ')||'None';
const history=c=>'<ol>'+c.history.map(h=>`<li>${esc(h.at.replace('T',' '))}: ${esc(h.text)}${h.internal?' (internal)':''}</li>`).join('')+'</ol>';

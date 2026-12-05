/* Public shared case library. Scope: AI or Nay only. */
const reply=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const hex=bytes=>Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
const hash=async key=>hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(key)));
const norm=s=>s.trim().normalize('NFKC').toLowerCase();
const str=(v,max)=>typeof v==='string'&&v.trim().length<=max?v.trim():null;
// Reject markup and non-plain input before reusing the existing import renderer.
function plain(v,d=0){if(d>8)return false;if(v===null||typeof v==='boolean')return true;if(typeof v==='number')return Number.isFinite(v);if(typeof v==='string')return v.length<=2000&&!/[<>&"'\u0060]/.test(v);if(Array.isArray(v))return v.length<=150&&v.every(x=>plain(x,d+1));return v&&Object.getPrototypeOf(v)===Object.prototype&&Object.keys(v).length<=100&&Object.entries(v).every(([k,x])=>!['__proto__','prototype','constructor'].includes(k)&&/^[a-zA-Z0-9_:-]+$/.test(k)&&plain(x,d+1));}
// The existing renderer expects typed records, never arbitrary nested objects.
const scalarRecord=(v,allowed)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).every(k=>allowed.includes(k))&&Object.values(v).every(x=>x===null||['number','string','boolean'].includes(typeof x));
const engineStaff='id name rate salaryType amount unit'.split(' ');
const engineStep='id name before errorRate rework mode rules share future aiError aiRework model scope inputTokens outputTokens calls review criticality role qualityMode effortShare savedPct rulesSavedPct depLevel depType depSystems depOwner depFallback depNotes depRate depMinutes'.split(' ');
const guidedStep='name before beforeMode savedPct mode share future rules billing model errorRate rework aiError aiRework depLevel depRate depMinutes inputTokens outputTokens calls'.split(' ');
const guidedFields='stage ri si horizonMode optionalChoice case volume horizon description owner dayRate grossLoad dayHours fulltime realization platform sharedCount sharedSetup sharedOpex complexity integrations dataReady contractFee flatIncluded currentTech remainingTech extraSetup extraOpex deploymentType modelStrategy maintenanceShare loopChoice'.split(' ');
function validSnapshot(p){
 if(p.format==='AI-or-Nay-engine-v3.3')return p.inputs&&scalarRecord(p.inputs,Object.keys(p.inputs))&&scalarRecord(p.ranges,['horizon','realization'])&&Array.isArray(p.staff)&&p.staff.length>0&&p.staff.every(x=>scalarRecord(x,engineStaff))&&Array.isArray(p.steps)&&p.steps.length>0&&p.steps.every(x=>scalarRecord(x,engineStep));
 if(p.format!=='AI-or-Nay-guided-v3.3'||!p.guidedDraft)return false;
 const {roles,history,...rest}=p.guidedDraft;
 return scalarRecord(rest,guidedFields)&&Array.isArray(history)&&history.length===0&&Array.isArray(roles)&&roles.length>0&&roles.every(r=>{if(!r||!Array.isArray(r.steps)||!r.steps.length)return false;const {steps,...role}=r;return scalarRecord(role,['name','salaryType','rate'])&&steps.every(s=>scalarRecord(s,guidedStep));});
}
async function allowWrite(db){const day=new Date().toISOString().slice(0,10);const q=await db.prepare("INSERT INTO case_write_quota (id,day,used) VALUES (1,?,1) ON CONFLICT(id) DO UPDATE SET day=excluded.day,used=CASE WHEN day=excluded.day THEN used+1 ELSE 1 END WHERE day<>excluded.day OR used<100").bind(day).run();return q.meta.changes>0;}
function validate(b){if(!b||b.publicConsent!==true)return null;const title=str(b.title,160),author=str(b.author,80),description=str(b.description,500),version=str(b.version,40),p=b.payload,s=b.summary;if(!title||!author||description===null||!version||!p||!plain(p))return null;if(!validSnapshot(p))return null;if(s!==null&&(!s||!['roi','net','payback','horizon'].every(k=>s[k]===null||typeof s[k]==='number'&&Number.isFinite(s[k]))))return null;return {title,author,description,version,payload:JSON.stringify(p),summary:JSON.stringify(s)};}
function row(r,full=false){return {id:r.id,title:r.title,author:r.author,description:r.description,version:r.version,summary:JSON.parse(r.summary),updatedAt:r.updated_at,...(full?{payload:JSON.parse(r.payload)}:{})};}
export async function onRequest({request,env,params}){
 const db=env.AI_OR_NAY_CASES;if(!db)return reply({error:'Unavailable'},503);
 const url=new URL(request.url),parts=Array.isArray(params.path)?params.path:params.path?[params.path]:[],id=parts[0],method=request.method;if(parts.length>1||id&&!/^[a-f0-9-]{36}$/.test(id))return reply({error:'Not found'},404);
 try{
  if(method==='GET'){if(id){const r=await db.prepare('SELECT * FROM saved_cases WHERE id=?').bind(id).first();return r?reply({case:row(r,true)}):reply({error:'Not found'},404);}
   const a=norm(url.searchParams.get('author')||'').slice(0,80),q=(url.searchParams.get('q')||'').trim().slice(0,160),page=Math.max(0,Math.min(49,parseInt(url.searchParams.get('page'),10)||0)),where=[],args=[];if(a){where.push('author_normalized=?');args.push(a);}if(q){where.push('instr(lower(title),lower(?))>0');args.push(q);}
   const r=await db.prepare('SELECT id,title,author,description,summary,version,updated_at FROM saved_cases '+(where.length?'WHERE '+where.join(' AND ')+' ':'')+'ORDER BY updated_at DESC,id LIMIT 21 OFFSET ?').bind(...args,page*20).all();return reply({items:r.results.slice(0,20).map(x=>row(x)),more:r.results.length>20&&page<49});}
  if(!['POST','PUT','DELETE'].includes(method)||method==='POST'&&id||method!=='POST'&&!id)return reply({error:'Method not allowed'},405);
  if(request.headers.get('Origin')!==url.origin)return reply({error:'Forbidden'},403);
  let digest;if(id){const key=request.headers.get('X-Edit-Key')||'';if(!/^[a-f0-9]{64}$/.test(key))return reply({error:'Forbidden'},403);digest=await hash(key);if(!await db.prepare('SELECT id FROM saved_cases WHERE id=? AND edit_hash=?').bind(id,digest).first())return reply({error:'Forbidden'},403);}
  if(method==='DELETE'){if(!await allowWrite(db))return reply({error:'Daily write limit'},429);await db.prepare('DELETE FROM saved_cases WHERE id=? AND edit_hash=?').bind(id,digest).run();return reply({ok:true});}
  const reader=request.body?.getReader();if(!reader)return reply({error:'Missing body'},400);let length=0,chunks=[];while(true){const {done,value}=await reader.read();if(done)break;length+=value.length;if(length>65536){await reader.cancel();return reply({error:'Payload too large'},413);}chunks.push(value);}const bytes=new Uint8Array(length);let off=0;for(const c of chunks){bytes.set(c,off);off+=c.length;}
  let b;try{b=validate(JSON.parse(new TextDecoder().decode(bytes)));}catch{}if(!b)return reply({error:'Invalid case'},400);if(!await allowWrite(db))return reply({error:'Daily write limit'},429);
  const now=new Date().toISOString(),caseId=id||crypto.randomUUID();let editKey;if(!id){editKey=hex(crypto.getRandomValues(new Uint8Array(32)));digest=await hash(editKey);const r=await db.prepare('INSERT INTO saved_cases (id,title,author,author_normalized,description,payload,summary,version,edit_hash,updated_at) SELECT ?,?,?,?,?,?,?,?,?,? WHERE (SELECT count(*) FROM saved_cases)<1000').bind(caseId,b.title,b.author,norm(b.author),b.description,b.payload,b.summary,b.version,digest,now).run();if(!r.meta.changes)return reply({error:'Library full'},409);}
  else {const changed=await db.prepare('UPDATE saved_cases SET title=?,author=?,author_normalized=?,description=?,payload=?,summary=?,version=?,updated_at=? WHERE id=? AND edit_hash=?').bind(b.title,b.author,norm(b.author),b.description,b.payload,b.summary,b.version,now,id,digest).run();if(!changed.meta.changes)return reply({error:'Not found'},404);}
  const r=await db.prepare('SELECT * FROM saved_cases WHERE id=?').bind(caseId).first();return reply({case:row(r),...(editKey?{editKey}:{})},id?200:201);
 }catch{return reply({error:'Unavailable'},503);}
}
const maxBytes = 250000;
const route = '/tools/ai-or-nay/api/feedback';
const githubOrigin = 'https://janbreuer.github.io';
function reply(status, body, origin) {
  const headers = {'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
  if(origin) { headers['Access-Control-Allow-Origin'] = origin; headers['Vary']='Origin'; headers['Access-Control-Allow-Methods']='POST, OPTIONS'; headers['Access-Control-Allow-Headers']='Content-Type'; }
  return new Response(status===204?null:JSON.stringify(body),{status,headers});
}
async function readJson(request) {
  const length = Number(request.headers.get('Content-Length'));
  if(length > maxBytes || !request.body)throw Error('size');
  const reader = request.body.getReader(); let total=0;const chunks=[];
  try {
    for(;;){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>maxBytes){await reader.cancel();throw Error('size');}chunks.push(value);}
  } finally {reader.releaseLock();}
  const buffer=new Uint8Array(total);let offset=0;for(const chunk of chunks){buffer.set(chunk,offset);offset+=chunk.length;}
  return JSON.parse(new TextDecoder().decode(buffer));
}
export async function onRequest({request,env}) {
  const url = new URL(request.url), origin = request.headers.get('Origin');
  const allowed = origin===url.origin || (origin===githubOrigin && url.hostname==='ai-or-nay-review.pages.dev');
  if(url.pathname!==route || !allowed)return reply(403,{ok:false});
  if(request.method==='OPTIONS')return reply(204,null,origin);
  if(request.method!=='POST')return reply(405,{ok:false},origin);
  if(!request.headers.get('Content-Type')?.toLowerCase().startsWith('application/json'))return reply(415,{ok:false},origin);
  if(!env.AI_OR_NAY_FEEDBACK)return reply(503,{ok:false},origin);
  let data;
  try {data=await readJson(request);}catch{return reply(400,{ok:false},origin);}
  if(!data || !['bug','suggestion'].includes(data.kind) || !['de','en'].includes(data.language) || !['results','assessment'].includes(data.screen) || typeof data.description!=='string' || !data.description.trim() || data.description.length>2000 || !(data.screenshot===null || (typeof data.screenshot==='string' && data.screenshot.length<=240000 && /^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(data.screenshot))))return reply(400,{ok:false},origin);
  const id=crypto.randomUUID();
  try{
    // One atomic capped insert. No IP, cookies, ROI inputs or public read route.
    const result=await env.AI_OR_NAY_FEEDBACK.prepare("INSERT INTO feedback (id,kind,description,screen,language,screenshot,source_key) SELECT ?,?,?,?,?,?,'web' WHERE (SELECT COUNT(*) FROM feedback)<500 AND (SELECT COUNT(*) FROM feedback WHERE created_at>=datetime('now','-1 day'))<30").bind(id,data.kind,data.description.trim(),data.screen,data.language,data.screenshot).run();
    if(result.meta.changes!==1)return reply(429,{ok:false},origin);
    return reply(201,{ok:true,id},origin);
  }catch{return reply(503,{ok:false},origin);}
}
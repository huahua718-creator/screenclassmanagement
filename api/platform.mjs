import {createHash,createHmac,verify,createPublicKey} from 'node:crypto';
import {readFileSync} from 'node:fs';

const client='828696260378-aliu6u4ugegarithj26tmtuf91evm0mp.apps.googleusercontent.com';
const owner='3df6547b52867f1e0d3e5cb39875d08fed16792a647fcc71f5c9e2396e050c3a';
const release=JSON.parse(readFileSync(new URL('../release.json',import.meta.url))).version;
const sha=s=>createHash('sha256').update(s).digest('hex');
const prefix='screen:ops:';
const key=name=>prefix+name;
const reply=(body,status=200,cache='private, no-store')=>Response.json(body,{status,headers:{'Cache-Control':cache,'X-Content-Type-Options':'nosniff'}});
let certs,until=0;
async function googleKeys(){
  if(until>Date.now())return certs;
  const res=await fetch('https://www.googleapis.com/oauth2/v3/certs',{redirect:'error',signal:AbortSignal.timeout(4500)});
  if(!res.ok)throw Error('identity');
  const keys=(await res.json()).keys;
  certs=new Map(keys.filter(k=>k.alg==='RS256'&&k.use==='sig').map(k=>[k.kid,createPublicKey({key:k,format:'jwk'})]));
  until=Date.now()+1000*Math.min(3600,Number(/max-age=(\d+)/.exec(res.headers.get('cache-control'))?.[1]||300));
  return certs;
}
export async function ownerSession(token,keys=googleKeys,expected=owner){
  if(!token||token.length>6000)return false;
  try{
    const parts=token.split('.');
    if(parts.length!==3)return false;
    const [h,p,sig]=parts,decode=x=>JSON.parse(Buffer.from(x,'base64url'));
    const header=decode(h),claims=decode(p),now=Date.now()/1000;
    if(header.alg!=='RS256'||!['accounts.google.com','https://accounts.google.com'].includes(claims.iss)||
       claims.aud!==client||claims.azp&&claims.azp!==client||claims.email_verified!==true||
       !Number.isInteger(claims.exp)||claims.exp<=now||!Number.isInteger(claims.iat)||claims.iat>now+60||now-claims.iat>1800||
       typeof claims.sub!=='string'||sha(claims.sub)!==expected)return false;
    const pub=(await keys()).get(header.kid);
    return !!pub&&verify('RSA-SHA256',Buffer.from(h+'.'+p),pub,Buffer.from(sig,'base64url'));
  }catch{return false}
}
async function redis(command){
  const url=process.env.UPSTASH_REDIS_REST_URL||process.env.KV_REST_API_URL;
  const token=process.env.UPSTASH_REDIS_REST_TOKEN||process.env.KV_REST_API_TOKEN;
  if(!url||!token)throw Error('storage');
  const r=await fetch(url,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(command),redirect:'error',signal:AbortSignal.timeout(4500)});
  const data=await r.json();
  if(!r.ok||data.error)throw Error('storage');
  return data.result;
}
const day=(n=0)=>new Date(Date.now()+28800000-n*86400000).toISOString().slice(0,10);
const report=`
local n=redis.call('INCR',KEYS[1])
if n==1 then redis.call('EXPIRE',KEYS[1],60) end
if n>120 then return 0 end
if redis.call('HLEN',KEYS[2])>=10000 then return 0 end
redis.call('HSET',KEYS[2],ARGV[1],ARGV[2])
redis.call('EXPIRE',KEYS[2],691200)
return 1`;
const summary=`
local out={}
for i=1,7 do out[i]=redis.call('HLEN',KEYS[i]) end
local versions=redis.call('HVALS',KEYS[1])
return {out,versions}`;
async function overview(store){
  const now=Date.now(),days=Array.from({length:7},(_,i)=>day(i));
  const [[count,versions],settings]=await Promise.all([
    store(['EVAL',summary,7,...days.map(d=>key('active:'+d))]),
    store(['MGET',key('notice'),key('directory'),key('daily'), 'gemini-handwriting:global:day:'+Math.floor(now/86400000),'gemini-handwriting:global:minute:'+Math.floor(now/60000)])
  ]);
  const [notice,directory,daily,used,minute]=settings;
  const buckets={latest:0,older:0,unknown:0};
  for(const v of versions)buckets[v===release?'latest':v==='unknown'?'unknown':'older']++;
  return {now,release,days:days.map((d,i)=>({day:d,count:count[i]})),buckets,notice:notice||'',directory:directory?JSON.parse(directory):null,
    daily:daily===null?100:Number(daily),used:Number(used||0),minute:Number(minute||0)};
}
async function countTrials(store){
  // Only inspect key names. Never load trial workbooks or return trial identifiers.
  let cursor='0',seen=new Set();
  for(let i=0;i<30;i++){
    const [next,keys]=await store(['SCAN',cursor,'MATCH','screen:trial:v4:*','COUNT',200]);
    for(const k of keys)if(/^screen:trial:v4:[a-f0-9]{40}$/.test(k))seen.add(k);
    cursor=String(next);
    if(cursor==='0')return {count:seen.size,partial:false};
  }
  return {count:seen.size,partial:true};
}
export async function handle(req,store=redis,authenticate=ownerSession){
  try{
    if(req.method==='GET')return reply({notice:await store(['GET',key('notice')])||''},200,'public, max-age=60, s-maxage=300');
    if(req.method!=='POST'||!req.headers.get('content-type')?.startsWith('application/json'))return reply({},405);
    if(Number(req.headers.get('content-length'))>4096)return reply({},413);
    const raw=await req.text();
    if(raw.length>4096)return reply({},413);
    let body;
    try{body=JSON.parse(raw)}catch{return reply({},400)}
    if(body?.action==='activity'){
      if(typeof body.code!=='string'||!/^[A-Z0-9]{6}$/.test(body.code))return reply({},400);
      const ip=(req.headers.get('x-vercel-forwarded-for')||req.headers.get('x-forwarded-for')||'local').split(',')[0];
      const secret=process.env.UPSTASH_REDIS_REST_TOKEN||process.env.KV_REST_API_TOKEN;
      if(!secret)return reply({},503);
      const digest=x=>createHmac('sha256',secret).update('activity:'+day()+':'+x).digest('hex');
      const v=typeof body.version==='string'&&/^\d{4}\.\d{1,2}\.\d{1,2}\.\d{1,4}$/.test(body.version)?body.version:'unknown';
      const ok=await store(['EVAL',report,2,key('rate:'+digest(ip)),key('active:'+day()),digest(body.code),v]);
      return reply({},ok?200:429);
    }
    const token=/^Bearer (\S+)$/.exec(req.headers.get('authorization')||'')?.[1];
    if(!await authenticate(token))return reply({error:'請以平台管理者 Google 帳號登入'},401);
    switch(body?.action){
      case 'read':return reply(await overview(store));
      case 'trials':return reply(await countTrials(store));
      case 'notice':
        if(typeof body.text!=='string'||body.text.length>100||/[<>\x00-\x1f]/.test(body.text))return reply({},400);
        await store(['SET',key('notice'),body.text.trim()]);break;
      case 'daily':
        if(!Number.isInteger(body.limit)||body.limit<0||body.limit>1000)return reply({},400);
        await store(['SET',key('daily'),String(body.limit)]);break;
      case 'directory':
        if(!Number.isSafeInteger(body.count)||body.count<0||body.count>1000000)return reply({},400);
        await store(['SET',key('directory'),JSON.stringify({count:body.count,time:Date.now()})]);break;
      default:return reply({},400);
    }
    return reply({saved:true});
  }catch{return reply({error:'平台儲存服務暫時無法連線，請重新整理確認狀態'},503)}
}
export default {fetch:req=>handle(req)};

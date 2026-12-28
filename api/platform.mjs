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
if redis.call('HEXISTS',KEYS[3],ARGV[3])==1 then
  redis.call('HSET',KEYS[3],ARGV[3],ARGV[4])
  if ARGV[2]~='unknown' then redis.call('HSET',KEYS[4],ARGV[3],ARGV[2]) end
end
return 1`;
const validCode=c=>typeof c==='string'&&/^[A-Z0-9]{6}$/.test(c);
const validVersion=v=>typeof v==='string'&&/^\d{4}\.\d{1,2}\.\d{1,2}\.\d{1,4}$/.test(v);
const secretKey=()=>process.env.UPSTASH_REDIS_REST_TOKEN||process.env.KV_REST_API_TOKEN;
const activityId=(code,d)=>createHmac('sha256',secretKey()).update('activity:'+d+':'+code).digest('hex');
const classKey=code=>createHmac('sha256',secretKey()).update('registered:'+code).digest('hex');
const summary=`
local out={}
for i=1,7 do out[i]=redis.call('HGETALL',KEYS[i]) end
for i,id in ipairs(ARGV) do redis.call('HSETNX',KEYS[8],id,'0') end
return {out,redis.call('HGETALL',KEYS[8]),redis.call('HGETALL',KEYS[9]),redis.call('SMEMBERS',KEYS[10])}`;
const directoryURL='https://script.google.com/macros/s/AKfycbx797RPiy0twAYZ4msbWMb0THXASuNFf8rgt9pfDKwS47yDKG8QRcBcaSu_VW0T-oo/exec';
async function postGAS(url,body,send=fetch){
  const signal=AbortSignal.timeout(8500);
  let res=await send(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),redirect:'manual',signal});
  if([302,303].includes(res.status)){
    const target=new URL(res.headers.get('location'));
    if(target.origin!=='https://script.googleusercontent.com'||target.pathname!=='/macros/echo'||target.username||target.password)throw Error('Redirect');
    res=await send(target.href,{redirect:'error',signal});
  }
  if(!res.ok)throw Error('Directory response');
  return res.json();
}
export async function fetchCount(secret,send=fetch){
  if(!secret)throw Error('Directory unavailable');
  const value=await postGAS(directoryURL,{action:'directoryList',key:secret},send);
  if(value.success!==true||!Number.isSafeInteger(value.count)||value.count<0||
    !Number.isSafeInteger(value.time)||Math.abs(Date.now()-value.time)>120000||
    !Array.isArray(value.classes)||value.classes.length!==value.count)throw Error('Invalid directory');
  const set=new Set();
  const classes=value.classes.map(({code,registered,lookup})=>{
    if(!validCode(code)||set.has(code))throw Error('Invalid code');
    set.add(code);
    return {code,registered:Number.isSafeInteger(registered)?registered:null,lookup:Number.isSafeInteger(lookup)?lookup:null};
  });
  return {time:value.time,count:classes.length,classes};
}
export async function checkVersion(code,send=fetch){
  const secret=process.env.DIRECTORY_COUNT_KEY;
  if(!secret||!validCode(code))throw Error('Invalid request');
  const entry=await postGAS(directoryURL,{action:'directoryVersion',key:secret,code},send);
  if(!entry.success||typeof entry.url!=='string'||!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]{20,180}\/exec$/.test(entry.url))throw Error('Invalid deployment');
  const r=await postGAS(entry.url,{action:'classVersion'},send);
  if(!validVersion(r.version))throw Error('Unsupported version');
  return r.version;
}
const pairs=flat=>{
  const map=new Map();
  for(let i=0;i<flat.length;i+=2)map.set(flat[i],flat[i+1]);
  return map;
};
export function classify(data,days,[activity,latest,versions,flags]){
  const active=activity.map(pairs),last=pairs(latest),build=pairs(versions),tests=new Set(flags);
  const buckets={latest:0,older:0,unknown:0},trend=days.map(day=>({day,count:0}));
  let count=0;
  const classes=data.classes.map(row=>{
    const id=classKey(row.code),test=tests.has(id);
    let version=build.get(id);
    if(!test)count++;
    for(const [i,d] of days.entries()){
      const v=active[i].get(activityId(row.code,d));
      if(!v)continue;
      if(!version&&validVersion(v))version=v;
      if(!test){
        trend[i].count++;
        if(!i)buckets[version===release?'latest':validVersion(version)?'older':'unknown']++;
      }
    }
    return {...row,test,lastUsed:Number(last.get(id))||null,version:validVersion(version)?version:null};
  });
  return {directory:{time:data.time,count,classes},days:trend,buckets};
}
async function classStats(store,load){
  let data;
  try{data=await load()}catch{
    const old=await store(['GET',key('formal:summary')]);
    return old?{...JSON.parse(old),stale:true}:{directory:null,days:[],buckets:{},stale:true};
  }
  const days=Array.from({length:7},(_,i)=>day(i));
  const raw=await store(['EVAL',summary,10,...days.map(d=>key('active:'+d)),key('last'),key('versions'),key('tests'),...data.classes.map(r=>classKey(r.code))]);
  const result=classify(data,days,raw);
  // On an outage retain only totals, never cache clear-text class codes.
  try{await store(['SET',key('formal:summary'),JSON.stringify({...result,directory:{count:result.directory.count,time:data.time,stale:true}})])}catch{}
  return result;
}
async function overview(store,load){
  const now=Date.now();
  const [stats,[notice,daily,used,minute]]=await Promise.all([classStats(store,load),
    store(['MGET',key('notice'),key('daily'),'gemini-handwriting:global:day:'+Math.floor(now/86400000),'gemini-handwriting:global:minute:'+Math.floor(now/60000)])]);
  return {now,release,...stats,notice:notice||'',daily:daily===null?100:Number(daily),used:Number(used||0),minute:Number(minute||0)};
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
export async function handle(req,store=redis,authenticate=ownerSession,load=()=>fetchCount(process.env.DIRECTORY_COUNT_KEY)){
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
      const ok=await store(['EVAL',report,4,key('rate:'+digest(ip)),key('active:'+day()),key('last'),key('versions'),digest(body.code),v,classKey(body.code),Date.now()]);
      return reply({},ok?200:429);
    }
    const token=/^Bearer (\S+)$/.exec(req.headers.get('authorization')||'')?.[1];
    if(!await authenticate(token))return reply({error:'請以平台管理者 Google 帳號登入'},401);
    switch(body?.action){
      case 'read':return reply(await overview(store,load));
      case 'syncDirectory':return reply(await classStats(store,load));
      case 'markTest':{
        if(!validCode(body.code)||typeof body.test!=='boolean')return reply({},400);
        const data=await load();
        if(!data.classes.some(r=>r.code===body.code))return reply({error:'找不到登記班級'},404);
        await store([body.test?'SADD':'SREM',key('tests'),classKey(body.code)]);
        return reply(await classStats(store,async()=>data));
      }
      case 'checkVersion':{
        if(!validCode(body.code))return reply({},400);
        try{
          const version=await checkVersion(body.code);
          await store(['HSET',key('versions'),classKey(body.code),version]);
          return reply({version});
        }catch{return reply({error:'無法取得版本，請確認班級部署仍有效且支援版本查詢。'},502)}
      }
      case 'trials':return reply(await countTrials(store));
      case 'notice':
        if(typeof body.text!=='string'||body.text.length>100||/[<>\x00-\x1f]/.test(body.text))return reply({},400);
        await store(['SET',key('notice'),body.text.trim()]);break;
      case 'daily':
        if(!Number.isInteger(body.limit)||body.limit<0||body.limit>1000)return reply({},400);
        await store(['SET',key('daily'),String(body.limit)]);break;
      default:return reply({},400);
    }
    return reply({saved:true});
  }catch{return reply({error:'平台儲存服務暫時無法連線，請重新整理確認狀態'},503)}
}
export default {fetch:req=>handle(req)};

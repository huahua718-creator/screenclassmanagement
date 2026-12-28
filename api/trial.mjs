import {createHash,randomBytes} from 'node:crypto';
import {createTrial,applyTrial,taipei} from '../trial-core.mjs';

const keyFor=id=>'screen:trial:v4:'+id;
const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}});
async function redis(command){
  const env=process.env;
  const url=env.UPSTASH_REDIS_REST_URL||env.KV_REST_API_URL;
  const token=env.UPSTASH_REDIS_REST_TOKEN||env.KV_REST_API_TOKEN;
  if(!url||!token)throw Error('storage');
  const res=await fetch(url,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
    body:JSON.stringify(command),signal:AbortSignal.timeout(6000)});
  if(!res.ok)throw Error('storage');
  const data=await res.json();
  if(data.error)throw Error('storage');
  return data.result;
}
const count="local n=redis.call('INCR',KEYS[1]); if n==1 then redis.call('EXPIRE',KEYS[1],ARGV[1]) end; return n";
// Compare revisions before publishing a whole workbook. No write can renew an expired trial.
const commit=`
local prev=redis.call('GET',KEYS[1])
if not prev or prev~=ARGV[1] then return 0 end
redis.call('SET',KEYS[1],ARGV[2],'XX','KEEPTTL')
return 1`;
const expired=()=>json({error:'試用班已到期或連結無效，請重新開始試用。'},410);
const limited=()=>json({error:'試用操作過於頻繁，請稍後重試。'},429);
export async function handle(req,store=redis){
  if(req.method!=='POST'||!req.headers.get('content-type')?.startsWith('application/json'))return json({},405);
  if(+req.headers.get('content-length')>32768)return json({},413);
  const text=await req.text();
  if(text.length>32768)return json({},413);
  let input;
  try{input=JSON.parse(text)}catch{return json({},400)}
  if(typeof input?.action!=='string')return json({},400);
  const {action,trialId}=input;
  const ip=req.headers.get('x-vercel-forwarded-for')||req.headers.get('x-forwarded-for')||'local';
  const client=createHash('sha256').update(ip.split(',')[0]).digest('hex').slice(0,24);
  const quota=(scope,sec)=>store(['EVAL',count,1,'screen:trial:limit:'+scope+':'+client,sec]);
  if(action==='create'){
    if(await quota('create',3600)>8)return limited();
    const id=randomBytes(20).toString('hex');
    let trial;
    try{trial=createTrial(input.name)}catch{return json({error:'請輸入 1 至 24 字的試用班名稱'},400)}
    const {state,passwords}=trial;
    if(!await store(['SET',keyFor(id),JSON.stringify(state),'EX',604800,'NX']))throw Error('storage');
    return json({id,passwords,expires:state.expires});
  }
  if(typeof trialId!=='string'||!/^[a-f0-9]{40}$/.test(trialId))return expired();
  const key=keyFor(trialId);
  const before=await store(['GET',key]);
  if(!before)return expired();
  const state=JSON.parse(before);
  if(state.expires<=Date.now())return expired();
  const info=()=>({expires:state.expires,rev:state.rev,day:taipei().slice(0,10),name:state.sheets.Students[0][0]});
  if(action==='status')return json(info());
  if('pass' in input||'pwd' in input||['campusDesk','trialNotice','submitMissingText','changeClassPlanner','changeRoutine'].includes(action)){
    if(await quota('ops:'+trialId,60)>90)return limited();
  }
  let data;
  try{data=applyTrial(state,input)}
  catch(e){return json({error:e.name==='Error'?e.message:'請確認試用操作內容'},400)}
  if(JSON.stringify(state)!==before){
    state.rev++;
    const next=JSON.stringify(state);
    if(Buffer.byteLength(next)>400000)return json({error:'試用空間已滿，請建立正式班級。'},413);
    if(!await store(['EVAL',commit,1,key,before,next]))return json({error:'另一台裝置剛完成同步，請更新後再試。'},409);
  }
  return json({...info(),data});
}
export default {async fetch(req){
  try{return await handle(req)}catch{return json({error:'試用班同步暫時無法使用，請稍後重試。'},503)}
}};

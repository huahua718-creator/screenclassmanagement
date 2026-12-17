function planDate_(date, delta) {
  return new Date(Date.parse(date + 'T00:00:00Z') + delta * 86400000).toISOString().slice(0,10);
}
function planDay_(date) {
  return (new Date(date + 'T00:00:00Z').getUTCDay()+6)%7;
}

function planWeek_(base, events, monday) {
  const grid = base.slice();
  for (const [time, week, kind, a, b] of events) {
    if (kind !== '調課' || week !== monday) continue;
    const i = Number(a), j = Number(b);
    if ([i,j].every(n=>Number.isInteger(n) && n>=0 && n<40)) {
      [grid[i],grid[j]] = [grid[j],grid[i]];
    }
  }
  return grid;
}

// 依序從隊首取人。順延者移至明日隊首，遞補者輪到隊尾，指定代班不動原隊列。
function planDuties_(people, count, start, today, events, off=planCalendar_([])) {
  const days = [];
  if (!people.length) return days;
  if (new Set(people).size !== people.length || people.length>100 ||
      !Number.isInteger(count) || count<1 || count>people.length ||
      !/^\d{4}-\d{2}-\d{2}$/.test(start) || planDate_(start,0)!==start ||
      start < planDate_(today,-3650)) throw Error('請檢查輪值順序、起始日與每日人數');
  const changes = new Map();
  for (const [,date,kind,who,to] of events) {
    if (!['順延','代班'].includes(kind)) continue;
    if (!changes.has(date)) changes.set(date,[]);
    changes.get(date).push({kind,who,to});
  }
  let queue = people.slice();
  for (let date=start;date<=planDate_(today,13);date=planDate_(date,1)) {
    if (planDay_(date)>=5 || off.has(date)) continue;
    const assigned = queue.splice(0,count);
    const original = assigned.slice(), absent = [], deferred = [];
    for (const {kind,who,to} of changes.get(date)||[]) {
      const index = assigned.indexOf(who);
      if (index<0 || !people.includes(to) || assigned.includes(to) || absent.includes(to)) continue;
      absent.push(who);
      assigned[index]=to;
      if (kind==='順延') {
        deferred.push(who);
        queue = queue.filter(x=>x!==to);
      }
    }
    queue = [...new Set([...deferred,...queue,...original,...assigned])];
    if (date>=today) days.push({date,assigned,original,absent,
      available:queue.filter(x=>!assigned.includes(x)&&!absent.includes(x))});
  }
  return days;
}

// 人事行政總處辦公日曆，週末另行排除。來源 https://data.gov.tw/dataset/14718
const PLAN_HOLIDAYS_ = {
  2025:'0101 0127 0128 0129 0130 0131 0228 0403 0404 0530 0929 1006 1010 1024 1225',
  2026:'0101 0216 0217 0218 0219 0220 0227 0403 0406 0501 0619 0925 0928 1009 1026 1225',
  2027:'0101 0204 0205 0208 0209 0210 0301 0405 0406 0430 0609 0915 0928 1011 1025 1224 1231'
};
function planCalendar_(ranges) {
  const off = new Set();
  for (const year of Object.keys(PLAN_HOLIDAYS_)) {
    for (const md of PLAN_HOLIDAYS_[year].split(' ')) off.add(year+'-'+md.slice(0,2)+'-'+md.slice(2));
  }
  const valid = date=>/^\d{4}-\d{2}-\d{2}$/.test(date) && planDate_(date,0)===date;
  for (let [from,to] of ranges) {
    if (!from&&!to) continue;
    to=to||from;
    if (!valid(from)||!valid(to)||from>to||planDate_(from,366)<to) throw Error('免輪值日期有誤，請檢查起訖日期，每列最多一年');
    for(let d=from;d<=to;d=planDate_(d,1)) off.add(d);
  }
  return off;
}


export {planWeek_,planDuties_,planCalendar_};

// Only slot permutations and anonymous rotation positions cross this boundary.
// No spreadsheet ID, names, class codes, subjects or credentials.
const range = n => Array.from({length:n},(_,i)=>i);
const integer = (x,n)=>Number.isInteger(x) && x>=0 && x<n;
function validate(condition){ if(!condition) throw Error('Invalid planner input'); }
function validDate(d){
  return typeof d==='string' && /^\d{4}-\d{2}-\d{2}$/.test(d) &&
    Number.isFinite(Date.parse(d)) && planDate_(d,0)===d;
}

export function projectPlan({protocol,today,swaps,rotation}) {
  validate(protocol===1 && validDate(today) && Array.isArray(swaps) && swaps.length<=10000);
  const monday=planDate_(today,-planDay_(today));
  const events=swaps.map(pair=>{
    validate(Array.isArray(pair) && pair.length===2 && pair.every(x=>integer(x,40)));
    return [null,monday,'調課',...pair];
  });
  const order=planWeek_(range(40),events,monday);
  const empty={protocol,order,days:[],skipped:[],warning:true};
  if(!rotation) return empty;
  const {size,count,start,ranges,changes}=rotation;
  validate(integer(size,101) && Array.isArray(changes) && changes.length<=10000 &&
    Array.isArray(ranges) && ranges.length<=1000);
  if(!validDate(start) || !ranges.every(r=>Array.isArray(r) && r.length===2 && r.every(d=>!d || validDate(d)))) return empty;
  const history=changes.map(row=>{
    validate(Array.isArray(row) && row.length===4);
    const [date,defer,a,b]=row;
    validate(validDate(date) && typeof defer==='boolean' && integer(a,size) && integer(b,size));
    return [null,date,defer?'順延':'代班',a,b];
  });
  try {
    const off=planCalendar_(ranges);
    const skipped=range(14).map(i=>planDate_(today,i)).filter(d=>planDay_(d)<5 && off.has(d));
    const days=planDuties_(range(size),count,start,today,history,off);
    return {protocol,order,days,skipped,warning:false};
  } catch { return empty; }
}

export default {
  async fetch(request){
    const reply=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
    if(request.method!=='POST') return reply({error:'post_required'},405);
    try{
      if(Number(request.headers.get('content-length'))>524288) return reply({},413);
      const body=await request.text();
      if(body.length>524288) return reply({},413);
      return reply(projectPlan(JSON.parse(body)));
    }catch { return reply({error:'invalid_plan'},400); }
  }
};

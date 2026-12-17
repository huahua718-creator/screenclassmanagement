// Public views consume only selected fields. No mutation is ever retried.
export function createBoards(send) {
  let legacy=false;
  async function read(view,query={}){
    if(legacy) return null;
    const res=await send('readBoard',{protocol:1,view,...query});
    if(res?.protocol===1 && Array.isArray(res.rows)) return res.rows;
    if(res?.success===false && !/unknown|未支援|不支援|未知/i.test(res.error||'')) throw Error(res.error||'看板讀取失敗');
    legacy=true;
    return null;
  }
  function period(rows,from,to){
    return rows.filter(r=>r.date>=from && r.date<=to)
      .sort((a,b)=>a.date.localeCompare(b.date))
      .map(r=>{
        const date=new Date(r.date+'T00:00:00Z');
        return {...r,dateLabel:(date.getUTCMonth()+1)+'/'+date.getUTCDate()+' ('+'日一二三四五六'[date.getUTCDay()]+')'};
      });
  }
  async function weeks(dates){
    const {tomorrowStr:a,thisSaturdayStr:b,nextSundayStr:c,nextSaturdayStr:d}=dates;
    const rows=await read('reminders',{from:a,to:d});
    if(rows===null) return Promise.all([
      send('getThisWeekReminders',{tomorrowStr:a,saturdayStr:b}),
      send('getNextWeekReminders',{startDateStr:c,endDateStr:d})
    ]);
    return [period(rows,a,b),period(rows,c,d)];
  }
  async function query(action,payload){
    if(action==='getUnsettledMissingItems'){
      const rows=await read('missing');
      if(rows===null) return send(action,payload);
      const items=Object.create(null);
      for(const [seat,item] of rows) {
        const list=items[item]??=[];
        if(!list.includes(seat)) list.push(seat);
      }
      return items;
    }
    const {todayStr}=payload;
    if(!/^\d{4}-\d{2}-\d{2}$/.test(todayStr)) return send(action,payload);
    const recent=action==='getRecentAssignments';
    const offset=n=>new Date(Date.parse(todayStr)+86400000*n).toISOString().slice(0,10);
    const rows=await read('reminders',{today:!recent,from:offset(recent?-3:0),to:offset(recent?3:0)});
    if(rows===null) return send(action,payload);
    return recent?[...new Set(rows.map(r=>'['+r.type+'] '+r.range))]:rows;
  }
  return {weeks,query};
}

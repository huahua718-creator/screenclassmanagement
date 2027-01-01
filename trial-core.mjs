import {readFileSync} from 'node:fs';
import {Script} from 'node:vm';
import {createHash,randomBytes,randomUUID} from 'node:crypto';
import {projectPlan} from './api/class-plan.mjs';

// Only repository source is compiled. Requests and saved rows are always data.
// Each request gets a fresh context and a private copy of the trial's workbook.
const engine=new Script(readFileSync(new URL('./Code.gs',import.meta.url),'utf8')+'\n'+
  readFileSync(new URL('./sample-class.js',import.meta.url),'utf8')+`
  getClassSpreadsheet=()=>book;
  projectPlanner_=projectPlan;
  validateStudentLogin=studentLogin;
  if(typeof loginInBook_==='function')loginInBook_=(_,seatNo,pwd)=>studentLogin({seatNo,pwd});
  markSingleStudentCompleted=clearMissing;
  function formatDate(d){return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}
  Object.assign(globalThis,{sampleNames,sampleLooks,sampleMissing,sampleTasks});
`,{filename:'trial-rules.gs'});

function range(rows,row,col,height=1,width=1){
  if(typeof row==='string'){
    const [,a,b,c,d]=/^([A-Z])(\d*)(?::([A-Z])(\d*))?$/.exec(row);
    col=a.charCodeAt(0)-64;row=Number(b)||1;
    height=d?Number(d)-row+1:1;
    width=c?c.charCodeAt(0)-63-col:1;
  }
  if(row<1||col<1||row+height>3001||col+width>60)throw Error('已達試用班資料上限');
  const values=()=>Array.from({length:height},(_,i)=>Array.from({length:width},(_,j)=>rows[row+i-1]?.[col+j-1]??''));
  const display=()=>values().map(r=>r.map(x=>typeof x==='boolean'?String(x).toUpperCase():String(x)));
  return {
    getValues:values,getDisplayValues:display,getDisplayValue:()=>display()[0][0],getValue:()=>values()[0][0],
    getFormulas:()=>values().map(r=>r.map(()=>'')),
    setValue(value){return this.setValues([[value]])},
    setValues(grid){
      if(grid.length!==height||grid.some(r=>r.length!==width))throw Error('試用班資料欄數不符');
      grid.forEach((r,i)=>{
        while(rows.length<row+i)rows.push([]);
        r.forEach((v,j)=>rows[row+i-1][col+j-1]=v);
      });
      return this;
    },
    createTextFinder(text){
      return {matchEntireCell(){return this},findAll:()=>display().flatMap((r,i)=>r[0]===text?[{getRow:()=>row+i}]:[])};
    },
    setBackground(){return this},setFontColor(){return this},setFontWeight(){return this},
    insertCheckboxes(){return this},setNumberFormat(){return this},setNote(){return this}
  };
}
function workbook(sheets){
  return {
    getSpreadsheetTimeZone:()=> 'Asia/Taipei',
    insertSheet(name){sheets[name]=[];return this.getSheetByName(name)},
    getSheetByName(name){
      if(!Object.hasOwn(sheets,name))return null;
      const rows=sheets[name];
      return {getParent:()=>this,getRange:(...args)=>range(rows,...args),getLastRow:()=>rows.length,
        getMaxRows:()=>1000,setFrozenRows(){},setColumnWidths(){},setColumnWidth(){}};
    }
  };
}
export function taipei(date=new Date()){
  return new Date(+date+8*3600000).toISOString().slice(0,19).replace('T',' ');
}
function rules(state){
  const {sheets:s}=state;
  const ctx={
    book:workbook(s),projectPlan,
    LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})}, // Redis compare-and-set at commit
    SpreadsheetApp:{flush(){}},
    CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})}, // API limits attempts per IP and trial
    Utilities:{formatDate:(d,tz,fmt)=>taipei(d).slice(0,fmt.length),getUuid:randomUUID,
      DigestAlgorithm:{SHA_256:'SHA-256'},computeDigest:(_,v)=>createHash('sha256').update(v).digest(),base64EncodeWebSafe:b=>b.toString('base64url')},
    studentLogin:({seatNo,pwd})=>{
      const row=s.Students.slice(2).find(r=>r[0]===ctx.campusSeat_(seatNo));
      if(!row?.[1]||String(pwd)!==String(row[2]??'1234'))return {success:false};
      return {success:true,studentNo:row[0],studentName:row[1]};
    },
    clearMissing:(no,title)=>{
      for(const r of s.Missing_Items.slice(1))if(r[2]===ctx.campusSeat_(no)&&r[3]===title&&r[4]==='未繳'){
        r[4]='已補交';r[5]=taipei();
      }
      return {success:true};
    }
  };
  engine.runInNewContext(ctx,{codeGeneration:{strings:false,wasm:false}});
  return ctx;
}
const pin=()=>randomBytes(6).toString('hex');
export function createTrial(name){
  if(typeof name!=='string'||!name.trim()||name.length>24||/[<>\x00-\x1f]/.test(name))throw Error('請輸入 1 至 24 字的試用班名稱');
  const state={expires:Date.now()+604800000,sheets:{},rev:1};
  const r=rules(state),s=state.sheets,today=taipei().slice(0,10),prior=r.planDate_(today,-2);
  const seats=r.sampleNames.map((_,i)=>String(i+1).padStart(2,'0'));
  s.Students=[[name.trim()],['座號','範例姓名'],...seats.map((no,i)=>[no,r.sampleNames[i]])];
  s.All_Records=[['編號','建立','類別','內容','日期','來源']];
  s.Missing_Items=[['編號','日期','座號','項目','狀態','更新','來源']];
  r.classPlanner_({action:'getClassPlanner'},r.book);
  const passwords={teacher:pin(),leader:pin(),study:pin()};
  s['班務權限'][1][1]=passwords.teacher;
  s['幹部名冊'].push(
    ['班長','A01',passwords.leader,true,true,true,true,true,false,false,'','', '是','02'],
    ['學藝股長','A02',passwords.study,true,false,false,false,false,true,true,'','','否','03']);
  s['校園角色'].push(...seats.map((no,i)=>[no,...r.sampleLooks[i],today]));
  s['班級課表'].slice(1).forEach((row,i)=>{
    for(let j=0;j<5;j++)row[j+1]='國文 英文 數學 自然 社會 體育 音樂 美術'.split(' ')[(i+j*3)%8];
  });
  s['校園建設'].slice(1).forEach(row=>row[2]=prior);
  s['班務日結'].push([prior,30,30,3,3]);
  const built=[...r.cityDefaults_().map(([n],i)=>i<6?n:n+'・學院'),...r.civicDefaults_().map(([n])=>n+'・1')];
  s['建設票箱'].push(...built.map((n,i)=>['示範建設'+i,'[]','','0','0','0','已落成',n,'0',prior,prior,'[]']));
  const due=r.planDate_(today,6);
  const tasks=['清點舊書','製作分類標籤','書架佈置'].map((name,i)=>({name,owner:['01','05','06'][i],due,done:i<2}));
  s['自治專案'].push([randomUUID(),'第一學期',today,'交換書架計畫','01',due,JSON.stringify({
    lead:'01',due,source:'',proposal:'',members:['01','05','06'],tasks}),taipei()]);
  // A finished session leaves the chair free to create a new meeting immediately.
  s['班級議會'].push([randomUUID(),'第一學期',today,'午休閱讀角改造','02','03',JSON.stringify({
    chair:'02',writer:'03',step:0,agenda:['增設交換書架'],queue:[],notes:[{time:'12:30',topic:'增設交換書架',text:'通過書架提案，由圖書組負責。'}],closed:taipei()}),taipei()]);
  const day=new Date(today+'T12:00:00');
  for(const action of ['getTodayTasks','getThisWeekReminders','getNextWeekReminders']){
    for(const item of r.demoBoards(action,day))s.All_Records.push([randomUUID(),today,item.type,item.range,item.date||today,action]);
  }
  for(const [title,ids] of Object.entries(r.sampleMissing)){
    s['作業清單'].push([today,title,'',false,title.slice(0,2),'']);
    for(const no of seats)s['作業收取紀錄'].push([taipei(),today,title,no,'',ids.includes(no)?'未交':'已交','示範']);
    r.syncWorkBoard_(r.book.getSheetByName('Missing_Items'),{date:today,title},new Map(ids.map(no=>[no,'未交'])),taipei());
  }
  return {state,passwords};
}

const plannerActions=new Set(['studentCenter','getClassPlanner','changeClassPlanner','changeRoutine','campusDesk','homeworkList','homeworkCreate','homeworkSave','markSingleStudentCompleted']);
export function applyTrial(state,input){
  if(state.expires<=Date.now())throw Error('試用到期');
  const s=state.sheets, r=rules(state),today=taipei().slice(0,10);
  const {action}=input;
  if(plannerActions.has(action)){
    if(action==='markSingleStudentCompleted'&&String(input.itemTitle).startsWith('【收件】'))throw Error('請由作業收取確認補交');
    const result=r.classPlanner_(input);
    if(action==='studentCenter'&&input.cmd==='move'&&state.order)
      state.order=state.order.map(n=>n===r.dataSeat_(input.id)?r.dataSeat_(input.to):n);
    return result;
  }
  const missing=s.Missing_Items.slice(1).filter(row=>row[4]==='未繳');
  const records=s.All_Records.slice(1).map(([,created,type,range,date,source])=>({created,type,range,date,source}));
  const portrait=r.rosterLooks_(r.book);
  const roster=s.Students.slice(2).filter(row=>row[0]&&row[1]).map(([id,name])=>({id,name,look:portrait(id)}));
  switch(action){
    case 'getClassTitle':return s.Students[0][0];
    case 'getStudentData':return {success:true,className:s.Students[0][0],students:roster};
    case 'classPresence':return {success:true,absent:r.presence_(s['出缺席紀錄'].slice(1),today).absent};
    case 'validateStudentLogin':return r.studentLogin(input);
    case 'getStudentMissingItems':return missing.filter(row=>row[2]===r.campusSeat_(input.studentNo)).map(row=>({item:row[3],date:row[1]}));
    case 'getUnsettledMissingItems':{
      const grouped=Object.create(null);
      for(const row of missing)(grouped[row[3]]??=[]).push(row[2]);
      return grouped;
    }
    case 'getTodayTasks':return records.filter(x=>x.date===today&&!(x.created===today&&x.source==='getThisWeekReminders'));
    case 'getThisWeekReminders':return records.filter(x=>x.date<=input.saturdayStr&&(x.date>=input.tomorrowStr||x.date===today&&x.source==='getThisWeekReminders'));
    case 'getNextWeekReminders':return records.filter(x=>x.date>=input.startDateStr&&x.date<=input.endDateStr);
    case 'getRecentAssignments':return [...new Set(records.filter(x=>x.type!=='考試').map(x=>x.range))];
    case 'submitMissingText':{
      const title=r.workTitle_(input.targetItem);
      if(title.startsWith('【收件】'))throw Error('請用作業收取登記');
      const ids=[...new Set(input.studentNos.map(r.dataSeat_))];
      if(!ids.length||ids.some(id=>!roster.some(x=>x.id===id)))throw Error('請確認試用班座號');
      const add=ids.filter(id=>!missing.some(row=>row[2]===id&&row[3]===title));
      for(const no of add)s.Missing_Items.push([randomUUID(),today,no,title,'未繳','','手動']);
      return {success:true,count:add.length};
    }
    case 'importRecognition':{
      let count=0;
      for(const item of input.items){
        const type=['作業','考試','提醒事項'].includes(item.type)?item.type:'提醒事項';
        s.All_Records.push([randomUUID(),today,type,r.mediaText_(item.range),r.workDate_(item.date),'辨識']);
      }
      for(const [targetItem,studentNos] of Object.entries(input.missing)){
        if(studentNos.length)count+=applyTrial(state,{action:'submitMissingText',targetItem,studentNos}).count;
      }
      return {success:true,regularAdded:input.items.length,missingAdded:count,count,added:input.items.length};
    }
    case 'trialSeats':case 'swapSeats':{
      const order=roster.map(x=>x.id).sort((a,b)=>(state.order?.indexOf(a)??0)-(state.order?.indexOf(b)??0));
      if(action==='swapSeats'){
        if(r.plannerAuthorize_(r.book.getSheetByName('班務權限'),{action:'trialAdmin',pass:input.pass})!=='教師')throw Error('僅限教師');
        const {from,to}=input;
        if(![from,to].every(i=>Number.isInteger(i)&&order[i])||JSON.stringify(input.order)!==JSON.stringify(order))throw Error('座位已變動，請重開座位表');
        [order[from],order[to]]=[order[to],order[from]];
        state.order=order;
      }
      return order.map(no=>({no,name:roster.find(x=>x.id===no).name,look:portrait(no)}));
    }
    case 'trialNotice':{
      if(r.plannerAuthorize_(r.book.getSheetByName('班務權限'),{action:'trialAdmin',pass:input.pass})!=='教師')throw Error('僅限教師');
      const title=r.workTitle_(input.title),date=r.workDate_(input.date);
      if(!['作業','考試','提醒事項'].includes(input.type))throw Error('請選擇類型');
      s.All_Records.push([randomUUID(),today,input.type,title,date,'教師']);
      return {success:true};
    }
    default:throw Error('不支援此試用操作');
  }
}

// Student center — only the authenticated teacher's open dialog can issue writes.
const StudentCenter=(()=>{
  const parts=[
    ['髮型','短髮','馬尾','長髮','齊瀏海'],['髮色','黑','栗棕','琥珀','靛藍','莓紫','銀灰'],
    ['膚色','淺杏','暖杏','小麥','深棕'],['服裝','白襯衫','海軍藍','湖水綠','珊瑚紅','蜂蜜黃','薰衣草'],
    ['配件','無','眼鏡','棒球帽','耳機','髮夾']
  ];
  const headers=['座號','姓名',...parts.map(p=>p[0])];
  const normalize=s=>String(s??'').normalize('NFKC').trim();
  function parseText(text){
    const sep=text.includes('\t')?'\t':',';
    return text.replace(/^\uFEFF/,'').split(/\r\n?|\n/).map(line=>{
      if(!line.includes('"')&&!line.includes(sep))return line.trim().split(/\s+/);
      const cells=[''];let quoted=false;
      for(let i=0;i<line.length;i++){
        const ch=line[i];
        if(ch==='"'){
          if(quoted&&line[i+1]==='"'){cells[cells.length-1]+='"';i++}
          else quoted=!quoted;
        }else if(!quoted&&ch===sep)cells.push('');
        else cells[cells.length-1]+=ch;
      }
      if(quoted)throw Error('引號不成對，請檢查 CSV');
      return cells;
    });
  }
  function parseRows(grid){
    const rows=grid.filter(row=>row.some(x=>normalize(x)));
    if(!rows.length)throw Error('沒有學生資料');
    const titles=rows[0].map(x=>normalize(x).replace(/^學生(座號|姓名)$/,'$1'));
    const titled=titles.includes('姓名')||titles.includes('座號');
    const order=headers.map((h,i)=>titled?titles.indexOf(h):i);
    if(order[0]<0||order[1]<0)throw Error('首列需要「座號」與「姓名」兩個欄名');
    if(titled)rows.shift();
    if(!rows.length||rows.length>99)throw Error('請提供 1 至 99 位學生');
    const seen=new Set();
    return rows.map((row,i)=>{
      const [no,name,...values]=order.map(j=>normalize(row[j]));
      const line='第 '+(i+(titled?2:1))+' 列';
      if(!/^\d{1,3}$/.test(no)||+no<1||+no>99)throw Error(line+'座號需在 01 至 99 之間');
      const id=String(+no).padStart(2,'0');
      if(seen.has(id))throw Error(line+'座號重複：'+id);
      if(!name||name.length>30||/^[=+@'-]|[<>\x00-\x1f]/.test(name))throw Error(line+'姓名空白、過長或含特殊符號');
      seen.add(id);
      const student={id,name};
      if(values.some(Boolean)){
        student.look=values.map((v,j)=>{
          const n=/^\d+$/.test(v)?Number(v):parts[j].indexOf(v)-1;
          if(n<0||n>=parts[j].length-1)throw Error(line+'請確認「'+parts[j][0]+'」，五項造型請全部填寫或全部留白');
          return n;
        });
      }
      return student;
    });
  }
  async function workbook(buffer){
    // Browser-only XLSX reader. Extract the first worksheet, never evaluate formulas.
    if(!window.fflate)await new Promise((resolve,reject)=>{
      const script=document.createElement('script');
      script.src='roster-zip.js';script.onload=resolve;script.onerror=()=>reject(Error('無法載入 Excel 讀取工具'));
      document.head.append(script);
    });
    let total=0;
    const zip=fflate.unzipSync(new Uint8Array(buffer),{filter:f=>{
      if(!/^xl\/(sharedStrings|worksheets\/sheet\d+|workbook|_rels\/workbook.xml.rels)\.xml$/.test(f.name)&&f.name!=='xl/_rels/workbook.xml.rels')return false;
      total+=f.originalSize;
      if(total>10000000)throw Error('Excel 解壓後過大，請另存名冊為 CSV');
      return true;
    }});
    const xml=path=>{
      if(!zip[path])throw Error('找不到 Excel 工作表');
      const doc=new DOMParser().parseFromString(fflate.strFromU8(zip[path]),'application/xml');
      if(doc.querySelector('parsererror'))throw Error('Excel 格式錯誤');
      return doc;
    };
    const string=el=>Array.from(el.getElementsByTagName('t'),t=>t.textContent).join('');
    const shared=zip['xl/sharedStrings.xml']?Array.from(xml('xl/sharedStrings.xml').getElementsByTagName('si'),string):[];
    const first=xml('xl/workbook.xml').getElementsByTagName('sheet')[0]?.getAttribute('r:id');
    const rel=Array.from(xml('xl/_rels/workbook.xml.rels').getElementsByTagName('Relationship')).find(r=>r.getAttribute('Id')===first);
    const path=rel?.getAttribute('Target')||'worksheets/sheet1.xml';
    const sheet=xml(path.startsWith('/')?path.slice(1):'xl/'+path);
    return Array.from(sheet.getElementsByTagName('row'),row=>{
      const cols=[];
      for(const c of row.getElementsByTagName('c')){
        const ref=c.getAttribute('r')||'';
        if(!/^[A-Z]\d+$/.test(ref))continue;
        const kind=c.getAttribute('t'),value=c.getElementsByTagName('v')[0]?.textContent||'';
        if(c.getElementsByTagName('f').length)throw Error('含公式，請先複製並貼上純文字');
        cols[ref.charCodeAt(0)-65]=kind==='s'?shared[Number(value)]:kind==='inlineStr'?string(c):value;
      }
      return cols;
    });
  }
  const make=(parent,tag,text='',cls='')=>{
    const n=document.createElement(tag);n.textContent=text;n.className=cls;parent.append(n);return n;
  };
  function button(parent,text,fn,cls=''){
    const n=make(parent,'button',text,cls);
    n.type='button';n.onclick=fn;return n;
  }
  function field(parent,label,value=''){
    const wrap=make(parent,'label',label);
    const input=make(wrap,'input');input.value=value;input.setAttribute('aria-label',label);return input;
  }
  const random=()=>parts.map(p=>Math.floor(Math.random()*(p.length-1)));
  function download(file,type,content){
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([content],{type}));a.download=file;a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),2000);
  }
  function open(body,request){
    const root=make(body,'div','','studentCenter');
    const msg=make(root,'p','正在載入學生名冊…','scMessage');
    msg.role='status';
    const panel=make(root,'div');
    let state,busy=false;
    const error=e=>{msg.textContent=e.message||'讀取失敗';msg.scrollIntoView({block:'nearest'})};
    function reset(){
      panel.replaceChildren();
      msg.textContent='';
      root.closest('dialog').scrollTop=0;
    }
    async function run(cmd,args={}){
      if(busy)return;
      busy=true;panel.inert=true;
      msg.textContent=cmd==='read'?'讀取學生名冊…':'同步中…';
      try{
        const result=await request({cmd,version:state?.version,...args});
        if(!root.isConnected)return;
        if(!result?.success)throw Error(result?.error||'請先由教師端「班級系統更新」升級 Code.gs');
        if(cmd==='export'){
          download('試用班轉正式版.json','application/json',JSON.stringify(result));
          msg.textContent='已匯出名冊、造型與建設進度。到正式班學生管理中心開啟此檔。';
          return;
        }
        state=result;home();
        if(cmd!=='read')msg.textContent='已儲存。'+(args.rows?'共更新 '+args.rows.length+' 位學生。':'');
        if(result.codes?.length)cards(result.codes);
      }catch(e){error(e)}
      finally{busy=false;panel.inert=false}
    }
    function cards(codes){
      const notice=make(panel,'aside','','scCodes');panel.prepend(notice);
      make(notice,'strong',codes.length+' 張新登入卡 · 僅本次顯示');
      make(notice,'p','請在切換頁面或自動登出前列印。請勿投影或分享整班密碼。');
      const grid=make(notice,'div','','scCards');
      for(const x of codes){
        const card=make(grid,'div');
        make(card,'b',x.id+' 號　'+x.name);
        make(card,'p','學生密碼　'+x.pwd);
        make(card,'small',trialMode?'試用班 · 請使用老師的試用連結':'大屏班務 · '+(localStorage.CLASS_CODE||'本班'));
      }
      button(notice,'列印／另存 PDF',()=>{
        const page=window.open('','_blank');
        if(!page){error(Error('請允許列印視窗'));return}
        page.opener=null;
        const doc=page.document;
        make(doc.head,'style','.scCards{display:grid;grid-template-columns:repeat(3,1fr);font:16px sans-serif}.scCards>div{padding:16px;border:1px dashed #456;break-inside:avoid}p{margin:8px 0}');
        doc.body.append(grid.cloneNode(true));
        page.onafterprint=()=>page.close();page.print();
      },'primary');
      button(notice,'收起登入卡',()=>{notice.remove();state.codes=[]});
    }
    function home(){
      reset();
      const active=state.rows.filter(x=>!x.inactive&&x.name);
      const head=make(panel,'div','','scHead');
      make(head,'strong','學生管理中心');
      make(head,'span',active.length+' 人在班');
      make(head,'small',trialMode?'試用班僅供模擬，請勿上傳真實學生資料。':'輸入學生名冊後，學生可自行登入調整造型。');
      const actions=make(panel,'div','','scActions');
      button(actions,'匯入／貼上名冊',importView,'primary');
      button(actions,'＋ 轉入學生',()=>editor());
      button(actions,'全班產生造型',()=>{
        const used=new Set();
        preview(active.map(({id,name,look})=>{
          let next;
          do{next=random()}while(used.has(next.join()));
          used.add(next.join());
          return {id,name,look:next.concat(look.slice(5))};
        }));
      });
      button(actions,'重設全班密碼',()=>{
        if(active.length&&confirm('將更換全班 '+active.length+' 人的登入密碼，舊密碼會立即失效。確定繼續？'))
          run('save',{rows:active.map(({id,name})=>({id,name,reset:true}))});
      });
      if(trialMode)button(actions,'匯出轉正式版',()=>run('export'));
      const search=field(panel,'搜尋座號或姓名');
      const grid=make(panel,'div','','scGrid');
      for(const x of state.rows){
        const item=button(grid,'',()=>editor(x));
        const image=make(item,'img');image.src=SkyPortrait.url(x);image.alt='';
        make(item,'b',x.id+' '+(x.name||'未填姓名'));
        if(x.inactive)make(item,'small','已轉出');
        item.dataset.label=x.id+x.name;
      }
      search.oninput=()=>{for(const b of grid.children)b.hidden=!b.dataset.label.includes(search.value.trim())};
    }
    function editor(old){
      reset();
      button(panel,'‹ 返回名冊',home);
      if(old?.inactive){
        make(panel,'p',old.id+' 號 '+old.name+' 已轉出。復學會產生新密碼，幹部權限需另行啟用。');
        button(panel,'辦理復學',()=>run('restore',{id:old.id}),'primary');return;
      }
      const fields=make(panel,'div','','scFields');
      const id=field(fields,'座號',old?.id||'');id.disabled=!!old;id.inputMode='numeric';
      const name=field(fields,'姓名',old?.name||'');
      const art=make(panel,'div','','scArt'),image=make(art,'img');
      image.alt='造型預覽';
      const controls=make(art,'div');
      let look=old?.look.slice()||random();
      const redraw=()=>image.src=SkyPortrait.url({look});
      const selects=parts.map(([label,...opts],i)=>{
        const wrap=make(controls,'label',label),select=make(wrap,'select');
        select.setAttribute('aria-label',label);
        opts.forEach((v,n)=>select.add(new Option(v,String(n))));
        select.value=look[i];select.onchange=()=>{look[i]=Number(select.value);redraw()};
        return select;
      });
      redraw();
      if(look.slice(5).some(Boolean)){
        make(panel,'p','個人穿搭可能覆蓋制服或髮型。');
        button(panel,'恢復基本穿搭',()=>{look=look.slice(0,5).concat([0,0,0,0]);redraw()});
      }
      const actions=make(panel,'div','','scActions');
      button(actions,'隨機造型',()=>{look=random().concat(look.slice(5));selects.forEach((s,i)=>s.value=look[i]);redraw()});
      button(actions,'儲存學生',()=>{
        try{
          const [x]=parseRows([[id.value,name.value]]);
          if(!old&&state.rows.some(r=>r.id===x.id))throw Error('該座號已存在，請改用編輯或復學');
          run('save',{rows:[{...x,look}]});
        }catch(e){error(e)}
      },'primary');
      if(!old)return;
      const more=make(panel,'details');make(more,'summary','異動與登入密碼');
      const next=field(more,'新座號');next.inputMode='numeric';
      button(more,'調整座號',()=>{
        if(next.value&&confirm('將 '+old.id+' 號的班務紀錄移至 '+next.value+' 號？請先關閉其他編輯畫面。'))
          run('move',{id:old.id,to:next.value});
      });
      button(more,'重設密碼',()=>{
        if(confirm('重設 '+old.name+' 的密碼並產生登入卡？'))run('save',{rows:[{id:old.id,name:old.name,reset:true}]});
      });
      button(more,'辦理轉出',()=>{
        if(confirm('停用 '+old.name+' 的登入與幹部權限，保留原座號和歷史紀錄？'))run('leave',{id:old.id});
      });
    }

    function importView(){
      reset();
      button(panel,'‹ 返回名冊',home);
      make(panel,'h3','匯入學生名冊');
      make(panel,'p',trialMode?'僅可使用虛構資料，試用期滿將清除。':'Excel 第一張工作表、CSV 或試用班轉出檔。');
      make(panel,'p','前兩欄為座號、姓名，其餘可省略。造型可用名稱或代碼，五欄一起填寫。檔案在這部裝置解析，預覽確認後才送出。');
      const file=make(panel,'input');file.type='file';file.accept='.xlsx,.csv,.tsv,.txt,.json';
      file.setAttribute('aria-label','匯入檔案');
      file.onchange=async()=>{
        const data=file.files[0];if(!data)return;
        try{
          if(data.size>4*1024*1024)throw Error('檔案上限 4 MB，請只保留學生名冊');
          if(/\.xlsx$/i.test(data.name))preview(parseRows(await workbook(await data.arrayBuffer())));
          else if(/\.json$/i.test(data.name)){
            const x=JSON.parse(await data.text());
            if(x.format!=='screen-roster-1')throw Error('請選擇試用班轉出檔');
            const rows=parseRows(x.rows.map(r=>[r.id,r.name,...r.look.slice(0,5)]));
            rows.forEach((r,i)=>r.look=x.rows[i].look);
            preview(rows,x.city);
          }else if(/\.(csv|tsv|txt)$/i.test(data.name))preview(parseRows(parseText(await data.text())));
          else throw Error('請將舊版 Excel 另存為 .xlsx 或 CSV');
        }catch(e){error(e)}
        file.value='';
      };
      button(panel,'下載 CSV 範本',()=>download('學生名冊.csv','text/csv','\uFEFF'+headers.join(',')+'\r\n01,林昀希,短髮,黑,暖杏,海軍藍,眼鏡\r\n02,陳奕辰,,,,,\r\n'));
      const text=make(panel,'textarea');text.rows=6;text.placeholder='座號　姓名　髮型　髮色　膚色　服裝　配件\n01　林昀希\n02　陳奕辰';
      text.setAttribute('aria-label','貼上名冊');
      button(panel,'預覽貼上資料',()=>{
        try{preview(parseRows(parseText(text.value)))}catch(e){error(e)}
      },'primary');
      const guide=make(panel,'details');make(guide,'summary','造型代碼對照');
      for(const [label,...opts] of parts)make(guide,'p',label+'　'+opts.map((v,i)=>i+' '+v).join('、'));
    }
    function preview(rows,city){
      if(!rows.length){error(Error('請先新增學生'));return}
      const existing=new Map(state.rows.map(x=>[x.id,x]));
      if(rows.some(x=>existing.get(x.id)?.inactive))throw Error('含已轉出座號，請先復學或更換座號');
      reset();
      const added=rows.filter(x=>!existing.get(x.id)?.name).length;
      make(panel,'h3','新增 '+added+' 人 · 更新 '+(rows.length-added)+' 人');
      make(panel,'p','依座號比對，未列入者保留。既有密碼不變，同座號的班務紀錄會保留，請確認是同一位學生。');
      let include;
      if(city&&!trialMode){
        const label=make(panel,'label','一併匯入城市名片、建築與建設進度（限尚無建設的正式班）');
        include=document.createElement('input');include.type='checkbox';label.prepend(include);
      }
      const grid=make(panel,'div','','scGrid');
      for(const row of rows){
        const old=existing.get(row.id);
        const tile=make(grid,'div'),pic=make(tile,'img');
        pic.src=SkyPortrait.url({...row,look:row.look||old?.look});
        make(tile,'b',row.id+' '+row.name);
        make(tile,'small',!old?.name?'新增':old.name!==row.name?'原姓名 '+old.name:row.look?'更新造型':'保留造型');
      }
      const actions=make(panel,'div','','scActions');
      button(actions,'取消',home);
      button(actions,'確認匯入 '+rows.length+' 人',()=>run('save',{rows,city:include?.checked?city:undefined}),'primary');
    }
    run('read');
  }
  return {open,parseRows,parseText,workbook};
})();

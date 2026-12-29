import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const source=readFileSync(new URL('../Code.gs',import.meta.url),'utf8');

function fixture(existing=false){
  const props=new Map(existing?[['SPREADSHEET_ID','book'],['CLASS_READY','book']]:[]);
  const tabs=[],links=[],menu=[];
  function add(name,i=tabs.length){
    const s={name,hidden:false,rows:[],getName:()=>name,getSheetId:()=>tabs.indexOf(s),
      isSheetHidden:()=>s.hidden,showSheet(){s.hidden=false},hideSheet(){s.hidden=true},
      setColumnWidth(){},setFrozenRows(){},setHiddenGridlines(){},setTabColor(){},setRowHeight(){},
      getRange(row,col){
        const r={setValues(rows){s.rows=rows;return r},getDisplayValue:()=>s.rows[0]?.[0]||'',
          setRichTextValue(link){links.push([s.rows[row-1][col-1],link.url])}};
        for(const key of ['merge','setFontWeight','setFontColor','setFontSize','setWrap','setVerticalAlignment','setBackgrounds'])r[key]=()=>r;
        return r;
      }};
    tabs.splice(i,0,s);return s;
  }
  const book={getId:()=>'book',getSheets:()=>tabs,getSheetByName:n=>tabs.find(s=>s.name===n),
    getUrl:()=>'https://example.org/sheet',insertSheet:add,getActiveSheet:()=>book.active,setActiveSheet:s=>book.active=s};
  const bar={addItem(label,fn){menu.push(fn);return bar},addSeparator(){return bar},addToUi(){}};
  const g=vm.createContext({SpreadsheetApp:{getActiveSpreadsheet:()=>book,getUi:()=>({createMenu:()=>bar}),flush(){},
    newRichTextValue:()=>({setText(){return this},setLinkUrl(url){this.url=url;return this},build(){return this}})},
    PropertiesService:{getScriptProperties:()=>({getProperty:k=>props.get(k),setProperty:(k,v)=>props.set(k,v),deleteProperty:k=>props.delete(k)})}});
  vm.runInContext(source,g);
  const groups=g.teacherTabs_();
  for(const name of Object.values(groups).flat())add(name);
  const extra=add('導師自訂');book.active=extra;
  const hidden=add('私人備忘');hidden.hidden=true;
  const calls=[];
  g.classPlanner_=input=>{calls.push(input.basicOnly);return {success:true}};
  return {book,tabs,g,groups,links,menu,extra,hidden,add,calls};
}

test('first open uses short setup and expansion completes it even before registration',()=>{
  const {book,tabs,g,calls}=fixture();
  tabs.splice(tabs.indexOf(book.getSheetByName('班級週報')),1);
  g.onOpen({source:book});
  g.onOpen({source:book});
  assert.deepEqual(calls,[true]);
  g.showTeacherSettings();
  assert.deepEqual(calls,[true,false]);
  assert.equal(book.active.name,'教師使用說明');
});

test('new copy opens with a linked guide and only five common sheets, menus preserve other data',()=>{
  const {g,book,tabs,links,groups,menu,extra,hidden}=fixture();
  g.onOpen({source:book});
  const guide=book.active;
  assert.equal(guide.name,'教師使用說明');
  assert.equal(guide,tabs[0]);
  assert.equal(links.length,5);
  for(const [key,url] of links)assert.equal(url,book.getUrl()+'#gid='+book.getSheetByName(key).getSheetId());
  for(const [fn,visible] of [['showTeacherBasics',groups.basic],['showTeacherSettings',[...groups.basic,...groups.settings]],['showTeacherAll',Object.values(groups).flat()]]){
    assert(menu.includes(fn));g[fn]();
    assert.deepEqual(tabs.filter(s=>!s.hidden&&s!==extra).map(s=>s.name),[guide.name,...visible]);
    assert(!extra.hidden&&hidden.hidden);
    assert(tabs.every(s=>s===guide||!s.rows.length));
  }
  book.active=extra;g.initializeClass();
  assert.equal(book.active,extra);
  assert.equal(links.length,5);
  assert(!book.getSheetByName('班務異動').hidden);
});

test('upgrades keep custom visibility and never replace a same-name sheet',()=>{
  const {book,g,add}=fixture(true);
  book.getSheetByName('班級課表').hidden=true;
  g.onOpen({source:book});
  assert(book.getSheetByName('班級課表').hidden);
  assert(!book.getSheetByName('班級週報').hidden);
  const own=book.getSheetByName('教師使用說明');
  own.rows=[['導師的自訂說明']];
  assert.throws(()=>g.openTeacherGuide(),/同名/);
  assert.equal(own.rows[0][0],'導師的自訂說明');
});

test('all auto-created teacher tabs are classified without duplicates',()=>{
  const {groups}=fixture();
  const all=Object.values(groups).flat();
  assert.equal(new Set(all).size,all.length);
  for(const [,name] of source.matchAll(/\b(?:tab|create)\('([^']+)',\[/g))assert(all.includes(name),name);
});

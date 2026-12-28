const sampleNames = '林昀希 陳奕辰 李晴 方柏宇 許安琪 張可恩 曾晨曦 鄧子翔 黃予柔 江品樂 洪樂恩 林晏婷 周語禾 徐佑安 劉星宇 王小夏 吳若晴 江子涵 梁以辰 柯安安 徐樂恆 張禾 許辰宇 吳語彤 高小滿 陳品言 鄭雨潔 王一晨 陳子墨 李宥希'.split(' ');
const sampleLooks = sampleNames.map((_,i)=>[i%4,i%6,(i+Math.floor(i/4))%4,(i*5+1)%6,i%5]);
const sampleTasks = [
  {type:'作業',range:'數學習作第 32、33 頁'},
  {type:'考試',range:'英文第 3 課單字小考'},
  {type:'提醒事項',range:'午休前交校外教學回條'},
  {type:'作業',range:'自然實驗觀察紀錄'}
];
const sampleMissing = {'數學習作第 32、33 頁':['04','12','23'],'自然實驗觀察紀錄':['08','16']};
function demoBoards(action, day=new Date()){
  const now=day, end=6-now.getDay();
  function entry(offset,type,range){
    const day=new Date(now);
    day.setDate(day.getDate()+offset);
    return {date:formatDate(day),type,range};
  }
  switch(action){
    case 'getClassTitle':return '七年三班';
    case 'getTodayTasks':return sampleTasks;
    case 'getUnsettledMissingItems':return sampleMissing;
    case 'getRecentAssignments':return Object.keys(sampleMissing);
    case 'getThisWeekReminders':return [
      entry(Math.min(end,1),'提醒事項','帶跳繩和運動服'),
      entry(end,'作業','上傳閱讀心得')];
    case 'getNextWeekReminders':return [
      entry(end+2,'考試','數學一元一次方程式'),
      entry(end+4,'提醒事項','圖書館還書日'),
      entry(end+6,'作業','繳交分組海報')];
  }
}

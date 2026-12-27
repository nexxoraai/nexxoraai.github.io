/* Read-only public feed shared by the homepage and dashboard. */
(() => {
  'use strict';
  const labels = {
    REPORT:['Awaiting live feed','Ожидание подключения','#bfd1ed'],
    OFFLINE:['Offline','Нет связи','#ffc474'],
    TRAINING:['Training','Обучение','#6ef0bb'],
    ANALYZING:['Analyzing','Анализ','#74d8ff'],
    VALIDATING:['Validating','Проверка','#c5a5ff'],
    WAITING:['Waiting','Ожидание','#ffda86'],
    PAUSED:['Paused','Приостановлено','#ffbd6d'],
    ERROR:['Training error','Ошибка обучения','#ff9e9e'],
    COMPLETED:['Completed','Завершено','#7cf2cf']
  };
  const time = s => typeof s === 'string' && /(Z|[+-]\d\d:\d\d)$/.test(s) ? Date.parse(s) : NaN;
  const count = v => Number.isSafeInteger(v) && v >= 0;
  const fraction = s => s && count(s.completed) && count(s.total) && s.total>0 && s.total<=1200 && s.completed<=s.total;
  const valid = s => fraction(s) && s.version===1 && time(s.observedAt)>0 &&
    time(s.observedAt)<=Date.now()+30000 && (s.source==='report' ||
    (s.source==='core' && typeof s.status==='string' && Object.hasOwn(labels,s.status) && s.status!=='REPORT' &&
    (s.status!=='COMPLETED'||s.completed===s.total))) &&
    (s.currentMonth==null || s.completed<s.total && typeof s.currentMonth==='string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(s.currentMonth));
  const when = (s,ru) => new Date(s).toLocaleString(ru?'ru-RU':'en-GB',{
    day:'numeric', month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',timeZone:'Europe/Riga'});
  const percent = s => Math.round(1000*s.completed/s.total)/10;
  let latest=null, fail=false, busy=false, state='', loaded=false;
  function paint() {
    const s=latest,ru=document.documentElement.lang==='ru';
    const old=!s || Date.now()-time(s.observedAt)>=180000;
    state=fail||!s?'OFFLINE':s.source==='report'?'REPORT':old?'OFFLINE':s.status;
    const label=labels[state][+ru],date=s?when(s.observedAt,ru):'';
    const banner=document.getElementById('nx-training-preview');
    if(banner){
      const readout=s?percent(s).toLocaleString(ru?'ru':'en')+'% · '+s.completed+' / '+s.total+(ru?' мес.':' months'):'—';
      banner.querySelector('output').textContent=readout;
      banner.querySelector('small').textContent=label+(date?' · '+(s.source==='report'?(ru?'Отчёт за ':'Report from '):'')+date+' (Riga)':'');
      banner.querySelector('progress').value=s?percent(s):0;
      document.querySelectorAll('a[href^="/training/"]').forEach(a=>a.href='/training/'+(ru?'?lang=ru':''));
    }
    window.dispatchEvent(new CustomEvent('nx:feed',{detail:{s,state,label,date,fail,ru,old,color:labels[state][2]}}));
  }
  const source='https://api.github.com/repos/nexxoraai/nexxoraai.github.io/issues/1';
  const key='nx.core.training.1';
  const opts=()=>({cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',signal:AbortSignal.timeout(12000)});
  function cached(){
    try{
      const item=JSON.parse(localStorage.getItem(key));
      if(valid(item?.data)&&item.data.source==='core')return item;
    }catch{}
  }
  async function read(){
    const prior=cached();
    if(prior && prior.at<=Date.now() && Date.now()-prior.at<55000 && !fail)return prior.data;
    const response=await fetch(source,opts());
    if(!response.ok)throw Error();
    const item=await response.json();
    if(item.id!==7308629340 || typeof item.body!=='string' || item.body.length>60000)throw Error();
    const data=JSON.parse(item.body);
    if(!valid(data)||data.source!=='core'||(prior&&time(data.observedAt)<time(prior.data.observedAt)))throw Error();
    try{localStorage.setItem(key,JSON.stringify({at:Date.now(),data}))}catch{}
    return data;
  }
  async function refresh(event){
    if(busy)return;
    busy=true;
    const btn=document.getElementById('refresh');
    if(btn)btn.disabled=true;
    try{
      if(event?.type==='online'||event?.type==='click')fail=true;
      const data=navigator.locks?await navigator.locks.request(key,read):await read();
      if(latest&&time(data.observedAt)<time(latest.observedAt))throw Error();
      latest=data;fail=false;
    }catch{
      fail=true;
      latest??=cached()?.data;
      if(!latest)try{
        const res=await fetch('/training/feed.json',opts());
        const backup=await res.json();
        if(res.ok&&valid(backup)&&backup.source==='core')latest=backup;
      }catch{}
    }
    finally{busy=false;loaded=true;if(btn)btn.disabled=false;paint()}
  }
  window.NXFeed={refresh,paint,when,percent,count,fraction,time};
  new MutationObserver(()=>{if(loaded)paint()}).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  window.addEventListener('DOMContentLoaded',refresh);
  window.addEventListener('online',refresh);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden){if(loaded)paint();refresh()}});
  setInterval(()=>{if(!document.hidden)refresh()},60000);
  setInterval(()=>{if(latest?.source==='core'&&state!=='OFFLINE'&&Date.now()-time(latest.observedAt)>=180000)paint()},1000);
})();

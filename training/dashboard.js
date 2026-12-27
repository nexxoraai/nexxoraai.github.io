(() => {
  'use strict';
  const el=id=>document.getElementById(id);
  const {count,time,when,fraction,percent}=window.NXFeed;
  const make=(tag,txt='',cls='')=>{const e=document.createElement(tag);e.className=cls;e.textContent=txt;return e};
  const svg=(tag,attrs,txt='')=>{
    const e=document.createElementNS('http://www.w3.org/2000/svg',tag);
    for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);
    e.textContent=txt;return e;
  };
  // Decorative network. Only a fresh, running CORE signal enables motion.
  function network(){
    const root=el('net');
    const defs=svg('defs',{}), grad=svg('linearGradient',{id:'beam'});
    ['#48efff','#6295ff','#b98aff'].forEach((c,i)=>grad.append(svg('stop',{offset:i/2,'stop-color':c})));
    defs.append(grad);root.append(defs);
    const group=svg('g',{});
    for(let i=0;i<32;i++){
      const points=[];
      for(let k=0;k<=60;k++){
        const t=k/60, f=i/31-0.5;
        const x=18+524*t;
        const y=120+Math.sin(6.6*t+f*2.9)*55+Math.sin(12*t-3*f)*23+f*72;
        points.push(x.toFixed(1)+','+y.toFixed(1));
        if((k+i*3)%11===0){
          const r=(i*17+k*5)%9===0?3.5:1.55;
          const fill=t<.44?'#68eaff':'#bcadff';
          group.append(svg('circle',{cx:x,cy:y,r:r*3,fill,opacity:.08}),svg('circle',{cx:x,cy:y,r,fill,opacity:.9}));
        }
      }
      root.append(svg('polyline',{points:points.join(' '),fill:'none',stroke:'url(#beam)','stroke-width':.85,opacity:.17+Math.sin(i/31*Math.PI)*.34}));
    }
    root.append(group);
  }
  network();
  let ru=new URLSearchParams(location.search).get('lang')==='ru';
  const t=(en,rs)=>ru?rs:en;
  const num=n=>n.toLocaleString(ru?'ru-RU':'en-US',{maximumFractionDigits:2});
  const qty=n=>count(n)?num(n):'—';
  const rate=n=>Number.isFinite(n)&&n>=0&&n<=100?num(n)+'%':'—';
  const duration=n=>count(n)?Math.floor(n/3600)+t(' h ',' ч ')+Math.floor(n%3600/60)+t(' min',' мин'):'—';
  const list=a=>Array.isArray(a)?a:[];
  let feed,selected,metric='progress',split='training',days=0;
  function language(){
    document.documentElement.lang=ru?'ru':'en';
    document.querySelectorAll('[data-ru]').forEach(n=>{
      n.dataset.en??=n.textContent;n.textContent=t(n.dataset.en,n.dataset.ru);
    });
    el('lang').textContent=t('EN / RU','RU / EN');
    el('refresh').title=t('Refresh report','Обновить отчёт');
    el('refresh').setAttribute('aria-label',el('refresh').title);
    document.querySelector('.meter').setAttribute('aria-label',t('Completed months','Завершено месяцев'));
  }
  language();
  el('lang').onclick=()=>{ru=!ru;language();history.replaceState(null,'',ru?'?lang=ru':location.pathname)};
  el('refresh').onclick=window.NXFeed.refresh;
  function options(id,values,value,fn){
    const target=el(id),focus=target.contains(document.activeElement);
    target.replaceChildren();
    for(const [key,text] of values){
      const b=make('button',text);
      b.setAttribute('aria-pressed',String(key===value));
      b.onclick=()=>fn(key);target.append(b);
      if(focus&&key===value)b.focus({preventScroll:true});
    }
  }
  function timeline(s,month){
    const grid=el('months'),focus=grid.contains(document.activeElement);
    grid.className='months';grid.replaceChildren();
    if(!s){el('inspect').textContent='—';el('units').hidden=true;return}
    el('units').hidden=false;
    const current=s.currentMonth&&s.completed<s.total?s.completed+1:null;
    const describe=i=>t('Month ','Месяц ')+i+' · '+(i<=s.completed?t('Completed','Завершён'):i===current?month:t('Remaining','Впереди'));
    const inspect=i=>{el('inspect').textContent=describe(i)};
    if(!selected||selected>s.total)selected=current||s.completed||1;
    inspect(selected);
    for(let i=1;i<=s.total;i++){
      const b=make('button','',i<=s.completed?'done':i===current?'focus':'');
      b.title=describe(i);b.setAttribute('aria-label',b.title);b.tabIndex=i===selected?0:-1;
      b.onmouseenter=()=>inspect(i);
      b.onmouseleave=()=>inspect(selected);
      b.onfocus=b.onclick=()=>{grid.children[selected-1].tabIndex=-1;selected=i;b.tabIndex=0;inspect(i)};
      b.onkeydown=e=>{
        const offset={ArrowLeft:-1,ArrowRight:1,ArrowUp:-(innerWidth>820?28:14),ArrowDown:innerWidth>820?28:14}[e.key];
        if(offset){e.preventDefault();grid.children[i-1+offset]?.focus()}
      };
      grid.append(b);
    }
    if(focus)grid.children[selected-1].focus({preventScroll:true});
  }
  const labels={
    ticksAvailable:['Available ticks','Всего тиков'],ticksProcessed:['Processed ticks','Обработано тиков'],
    samples:['Training samples','Примеры'],features:['Features','Признаки'],cycles:['Cycles','Циклы'],
    checkpoints:['Checkpoints','Контрольные точки'],elapsedSeconds:['Training time','Время обучения'],etaSeconds:['Estimated time left','Осталось примерно']
  };
  function stats(s){
    const k=el('kpis');k.replaceChildren();
    for(const [id,pair] of Object.entries(labels)){
      if(!count(s?.[id])||(id==='etaSeconds'&&!['TRAINING','ANALYZING','VALIDATING'].includes(feed.state)))continue;
      const item=make('div');item.append(make('small',t(...pair)),make('strong',id.endsWith('Seconds')?duration(s[id]):qty(s[id])));k.append(item);
    }
    el('metrics').hidden=!k.childElementCount;
  }
  function historyChart(){
    const {s}=feed;
    options('ranges',[[1,t('24H','24 ч')],[7,t('7D','7 д')],[30,t('30D','30 д')],[0,t('All','Всё')]],days,n=>{days=n;historyChart()});
    const plot=el('plot');plot.replaceChildren();
    const metrics=[['progress',t('Progress','Прогресс')],['samples',t('Samples','Примеры')],['ticksProcessed',t('Ticks','Тики')],['cycles',t('Cycles','Циклы')],['accuracy',t('Validation accuracy','Точность проверки')],['errorRate',t('Validation error','Ошибки проверки')]];
    const value=(p,k)=>k==='progress'?(fraction(p)?percent(p):null):['accuracy','errorRate'].includes(k)?(rate(p.validation?.[k])!=='—'?p.validation[k]:null):(count(p[k])?p[k]:null);
    const all=[...list(s?.history),s].filter(p=>p&&time(p.observedAt)>0&&time(p.observedAt)<=time(s?.observedAt));
    const choices=metrics.filter(([k])=>all.some(p=>value(p,k)!==null));
    if(!choices.some(([k])=>k===metric))metric='progress';
    options('selector',choices.length>1?choices:[],metric,k=>{metric=k;historyChart()});
    const byTime=new Map();
    for(const row of all){
      const x=time(row.observedAt),y=value(row,metric);
      if(y!==null&&(!days||x>=Date.now()-days*86400000))byTime.set(x,y);
    }
    const pts=[...byTime].sort((a,b)=>a[0]-b[0]);
    const fmt=v=>['progress','errorRate','accuracy'].includes(metric)?rate(v):num(v);
    if(!pts.length){plot.append(make('p',t('No reports in this period.','За этот период нет отчётов.'),'empty'));return}
    if(pts.length===1){
      const point=make('div','','point');
      point.append(make('strong',fmt(pts[0][1])),make('small',when(pts[0][0],ru)+' · '+t('First data point. The chart starts with the next report.','Первая точка. График появится со следующим отчётом.')));
      plot.append(point);return;
    }
    const w=Math.max(266,plot.clientWidth),max=['progress','accuracy','errorRate'].includes(metric)?100:Math.max(1,...pts.map(p=>p[1]));
    const start=pts[0][0],end=pts.at(-1)[0],x=v=>10+(v-start)/(end-start)*(w-20),y=v=>146-122*v/max;
    const chart=svg('svg',{viewBox:'0 0 '+w+' 170',role:'img','aria-label':choices.find(c=>c[0]===metric)[1]});
    for(let i=0;i<3;i++){
      const v=i*max/2;
      chart.append(svg('line',{x1:8,x2:w-8,y1:y(v),y2:y(v),stroke:'#30405a'}),svg('text',{x:8,y:y(v)-6,fill:'#a5b6d2','font-size':11},fmt(v)));
    }
    chart.append(svg('polyline',{points:pts.map(p=>x(p[0])+','+y(p[1])).join(' '),stroke:'#60e5ff',fill:'none','stroke-width':2.5}));
    const tip=make('small'),show=([d,v])=>tip.textContent=when(d,ru)+' · '+fmt(v);
    for(const p of pts){
      const dot=svg('circle',{cx:x(p[0]),cy:y(p[1]),r:3,fill:'#ba9aff'});
      dot.append(svg('title',{},when(p[0],ru)+' · '+fmt(p[1])));chart.append(dot);
    }
    chart.onpointermove=e=>{const pos=e.clientX-chart.getBoundingClientRect().left;show(pts.reduce((a,b)=>Math.abs(x(a[0])-pos)<Math.abs(x(b[0])-pos)?a:b))};
    const range=make('div','','subline');range.append(make('span',when(start,ru)),make('span',when(end,ru)));
    show(pts.at(-1));plot.append(chart,range,tip);
  }
  function scores(){
    options('splits',[['validation',t('Validation','Проверка')],['training',t('Training','Обучение')]],split,k=>{split=k;scores()});
    const box=el('scores');box.replaceChildren();
    const rows=list(feed.s?.horizons).filter(h=>count(h?.minutes)&&h.minutes>0&&h[split]);
    if(!rows.length){
      box.append(make('p',split==='validation'?t('No independent validation results have been published.','Результаты независимой проверки ещё не опубликованы.'):t('No per-horizon training metrics have been published.','Метрики обучения по горизонтам ещё не опубликованы.')));return;
    }
    const table=make('table'),head=table.createTHead().insertRow();
    for(const label of [t('Horizon','Горизонт'),t('Samples','Примеры'),t('Evaluated','Проверено'),t('Accuracy','Точность'),t('Error rate','Ошибки'),t('Change (pp)','Изм. (п.п.)')])head.append(make('th',label));
    const body=table.createTBody();
    for(const h of rows){
      const r=h[split],tr=body.insertRow(),ok=count(r.evaluated)&&r.evaluated>0;
      tr.append(make('th',num(h.minutes)+t(' min',' мин')));
      for(const field of [qty(r.samples),qty(r.evaluated),ok?rate(r.accuracy):'—',ok?rate(r.errorRate):'—',ok&&Number.isFinite(r.deltaPP)&&Math.abs(r.deltaPP)<=100?(r.deltaPP>0?'+':'')+num(r.deltaPP):'—'])tr.insertCell().textContent=field;
    }
    box.append(table);
    if(split==='training')box.append(make('p',t(
      'Accuracy measures whether the midpoint rose or did not rise. Change compares cumulative accuracy with the previous evaluated month. Horizons overlap. These are historical training results.',
      'Точность отражает прогноз роста средней цены или отсутствия роста. Изменение рассчитано относительно накопленной точности за предыдущий оценённый месяц. Периоды пересекаются. Это результаты обучения на истории.'),'subline'));
  }
  const messages={
    PROCESS:['Processing historical prices','Обработка исторических цен'],ANALYZE:['Analyzing market structure','Анализ структуры рынка'],
    EVALUATE:['Evaluating errors','Оценка ошибок'],TRAIN:['Training forecast models','Обучение моделей'],
    CHECKPOINT:['Checkpoint saved','Контрольная точка сохранена'],MONTH:['Historical month completed','Исторический месяц завершён'],
    VALIDATE:['Validation completed','Проверка завершена'],PREPARE:['Preparing the next cycle','Подготовка следующего цикла']
  };
  function events(s){
    const out=el('events');out.replaceChildren();
    for(const event of list(s?.events).filter(e=>e&&Object.hasOwn(messages,e.code)&&time(e.at)>0&&time(e.at)<=time(s.observedAt)).sort((a,b)=>time(b.at)-time(a.at)).slice(0,12)){
      const row=make('li');row.append(make('time',when(event.at,ru)),make('span',t(...messages[event.code])));out.append(row);
    }
    el('activity').hidden=!out.childElementCount;
  }
  window.addEventListener('nx:feed',({detail:d})=>{
    if(feed?.s?.completed!==d.s?.completed)selected=null;
    feed=d;const {s,state}=d;
    document.body.dataset.active=String(['TRAINING','VALIDATING','ANALYZING'].includes(state));
    el('state').style.setProperty('--status',d.color);el('state').textContent=d.label;
    const obs=el('observed');obs.textContent=s?d.date+' · '+t('Riga','Рига'):'';obs.dateTime=s?.observedAt||'';
    const note=el('notice');note.className=state==='OFFLINE'?'warn':'';
    note.textContent=!s?t('Training data unavailable. Retrying automatically.','Данные недоступны. Повторяем запрос автоматически.'):
      state==='REPORT'?t('Manual progress report. The live feed is not connected yet.','Ручной отчёт. Поток данных ещё не подключён.'):
      state==='OFFLINE'?(d.fail?t('Update failed. Showing the last known report.','Ошибка обновления. Показан последний отчёт.'):!d.old?t('CORE reports it is offline. Showing the last report.','CORE сообщает об отключении. Показан последний отчёт.'):t('No fresh data for 3 minutes. Last known report shown.','За последние 3 минуты нет новых данных. Показан последний отчёт.')):
      t('Last CORE update','Последнее обновление CORE');
    const m=s?.currentMonth?new Date(s.currentMonth+'-01T00:00:00Z').toLocaleDateString(ru?'ru-RU':'en-GB',{month:'short',year:'numeric',timeZone:'UTC'}):'—';
    el('percent').textContent=s?rate(percent(s)):'—';
    el('fraction').textContent=s?s.completed+t(' of ',' из ')+s.total+t(' months completed',' мес. завершено'):'';
    el('done').textContent=qty(s?.completed);el('left').textContent=s?num(s.total-s.completed):'—';
    el('month').textContent=m;el('horizons').textContent=qty(s?.horizonCount??s?.horizons?.length);
    const bar=document.querySelector('.meter');
    if(s)bar.setAttribute('aria-valuenow',percent(s));else bar.removeAttribute('aria-valuenow');
    bar.firstElementChild.style.width=(s?percent(s):0)+'%';
    timeline(s,m);stats(s);historyChart();scores();events(s);
  });
})();

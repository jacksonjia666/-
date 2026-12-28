'use strict';
const $=selector=>document.querySelector(selector);
const esc=text=>String(text).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const paths={
  home:'M3 10 12 3l9 7v9a2 2 0 0 1-2 2h-5v-7h-4v7H5a2 2 0 0 1-2-2z',
  trend:'M3 19h18M5 15v-4m7 4V4m7 11V8',
  apps:'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
  report:'M5 3h10l4 4v14H5zM9 8h2m-2 4h6m-6 4h5',
  settings:'M4 7h4m4 0h8M4 17h9m4 0h3M12 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0M17 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  right:'m9 6 6 6-6 6',left:'m15 6-6 6 6 6',close:'m6 6 12 12M6 18 18 6',
  search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6',
  refresh:'M20 10A8.2 8.2 0 1 0 19 17M20 4v6h-6',
  sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
  moon:'M20 15a9 9 0 0 1-11-11 9 9 0 1 0 11 11Z',
  lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3m-4 4v3',
  spark:'M10 4q1 8 8 9-7 1-8 8-1-7-8-8 7-1 8-9ZM19 2v6m-3-3h6',
  arrow:'M4 12h16m-6-6 6 6-6 6',check:'m4 13 5 5L20 6',
  time:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2',
  bell:'M3 17h18l-2-3v-4a7 7 0 0 0-14 0v4zM10 20q2 2 4 0'
};
const icon=(key,size=21)=>`<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[key]}"/></svg>`;
const btn=(action,svg,title,disabled=false)=>`<button class="square" data-a="${action}" aria-label="${title}" ${disabled?'disabled':''}>${icon(svg)}</button>`;
const tag=(id)=>`<i class="dot" style="background:${info(id)[2]}"></i>${info(id)[1]}`;
const tabs={home:'总览',trend:'趋势',apps:'应用',report:'复盘'};
const S={tab:'home',view:'used',issues:false,returnTo:'home',day:null,mode:'week',span:7,end:null,scope:1,filter:null,q:'',sort:'ms',hour:-1,modal:null};
const logo=`<span class="logo"><i></i><i></i><i></i></span>`;
const head=(name,right='')=>`<div class="row"><h2>${name}</h2>${right}</div>`;
const mini=(key,value)=>`<div><small>${key}</small><b>${value}</b></div>`;
const empty=txt=>`<p class="empty">${txt}</p>`;
const link=(a,title)=>`<button data-a="${a}" class="link">${title}${icon('right',16)}</button>`;
const group=(name,items,active)=>`<div class="group">${items.map(([v,t])=>`<button data-a="${name}:${v}" aria-pressed="${active==v}">${t}</button>`).join('')}</div>`;
function bigTime(ms){
    if(ms==null)return '—';
    if(ms>0 && ms<MIN)return '<span>不足</span>1<span>分</span>';
    const n=Math.floor(ms/MIN);
    return (n>=60?Math.floor(n/60)+'<span>小时</span>':'')+(n>=60?pad(n%60):n)+'<span>分</span>';
}

function rhythm(r,day){
    const focus=S.hour<0?r.peak:S.hour, max=Math.max(...r.h,1);
    const cutoff=day===data.today?Math.floor(data.now/60):23;
    const low=r.h.map((v,h)=>({v,h})).filter(b=>b.h>=6&&b.h<cutoff).sort((a,b)=>a.v-b.v)[0];
    const names=focus>=0?r.rank.filter(a=>a.h[focus]>0).sort((a,b)=>b.h[focus]-a.h[focus]):[];
    return `<section>${head('用屏节奏',`<small>${focus===r.peak?'高峰':'选中'} · ${windowText(focus)}</small>`)}
    <div class="hours" aria-label="分时用量">${r.h.map((ms,i)=>`<button data-a="hour:${i}" class="${i===focus?'chosen':''}" ${i>cutoff?'disabled':''} aria-label="${i}点 ${duration(ms)}"><i style="height:${ms?Math.max(5,ms/max*97):4}%"></i></button>`).join('')}</div>
    <div class="axis">${['00','06','12','18','24'].map(t=>`<span>${t}</span>`).join('')}</div>
    <div class="insight">${icon('spark',18)}<span>${focus<0?'有使用记录后，会在这里标出高峰。':`${windowText(focus)} 用了 <b>${duration(r.h[focus])}</b>${names.length?'，最多是 '+esc(names[0].name):''}。`}</span></div>
    ${low&&r.total?`<small class="low">白天低谷 ${windowText(low.h)} · ${duration(low.v)}</small>`:''}</section>`;
}
function stats(r){
    return `<section class="stats">${mini('首次用机',stamp(r.first))}${mini('最后用机',stamp(r.last))}${mini('解锁记录',r.dates.length?r.unlocks+' 次':'—')}</section>`;
}
function rankRows(list){
    const max=Math.max(1,...list.map(a=>a[S.sort]));
    return list.map(a=>{
        const color=info(a.k)[2];
        const badge=esc(Array.from(a.name.trim())[0]||'?');
        return `<button class="rank row" data-a="app:${esc(a.pkg)}"><span class="badge" style="--c:${color}">${badge}</span>
        <span class="grow"><span class="row"><b class="cut">${esc(a.name)}</b><b>${S.sort==='opens'?a.opens+' 次':duration(a[S.sort])}</b></span>
        <span class="row trackline"><small>${info(a.k)[1]}</small><span class="track"><i style="width:${100*a[S.sort]/max}%;background:${color}"></i></span></span></span>${icon('right',16)}</button>`;
    }).join('')||empty('这段时间没有匹配的应用记录。');
}
function nightCard(day,detail=false){
    const s=data.settings,n=data.nights?.[day],isLastNight=day===offset(data.today,-1);
    const title=isLastNight?'昨晚用屏':md(day)+' 夜间';
    const range=s.quiet+':00 – 次日 06:00';
    const total=n?n.before+n.after:null;
    const reason=isLastNight&&data.now<360?'夜间还没结束，06:00 后再看完整记录。':'夜间记录不完整，暂不计算用时。';
    const tip=n?esc(n.tip):reason;
    const heading=`<div class="inline nightHead"><span class="moon">${icon('moon',19)}</span><h2>${title}</h2></div>`;
    if(!detail)return `<button class="nightCard" data-a="night">
        <div class="row">${heading}<span class="inline"><strong>${n?duration(total):'待汇总'}</strong>${icon('right',17)}</span></div>
        ${n&&n.after?'<small>零点后 '+duration(n.after)+' · 最后用屏 '+stamp(n.last%1440)+'</small>':''}
        <p>${tip}</p></button>`;
    const reminder=!s.notify?'开启通知':!s.night?'提醒已关':stamp(s.nightTime)+' 提醒';
    const prev=data.nights?.[offset(day,-1)];
    return `<section class="nightCard" id="night">
        <div class="row">${heading}${link(s.notify?'settings':'notice',reminder)}</div>
        <small>${range}</small>
        ${n?`<div class="row nightAmount"><strong>${duration(total)}</strong>
        ${prev?`<small>${delta(total,prev.before+prev.after,'比前一晚')}</small>`:''}</div>
        ${total?`<div class="nightBar"><i style="width:${n.before/total*100}%"></i></div>`:''}
        <div class="stats">${mini('午夜前',duration(n.before))}${mini('零点后',duration(n.after))}${mini('最后用屏',stamp(n.last<0?-1:n.last%1440))}</div>
        ${n.top?`<p>用得最多：<b>${esc(data.labels[n.top]||n.top)}</b> · ${duration(n.topMs)}（${info(cat(n.top))[1]}）</p>`:''}
        <div class="nightTip">${icon('spark',18)}<span>${tip}</span></div>
        <small>只统计前台用屏，最后用屏不等于入睡时间。</small>`:`<p>${reason}</p>`}
    </section>`;
}
function home(){
    const d=data.days[data.today],r=digest([data.today]);
    const yesterday=offset(data.today,-1);
    const auditToday=audit([data.today],r);
    const teaser=complete(yesterday)?report(yesterday,1):null;
    return `<div class="row dateline"><h1>${md(data.today)} <span>${weekday(data.today)}</span></h1><small>更新于 ${stamp(data.now)}</small></div>
    ${hero(d?d.total:null)}
    ${nightCard(yesterday)}
    ${d?d.partial?'<p class="note">今天只有部分记录，实际用时可能更长。</p>':'':empty('暂时还没读到今天的记录。使用其他应用一会儿，回来刷新试试。')}
${auditToday.issues.length||auditToday.missingDays.length?`<button class="hint row" data-a="todaycheck">${icon('search')}<div class="grow"><b>${auditToday.issues.length?'有 '+auditToday.issues.length+' 个应用可核对':'今天只有系统汇总'}</b><small>查看系统时长与分时明细</small></div>${icon('right')}</button>`:''}
    ${rhythm(r,data.today)}${stats(r)}
    <section>${head('常用应用',link('tab:apps','全部应用'))}${rankRows(r.rank.slice(0,3))}</section>
    ${teaser?`<button class="hint row" data-a="span:1">${icon('report')}<div class="grow"><b>昨天 · ${duration(teaser.avg)}</b><p>${esc(teaser.watch[0]||teaser.good[0]||'查看用屏分布和建议')}</p></div>${icon('right')}</button>`:''}`;
}
function calendarNav(text,canPrev,canNext){
    return `<div class="row period">${btn('step:-1','left','上一段',!canPrev)}<b>${text}</b>${btn('step:1','right','下一段',!canNext)}</div>`;
}
const startLimit=()=>offset(data.today,-120);
const rangeTitle=ds=>ds[0].slice(0,4)===ds[ds.length-1].slice(0,4)?`${md(ds[0])} – ${md(ds[ds.length-1])}`:`${ds[0]} – ${ds[ds.length-1]}`;
function calendar(ds){
    const max=Math.max(...ds.map(d=>data.days[d]?.total||0),1);
    const week=S.mode==='week';
    const start=week?0:weekIndex(ds[0]);
    return `<div class="calendar ${week?'week':''}">${Array.from('一二三四五六日',d=>`<small>周${d}</small>`).join('')}${'<i></i>'.repeat(start)}${ds.map(d=>{
        const record=data.days[d];
        const amount=record?.total;
        const future=d>data.today;
        return `<button data-a="day:${d}" class="${d===S.day?'selected':''}" ${future||d<startLimit()?'disabled':''} aria-label="${md(d)} ${duration(amount)}">
        <span>${d===data.today?'今':+d.slice(-2)}</span>
        ${week?`<i><em style="height:${amount?Math.max(4,100*amount/max):0}%"></em></i>`:''}
        <strong>${future?'':duration(amount,true)}${record?.partial?'*':''}</strong>
        ${week?'':`<em style="opacity:${record?.total?.valueOf()?0.18+0.82*amount/max:0}"></em>`}</button>`;
    }).join('')}</div>`;
}
function toolbar(){
    const settings=S.tab==='settings',home=S.tab==='home';
    return `<header><div class="row"><div class="inline brand">${settings?btn('back','left','返回'):logo}${home?esc(data.title||'Screen Insight+'):settings?'设置':tabs[S.tab]}</div>
    <div class="inline">${btn('refresh','refresh','刷新')}${settings?'':btn('settings','settings','设置')}</div></div></header>`;
}
function nav(){
    return `<nav>${Object.entries(tabs).map(([k,t])=>`<button data-a="tab:${k}" aria-pressed="${S.tab===k}">${icon(k,23)}${t}</button>`).join('')}</nav>`;
}
function hero(value){
    const limit=data.settings.goal*MIN;
    const ratio=value/limit, over=ratio>1;
    const progress=Math.min(1,ratio)*90*Math.PI;
    const percent=value==null?'—':Math.round(value*100/limit)+'%';
    return `<button class="hero row" data-a="goal" aria-label="今日用屏 ${duration(value)}，目标占比 ${percent}，调整目标">
    <div class="grow"><div class="heroLabel">今日用屏 ${icon('right',16)}</div><div class="number">${bigTime(value)}</div>
    <div class="budget"><strong>${value==null?'等待记录':over?'已超出 ':'还可用 '}${value==null?'':duration(limit-value)}</strong><span>目标 ${duration(limit)}</span></div></div>
    <svg class="gauge" viewBox="0 0 120 120" aria-hidden="true" text-anchor="middle">
      <circle cx="60" cy="60" r="45" fill="none" stroke="#41655d" stroke-width="9"/>
      <circle cx="60" cy="60" r="45" fill="none" stroke="${over?'#ffaf8d':'#c1f785'}" stroke-linecap="round" stroke-width="9" stroke-dasharray="${progress} 290" transform="rotate(-90 60 60)"/>
      <circle cx="60" cy="60" r="56" fill="none" stroke="#a0c9b0" opacity=".65" stroke-width="3" stroke-dasharray="1 7.79"/>
      <text x="60" y="59" fill="#f9fff5" font-size="${percent.length>4?17:percent.length===4?21:24}" font-weight="700">${percent}</text>
      <text x="60" y="78" fill="#d4eee2" font-size="12">目标占比</text>
    </svg></button>`;
}

function trends(){
    const ds=bounds(S.day,S.mode), days=ds.filter(d=>data.days[d]), r=digest(days),one=digest([S.day]);
    const caption=S.mode==='week'?rangeTitle(ds):S.day.slice(0,4)+'年'+(+S.day.slice(5,7))+'月';
    const d=data.days[S.day];
    return `<div class="row">${group('mode',[['week','周视图'],['month','月历']],S.mode)}${link('today','回到今天')}</div>
    <section class="swipe">
    ${calendarNav(caption,ds[0]>startLimit(),ds[ds.length-1]<data.today)}
    <div class="row metric"><div><small>合计 · ${days.length} 天有记录</small><div class="number">${bigTime(days.length?r.total:null)}</div></div>${mini('记录日均',duration(r.total/days.length))}</div>
    ${calendar(ds)}
    <small class="legend">左右滑动翻页 · 点日期看详情 · — 缺记录 · * 部分</small></section>
    <div class="row subhead"><h2>${md(S.day)} · ${weekday(S.day)}</h2><b>${duration(d?.total)}</b></div>
    ${d?`${stats(one)}${rhythm(one,S.day)}<section>${head('当天应用',link('dayapps','查看全部'))}${rankRows(one.rank.slice(0,5))}</section>`:empty('当天没有可用记录。开启本机归档后，可以逐日积累更长的历史。')}`;
}
let listScope=[];
function distribution(r){
    if(!r.total)return '';
    return `<div class="stack">${categories.map(([k,,color])=>`<i style="background:${color};width:${(r.segments[k]||0)*100/r.total}%"></i>`).join('')}</div>
    <div class="keys">${categories.map(([k])=>`<button data-a="filter:${k}" aria-pressed="${S.filter===k}"><span>${tag(k)}</span><b>${duration(r.segments[k]||0)}</b></button>`).join('')}</div>`;
}


const auditTitle={only:'仅系统有记录的日期',gap:'时长有差异',events:'仅分时记录',system:'仅系统汇总',none:'暂无记录',both:'双来源',partial:'明细不全'};
function auditCard(r,a){
    const n=a.issues.length;
    const missing=a.missingDays.length;
    const unavailable=!a.matched.length;
    const title=data.systemError?'系统汇总暂不可用':unavailable?'没有可对照的系统汇总':n?`${n} 个应用值得核对`:missing||a.warn.length?'有些日期无法核对':'可比日期未见明显差异';
    return `<section class="audit">${head(title,btn('refresh','refresh','重新核对'))}
    <div class="row totals">${mini('分时明细 · '+r.dates.length+' 天',r.dates.length?duration(r.total):'—')}${mini('系统汇总 · '+a.matched.length+' 天',unavailable?'—':duration(a.total))}</div>
    ${missing?`<p>有 ${missing} 天只有系统汇总，不能还原具体使用时段。</p>`:''}
    ${a.warn.length?`<p>有 ${a.warn.length} 天的系统记录跨日或重叠，已跳过不可靠部分。</p>`:''}
    <p class="note">按天核对。系统有时长但当天明细缺少该应用，或相差至少 2 分钟且达较大值的 20%，就会标出。分屏、锁屏和系统延迟都可能造成差异。</p>
    <p class="note">两列各自合计，不相加。总览与报告使用分时明细；系统汇总只作参考，最多查近 30 天。</p></section>`;
}
function auditRows(rows){
    return rows.map(a=>`<button class="rank row" data-a="app:${esc(a.pkg)}">
        <span class="badge" style="--c:${info(a.k)[2]}">${esc(Array.from(a.name)[0])}</span>
        <span class="grow"><span class="row"><b class="cut">${esc(a.name)}</b><small class="${a.gap?'flag':''}">${a.status==='only'?'明细缺项':auditTitle[a.status]}</small></span>
        <span class="row subline"><span>明细 ${duration(a.ms)}</span><span>系统 ${duration(a.os)}</span></span></span>${icon('right',16)}</button>`).join('');
}
function appResults(){
    const q=S.q.toLowerCase().trim();
    const rows=listScope.filter(a=>(S.filter==null||S.filter===a.k)&&(a.name+' '+a.pkg).toLowerCase().includes(q)&&(!S.issues||a.gap));
    rows.sort((a,b)=>S.sort==='name'?a.name.localeCompare(b.name,'zh'):b[S.sort]-a[S.sort]||a.name.localeCompare(b.name,'zh'));
    if(!rows.length)return empty(q||S.filter!=null?'没有匹配项，试试清空筛选或搜索包名。':S.issues?'当前没有标记项。':'所选时段暂无记录。');
    if(S.view==='check')return auditRows(rows);
    if(S.view==='installed')return rows.map(a=>`<button data-a="app:${esc(a.pkg)}" class="rank row">
      <span class="badge" style="--c:${info(a.k)[2]}">${esc(Array.from(a.name)[0])}</span>
      <span class="grow"><span class="row"><b class="cut">${esc(a.name)}</b><small>${info(a.k)[1]}</small></span><small class="cut">${esc(a.pkg)}</small></span>
      <small class="value">${a.ms?duration(a.ms):a.os?'仅系统':'暂无记录'}</small>${icon('right',15)}</button>`).join('');
    const eventRows=rows.filter(a=>a.ms),other=rows.filter(a=>!a.ms);
    return (eventRows.length?rankRows(eventRows):'')+(other.length?`<h3 class="sysline">仅系统汇总 · 不计入明细</h3>${auditRows(other)}`:'');
}
function appsPage(){
    const ds=S.scope===0?[S.day]:sequence(offset(data.today,1-S.scope),S.scope);
    const r=digest(ds);
    const a=audit(ds,r);
    const installed=S.view==='installed',check=S.view==='check';
    listScope=installed?(data.installed||[]).map(pkg=>a.rows.get(pkg)):a.all.filter(row=>row.os||row.ms);
    const kinds=check?[['gap','按差异'],['ms','按明细'],['os','按系统']]:installed?[['name','按名称'],['ms','按时长']]:[['ms','按时长'],['opens','按进入次数'],['night','按夜间时长']];
    const catalog=`<section class="catalog">${head('可启动应用',`<b>${listScope.length} 个</b>`)}
    <p class="note">${data.catalogError?'未能读取应用列表，请刷新重试。':'列出当前用户下可从桌面启动的应用，即使没有记录也能改分类。隐藏应用、其他用户或安全文件夹可能不显示。'}</p></section>`;
    const summary=`<section>${head('时间去向',`<small>${r.rank.length} 个应用 · ${r.dates.length} 天明细</small>`)}${distribution(r)||empty('暂无分时明细')}
    <button data-a="view:check" class="row verify">${icon('search',17)}<span class="grow">${a.issues.length?a.issues.length+' 个应用待核对':a.matched.length?'与系统时长对照':'查看记录覆盖情况'}</span>${icon('right',16)}</button></section>`;
    return `${group('view',[['used','使用记录'],['installed','已安装'],['check','核对']],S.view)}
    ${group('scope',[[1,'今天'],[7,'近 7 天'],[30,'近 30 天'],...(S.scope===0?[[0,md(S.day)]]:[])],S.scope)}
    ${installed?catalog:check?auditCard(r,a):summary}
    <label class="search inline">${icon('search')}<input aria-label="搜索应用" type="search" placeholder="搜索应用名称或包名" value="${esc(S.q)}"></label>
    <section><div class="row filters">
    <select aria-label="分类筛选" data-key="filter">${options([['all','全部分类'],...categories],S.filter??'all')}</select>
    <select aria-label="应用排序" data-key="sort">${options(kinds,S.sort)}</select></div>
    ${check?`<button class="onlyFlag" data-a="issues" aria-pressed="${!!S.issues}">${S.issues?'显示全部':'只看待核对'} · ${a.issues.length}</button>`:''}
    <div id="results">${appResults()}</div></section><p class="note">点应用查看记录来源或改分类。进入次数按前台切换估算，不等于解锁次数。</p>`;
}
function auditDetail(a){
    const chart=a.h?`<div class="stats">${mini('分时用量',duration(a.ms))}${mini('夜间用量',duration(a.night))}${mini('进入次数',a.opens+' 次')}</div>
        <p>高峰 ${windowText(peak(a.h))}</p>`:'';
    if(S.tab!=='apps')return chart;
    const rows=a.mismatches.map(({day,ref,ms})=>`<div class="row subline"><b>${md(day)}</b><span>明细 ${duration(ms||null)}</span><span>系统 ${duration(ref)}</span></div>`).join('');
    return `${chart}<div class="compare"><b>${auditTitle[a.status]}</b>
        <p>分时 ${duration(a.ms)} · 系统 ${duration(a.os)}</p>
        ${rows||(!a.h?'<p class="note">本期暂无分时记录。使用该应用后，回到这里刷新即可，不必为它单独开启使用情况访问。</p>':'')}
        ${a.missing?`<p class="note">系统记录中有 ${a.missing} 天缺少全天明细。</p>`:''}</div>`;
}
function reviews(){
    const z=report(S.end,S.span), r=z.r;
    const sectionTitle=S.span===1?md(S.end)+' · '+weekday(S.end):rangeTitle(z.dates);
    const intro=`${group('span',[[1,'日报'],[7,'周报'],[30,'30 天']],S.span)}
    <section class="swipe recap">${calendarNav(sectionTitle,offset(S.end,-S.span)>=startLimit(),S.end<offset(data.today,-1))}`;
    const night=S.span===1?nightCard(S.end,true):'';
    if(!z.n)return intro+empty('这段时间还没有完整的每日记录。可左右滑动换一期，或到趋势查看部分数据。')+'</section>'+night+link('settings','报告设置');
    const compare=z.full?delta(z.avg,z.before,S.span===1?'比前一天':`比前 ${S.span} 天`):'样本未满，不做环比';
    const block=(i,title,items,alt)=>`<div class="block"><h3>${icon(i,19)}${title}</h3>${(items.length?items:[alt]).slice(0,3).map(t=>`<p>${esc(t)}</p>`).join('')}</div>`;
    return `${intro}<div class="row"><div><small>${S.span===1?'全天用屏':'日均用屏'}</small><div class="number">${bigTime(z.avg)}</div></div><small>${z.n}/${S.span} 天完整</small></div><div class="comparison">${compare}</div></section>
    ${night}
    <section>${head('这期观察',link('settings','推送设置'))}
    ${z.driver?`<div class="insight">${icon('trend',18)}<span>${esc(z.driver)}</span></div>`:''}
    ${block('check','值得保持',z.good,'目前还没有明显的改善信号。先把这期作为自己的基线。')}
    ${block('moon','值得留意',z.watch,'目前没有其他明显的变化。')}
    ${block('spark','下一小步',z.tips,'下一期再对比一下你最常用的应用。')}</section>
    <section>${head('作息线索',`<small>${S.span===1?'当天':'平均每天'}</small>`)}
    <div class="stats">${mini('早晨首次',Number.isFinite(z.first)?stamp(z.first):'—')}${mini('晚间结束',Number.isFinite(z.closeAvg)?(z.closeAvg>=1440?'次日 ':'')+stamp(z.closeAvg%1440):'—')}${mini(S.span===1?'夜间用量':'夜均用量',duration(z.nights.total/z.nights.n))}</div>
    <p class="note">早晨首次仅看 06:00–12:00。晚间结束按 18:00 至次日 06:00 的最后使用估算，不代表入睡时间。夜间用量按 ${data.settings.quiet}:00 至次日 06:00 统计，覆盖 ${z.nights.n} 晚。</p></section>
    <section>${head('用时最多',`<small>合计 ${duration(r.total)}</small>`)}${rankRows(r.rank.slice(0,5))}</section>`;
}

const options=(pairs,selected)=>pairs.map(([id,title])=>`<option value="${id}" ${id==selected?'selected':''}>${title}</option>`).join('');
const toggle=(k,title)=>`<button class="toggle" data-a="toggle:${k}" role="switch" aria-label="${title}" aria-checked="${data.settings[k]}"><i></i></button>`;
const setting=(title,control)=>`<div class="row setting"><b>${title}</b>${control}</div>`;
function settingsPage(){
    const s=data.settings;
    return `<section>${head('系统权限')}${setting('使用情况访问',link('usage',data.allowed?'已开启':'去开启'))}
    ${setting('报告通知',link('notice',s.notify?'已开启':'去开启'))}<p class="note">仅在本机分析前台使用记录。不读取屏幕内容、聊天消息或文件。</p></section>
    <section>${head('个人偏好')}${setting('每天用屏目标',link('goal',duration(s.goal*MIN)))}
    ${setting('夜间开始',`<select aria-label="夜间开始" data-key="quiet">${options([20,21,22,23].map(h=>[h,h+':00']),s.quiet)}</select>`)}
    ${setting('外观',`<select aria-label="外观" data-key="theme">${options([['system','跟随系统'],['light','浅色'],['dark','深色']],s.theme)}</select>`)}</section>
    <section>${head('定时复盘',icon('bell'))}
    ${!s.notify||!data.allowed?'<p class="note">需同时开启使用情况访问与通知，才会推送报告。</p>':''}
    ${setting('昨晚用屏 · 今晚建议',toggle('night','昨晚用屏提醒'))}
    <div class="row when"><small>每天 · 06:00 以后</small>
        <input type="time" min="06:00" required aria-label="昨晚用屏提醒时间" data-key="nightTime" value="${stamp(s.nightTime)}"></div>
    ${['daily','weekly'].map((k,i)=>setting(i?'周报 · 前 7 天':'日报 · 昨天',toggle(k,i?'周报':'日报'))+
        `<div class="row when">${i?`<select data-key="weekday" aria-label="周报星期">${options([2,3,4,5,6,7,1].map((v,j)=>[v,'每周'+'一二三四五六日'[j]]),s.weekday)}</select>`:'<small>每天</small>'}
        <input type="time" required aria-label="${i?'周报':'日报'}时间" data-key="${k}Time" value="${stamp(s[k+'Time'])}"></div>`).join('')}
    <p class="note">系统省电机制可能让推送稍晚送达。未满一天的记录不会触发日报。</p></section>
    <section>${head('数据与隐私',icon('lock'))}${setting('本机历史归档',toggle('history','本机历史归档'))}
    <p class="note">开启后，定期保存最多 120 个已结束日期的应用分时汇总。关闭后停止保存和显示历史归档，仍可查看系统近期记录。</p>
    <button class="danger" data-a="erase">清除归档并关闭</button></section>
    <section>${head('统计口径')}<p class="note">统计亮屏解锁状态下应用在前台的时间，不包含本应用和系统界面。多窗口只计最近切换的应用；系统事件缺失、跨时区时可能与三星数字健康不同。建议由本地规则生成，不判断睡眠或健康状况。</p></section>
    <small class="legend">${esc(data.title||'Screen Insight+ 3.2')}</small>`;
}

function onboarding(){
    return `<div class="welcome"><div class="art"><span></span><span></span><span></span><span></span><span></span><span></span><span></span></div>
    <h1>看看时间去了哪里</h1><p>从今天的使用节奏，到一周里最晚放下手机的那一晚。</p></div>
    <section>${head('先连接本机使用记录')}<p>在系统列表中只给 <b>${esc(data.title||"Screen Insight+")}</b> 开启「使用情况访问」。微信、小红书等不需要打开这个开关。</p><p class="note">这里列出的是能读取记录的应用，不是会被统计的应用。授权后，去「应用 → 核对」查看记录来源。</p>
    <button class="primary" data-a="usage">开启使用情况访问 ${icon('arrow')}</button>
    <button class="secondary" data-a="refresh">已开启，重新检查</button></section>
    <p class="note inline">${icon('lock',17)}不联网，不读取聊天内容。报告通知可以之后再开。</p>`;
}
function modal(){
    if(!S.modal)return '';
    let body;
    if(S.modal==='goal'){
        const val=data.settings.goal;
        body=`<h2>每天想用多久？</h2><p>目标用于对照，不会锁定应用。</p>
        <div class="goalinput"><label><input id="gh" type="number" min="0" max="24" value="${Math.floor(val/60)}">小时</label>
        <label><input id="gm" type="number" min="0" max="59" value="${val%60}">分钟</label></div>
        <button class="primary" data-a="savegoal">保存目标</button>`;
    }else{
        const pkg=S.modal;
        const d=S.tab==='report'?report(S.end,S.span).r:S.tab==='apps'?{apps:new Map(listScope.map(a=>[a.pkg,a]))}:digest([S.tab==='trend'?S.day:data.today]);
        const app=d.apps.get(pkg);
        if(!app){S.modal=null;return '';}
        body=`<h2 class="cut">${esc(app.name)}</h2><small>${esc(pkg)}</small>
        ${auditDetail(app)}<h3>应用分类</h3>
        <div class="picks">${categories.map(([id])=>`<button data-a="category:${id}" aria-pressed="${id===app.k}">${tag(id)}</button>`).join('')}</div>
        <button class="secondary" data-a="category:99">自动识别 · ${info(data.auto[pkg])[1]}</button>`;
    }
    return `<div class="veil" data-a="close"></div><article role="dialog" aria-modal="true"><div class="dismiss">${btn('close','close','关闭')}</div>${body}</article>`;
}
function paint(reset=false){
    const pos=reset?0:window.scrollY;
    document.documentElement.className=data.settings.theme==='dark'||(data.settings.theme==='system'&&data.dark)?'dark':'';
    const settings=S.tab==='settings';
    const page=settings?settingsPage:!data.allowed?onboarding:({home,trend:trends,apps:appsPage,report:reviews})[S.tab];
    $('#content').innerHTML=toolbar()+`<main>${data.error?`<p class="alert">${esc(data.error)}</p>`:''}${page()}</main>`+(settings||!data.allowed?'':nav());
    $('#modal').innerHTML=modal();
    document.body.classList.toggle('freeze',!!S.modal);
    window.scrollTo(0,pos);
}
window.receive=payload=>{
    const previous=data?.today;
    data=payload;
    if(!S.day||S.day===previous||S.day>data.today)S.day=data.today;
    if(!S.end||(!data.end&&S.end===offset(previous||data.today,-1))||S.end>=data.today)S.end=offset(data.today,-1);
    if(data.end)Object.assign(S,{tab:'report',end:data.end,span:data.span,modal:null});
    if(!data.allowed)S.modal=null;
    paint(!!data.end);
    if(data.focusNight)$('#night')?.scrollIntoView();
};
window.failed=()=>{
    $('#content').innerHTML='<main><section><h2>未能加载本机记录</h2><p>检查系统使用情况访问后，再试一次。</p><button class="primary" data-a="usage">检查授权</button><button class="secondary" data-a="refresh">重试</button></section></main>';
    $('#modal').innerHTML='';
    document.body.classList.remove('freeze');
};
let noticeTimer;
function toast(txt){
    $('#toast').textContent=txt; $('#toast').className='show';
    clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>$('#toast').className='',1900);
}
function set(key,value){
    data.settings[key]=value;
    Device.save(key,String(value));
}
window.back=()=>{
    if(!data)return false;
    if(S.modal)S.modal=null;
    else if(S.tab==='settings')S.tab=S.returnTo;
    else if(S.tab!=='home'&&!data.end){S.tab='home';S.hour=-1;S.sort='ms';}
    else return false;
    paint();return true;
};
function step(direction){
    if(S.tab==='report'){
        let next=offset(S.end,direction*S.span);
        if(next>=data.today)next=offset(data.today,-1);
        if(next>=startLimit())S.end=next;
    }else{
        let next;
        if(S.mode==='week')next=offset(S.day,direction*7);
        else{
            const ds=bounds(S.day,S.mode);
            const target=bounds(direction>0?offset(ds[ds.length-1],1):offset(ds[0],-1),'month');
            next=target[Math.min(+S.day.slice(-2),target.length)-1];
        }
        S.day=next>data.today?data.today:next<startLimit()?startLimit():next;
        S.hour=-1;
    }
}

document.addEventListener('click',event=>{
    const button=event.target.closest('[data-a]');
    if(!button||button.disabled)return;
    const [action,v]=button.dataset.a.split(':');
    let reset=false;
    switch(action){
        case 'refresh':Device.reload();toast('正在刷新本机记录');return;
        case 'notice':case 'usage':Device.permission(action);return;
        case 'back':case 'close':window.back();return;
        case 'settings':S.returnTo=S.tab;S.tab='settings';reset=true;break;
        case 'tab':Object.assign(S,{tab:v,view:'used',issues:false,sort:'ms',hour:-1,q:'',scope:1,filter:null});reset=true;break;
        case 'goal':S.modal='goal';break;
        case 'savegoal':{
            const h=$('#gh').valueAsNumber,m=$('#gm').valueAsNumber,total=h*60+m;
            if(!Number.isInteger(h)||!Number.isInteger(m)||m<0||m>59||h<0||total<15||total>1440){toast('请选择 15 分钟至 24 小时');return;}
            set('goal',total);S.modal=null;toast('已保存目标');break;
        }
        case 'app':S.modal=v;break;
        case 'category':
            Device.categorize(S.modal,+v);
            if(+v===99)delete data.cats[S.modal];else data.cats[S.modal]=+v;
            S.modal=null;toast('分类已更新');break;
        case 'toggle':
            set(v,!data.settings[v]);
            if(v!=='history'&&data.settings[v]&&!data.settings.notify)toast('请在上方开启系统通知');
            break;
        case 'erase':Device.erase();return;
        case 'hour':S.hour=S.hour===+v?-1:+v;break;
        case 'mode':S.mode=v;break;
        case 'step':step(+v);break;
        case 'day':S.day=v;S.hour=-1;break;
        case 'today':S.day=data.today;S.hour=-1;break;
        case 'dayapps':Object.assign(S,{tab:'apps',view:'used',issues:false,scope:0,filter:null,q:'',sort:'ms'});reset=true;break;
        case 'todaycheck':
            Object.assign(S,{tab:'apps',scope:1,view:'check',issues:false,filter:null,q:'',sort:'gap'});reset=true;break;
        case 'view':
            Object.assign(S,{view:v,issues:false,filter:null,q:'',sort:v==='check'?'gap':v==='installed'?'name':'ms'});
            reset=true;break;
        case 'issues':S.issues=!S.issues;break;
        case 'scope':S.scope=+v;S.filter=null;S.issues=false;break;
        case 'all':S.filter=null;break;
        case 'filter':S.filter=S.filter===+v?null:+v;break;
        case 'night':
            Object.assign(S,{tab:'report',span:1,end:offset(data.today,-1),sort:'ms'});
            paint(true);$('#night')?.scrollIntoView();return;
        case 'span':S.span=+v;S.tab='report';S.end=offset(data.today,-1);reset=true;break;
        default:return;
    }
    paint(reset);
});
document.addEventListener('input',e=>{
    if(e.target.type==='search'){S.q=e.target.value;$('#results').innerHTML=appResults();}
});
document.addEventListener('change',e=>{
    const el=e.target,k=el.dataset.key;
    if(!k)return;
    let v=el.value;
    if(k==='sort')S.sort=v;
    else if(k==='filter')S.filter=v==='all'?null:+v;
    else {
        if(el.type==='time'){
            if(!v){paint();return;}
            const [h,m]=v.split(':');v=+h*60+(+m);
            if(k==='nightTime'&&v<360){toast('06:00 汇总完成后才能提醒');paint();return;}
        }else if(k!=='theme')v=+v;
        set(k,v);toast('设置已保存');
    }
    paint();
});
let swipe;
document.addEventListener('touchstart',e=>{
    swipe=e.touches.length===1&&e.target.closest('.swipe')?e.touches[0]:null;
},{passive:true});
document.addEventListener('touchend',e=>{
    if(!swipe)return;
    const dx=e.changedTouches[0].clientX-swipe.clientX,dy=e.changedTouches[0].clientY-swipe.clientY;
    swipe=null;
    if(Math.abs(dx)>46&&Math.abs(dx)>Math.abs(dy)*1.5){step(dx>0?-1:1);paint();}
},{passive:true});

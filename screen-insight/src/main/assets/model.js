'use strict';
const MIN=60000,HOUR=60*MIN;
const categories=[
    [2,'股票投资','#db9952'],[1,'工作学习','#30947e'],[-1,'娱乐','#ee8069'],
    [3,'微信社交','#8495ec'],[4,'事务处理','#ad82c1'],[0,'未分类','#9ba9aa']
];
let data;
const sum=items=>items.reduce((n,x)=>n+x,0);
const pad=n=>String(n).padStart(2,'0');
const iso=day=>new Date(day+'T00:00:00Z');
function offset(day,n) {
    const t=iso(day);
    t.setUTCDate(t.getUTCDate()+n);
    return t.toISOString().slice(0,10);
}
const sequence=(day,len)=>Array.from({length:len},(_,i)=>offset(day,i));
const weekIndex=day=>(iso(day).getUTCDay()+6)%7;
const weekday=day=>'周'+'一二三四五六日'[weekIndex(day)];
const md=day=>`${+day.slice(5,7)}月${+day.slice(-2)}日`;
const stamp=mins=>mins==null||mins<0?'—':pad(Math.floor(mins/60))+':'+pad(mins%60);
function duration(ms,compact=false) {
    if(ms==null||!Number.isFinite(ms))return '—';
    let n=Math.floor(Math.abs(ms)/MIN);
    if(ms && !n)return compact?'<1m':'不足1分';
    let h=Math.floor(n/60),m=n%60;
    if(compact)return h?h+'h'+(m?pad(m):''):m+'m';
    return (h?h+'小时':'')+(!h||m?m+'分':'');
}
const cat=pkg=>data.cats[pkg]===undefined?data.auto[pkg]||0:data.cats[pkg];
const info=id=>categories.find(row=>row[0]===id)||categories[5];
const complete=day=>day<data.today && data.days[day] && !data.days[day].partial;
const zeros=()=>Array(24).fill(0);
const late=hours=>sum(hours.slice(0,6))+sum(hours.slice(data.settings.quiet));
const peak=hours=>Math.max(...hours)?hours.indexOf(Math.max(...hours)):-1;
const windowText=h=>h<0?'暂无记录':`${pad(h)}:00–${pad(h+1)}:00`;
function digest(dates,onlyPkg=null) {
    const res={total:0,unlocks:0,h:zeros(),apps:new Map(),dates:[],segments:{},first:Infinity,last:-1};
    for(const date of dates){
        const day=data.days[date];
        if(!day)continue;
        res.dates.push(date);
        res.unlocks+=day.unlocks;
        for(const [pkg,a] of Object.entries(day.apps)){
            if(onlyPkg && onlyPkg!==pkg)continue;
            const k=cat(pkg);
            const app=res.apps.get(pkg)||{pkg,name:data.labels[pkg]||pkg,k,ms:0,opens:0,night:0,h:zeros()};
            res.apps.set(pkg,app);
            res.first=Math.min(res.first,a.first);
            res.last=Math.max(res.last,a.last);
            res.total+=a.ms; app.ms+=a.ms; app.opens+=a.opens; app.night+=late(a.h);
            res.segments[k]=(res.segments[k]||0)+a.ms;
            for(let h=0;h<24;h++){app.h[h]+=a.h[h];res.h[h]+=a.h[h];}
        }
    }
    if(!isFinite(res.first))res.first=-1;
    res.rank=Array.from(res.apps.values()).sort((a,b)=>b.ms-a.ms);
    res.night=late(res.h);
    res.peak=peak(res.h);
    return res;
}
function bounds(anchor,mode){
    if(mode==='day')return [anchor];
    if(mode==='week')return sequence(offset(anchor,-weekIndex(anchor)),7);
    const begin=anchor.slice(0,8)+'01';
    const next=iso(begin);
    next.setUTCMonth(next.getUTCMonth()+1);
    return sequence(begin,(next-iso(begin))/86400000);
}
function delta(value,prior,prefix='比上期'){
    const n=value-prior;
    return Math.abs(n)<MIN?`${prefix}基本持平`:`${prefix}${n>0?'多':'少'}${duration(n)}`;
}
// Keep a night together (18:00–06:00); never present last screen use as sleep.
function closing(date){
    const next=offset(date,1);
    if(!complete(date)||(!complete(next)&&!(next===data.today&&data.now>=360&&data.days[next]&&!data.days[next].partial)))return null;
    const early=Math.max(-1,...Object.values(data.days[next].apps).map(a=>a.early));
    const evening=Math.max(-1,...Object.values(data.days[date].apps).map(a=>a.evening));
    return early>=0?1440+early:evening<0?null:evening;
}
function morning(date){
    const start=Math.min(Infinity,...Object.values(data.days[date].apps)
        .map(a=>a.morning).filter(v=>v>=360&&v<720));
    return Number.isFinite(start)?start:null;
}
function nightTotals(dates){
    const byApp=new Map();
    let total=0,n=0;
    for(const date of dates){
        const night=data.nights?.[date];
        if(!night)continue;
        n++;total+=night.before+night.after;
        for(const [pkg,ms] of Object.entries(night.usage))
            byApp.set(pkg,(byApp.get(pkg)||0)+ms);
    }
    const rank=Array.from(byApp,([pkg,night])=>({pkg,night,name:data.labels[pkg]||pkg,k:cat(pkg)}))
        .sort((a,b)=>b.night-a.night);
    return {n,total,rank};
}
function report(end,span){
    const dates=sequence(offset(end,1-span),span), prev=dates.map(d=>offset(d,-span));
    const r=digest(dates.filter(complete)), p=digest(prev.filter(complete));
    const n=r.dates.length, full=n===span&&p.dates.length===span;
    const avg=r.total/n, before=p.total/span;
    let driver='';
    if(full){
        const changes=Array.from(new Set([...r.apps.keys(),...p.apps.keys()]),pkg=>({
            name:data.labels[pkg]||pkg,
            ms:((r.apps.get(pkg)?.ms||0)-(p.apps.get(pkg)?.ms||0))/n
        })).sort((a,b)=>Math.abs(b.ms)-Math.abs(a.ms));
        const biggest=changes[0];
        if(biggest&&Math.abs(biggest.ms)>=MIN)
            driver=`变化最大的是 ${biggest.name}，${span===1?'':'日均'}${biggest.ms>0?'增加':'减少'} ${duration(biggest.ms)}。`;
    }
    const good=[], watch=[], tips=[];
    const hits=r.dates.filter(d=>data.days[d].total<=data.settings.goal*MIN).length;
    const lead=span===1?'':'日均';
    const firsts=r.dates.map(morning).filter(v=>v!=null);
    const oldFirsts=p.dates.map(morning).filter(v=>v!=null);
    const mean=xs=>Math.round(sum(xs)/xs.length);
    const closeTimes=r.dates.map(closing).filter(x=>x!=null), lastTimes=p.dates.map(closing).filter(x=>x!=null);
    const closeAvg=mean(closeTimes);
    const nights=nightTotals(r.dates),priorNights=nightTotals(p.dates);
    const nightLeader=nights.rank[0];
    if(!n)return {r,n,dates,span,full:false};
    if(full && closeTimes.length===span && lastTimes.length===span){
        const diff=closeAvg-mean(lastTimes);
        if(Math.abs(diff)>=5){
            (diff<0?good:watch).push(`晚间最后用机${span>1?'平均':''}${diff<0?'提前':'推迟'}了 ${duration(diff*MIN)}，到 ${closeAvg>=1440?'次日 ':''}${stamp(closeAvg%1440)}。`);
            if(diff<0)tips.push('最近早上感觉有变化吗？如果更轻松，可以把这个收尾时间再保持几天。');
        }
    }
    if(full&&nights.n===span&&priorNights.n===span&&Math.abs(nights.total-priorNights.total)>=5*MIN*span){
        (nights.total<priorNights.total?good:watch).push(`夜间${span===1?'':'每晚平均'}${delta(nights.total/n,priorNights.total/span,span===1?'比前一晚':'比上期')}。`);
    }
    if(hits)good.push(span===1?`达到了用屏目标${avg<data.settings.goal*MIN?'，还剩 '+duration(data.settings.goal*MIN-avg):''}。`:`有 ${hits} 天控制在目标内，记录了 ${n} 天。`);
    if(full&&avg<before-MIN)good.push(`${lead}用屏少了 ${duration(before-avg)}。`);
    if(avg>data.settings.goal*MIN)watch.push(`${lead}比目标多 ${duration(avg-data.settings.goal*MIN)}。`);
    if(span>1&&nightLeader&&nightLeader.night>=5*MIN){
        const name=nightLeader.name;
        watch.unshift(`夜间用得最多的是 ${name}，共 ${duration(nightLeader.night)}。`);
        const quiet=stamp(data.settings.quiet*60);
        tips.unshift(({
            '-1':`今晚把 ${name} 的最后一段缩短 10 分钟，${quiet} 前留个书签或关掉自动播放。`,
            1:`如果在用 ${name} 赶进度，试试先写下明天的第一步，让今晚有个收尾。`,
            2:`如果是跨时区看盘，可以在 ${name} 设价格提醒，减少夜里反复查看。`,
            3:`不着急的消息留到早上，${quiet} 后试试只为重要联系人保留提醒。`,
            4:`看看 ${name} 里的事能不能挪到饭后集中处理，少一次临睡前的惦记。`
        })[nightLeader.k]||`想想夜里打开 ${name} 是为了什么？给它选个分类，下次就能看到更具体的建议。`);
    } else if(span>1&&nights.n===span&&nights.total===0)good.unshift('这些晚上都没有夜间用屏记录。');
    if(span>1){
        const we=r.dates.filter(d=>weekIndex(d)>=5),wd=r.dates.filter(d=>weekIndex(d)<5);
        if(we.length&&wd.length){
            const rest=digest(we), work=digest(wd);
            const weekendWork=(rest.segments[1]||0)/we.length;
            if(weekendWork>=30*MIN)watch.push(`周末工作学习日均 ${duration(weekendWork)}，是主动学习还是工作延续到了休息日？`);
            else (rest.total/we.length<=work.total/wd.length?good:watch).push(`周末日均${delta(rest.total/we.length,work.total/wd.length,'比工作日')}。`);
        }
    }
    if(full&&firsts.length===span&&oldFirsts.length===span){
        const shift=mean(firsts)-mean(oldFirsts);
        if(Math.abs(shift)>=5)watch.push(`早晨首次用机${span>1?'平均':''}${shift<0?'提前':'推迟'} ${duration(shift*MIN)}。`);
    }
    if(!tips.length && r.rank.length)tips.push(`用屏最集中在 ${windowText(r.peak)}。下次打开 ${r.rank[0].name} 前，先想好什么时候结束。`);
    return {dates,r,n,span,full,avg,before,driver,good,watch,tips,hits,closeAvg,first:mean(firsts),closeCount:closeTimes.length,nights};
}

// A system bucket can cover a different interval. Only compare identical dates.
// Totals are never combined across the two sources, not even for system-only apps.
function audit(dates,detail){
    const system=data.system||{}, used=detail.apps;
    const keys=new Set([...used.keys(),...(data.installed||[])]);
    const matched=dates.filter(d=>system[d]);
    const warn=dates.filter(d=>data.skipped?.includes(d));
    for(const d of matched)for(const pkg of Object.keys(system[d]))keys.add(pkg);
    const rows=new Map();
    for(const pkg of keys){
        const app=used.get(pkg);
        let os=0,only=0,missing=0,gap=0;
        const mismatches=[];
        for(const day of matched){
            const ref=system[day][pkg]||0;
            os+=ref;
            if(!ref)continue;
            const detailDay=data.days[day],ms=detailDay?.apps[pkg]?.ms||0;
            if(!detailDay){missing++;continue;}
            if(!ms)only++;
            const diff=Math.abs(ref-ms);
            if(!ms || (diff>=2*MIN && diff>=Math.max(ref,ms)*.2)){
                gap+=diff;
                mismatches.push({day,ref,ms});
            }
        }
        const status=only?'only':gap?'gap':!app&&os?'system':!app?'none':!os?'events':missing?'partial':'both';
        rows.set(pkg,{pkg,k:cat(pkg),name:data.labels[pkg]||pkg,ms:null,opens:null,night:null,...app,
            os:os||null,status,mismatches,gap,missing});
    }
    const all=Array.from(rows.values());
    const issues=all.filter(a=>a.gap>0);
    const sys=all.filter(a=>a.os);
    const total=sum(sys.map(a=>a.os));
    return {rows,all,matched,warn,issues,sys,total,dates,missingDays:matched.filter(d=>!data.days[d])};
}

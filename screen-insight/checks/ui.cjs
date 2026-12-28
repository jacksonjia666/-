const fs=require('node:fs'), assert=require('node:assert/strict'),{chromium}=require('playwright');
const file=name=>fs.readFileSync(__dirname+'/../src/main/assets/'+name,'utf8');
const html=file('index.html').replace('/*STYLE*/',()=>file('ui.css')).replace('/*MODEL*/',()=>file('model.js')).replace('/*APP*/',()=>file('app.js'));
function fixture(){
    const today='2026-12-27',days={},labels={chat:'ChatGPT',wechat:'微信',book:'小红书',market:'TradingView',admin:'日历',tools:'浏览器'};
    const auto={chat:1,wechat:3,book:-1,market:2,admin:4,tools:0};
    for(let i=0;i<70;i++){
        const date=new Date(Date.parse(today)-86400000*i).toISOString().slice(0,10);
        const d=days[date]={apps:{},total:0,unlocks:i?25+i%13:31};
        const hours=[0,0,0,0,0,0,0,7,14,8,5,18,29,12,6,8,19,12,7,22,17,4,0,0];
        if(i){hours[0]=i>7?12:0;hours[23]=i>7?16:6;hours[21]=12;hours[22]=9;}
        hours.forEach((m,h)=>{
            if(!m)return;
            const pkg=h>=22||h===0?'book':['chat','wechat','market','tools','chat','admin','chat','book','wechat','chat','book','chat','wechat','market','book'][h-7];
            const a=d.apps[pkg]||={h:Array(24).fill(0),ms:0,opens:0,first:h*60+2,last:-1,early:-1,evening:-1};
            const len=i?Math.floor(m*(.6+(i*3%11)/12)):m;
            const ms=len*60000;
            a.ms+=ms;d.total+=ms;a.h[h]=ms;a.opens++;a.last=h*60+len+2;
            if(h<6)a.early=a.last;
            if(h>=6&&h<12&&a.morning==null)a.morning=h*60+2;
            if(h>=18)a.evening=a.last;
        });
    }
    const system={[today]:Object.fromEntries(Object.entries(days[today].apps).map(([p,a])=>[p,a.ms]))};
    system[today].wechat+=20*60000;
    system[today].missing=12*60000;
    system[today].tools+=20000;
    labels.missing='阅读器';labels.unused='还没打开的应用';
    const installed=Object.keys(labels);
    const nights={
        '2026-12-26':{before:20*60000,after:25*60000,last:1465,top:'book',topMs:45*60000,
            usage:{book:45*60000},tip:'今晚试试午夜前关掉自动播放，少看最后 15 分钟。'},
        '2026-12-25':{before:30*60000,after:30*60000,last:1470,top:'chat',topMs:60*60000,
            usage:{chat:60*60000},tip:'如果是在赶进度，今晚把下一步记下来，留给明早继续。'}
    };
    return {title:'Screen Insight+ 3.2',allowed:true,days,nights,auto,cats:{},system,installed,labels,today,now:1278,settings:{goal:240,quiet:23,theme:'system',history:true,notify:true,night:true,nightTime:480,daily:true,weekly:true,dailyTime:540,weeklyTime:1140,weekday:1}};
}
(async()=>{
    const browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined});
    try{
        const page=await browser.newPage({viewport:{width:393,height:852},hasTouch:true,isMobile:true});
        const errors=[];
        page.on('pageerror',e=>{console.log(e);errors.push(e);});
        page.setDefaultTimeout(2500);
        await page.setContent(html);
        await page.evaluate(()=>{
            window.log=[];
            window.Device={save:(...v)=>log.push(v),permission:v=>log.push(v),reload:()=>{},categorize:(...v)=>log.push(v)};
        });
        const data=fixture();
        const receive=packet=>page.evaluate(v=>window.receive(v),packet);
        const click=key=>page.locator(`[data-a="${key}"]`).first().click();
        const shot=async name=>{
            assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),name+' overflow');
            if(process.env.PREVIEW)await page.screenshot({path:process.env.PREVIEW+'/'+name+'.png',style:'#toast{display:none!important}'});
        };
        await receive({...data,allowed:false});
        await shot('welcome');await click('usage');
        await receive(data);
        await shot('home');
        for(const [width,total,goal,expected] of [[360,246,240,'103%'],[320,1439,15,'9593%'],[393,240,240,'100%'],[412,0,240,'0%']]){
            await page.setViewportSize({width,height:780});
            await page.evaluate(([total,goal])=>{
                data.days[data.today].total=total*60000;
                data.settings.goal=goal;
                paint(true);
            },[total,goal]);
            assert.deepEqual(await page.locator('.gauge text').allTextContents(),[expected,'目标占比']);
            assert(await page.evaluate(()=>Array.from(document.querySelectorAll('.gauge text')).every(el=>{
                const b=el.getBBox();
                const x=Math.max(Math.abs(b.x-60),Math.abs(b.x+b.width-60));
                const y=Math.max(Math.abs(b.y-60),Math.abs(b.y+b.height-60));
                return Math.hypot(x,y)<40.5;
            })),'gauge clearance '+expected);
            await shot('ring-'+width);
        }
        await page.setViewportSize({width:393,height:852});
        await receive(data);
        await click('night');await shot('night');
        assert.equal(await page.evaluate(()=>S.span),1);
        assert.match(await page.locator('#night').innerText(),/比前一晚少15分/);
        assert.match(await page.locator('#night').innerText(),/00:25/);
        await click('step:-1');
        assert.match(await page.locator('#night').innerText(),/赶进度/);
        await receive({...data,end:'2026-12-26',span:1,focusNight:true});
        assert.match(await page.locator('#night').innerText(),/45分/);
        await click('settings');
        await click('toggle:night');
        await page.locator('[data-key=nightTime]').fill('05:59');
        assert.equal(await page.locator('[data-key=nightTime]').inputValue(),'08:00');
        await page.locator('[data-key=nightTime]').fill('08:15');
        await click('toggle:night');
        assert.deepEqual(await page.evaluate(()=>log.splice(1)),[['night','false'],['nightTime','495'],['night','true']]);
        await shot('night-settings');
        await click('back');await click('tab:home');
        await receive({...data,nights:{},now:359});
        assert.match(await page.locator('.nightCard').innerText(),/还没结束/);
        await receive(data);
        await click('todaycheck');
        assert.equal(await page.evaluate(()=>S.view),'check');
        await click('tab:home');
        await click('hour:9');assert.match(await page.locator('.insight').innerText(),/09:00/);
        await click('goal');await page.fill('#gh','5');await click('savegoal');
        await click('tab:trend');await shot('week');
        assert.equal(await page.locator('.calendar button').count(),7);
        await page.evaluate(()=>{
            const el=document.querySelector('.swipe');
            const point=x=>new Touch({identifier:0,target:el,clientX:x,clientY:90});
            el.dispatchEvent(new TouchEvent('touchstart',{bubbles:true,touches:[point(30)]}));
            el.dispatchEvent(new TouchEvent('touchend',{bubbles:true,changedTouches:[point(280)]}));
        });
        assert.equal(await page.evaluate(()=>S.day),'2026-12-20');
        await click('today');await click('mode:month');await shot('month');
        await click('day:2026-12-01');await click('step:-1');
        assert.equal(await page.evaluate(()=>S.day),'2026-11-01');
        await click('tab:apps');await shot('apps');await page.fill('.search input','chat');
        await click('app:chat');await shot('app');await click('category:4');
        assert.equal(await page.evaluate(()=>cat("chat")),4);

        await click('view:installed');await shot('catalog');
        assert.equal(await page.locator('#results .rank').count(),8);
        await page.fill('.search input','没打开');
        await click('app:unused');
        assert.match(await page.locator('.compare').innerText(),/暂无记录/);
        await click('category:2');
        assert.equal(await page.evaluate(()=>cat("unused")),2);
        await click('view:check');await shot('comparison');
        await click('issues');
        assert.equal(await page.locator('#results .rank').count(),2);
        await click('app:missing');await shot('mismatch');
        assert.match(await page.locator('.compare').innerText(),/系统 12分/);
        await page.getByRole('button',{name:'关闭',exact:true}).click();
        assert.equal(await page.locator('[role=dialog]').count(),0);
        await click('scope:7');
        assert.equal(await page.evaluate(()=>digest([data.today]).total),data.days[data.today].total);
        await click('view:used');
        await page.locator('[data-key=filter]').selectOption('0');
        assert.equal(await page.locator('[data-a="app:missing"]').count(),1);
        await click('tab:report');await shot('report');

        assert.equal(await page.evaluate(()=>bounds("2024-02-29","month").length),29);
        assert.equal(await page.evaluate(()=>report('2026-12-26',7).full),true);
        assert.match(await page.evaluate(()=>report('2026-12-26',7).driver),/变化最大/);
        assert.equal(await page.evaluate(()=>report('2026-12-15',7).first),422);
        await click('settings');await shot('settings');
        await click('toggle:daily');await page.locator('[data-key=weeklyTime]').fill('17:48');
        await page.locator('[data-key=theme]').selectOption('dark');
        await click('back');await shot('dark');
        assert.deepEqual(await page.evaluate(()=>log),['usage',['goal','300'],['chat',4],['unused',2],['daily','false'],['weeklyTime','1068'],['theme','dark']]);
        data.today='2026-12-28';
        await receive({...data,span:1,end:'2026-12-27'});
        assert.equal(await page.evaluate(()=>S.end),'2026-12-27');
        assert.match(await page.locator('.period').innerText(),/周日/);
        delete data.days['2026-12-24'];
        assert.equal(await page.evaluate(()=>report("2026-12-27",1).n),1);
        data.labels.book='<img src=x onerror="throw true">这是个非常非常长的应用名称';
        await receive(data);
        assert.equal(await page.evaluate(()=>report("2026-12-27",7).full),false);
        assert.equal(await page.locator('img').count(),0);
        await page.setViewportSize({width:320,height:650});
        for(const tab of ['home','apps','trend','report']){await click('tab:'+tab);await shot('small-'+tab);}

        await click('tab:apps');
        await click('view:check');await shot('check-small');
        await receive({...data,days:{},nights:{},system:{},systemError:true,catalogError:true,installed:[]});
        assert.match(await page.locator('.audit').innerText(),/暂不可用/);
        await click('view:installed');
        assert.match(await page.locator('.catalog').innerText(),/未能读取/);

        for(const tab of ['home','apps','trend','report']){await click('tab:'+tab);await shot('empty-'+tab);}
        assert.deepEqual(errors,[]);
        console.log('Passed: permission CTA, goals, hour, swipe, month, category, reports, settings, theme, Monday, XSS, gaps, empty and narrow displays');
    }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});

package com.jackson.screeninsight;

import java.time.*;

public class TimelineTest {
    static final ZoneId Z=ZoneId.of("Australia/Sydney");
    static long stamp(String local){return LocalDateTime.parse(local).atZone(Z).toInstant().toEpochMilli();}
    static void eq(long actual,long expected){
        if(actual!=expected)throw new AssertionError(actual+" != "+expected);
    }
    public static void main(String[] args){
        long t=stamp("2026-12-27T23:40"), min=60000;
        LocalDate sun=LocalDate.of(2026,12,27),mon=sun.plusDays(1);
        Timeline a=new Timeline(Z,t,t+140*min,"self");
        a.event(1,t,"book","A");
        a.event(1,t+25*min,"chat","B");
        a.event(2,t+27*min,"book","A");
        a.event(16,t+32*min,null,null);
        a.event(17,t+33*min,null,null);
        a.event(15,t+45*min,null,null);
        a.event(18,t+55*min,null,null);
        a.event(1,t+85*min,"self","main");
        a.finish();
        eq(a.days.get(sun).total,20*min);
        eq(a.days.get(mon).total,42*min);
        eq(a.days.get(mon).unlocks,1);
        eq(a.days.get(mon).apps.get("chat").hours[1],5*min);
        eq(a.days.get(mon).apps.get("book").opens,0);
        Night night=new Night();
        night.add("book",22,4*min,23*60,23,false);
        night.add("book",0,7*min,5,23,false);
        night.add("book",23,20*min,1440,23,false);
        night.add("book",0,25*min,25,23,true);
        night.add("book",6,4*min,370,23,true);
        night.add("night",23,40*min,1400,23,true);
        eq(night.before,20*min);eq(night.after,25*min);
        eq(night.last,1465);eq(night.total(),45*min);eq(night.topMs,45*min);
        if(!night.tip(-1,23).contains("15 分钟")||!night.tip(1,23).contains("赶进度"))
            throw new AssertionError("personalized tips");
        night.add("chat",1,46*min,115,23,true);
        if(!night.top.equals("chat"))throw new AssertionError("overnight leader");
        eq(night.last,1555);
        if(Night.ready(true,true,true,359)||Night.ready(true,false,true,500)
            ||Night.ready(false,true,false,500)||!Night.ready(true,true,true,360)
            ||!Night.ready(true,true,false,1))throw new AssertionError("night coverage");
        Night earlyNight=new Night();
        if(!earlyNight.tip(0,20).contains("没用手机"))throw new AssertionError("zero usage");
        earlyNight.add("book",20,min,1201,20,false);
        eq(earlyNight.total(),min);
        eq(earlyNight.last,1201);
        if(a.covered(sun)||!a.covered(mon))throw new AssertionError("partial coverage");
        for(String date:new String[]{"2026-10-04","2026-04-05"}){
            LocalDate d=LocalDate.parse(date);
            long start=stamp(date+"T00:00"), end=stamp(d.plusDays(1)+"T00:00");
            Timeline b=new Timeline(Z,start,end,"self");
            b.event(1,start,"test","A");
            b.finish();
            eq(b.days.get(d).total,(date.contains("-10-")?23:25)*60*min);
            eq(b.days.get(d).apps.get("test").hours[2],date.contains("-10-")?0:120*min);
        }
        eq(Category.guess("com.xingin.xhs"),-1);eq(Category.guess("com.openai.chatgpt"),1);
        eq(Category.guess("com.tencent.mm"),3);eq(Category.guess("com.tradingview"),2);
        eq(Category.guess("com.android.settings"),4);
        DayTotals refs=new DayTotals(Z,mon,stamp("2026-12-28T11:30"));
        long start=stamp("2026-12-28T00:00");
        refs.accept("chat",start,start+360*min,30*min);
        refs.accept("chat",start,start+380*min,35*min);
        refs.accept("other",start,start+500*min,0);
        refs.accept("invalid",start,start+500*min,801*min);
        refs.accept("spans",start-min,start+min,2*min);
        refs.accept("old",refs.from()-60000,refs.from(),100);
        eq(refs.byDay.size(),1);eq(refs.byDay.get(mon).size(),1);
        eq(refs.byDay.get(mon).get("chat"),35*min);
        if(!refs.skipped.contains(sun)||!refs.skipped.contains(mon))throw new AssertionError("range guard");
        if(Timeline.included("com.jackson.screeninsight","com.jackson.screeninsight.plus")||
            Timeline.included("com.android.systemui","self")||!Timeline.included("com.tencent.mm","self"))
            throw new AssertionError("exclusions");
        DayTotals dst=new DayTotals(Z,LocalDate.parse("2026-04-06"),stamp("2026-04-06T10:00"));
        dst.accept("a",stamp("2026-04-05T00:00"),stamp("2026-04-06T00:00"),25*60*min);
        eq(dst.byDay.get(LocalDate.parse("2026-04-05")).get("a"),25*60*min);
        System.out.println("Passed: overnight totals, reminder coverage and advice, midnight, competing apps, lock/resume, open sessions, coverage, Sydney DST, five categories");
    }
}

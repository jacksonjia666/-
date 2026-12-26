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
        System.out.println("Passed: midnight, competing apps, lock/resume, open sessions, coverage, Sydney DST, five categories");
    }
}

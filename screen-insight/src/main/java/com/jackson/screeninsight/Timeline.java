package com.jackson.screeninsight;

import java.time.*;
import java.time.temporal.ChronoUnit;
import java.util.*;

/** Single foreground owner at any instant. A phone is not two phones in split screen. */
final class Timeline {
    static final long MIN = 60_000;
    static final int RESUME=1, PAUSE=2, ON=15, OFF=16, LOCK=17, UNLOCK=18, STOP=23, DOWN=26, UP=27;
    static final class App {
        final long[] hours = new long[24];
        long ms, first=Long.MAX_VALUE, morning=Long.MAX_VALUE, last, afterMidnightEnd, eveningEnd;
        int opens;
        void add(int hour, long start, long end, boolean launch) {
            long length = end-start;
            hours[hour] += length;
            ms += length;
            first = Math.min(first,start);
            if (hour>=6 && hour<12) morning=Math.min(morning,start);
            last = Math.max(last,end);
            if (hour < 6) afterMidnightEnd = Math.max(afterMidnightEnd,end);
            if (hour >= 18) eveningEnd = Math.max(eveningEnd,end);
            if (launch) opens++;
        }
    }
    static final class Day {
        final Map<String,App> apps = new LinkedHashMap<>();
        long total;
        int unlocks;
    }
    final SortedMap<LocalDate,Day> days = new TreeMap<>();
    final ZoneId zone;
    final long from, until;
    final String own;
    private boolean screen=true, locked=false, fresh=false;
    private long since, firstEvidence=Long.MAX_VALUE;
    private String top, activity;
    Timeline(ZoneId zone, long from, long until, String own) {
        this.zone=zone;
        this.from=from;
        this.until=until;
        this.own=own;
    }
    LocalDate day(long stamp) { return Instant.ofEpochMilli(stamp).atZone(zone).toLocalDate(); }
    boolean covered(LocalDate date) {
        return firstEvidence <= date.atStartOfDay(zone).toInstant().toEpochMilli();
    }
    void event(int type, long t, String pkg, String cls) {
        if(t>until) return;
        firstEvidence=Math.min(firstEvidence,t);
        switch(type) {
            case ON:
                if(!screen) { screen=true; since=t; }
                break;
            case UNLOCK:
                if(locked || !screen) since=t;
                locked=false;
                screen=true;
                if(t>=from && t<until) days.computeIfAbsent(day(t), k->new Day()).unlocks++;
                break;
            case LOCK: case OFF:
                close(t);
                if (type==LOCK) locked=true; else screen=false;
                break;
            case DOWN: case UP:
                if(type==DOWN) close(t);
                top=null; screen=true; locked=false; since=t;
                break;
            case RESUME:
                if(pkg==null) break;
                boolean different=!pkg.equals(top);
                close(t);
                top=pkg; activity=cls; since=t; fresh=different;
                break;
            case STOP: case PAUSE:
                if(top!=null && top.equals(pkg) && (cls==null || activity==null || activity.equals(cls))) {
                    close(t);
                    top=null;
                }
                break;
            default: break;
        }
    }
    void finish(){ close(until); }
    static boolean included(String pkg,String self) {
        return pkg!=null && !pkg.equals(self) && !pkg.equals("android")
            && !pkg.equals("com.android.systemui") && !pkg.equals("com.jackson.screeninsight")
            && !pkg.equals("com.jackson.screeninsight.plus") && !pkg.equals("com.jackson.screeninsight.night");
    }
    private void close(long t) {
        if(screen && !locked && included(top,own)) {
            long cursor=Math.max(since,from);
            final long end=Math.min(t,until);
            while(cursor<end) {
                ZonedDateTime z=Instant.ofEpochMilli(cursor).atZone(zone);
                long boundary=z.truncatedTo(ChronoUnit.HOURS).plusHours(1).toInstant().toEpochMilli();
                long stop=Math.min(end,Math.max(cursor+1,boundary));
                Day d=days.computeIfAbsent(z.toLocalDate(), k->new Day());
                d.apps.computeIfAbsent(top,k->new App()).add(z.getHour(),cursor,stop,fresh && cursor==since);
                d.total+=stop-cursor;
                fresh=false;
                cursor=stop;
            }
        }
        since=t;
    }
}

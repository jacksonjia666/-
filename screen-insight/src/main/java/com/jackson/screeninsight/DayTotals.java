package com.jackson.screeninsight;

import java.time.*;
import java.util.*;

/** Keep OS buckets separate from events. Never allocate an aggregate into invented hours. */
final class DayTotals {
    static final int DAYS=30;
    final Map<LocalDate, Map<String,Long>> byDay=new TreeMap<>();
    final Set<LocalDate> skipped=new HashSet<>();
    private final ZoneId zone;
    private final LocalDate first,today;
    private final long until;
    DayTotals(ZoneId zone,LocalDate today,long until) {
        this.zone=zone;
        this.today=today;
        this.first=today.minusDays(DAYS-1);
        this.until=until;
    }
    private long start(LocalDate date){ return date.atStartOfDay(zone).toInstant().toEpochMilli(); }
    long from(){return start(first);}
    void accept(String pkg,long begin,long end,long foreground) {
        if(pkg==null || foreground<=0 || begin>=until || end<=from())return;
        LocalDate day=Instant.ofEpochMilli(begin).atZone(zone).toLocalDate();
        long limit=start(day.plusDays(1));
        // Android may expand queries to whole intervals, e.g. after travel.
        if(begin<from() || end>limit || end<=begin || foreground>Math.min(limit,until)-start(day)){
            LocalDate d=day.isBefore(first)?first:day;
            for(;!d.isAfter(today)&&start(d)<end;d=d.plusDays(1))skipped.add(d);
            return;
        }
        Map<String,Long> packages=byDay.computeIfAbsent(day,k->new HashMap<>());
        // Some manufacturers send overlapping snapshots. A lower bound beats double-counting.
        if(packages.containsKey(pkg)) skipped.add(day);
        packages.merge(pkg,foreground,Math::max);
    }
}

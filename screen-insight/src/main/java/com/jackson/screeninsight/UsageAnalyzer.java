package com.jackson.screeninsight;

import android.app.AppOpsManager;
import android.app.usage.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.os.UserManager;
import java.time.*;
import java.util.*;
import org.json.*;

final class UsageAnalyzer {
    static boolean allowed(Context c) {
        AppOpsManager ops=c.getSystemService(AppOpsManager.class);
        return ops!=null && ops.checkOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS,
            android.os.Process.myUid(),c.getPackageName())==AppOpsManager.MODE_ALLOWED;
    }
    static synchronized void clear(Context c) { c.deleteDatabase("history.db"); }

    private static int minute(long stamp, LocalDate date, ZoneId zone) {
        if(stamp==0 || stamp==Long.MAX_VALUE) return -1;
        ZonedDateTime t=Instant.ofEpochMilli(stamp).atZone(zone);
        return t.toLocalDate().equals(date) ? t.getHour()*60+t.getMinute() : 1440;
    }
    private static JSONObject serialize(Timeline.Day d, LocalDate date, ZoneId zone, boolean partial) throws JSONException {
        JSONObject apps=new JSONObject();
        for(Map.Entry<String,Timeline.App> entry:d.apps.entrySet()) {
            Timeline.App a=entry.getValue();
            apps.put(entry.getKey(),new JSONObject().put("ms",a.ms).put("h",new JSONArray(a.hours))
                .put("first",minute(a.first,date,zone)).put("last",minute(a.last,date,zone))
                .put("early",minute(a.afterMidnightEnd,date,zone)).put("evening",minute(a.eveningEnd,date,zone))
                .put("morning",minute(a.morning,date,zone)).put("opens",a.opens));
        }
        return new JSONObject().put("total",d.total).put("unlocks",d.unlocks).put("apps",apps).put("partial",partial);
    }

    static JSONObject snapshot(Context c) throws JSONException { return snapshot(c,false); }

    static synchronized JSONObject snapshot(Context c,boolean interactive) throws JSONException {
        ZoneId zone=ZoneId.systemDefault();
        ZonedDateTime now=ZonedDateTime.now(zone);
        LocalDate today=now.toLocalDate();
        JSONObject days=new JSONObject(), labels=new JSONObject(), cats=new JSONObject(), auto=new JSONObject();
        JSONObject result=new JSONObject().put("today",today.toString()).put("now",now.getHour()*60+now.getMinute())
            .put("days",days).put("labels",labels).put("cats",cats).put("auto",auto)
            .put("title",c.getApplicationInfo().loadLabel(c.getPackageManager()).toString())
            .put("settings",ReportScheduler.state(c)).put("allowed",allowed(c));
        if(!result.getBoolean("allowed")) return result;
        if(!c.getSystemService(UserManager.class).isUserUnlocked()) return result.put("error","请先解锁手机，再回来刷新。");
        LocalDate first=today.minusDays(9);
        long from=first.atStartOfDay(zone).toInstant().toEpochMilli(), end=now.toInstant().toEpochMilli();
        Timeline timeline=new Timeline(zone,from,end,c.getPackageName());
        try {
            UsageEvents stream=c.getSystemService(UsageStatsManager.class)
                .queryEvents(first.minusDays(1).atStartOfDay(zone).toInstant().toEpochMilli(),end);
            if(stream==null) throw new IllegalStateException();
            UsageEvents.Event event=new UsageEvents.Event();
            while(stream.hasNextEvent() && stream.getNextEvent(event)) {
                timeline.event(event.getEventType(),event.getTimeStamp(),event.getPackageName(),event.getClassName());
            }
            timeline.finish();
            for(LocalDate date=first;!date.isAfter(today);date=date.plusDays(1)) {
                boolean partial=!timeline.covered(date);
                Timeline.Day day=timeline.days.get(date);
                if(day!=null || !partial)
                    days.put(date.toString(),serialize(day==null?new Timeline.Day():day,date,zone,partial));
            }
        } catch(RuntimeException e) { result.put("error","系统暂时无法提供使用记录，请检查授权后重试。"); }
        if(ReportScheduler.prefs(c).getBoolean("history",true)) {
            try(History h=new History(c)) { h.merge(today,days); }
            catch(RuntimeException | JSONException ex) { result.put("error","本机归档暂时不可用，请检查剩余存储空间。"); }
        }
        Set<String> packages=new LinkedHashSet<>();
        for(Iterator<String> dates=days.keys();dates.hasNext();) {
            JSONObject apps=days.getJSONObject(dates.next()).getJSONObject("apps");
            for(Iterator<String> it=apps.keys();it.hasNext();) packages.add(it.next());
        }
        PackageManager pm=c.getPackageManager();
        Map<String,String> launcher=new LinkedHashMap<>();
        if(interactive) {
            readTotals(c,result,packages,new DayTotals(zone,today,end),end);
            try {
                Intent main=new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER);
                for(ResolveInfo match:pm.queryIntentActivities(main,0)) {
                    if(match.activityInfo==null)continue;
                    String pkg=match.activityInfo.packageName;
                    if(!Timeline.included(pkg,c.getPackageName())||launcher.containsKey(pkg))continue;
                    String name=pkg;
                    try { name=match.loadLabel(pm).toString(); } catch(RuntimeException ignored) {}
                    launcher.put(pkg,name);
                }
                packages.addAll(launcher.keySet());
                result.put("installed",new JSONArray(launcher.keySet()));
            } catch(RuntimeException e) {result.put("catalogError",true);}
        }
        SharedPreferences overrides=c.getSharedPreferences("categories",0);
        for(String pkg:packages) {
            String label=launcher.getOrDefault(pkg,pkg);
            if(pkg.equals(label))try { label=pm.getApplicationLabel(pm.getApplicationInfo(pkg,0)).toString(); }
            catch(PackageManager.NameNotFoundException | RuntimeException ignored) {}
            int def=Category.guess(pkg+" "+label);
            labels.put(pkg,label);
            auto.put(pkg,def);
            if(overrides.contains(pkg)) cats.put(pkg,overrides.getInt(pkg,def));
        }
        if(interactive)KnowledgeBase.attachNights(result,today);
        return result;
    }

    private static void readTotals(Context c,JSONObject result,Set<String> packages,DayTotals totals,long end) throws JSONException {
        try {
            List<UsageStats> stats=c.getSystemService(UsageStatsManager.class)
                .queryUsageStats(UsageStatsManager.INTERVAL_DAILY,totals.from(),end);
            if(stats==null)throw new IllegalStateException();
            for(UsageStats s:stats) {
                if(Timeline.included(s.getPackageName(),c.getPackageName()))
                    totals.accept(s.getPackageName(),s.getFirstTimeStamp(),s.getLastTimeStamp(),s.getTotalTimeInForeground());
            }
            JSONObject system=new JSONObject();
            JSONArray skipped=new JSONArray();
            for(LocalDate date:totals.skipped)skipped.put(date.toString());
            for(Map.Entry<LocalDate,Map<String,Long>> e:totals.byDay.entrySet()){
                system.put(e.getKey().toString(),new JSONObject(e.getValue()));
                packages.addAll(e.getValue().keySet());
            }
            result.put("system",system).put("skipped",skipped);
        } catch(RuntimeException ex) { result.put("systemError",true); }
    }
}

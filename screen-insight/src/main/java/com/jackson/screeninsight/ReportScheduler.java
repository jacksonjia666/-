package com.jackson.screeninsight;

import android.app.*;
import android.content.*;
import java.time.*;
import java.util.concurrent.*;
import org.json.*;

final class ReportScheduler {
    static final String CHANNEL="screen_reports_v3";
    static final ExecutorService worker=Executors.newSingleThreadExecutor();
    static SharedPreferences prefs(Context c) { return c.getSharedPreferences("report_settings",0); }
    static boolean enabled(Context c,boolean daily) {
        return prefs(c).getBoolean(daily?"daily_enabled":"enabled",true);
    }
    static boolean notifications(Context c) {
        NotificationManager nm=c.getSystemService(NotificationManager.class);
        NotificationChannel ch=nm.getNotificationChannel(CHANNEL);
        return nm.areNotificationsEnabled() && (ch==null || ch.getImportance()!=0);
    }
    static int clock(Context c,boolean daily) {
        String prefix=daily?"daily_":"";
        return prefs(c).getInt(prefix+"hour",daily?9:19)*60+prefs(c).getInt(prefix+"minute",0);
    }
    static JSONObject state(Context c) throws JSONException {
        SharedPreferences p=prefs(c);
        return new JSONObject().put("notify",notifications(c)).put("daily",enabled(c,true))
            .put("weekly",enabled(c,false)).put("weekday",p.getInt("day",1))
            .put("dailyTime",clock(c,true)).put("weeklyTime",clock(c,false))
            .put("history",p.getBoolean("history",true)).put("theme",p.getString("theme","system"))
            .put("goal",c.getSharedPreferences("goals",0).getInt("daily_minutes",240))
            .put("quiet",p.getInt("quiet",23));
    }
    static void save(Context c,String key,String value) {
        SharedPreferences.Editor edit=prefs(c).edit();
        switch(key) {
            case "history": case "daily": case "weekly":
                edit.putBoolean(key.equals("history")?key:key.equals("daily")?"daily_enabled":"enabled",
                    Boolean.parseBoolean(value));
                break;
            case "goal":
                int goal=Integer.parseInt(value);
                if(goal>=15 && goal<=1440) c.getSharedPreferences("goals",0).edit().putInt("daily_minutes",goal).apply();
                return;
            case "quiet":
                int quiet=Integer.parseInt(value);
                if(quiet>=20 && quiet<=23) edit.putInt("quiet",quiet);
                break;
            case "weekday":
                int weekday=Integer.parseInt(value);
                if(weekday>=1 && weekday<=7) edit.putInt("day",weekday);
                break;
            case "dailyTime": case "weeklyTime":
                String prefix=key.equals("dailyTime")?"daily_":"";
                int mins=Integer.parseInt(value);
                if(mins>=0 && mins<1440) edit.putInt(prefix+"hour",mins/60).putInt(prefix+"minute",mins%60);
                break;
            case "theme":
                if("system".equals(value)||"light".equals(value)||"dark".equals(value)) edit.putString("theme",value);
                break;
            default: return;
        }
        edit.apply();
        if(key.equals("history")) ArchiveJob.sync(c);
        else if(key.startsWith("daily") || key.startsWith("week")) schedule(c,key.startsWith("daily"));
    }
    static void restore(Context c) {
        ArchiveJob.sync(c);
        schedule(c,true); schedule(c,false);
    }
    static void schedule(Context c,boolean daily) {
        Intent intent=new Intent(c,ReportReceiver.class);
        if(daily) intent.setAction("DAILY");
        AlarmManager alarms=c.getSystemService(AlarmManager.class);
        PendingIntent pending=PendingIntent.getBroadcast(c,daily?92:90,intent,
            PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
        if(!enabled(c,daily)||!notifications(c)||!UsageAnalyzer.allowed(c)) {
            alarms.cancel(pending);
            return;
        }
        ZonedDateTime now=ZonedDateTime.now();
        int mins=clock(c,daily);
        LocalDate day=now.toLocalDate();
        ZonedDateTime next;
        do {
            next=day.atTime(mins/60,mins%60).atZone(now.getZone());
            day=day.plusDays(1);
        } while(!next.isAfter(now) || (!daily && next.getDayOfWeek().getValue()%7+1!=prefs(c).getInt("day",1)));
        alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,next.toInstant().toEpochMilli(),pending);
    }
}

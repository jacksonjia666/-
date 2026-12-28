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
    enum Kind {
        DAILY("daily_",9,92,1,"DAILY","昨天的用屏回顾"),
        WEEKLY("",19,90,7,null,"这一周的用屏回顾"),
        NIGHT("night_",8,93,8,"NIGHT","昨晚用屏 · 今晚建议");
        final String prefix,action,title;
        final int hour,request,id;
        Kind(String prefix,int hour,int request,int id,String action,String title) {
            this.prefix=prefix;this.hour=hour;this.request=request;this.id=id;this.action=action;this.title=title;
        }
        boolean enabled(Context c) {return prefs(c).getBoolean(prefix+"enabled",true);}
        int clock(Context c) {
            return prefs(c).getInt(prefix+"hour",hour)*60+prefs(c).getInt(prefix+"minute",0);
        }
        boolean canSend(Context c) {
            return enabled(c)&&notifications(c)&&UsageAnalyzer.allowed(c);
        }
        static Kind from(String action) {
            for(Kind kind:values())if(java.util.Objects.equals(kind.action,action))return kind;
            return null;
        }
    }
    static boolean notifications(Context c) {
        NotificationManager nm=c.getSystemService(NotificationManager.class);
        NotificationChannel ch=nm.getNotificationChannel(CHANNEL);
        return nm.areNotificationsEnabled() && (ch==null || ch.getImportance()!=0);
    }
    static JSONObject state(Context c) throws JSONException {
        SharedPreferences p=prefs(c);
        return new JSONObject().put("notify",notifications(c)).put("daily",Kind.DAILY.enabled(c))
            .put("weekly",Kind.WEEKLY.enabled(c)).put("weekday",p.getInt("day",1))
            .put("dailyTime",Kind.DAILY.clock(c)).put("weeklyTime",Kind.WEEKLY.clock(c))
            .put("night",Kind.NIGHT.enabled(c)).put("nightTime",Kind.NIGHT.clock(c))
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
            case "night":
                edit.putBoolean("night_enabled",Boolean.parseBoolean(value));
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
            case "dailyTime": case "weeklyTime": case "nightTime":
                String prefix=key.equals("nightTime")?"night_":key.equals("dailyTime")?"daily_":"";
                int mins=Integer.parseInt(value);
                if(key.equals("nightTime") && mins<Night.END*60)return;
                if(mins>=0 && mins<1440) edit.putInt(prefix+"hour",mins/60).putInt(prefix+"minute",mins%60);
                break;
            case "theme":
                if("system".equals(value)||"light".equals(value)||"dark".equals(value)) edit.putString("theme",value);
                break;
            default: return;
        }
        edit.apply();
        if(key.equals("history")) ArchiveJob.sync(c);
        else if(key.startsWith("daily"))schedule(c,Kind.DAILY);
        else if(key.startsWith("week"))schedule(c,Kind.WEEKLY);
        else if(key.startsWith("night"))schedule(c,Kind.NIGHT);
    }
    static void restore(Context c) {
        ArchiveJob.sync(c);
        for(Kind kind:Kind.values())schedule(c,kind);
    }
    static void schedule(Context c,Kind kind) {
        Intent intent=new Intent(c,ReportReceiver.class);
        intent.setAction(kind.action);
        AlarmManager alarms=c.getSystemService(AlarmManager.class);
        PendingIntent pending=PendingIntent.getBroadcast(c,kind.request,intent,
            PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
        if(!kind.canSend(c)) {
            alarms.cancel(pending);
            return;
        }
        ZonedDateTime now=ZonedDateTime.now();
        int mins=kind.clock(c);
        LocalDate day=now.toLocalDate();
        ZonedDateTime next;
        do {
            next=day.atTime(mins/60,mins%60).atZone(now.getZone());
            day=day.plusDays(1);
        } while(!next.isAfter(now) || (kind==Kind.WEEKLY && next.getDayOfWeek().getValue()%7+1!=prefs(c).getInt("day",1)));
        alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,next.toInstant().toEpochMilli(),pending);
    }
}

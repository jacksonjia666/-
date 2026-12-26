package com.jackson.screeninsight;

import android.app.*;
import android.content.*;
import java.time.LocalDate;

public final class ReportReceiver extends BroadcastReceiver {
    @Override public void onReceive(Context c,Intent intent) {
        boolean daily="DAILY".equals(intent.getAction());
        ReportScheduler.schedule(c,daily);
        if(!ReportScheduler.enabled(c,daily)||!ReportScheduler.notifications(c)||!UsageAnalyzer.allowed(c)) return;
        PendingResult pending=goAsync();
        ReportScheduler.worker.execute(()->{
            try {
                LocalDate end=LocalDate.now().minusDays(1);
                int span=daily?1:7;
                String text=KnowledgeBase.summary(UsageAnalyzer.snapshot(c),end,span);
                if(text==null || !ReportScheduler.enabled(c,daily)||!ReportScheduler.notifications(c)||!UsageAnalyzer.allowed(c)) return;
                NotificationManager nm=c.getSystemService(NotificationManager.class);
                String channel=ReportScheduler.CHANNEL;
                nm.createNotificationChannel(new NotificationChannel(channel,"使用报告",NotificationManager.IMPORTANCE_DEFAULT));
                Intent detail=new Intent(c,ReportActivity.class).putExtra("end",end.toString()).putExtra("span",span);
                PendingIntent tap=PendingIntent.getActivity(c,span,detail,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
                nm.notify(span,new Notification.Builder(c,channel).setSmallIcon(R.drawable.ic_report)
                    .setContentTitle(daily?"昨天的用屏回顾":"这一周的用屏回顾").setContentText(text)
                    .setStyle(new Notification.BigTextStyle().bigText(text)).setAutoCancel(true).setContentIntent(tap)
                    .setVisibility(Notification.VISIBILITY_PRIVATE).build());
            } catch(Exception e) {
                android.util.Log.w("ScreenInsight","Report temporarily unavailable");
            } finally { pending.finish(); }
        });
    }
}

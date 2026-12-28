package com.jackson.screeninsight;

import android.app.*;
import android.content.*;
import java.time.LocalDate;
import org.json.JSONObject;
import com.jackson.screeninsight.ReportScheduler.Kind;

public final class ReportReceiver extends BroadcastReceiver {
    @Override public void onReceive(Context c,Intent intent) {
        Kind kind=Kind.from(intent.getAction());
        if(kind==null)return;
        ReportScheduler.schedule(c,kind);
        if(!kind.canSend(c))return;
        PendingResult pending=goAsync();
        ReportScheduler.worker.execute(()->{
            try {
                JSONObject snapshot=UsageAnalyzer.snapshot(c);
                LocalDate end=LocalDate.parse(snapshot.getString("today")).minusDays(1);
                int span=kind==Kind.WEEKLY?7:1;
                String text=kind==Kind.NIGHT?KnowledgeBase.nightSummary(snapshot,end):KnowledgeBase.summary(snapshot,end,span);
                if(text==null || !kind.canSend(c))return;
                NotificationManager nm=c.getSystemService(NotificationManager.class);
                String channel=ReportScheduler.CHANNEL;
                nm.createNotificationChannel(new NotificationChannel(channel,"使用报告",NotificationManager.IMPORTANCE_DEFAULT));
                Intent detail=new Intent(c,ReportActivity.class).putExtra("end",end.toString()).putExtra("span",span)
                    .putExtra("night",kind==Kind.NIGHT);
                PendingIntent tap=PendingIntent.getActivity(c,kind.id,detail,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
                nm.notify(kind.id,new Notification.Builder(c,channel).setSmallIcon(R.drawable.ic_report)
                    .setContentTitle(kind.title).setContentText(text)
                    .setStyle(new Notification.BigTextStyle().bigText(text)).setAutoCancel(true).setContentIntent(tap)
                    .setVisibility(Notification.VISIBILITY_PRIVATE).build());
            } catch(Exception e) {
                android.util.Log.w("ScreenInsight","Report temporarily unavailable");
            } finally { pending.finish(); }
        });
    }
}

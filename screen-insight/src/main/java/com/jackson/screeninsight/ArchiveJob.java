package com.jackson.screeninsight;

import android.app.job.*;
import android.content.*;
import java.util.concurrent.*;

public final class ArchiveJob extends JobService {
    private static final int ID=304;
    private Future<?> running;
    static void sync(Context c) {
        JobScheduler jobs=c.getSystemService(JobScheduler.class);
        if(!ReportScheduler.prefs(c).getBoolean("history",true) || !UsageAnalyzer.allowed(c)) {
            jobs.cancel(ID);
        } else if(jobs.getPendingJob(ID)==null) {
            jobs.schedule(new JobInfo.Builder(ID,new ComponentName(c,ArchiveJob.class))
                .setPeriodic(12*60*60*1000L).setPersisted(true).build());
        }
    }
    public boolean onStartJob(JobParameters params) {
        running=ReportScheduler.worker.submit(()->{
            boolean retry=false;
            try {
                if(ReportScheduler.prefs(this).getBoolean("history",true)) UsageAnalyzer.snapshot(this);
            } catch(Exception e) { retry=true; }
            if(!Thread.currentThread().isInterrupted()) jobFinished(params,retry);
        });
        return true;
    }
    public boolean onStopJob(JobParameters params) {
        if(running!=null) running.cancel(true);
        return true;
    }
}

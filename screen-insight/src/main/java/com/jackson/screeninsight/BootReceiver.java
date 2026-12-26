package com.jackson.screeninsight;

import android.content.*;

public final class BootReceiver extends BroadcastReceiver {
    @Override public void onReceive(Context context,Intent intent) {
        ReportScheduler.restore(context);
    }
}

package com.jackson.screeninsight;

import android.content.*;
import android.database.Cursor;
import android.database.sqlite.*;
import java.time.LocalDate;
import org.json.*;

/** Only finished days, never individual event streams. All calls run under UsageAnalyzer's lock. */
final class History extends SQLiteOpenHelper {
    History(Context context) { super(context, "history.db", null, 1); }
    public void onCreate(SQLiteDatabase db) {
        db.execSQL("CREATE TABLE days (date TEXT PRIMARY KEY, data TEXT NOT NULL)");
    }
    public void onUpgrade(SQLiteDatabase db, int oldVersion, int newVersion) {}
    void merge(LocalDate today, JSONObject days) throws JSONException {
        SQLiteDatabase db=getWritableDatabase();
        db.beginTransaction();
        try {
            db.delete("days", "date < ?", new String[]{today.minusDays(120).toString()});
            for(int i=1;i<=9;i++) {
                String date=today.minusDays(i).toString();
                JSONObject d=days.optJSONObject(date);
                if (d==null || d.optBoolean("partial")) continue;
                ContentValues row=new ContentValues();
                row.put("date",date); row.put("data",d.toString());
                db.insertWithOnConflict("days",null,row,SQLiteDatabase.CONFLICT_REPLACE);
            }
            try(Cursor c=db.rawQuery("SELECT date,data FROM days WHERE date < ?", new String[]{today.toString()})) {
                while(c.moveToNext()) {
                    String key=c.getString(0);
                    if(!days.has(key)||days.getJSONObject(key).optBoolean("partial"))
                        days.put(key,new JSONObject(c.getString(1)));
                }
            }
            db.setTransactionSuccessful();
        } finally { db.endTransaction(); }
    }
}

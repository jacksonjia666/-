package com.jackson.screeninsight;

import org.json.*;
import java.time.LocalDate;
import java.util.*;

/** Compact, local notification. Full comparisons are in the bundled report view. */
final class KnowledgeBase {
    static String duration(long ms) {
        long n=ms/60000;
        if(ms>0 && n==0) return "不足1分";
        return (n>=60?n/60+"小时":"")+(n%60!=0||n==0?n%60+"分":"");
    }
    static String summary(JSONObject snapshot,LocalDate end,int size) throws JSONException {
        JSONObject days=snapshot.getJSONObject("days");
        long total=0,prior=0;
        int count=0,matched=0,quiet=snapshot.getJSONObject("settings").getInt("quiet");
        Map<Integer,Long> night=new HashMap<>();
        for(int i=0;i<size;i++) {
            JSONObject d=days.optJSONObject(end.minusDays(i).toString());
            if(d==null || d.optBoolean("partial")) continue;
            total+=d.getLong("total");
            count++;
            JSONObject prev=days.optJSONObject(end.minusDays(i+size).toString());
            if(prev!=null&&!prev.optBoolean("partial")) { prior+=prev.getLong("total"); matched++; }
            JSONObject apps=d.getJSONObject("apps");
            for(Iterator<String> it=apps.keys();it.hasNext();) {
                String pkg=it.next();
                JSONArray hours=apps.getJSONObject(pkg).getJSONArray("h");
                int category=snapshot.getJSONObject("cats").optInt(pkg,snapshot.getJSONObject("auto").optInt(pkg));
                long ms=0;
                for(int h=0;h<24;h++) if(h>=quiet || h<6) ms+=hours.getLong(h);
                night.merge(category,ms,Long::sum);
            }
        }
        if(count==0) return null;
        String line=(size==1?"昨天":(count<size?"已记录"+count+"天，":"近7天")+"日均")+duration(total/count);
        if(matched==size && count==size) {
            long delta=(total-prior)/size;
            line+="，比"+(size==1?"前天":"前7天")+(Math.abs(delta)<60000?"基本持平":(delta>0?"多":"少")+duration(Math.abs(delta)));
        }
        if(night.getOrDefault(-1,0L)/count>=900000) return line+"。今晚试试提前一刻钟结束娱乐。";
        if(night.getOrDefault(1,0L)/count>=900000) return line+"。夜间工作学习较多，给自己留点空当。";
        return line+"。点开看看时间花在哪。";
    }
}

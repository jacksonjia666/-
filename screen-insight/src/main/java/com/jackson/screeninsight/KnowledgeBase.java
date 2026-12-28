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
    static JSONObject night(JSONObject snapshot,LocalDate evening) throws JSONException {
        JSONObject days=snapshot.getJSONObject("days");
        String next=evening.plusDays(1).toString();
        JSONObject first=days.optJSONObject(evening.toString()), second=days.optJSONObject(next);
        if(!Night.ready(first!=null&&!first.optBoolean("partial"),second!=null&&!second.optBoolean("partial"),
                next.equals(snapshot.getString("today")),snapshot.getInt("now")))return null;
        int start=snapshot.getJSONObject("settings").getInt("quiet");
        Night result=new Night();
        for(int side=0;side<2;side++) {
            boolean morning=side==1;
            JSONObject apps=(morning?second:first).getJSONObject("apps");
            for(Iterator<String> it=apps.keys();it.hasNext();) {
                String pkg=it.next();
                JSONObject app=apps.getJSONObject(pkg);
                JSONArray hours=app.getJSONArray("h");
                int last=app.optInt(morning?"early":"evening",-1);
                for(int h=morning?0:start;h<(morning?Night.END:24);h++)
                    result.add(pkg,h,hours.getLong(h),last,start,morning);
            }
        }
        int category=snapshot.getJSONObject("cats").optInt(result.top,snapshot.getJSONObject("auto").optInt(result.top,0));
        return new JSONObject().put("before",result.before).put("after",result.after).put("last",result.last)
            .put("top",result.top).put("topMs",result.topMs).put("tip",result.tip(category,start))
            .put("usage",new JSONObject(result.byApp));
    }
    static void attachNights(JSONObject snapshot,LocalDate today) throws JSONException {
        JSONObject nights=new JSONObject();
        for(int i=1;i<=120;i++) {
            LocalDate evening=today.minusDays(i);
            JSONObject n=night(snapshot,evening);
            if(n!=null)nights.put(evening.toString(),n);
        }
        snapshot.put("nights",nights);
    }
    static String nightSummary(JSONObject snapshot,LocalDate end) throws JSONException {
        JSONObject n=night(snapshot,end);
        if(n==null)return null;
        long after=n.getLong("after"),total=after+n.getLong("before");
        if(total==0)return n.getString("tip");
        return "昨晚用屏 "+duration(total)+(after>0?"，零点后 "+duration(after):"")+"。"+n.getString("tip");
    }
    static String summary(JSONObject snapshot,LocalDate end,int size) throws JSONException {
        JSONObject days=snapshot.getJSONObject("days");
        long total=0,prior=0;
        int count=0,matched=0;
        Map<Integer,Long> night=new HashMap<>();
        for(int i=0;i<size;i++) {
            JSONObject d=days.optJSONObject(end.minusDays(i).toString());
            if(d==null || d.optBoolean("partial")) continue;
            total+=d.getLong("total");
            count++;
            JSONObject prev=days.optJSONObject(end.minusDays(i+size).toString());
            if(prev!=null&&!prev.optBoolean("partial")) { prior+=prev.getLong("total"); matched++; }
            JSONObject n=night(snapshot,end.minusDays(i));
            if(n==null)continue;
            JSONObject apps=n.getJSONObject("usage");
            for(Iterator<String> it=apps.keys();it.hasNext();) {
                String pkg=it.next();
                int category=snapshot.getJSONObject("cats").optInt(pkg,snapshot.getJSONObject("auto").optInt(pkg));
                night.merge(category,apps.getLong(pkg),Long::sum);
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

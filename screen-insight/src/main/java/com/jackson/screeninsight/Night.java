package com.jackson.screeninsight;

import java.util.*;

/** A night belongs to its evening date, not the calendar day on which a reminder fires. */
final class Night {
    static final int END=6;
    static final long MIN=60_000;
    long before,after,topMs;
    final Map<String,Long> byApp=new LinkedHashMap<>();
    String top="";
    int last=-1;

    static boolean ready(boolean evening,boolean morning,boolean endsToday,int now) {
        return evening && morning && (!endsToday || now>=END*60);
    }

    void add(String pkg,int hour,long ms,int end,int start,boolean nextDay) {
        if(ms<=0 || (nextDay ? hour>=END : hour<start))return;
        if(nextDay)after+=ms;
        else before+=ms;
        if(end>=0)last=Math.max(last,end+(nextDay?1440:0));
        long total=byApp.merge(pkg,ms,Long::sum);
        if(total>topMs){top=pkg;topMs=total;}
    }
    long total(){return before+after;}
    String tip(int category,int start) {
        if(total()==0)return "昨晚这段时间没用手机，今晚可以保持这个节奏。";
        if(total()<5*MIN)return "昨晚只短暂看了手机，今晚也可以看完就放下。";
        String at=start+":00";
        switch(category) {
            case -1:
                if(topMs>=15*MIN)return after>=10*MIN?"今晚试试午夜前关掉自动播放，少看最后 15 分钟。":"今晚给娱乐留个结束点，试着比昨晚少看 10 分钟。";
                return "今晚看完当前一段就停，下一段留到明天。";
            case 1:return "如果是在赶进度，今晚把下一步记下来，留给明早继续。";
            case 2:return "如果是在看盘，今晚试试用价格提醒代替反复刷新。";
            case 3:return "今晚 "+at+" 后只留重要消息，其他的明早再回。";
            case 4:return "今天晚饭后集中处理琐事，睡前少惦记一件。";
            default:return after>=10*MIN?"今晚试试午夜前把手机放到伸手够不到的地方。":"今晚 "+at+" 前处理完最后一件事，给自己留点空闲。";
        }
    }
}

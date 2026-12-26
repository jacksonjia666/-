package com.jackson.screeninsight;

import java.util.Locale;

final class Category {
    // v2 values are stable: 0 is a deliberate manual choice too.
    static int guess(String source) {
        String text=source.toLowerCase(Locale.ROOT);
        if(any(text,"tradingview","invest","broker","stocks","moomoo","futu","commsec","富途","同花顺","东方财富","雪球","webull","yahoo.finance","股市")) return 2;
        if(any(text,"chatgpt","openai","notion","office","docs","slack","teams","zoom.us","duolingo","coursera","claude","钉钉","企业微信","飞书","学习","网课","词典","github")) return 1;
        if(any(text,"wechat","tencent.mm","whatsapp","telegram","messenger","微信","tencent.mobileqq","discord","signal","line.android")) return 3;
        if(any(text,"tiktok","youtube","instagram","facebook","reddit","xingin","xiaohongshu","game","netflix","bilibili","douyin","aweme","番茄","小说","起点","阅读","小红书","微博","抖音","腾讯视频","spotify")) return -1;
        if(any(text,"calendar","bank","email","gmail","maps","xero","alipay","wallet","设置","settings","计算器","支付宝","淘宝","京东","日历","地图","银行","邮件","uber","闹钟","相机","clock")) return 4;
        return 0;
    }
    static boolean any(String text,String... terms) {
        for(String term:terms) if(text.contains(term)) return true;
        return false;
    }
}

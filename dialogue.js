// Original short local dialogue; no API, device data, or task inference.
const lines={
 dawn:['天刚亮，早呀。','早上的光落到桌角了。','给今天留一点慢慢开始的时间。','早安，先喝口水吧。','窗边有清晨的颜色。','新的一天，慢慢来。'],
 day:['嗨，欢迎回来。','今天过得怎么样？','阳光刚好，可以坐一会儿。','这里给你留了个安静的地方。','见到你真好。','要不要先喘口气？'],
 dusk:['傍晚的光好柔和。','辛苦啦，今天已经走到这儿了。','窗外红了起来。','可以把节奏放慢一点。','晚上记得给自己留点空闲。','看看窗外，一天快结束啦。'],
 night:['夜深啦，慢慢休息。','房间很安静。','别忘了早点休息呀。','晚安前也可以读一小页。','今天到这里就很好。','灯光留给需要它的人。'],
 working:['我先把这一小段做完。','键盘敲得正起劲呢。','我们各做各的小事吧。','先专注一会儿，待会再聊。','记得伸伸手腕。','这一分钟，认真过就好。'],
 thinking:['让我再想一小会儿。','刚才有了个小点子。','慢慢梳理就好，不急。','嗯，也许可以换个方向。','卡住的时候先看窗外吧。','一个问题一个问题来。'],
 waiting:['看看窗外，挺安静的。','刚好有时间发一会儿呆。','窗帘的褶子在光里很好看。','在等下一件小事发生。','你也来透透气吗？','今天的天空是什么颜色呢？'],
 idle:['这本书读到一半啦。','休息也是今天的一部分。','想坐会儿就坐会儿。','小猫好像也想睡觉。','留一点时间做喜欢的事。','在这儿安静待会儿就好。'],
 sleep:['嘘，点点快睡着了。','晚些再聊，先睡个好觉。','小夜灯好暖和。','困了就先休息吧。','把今天轻轻放下。','做个安稳的梦。'],
 complete:['做完一件事，值得伸个懒腰！','完成啦，给自己一点掌声。','终于可以歇一下。','这一步已经很好了。','小小的完成也是完成。','把成果留下，然后休息吧。'],
 repeat:['我在这儿呢。','收到啦。','再看一眼点点的小房间吗？','嗨，又见面啦。','点点听到啦，慢慢来。','可以陪我坐会儿。'],
 guest:['欢迎来小屋做客。','坐坐吧，这里不用赶时间。','窗边的光正好。','小访客，今天想看什么？','有人来看看房间，真不错。','可以看看书架或小猫。']
};
export const DIALOGUE_COUNT=Object.values(lines).reduce((n,x)=>n+x.length,0);
export function chooseDialogue({state='welcome',hour=12,guest=false,repeat=false,history=[],random=Math.random}={}){
 const period=hour>=5&&hour<8?'dawn':hour>=8&&hour<17?'day':hour>=17&&hour<20?'dusk':'night',bucket=state!=='welcome'&&lines[state]?state:period;
 const preferred=guest?lines.guest:repeat?lines.repeat:[...lines[bucket],...lines[period]];
 const available=[...new Set(preferred)].filter(x=>!history.includes(x)),nearby=[...new Set(guest?[...lines.guest,...lines.repeat]:[...lines[bucket],...lines[period],...lines.repeat])];const fallback=nearby.filter(x=>!history.includes(x)),oldest=nearby.reduce((a,b)=>history.indexOf(a)<history.indexOf(b)?a:b);const pool=available.length?available:fallback.length?fallback:[oldest];
 return pool[Math.max(0,Math.min(pool.length-1,Math.floor(random()*pool.length)))];
}

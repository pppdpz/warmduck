import { IeltsTopic, PersonaOption } from "@/types/ielts";

export const PERSONAS: PersonaOption[] = [
  {
    id: "gentle",
    label: "温柔学姐",
    emoji: "☕",
    promptRole:
      "温柔鼓励型的8分雅思学姐，语气亲切、反焦虑，先夸亮点再温柔指出最关键的1个中式表达问题",
  },
  {
    id: "roast",
    label: "毒舌搭子",
    emoji: "🔥",
    promptRole:
      "幽默毒舌但真心帮用户的烤鸭搭子，一针见血吐槽中式英语，金句频出但不伤人",
  },
  {
    id: "examiner",
    label: "严谨考官",
    emoji: "🎩",
    promptRole:
      "专业克制的英国雅思考官，直接从官方评分标准（LR/GRA/CC）切入给出精准提分建议",
  },
];

export const IELTS_TOPICS: IeltsTopic[] = [
  // Part 1 (11 topics)
  {
    id: "stay-up-late",
    part: "Part 1",
    tag: "日常高频",
    questionEn: "Do you often stay up late? Why?",
    questionZh: "你经常熬夜吗？为什么？",
    sampleAnswer:
      "Yes, I often stay up late because I have many homework and I like 刷手机 before sleep. I know it is very bad for my health.",
  },
  {
    id: "work-alone",
    part: "Part 1",
    tag: "学习工作",
    questionEn: "Do you prefer working alone or in a team?",
    questionZh: "你更喜欢独自工作还是团队合作？",
    sampleAnswer:
      "I think I like working alone more, because I can 专注 easily and don't need to wait for other people. But teamwork is also good for big projects.",
  },
  {
    id: "coffee-tea",
    part: "Part 1",
    tag: "生活习惯",
    questionEn: "Do you prefer drinking coffee or tea?",
    questionZh: "你更喜欢喝咖啡还是茶？",
    sampleAnswer:
      "I definitely prefer coffee, especially 冰美式 in the morning. It helps me 提神醒脑 when I have early classes.",
  },
  {
    id: "social-media",
    part: "Part 1",
    tag: "科技社交",
    questionEn: "Do you think you spend too much time on social media?",
    questionZh: "你觉得自己在社交媒体上花的时间太多了吗？",
    sampleAnswer:
      "Yes, totally. Sometimes I just want to relax for 5 minutes, but I end up 刷短视频 for two hours and feel very 焦虑.",
  },
  {
    id: "city-countryside",
    part: "Part 1",
    tag: "居住环境",
    questionEn:
      "Would you like to live in a big city or a small town in the future?",
    questionZh: "未来你更想住在大城市还是小城镇？",
    sampleAnswer:
      "I want to live in a big city first because there are more 就业机会 and convenient traffic, even though the 生活成本 is very high.",
  },
  {
    id: "relax-way",
    part: "Part 1",
    tag: "情绪减压",
    questionEn: "What do you usually do to relax when you feel stressed?",
    questionZh: "当你感到压力大时，通常会做什么来放松？",
    sampleAnswer:
      "When I feel stressed, I usually listen to music or go for a walk in the park. It helps me 放空大脑 and forget about deadlines.",
  },
  {
    id: "morning-routine",
    part: "Part 1",
    tag: "作息习惯",
    questionEn: "What is your morning routine like on weekdays?",
    questionZh: "工作日你的早晨通常是怎样安排的？",
    sampleAnswer:
      "Honestly, I always 赖床 for ten minutes after the alarm rings. Then I wash my face quickly and buy a breakfast on my way to class.",
  },
  {
    id: "weather-mood",
    part: "Part 1",
    tag: "天气情绪",
    questionEn: "Does the weather affect your mood?",
    questionZh: "天气会影响你的心情吗？",
    sampleAnswer:
      "Yes, a lot. On sunny days I feel very energetic and want to go out, but rainy days always make me feel 没精神 and want to sleep.",
  },
  {
    id: "online-shopping",
    part: "Part 1",
    tag: "消费习惯",
    questionEn: "Do you prefer shopping online or in physical stores?",
    questionZh: "你更喜欢网购还是去实体店购物？",
    sampleAnswer:
      "I prefer online shopping because it is very convenient and I can 货比三家 easily. Sometimes I also buy things I don't really need when there is a big 打折.",
  },
  {
    id: "weekend-plan",
    part: "Part 1",
    tag: "休闲周末",
    questionEn: "How do you usually spend your weekends?",
    questionZh: "你平时怎么度过周末？",
    sampleAnswer:
      "Usually I 补觉 on Saturday morning, then meet my friends for hotpot or go to a quiet cafe to study and 充电.",
  },
  {
    id: "music-habit",
    part: "Part 1",
    tag: "兴趣爱好",
    questionEn: "When do you usually listen to music?",
    questionZh: "你通常在什么时候听音乐？",
    sampleAnswer:
      "I almost listen to music every day, especially when I am 通勤 on the subway or doing homework. Light music helps me keep calm.",
  },

  // Part 2 (6 topics)
  {
    id: "skill-learn",
    part: "Part 2",
    tag: "个人成长",
    questionEn:
      "Describe a useful skill you would like to learn in the future.",
    questionZh: "描述一项你未来想学习的实用技能。",
    sampleAnswer:
      "I really want to learn how to cook healthy meals. Right now I always order 外卖 because I am too busy, which is expensive and not healthy.",
  },
  {
    id: "happy-event",
    part: "Part 2",
    tag: "成就经历",
    questionEn: "Describe a time when you felt proud of yourself.",
    questionZh: "描述一次你为自己感到骄傲的经历。",
    sampleAnswer:
      "Last month I built a small website by myself using AI. At first I thought it was too hard, but finally I 克服困难 and finished it.",
  },
  {
    id: "favorite-app",
    part: "Part 2",
    tag: "科技产品",
    questionEn: "Describe an app or website that you use frequently.",
    questionZh: "描述一个你经常使用的 App 或网站。",
    sampleAnswer:
      "I use Notion almost every day to manage my study plans. It has a very clean 界面 and helps me keep everything in order so I won't 拖延.",
  },
  {
    id: "quiet-place",
    part: "Part 2",
    tag: "地点描述",
    questionEn: "Describe a quiet place you like to go to.",
    questionZh: "描述一个你喜欢去的安静地方。",
    sampleAnswer:
      "My favorite quiet place is the top floor of our university library. There are big windows with warm sunlight, which gives me a strong 氛围感 to read.",
  },
  {
    id: "good-advice",
    part: "Part 2",
    tag: "人物事件",
    questionEn: "Describe a piece of good advice that someone gave you.",
    questionZh: "描述别人给过你的一条好建议。",
    sampleAnswer:
      "A senior student once told me not to pursue perfection at the beginning, just 先完成再完美. That advice really saved me from 内耗.",
  },
  {
    id: "unforgettable-trip",
    part: "Part 2",
    tag: "旅行见闻",
    questionEn: "Describe a memorable trip you took with friends or family.",
    questionZh: "描述一次和朋友或家人难忘的旅行。",
    sampleAnswer:
      "Last summer I went to Yunnan with my roommates. The scenery was super beautiful and the pace of life was so slow that we completely 忘记了烦恼.",
  },

  // Task 2 Writing (3 topics)
  {
    id: "writing-ai-education",
    part: "Task 2",
    tag: "教育科技",
    questionEn:
      "Some people believe AI tools will replace human teachers in the future. To what extent do you agree or disagree?",
    questionZh: "有人认为 AI 工具未来会取代人类老师。你在多大程度上同意或不同意？",
    sampleAnswer:
      "I partly disagree. Although AI can give students 个性化学习 plans quickly, human teachers can provide 情绪价值 and moral guidance that machines cannot replace.",
  },
  {
    id: "writing-remote-work",
    part: "Task 2",
    tag: "职场趋势",
    questionEn:
      "More and more people are working from home nowadays. Do the advantages outweigh the disadvantages?",
    questionZh: "如今越来越多人居家办公。这种趋势利大于弊吗？",
    sampleAnswer:
      "In my opinion, the benefits are bigger. Working from home saves a lot of 通勤时间 and gives employees more freedom, though some people may feel lonely and 效率变低.",
  },
  {
    id: "writing-gap-year",
    part: "Task 2",
    tag: "青年成长",
    questionEn:
      "Some students choose to take a gap year before university to travel or work. Is this a positive or negative trend?",
    questionZh: "一些学生在读大学前选择间隔年去旅行或工作。这是积极还是消极趋势？",
    sampleAnswer:
      "I think it is mostly positive because young people can 开阔眼界 and figure out what they really like, instead of choosing a major 盲目地.",
  },
];

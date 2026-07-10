/**
 * 系统预设记账类目（支出/收入）及 AI 分类匹配配置。
 * initDb 首次启动写入数据库；categoryMatcher / parseAgent 使用 LEAF_CATEGORY_MATCH。
 *
 * 匹配优先级（categoryMatcher）：
 * 1. 学习规则 → resolve 到叶子
 * 2. 二级叶子：关键词 → 时段推断 → 文本含叶子名
 * 3. LLM 输出 → resolve 到叶子
 * 4. 一级 PARENT_KEYWORDS → 在该父下再匹配子叶
 * 5. DEFAULT_LEAF_BY_TYPE 叶子兜底（有子叶时禁止落一级 ID）
 */
export const SYSTEM_CATEGORIES = [
  {
    name: '餐饮美食',
    icon: '🍜',
    color: '#36B37E',
    type: 'expense' as const,
    children: ['早餐', '午餐', '晚餐', '奶茶', '零食', '聚餐'],
  },
  {
    name: '交通出行',
    icon: '🚇',
    color: '#3491FA',
    type: 'expense' as const,
    children: ['公交', '地铁', '打车', '加油', '停车', '高速费'],
  },
  {
    name: '购物消费',
    icon: '🛍️',
    color: '#722ED1',
    type: 'expense' as const,
    children: ['服饰', '美妆', '数码', '日用品', '饰品'],
  },
  {
    name: '居住房租',
    icon: '🏠',
    color: '#F77234',
    type: 'expense' as const,
    children: ['房租', '水电', '燃气', '物业费', '网费'],
  },
  {
    name: '娱乐休闲',
    icon: '🎮',
    color: '#EB2F96',
    type: 'expense' as const,
    children: ['电影', '旅游', '游戏', '健身'],
  },
  {
    name: '医疗健康',
    icon: '💊',
    color: '#14C9C9',
    type: 'expense' as const,
    children: ['药品', '体检', '就医'],
  },
  {
    name: '人情往来',
    icon: '🎁',
    color: '#F7BA1E',
    type: 'expense' as const,
    children: ['红包', '送礼', '请客'],
  },
  {
    name: '收入',
    icon: '💰',
    color: '#00B42A',
    type: 'income' as const,
    children: ['工资', '红包', '兼职', '理财收益'],
  },
];

export interface LeafTimeWindow {
  /** 本地时间 HH:mm */
  start: string;
  end: string;
  /** 与窗口同时满足时触发（如「吃饭」+ 中午） */
  softPhrases?: string[];
}

export interface LeafCategoryMatchConfig {
  keywords: string[];
  timeWindows?: LeafTimeWindow[];
  /** L2 语义索引范例（品牌/口语，如肯德基） */
  semanticExemplars?: string[];
}

/** 二级叶子：关键词 + 可选时段 */
export const LEAF_CATEGORY_MATCH: Record<string, LeafCategoryMatchConfig> = {
  早餐: {
    keywords: ['早餐', '早饭', '早点', '包子', '豆浆', '油条', '粥'],
    semanticExemplars: ['肯德基早餐', '麦当劳早餐'],
    timeWindows: [{ start: '06:00', end: '10:30', softPhrases: ['吃饭', '用餐', '吃了'] }],
  },
  午餐: {
    keywords: ['午餐', '午饭', '中饭', '食堂', '盖饭'],
    semanticExemplars: ['沙县小吃', '肯德基', '麦当劳', '黄焖鸡'],
    timeWindows: [{ start: '10:30', end: '14:30', softPhrases: ['吃饭', '用餐', '吃了', '中饭'] }],
  },
  晚餐: {
    keywords: ['晚餐', '晚饭', '外卖', '夜宵', '饭店', '下馆子', '晚上吃', '夜里吃'],
    semanticExemplars: ['肯德基', '麦当劳', '汉堡王', '必胜客', '吃肯德基', 'KFC'],
    timeWindows: [{ start: '17:00', end: '21:30', softPhrases: ['吃饭', '用餐', '吃了', '外卖'] }],
  },
  奶茶: {
    keywords: ['奶茶', '咖啡', '星巴克', '瑞幸', '喜茶', '奈雪', '饮品', '果茶'],
  },
  零食: {
    keywords: ['零食', '薯片', '饼干', '糖果', '小食'],
  },
  聚餐: {
    keywords: ['聚餐', '火锅', '烧烤', '请客吃饭', '饭局', '团建吃'],
  },
  公交: {
    keywords: ['公交', '巴士', '公交车', '乘车码'],
    timeWindows: [
      { start: '07:00', end: '09:30' },
      { start: '17:00', end: '19:30' },
    ],
  },
  地铁: {
    keywords: ['地铁', '轨道交通', '轨交', '地铁站'],
    timeWindows: [
      { start: '07:00', end: '09:30' },
      { start: '17:00', end: '19:30' },
    ],
  },
  打车: {
    keywords: ['打车', '滴滴', '出租车', '网约车', 'taxi', 'uber', '高德打车'],
    timeWindows: [{ start: '22:00', end: '05:59' }],
  },
  加油: {
    keywords: ['加油', '汽油', '柴油', '油费', '中石化', '中石油'],
  },
  停车: {
    keywords: ['停车', '停车费', '泊车', '车位'],
  },
  高速费: {
    keywords: ['高速', '过路费', '路桥费', 'etc', 'ETC'],
  },
  服饰: {
    keywords: ['衣服', '服饰', '鞋', '裤子', '裙子', '外套', '买衣'],
  },
  美妆: {
    keywords: ['美妆', '化妆品', '护肤', '口红', '面膜', '洗面奶'],
  },
  数码: {
    keywords: ['数码', '手机', '电脑', '耳机', '平板', '相机', '键盘'],
  },
  日用品: {
    keywords: ['日用品', '超市', '洗护', '洗发水', '牙膏', '纸巾', '洗衣液', '生活用品'],
  },
  饰品: {
    keywords: ['饰品', '首饰', '项链', '戒指', '手表', '耳环'],
  },
  房租: {
    keywords: ['房租', '租金', '交租', '月租'],
  },
  水电: {
    keywords: ['水电', '电费', '水费', '缴电费', '缴水费'],
  },
  燃气: {
    keywords: ['燃气', '煤气', '天然气'],
  },
  物业费: {
    keywords: ['物业', '物业费', '管理费', '小区物业'],
  },
  网费: {
    keywords: ['网费', '宽带', '流量', '话费', '充值', '通信费', '移动', '联通', '电信'],
  },
  电影: {
    keywords: ['电影', '影院', '看电影', '电影票', 'imax'],
  },
  旅游: {
    keywords: ['旅游', '酒店', '机票', '门票', '民宿', '旅行', '出差住宿'],
  },
  游戏: {
    keywords: ['游戏', 'steam', '充值游戏', '点券', '皮肤'],
  },
  健身: {
    keywords: ['健身', '瑜伽', '游泳', '健身房', '私教'],
  },
  药品: {
    keywords: ['药', '药品', '药房', '买药', '感冒药'],
  },
  体检: {
    keywords: ['体检', '健康检查', '年度体检', '化验'],
  },
  就医: {
    keywords: ['就医', '医院', '挂号', '门诊', '看医生', '牙科'],
  },
  红包: {
    keywords: ['红包', '份子钱', '随礼', '礼金'],
  },
  送礼: {
    keywords: ['送礼', '礼物', '礼品', '买礼'],
  },
  请客: {
    keywords: ['请客', '宴请', '作东'],
  },
  工资: {
    keywords: ['工资', '薪资', '薪水', '发薪', '到账工资'],
  },
  兼职: {
    keywords: ['兼职', '副业', '外快', '稿费'],
  },
  理财收益: {
    keywords: ['理财', '收益', '利息', '分红', '基金收益', '股票收益'],
  },
};

/** 一级分组口语 — 仅用于缩小到该父下再匹配子叶 */
export const PARENT_CATEGORY_KEYWORDS: Record<string, string[]> = {
  餐饮美食: ['餐饮', '餐厅', '饭店', '美食', '餐馆'],
  交通出行: ['交通', '出行', '路费', '坐车', '通勤'],
  购物消费: ['购物', '消费', '买了', '网购', '淘宝', '京东'],
  居住房租: ['居住', '住房', '生活缴费', '家用'],
  娱乐休闲: ['娱乐', '休闲', '玩'],
  医疗健康: ['医疗', '健康', '看病'],
  人情往来: ['人情', '往来', '社交'],
  收入: ['收入', '入账', '到账'],
};

/** 类型级默认叶子（最后一级兜底） */
export const DEFAULT_LEAF_BY_TYPE: Record<'expense' | 'income', string> = {
  expense: '日用品',
  income: '工资',
};

/** 兼容旧引用：叶子名 → 关键词数组 */
export const CATEGORY_KEYWORDS: Record<string, string[]> = Object.fromEntries(
  Object.entries(LEAF_CATEGORY_MATCH).map(([name, cfg]) => [name, cfg.keywords])
);

/** 构建 Prompt 用层级类目文本 */
export function formatCategoryHierarchyForPrompt(
  groups: Array<{ name: string; children: string[] }>
): string {
  return groups.map((g) => `${g.name}: ${g.children.join('、')}`).join('\n');
}

/** 系统预设层级（Prompt 默认） */
export const SYSTEM_CATEGORY_HIERARCHY = SYSTEM_CATEGORIES.map((g) => ({
  name: g.name,
  children: g.children,
}));

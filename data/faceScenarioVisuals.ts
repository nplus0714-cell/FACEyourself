type Candle = readonly [open: number, high: number, low: number, close: number];
type ChartTone = 'rise' | 'fall';

export interface ScenarioChart {
  title: string;
  description: string;
  range: readonly [low: number, high: number];
  candles: readonly Candle[];
  guides?: readonly { value: number; label: string; dashed?: boolean }[];
  bands?: readonly { start: number; end: number; tone: ChartTone }[];
  markLast?: boolean;
  note?: string;
}

interface ScenarioVisualText {
  context: readonly string[];
  question: string;
  caption: string;
  summary: string;
}

export type ScenarioVisual = ScenarioVisualText & (
  | {
      type: 'charts';
      charts: readonly ScenarioChart[];
      legend?: readonly { tone: ChartTone; label: string }[];
    }
  | {
      type: 'portfolio';
      holdings: readonly { name: string; status: string; tone?: ChartTone }[];
    }
);

const candleSeries = (closes: readonly number[], wick: number, floor = 0): Candle[] =>
  closes.map((close, index) => {
    const open = closes[index - 1] ?? close;
    return [open, Math.max(open, close) + wick, Math.max(Math.min(open, close) - wick, floor), close];
  });

const stopGuides = [
  { value: 100, label: '買進價' },
  { value: 95, label: '停損線', dashed: true },
];
const entryGuide = [{ value: 100, label: '買進價', dashed: true }];
const dropOnEntry = [100, 100.5, 100.1, 99.5, 98.3, 97];
const riseAfterEntry = [100, 101.3, 102.7, 102.1, 104.5, 106.6, 108];
const marketDrop = [{ start: 6, end: 10, tone: 'fall' }] as const;
const moveTogether = [
  { start: 4, end: 7, tone: 'rise' },
  { start: 7, end: 10, tone: 'fall' },
] as const;

// Illustration values are schematic. The quiz bank remains the source of answer choices and scoring.
export const FACE_SCENARIO_VISUALS: Partial<Record<string, ScenarioVisual>> = {
  'face-v2-09': {
    type: 'charts',
    context: ['剛買當天就跌了 3%。買進理由沒變，也還沒碰到停損。'],
    question: '這時你會怎麼處理？',
    caption: '買進價與停損線示意',
    summary: '買進當天下跌 3%，還沒碰到停損。',
    charts: [{
      title: '買進當天',
      description: '股價下跌 3%，收在停損線上方。',
      note: '跌 3%',
      range: [94, 102],
      candles: candleSeries(dropOnEntry, 0.18, 95.1),
      guides: stopGuides,
      markLast: true,
    }],
  },
  'face-v2-10': {
    type: 'charts',
    context: ['過了一週，股價還是大起大落，快碰到停損了。買進理由沒變。'],
    question: '這時你會怎麼處理？',
    caption: '同一筆交易，一週後',
    summary: '一週後股價大幅震盪，接近原本的停損線。',
    charts: [{
      title: '一週後',
      description: '股價在買進後來回震盪，最後接近原本的停損線。',
      note: '接近停損',
      range: [94, 102],
      candles: candleSeries([...dropOnEntry, 98.9, 96.1, 97.6, 95.4], 0.18, 95.1),
      guides: stopGuides,
      markLast: true,
    }],
  },
  'face-v2-11': {
    type: 'charts',
    context: ['你只買一點試試。還沒研究清楚，股價就漲了 8%。'],
    question: '這時你會怎麼處理？',
    caption: '股價走勢示意',
    summary: '小額試買後上漲 8%。',
    charts: [{
      title: '小額試買後',
      description: '股價從買進價走高，最後上漲 8%。',
      note: '漲 8%',
      range: [98, 110],
      candles: candleSeries(riseAfterEntry, 0.26),
      guides: entryGuide,
      markLast: true,
    }],
  },
  'face-v2-12': {
    type: 'charts',
    context: ['漲幅少了一半，你目前還有獲利。你還沒研究清楚這檔股票。'],
    question: '這時你會怎麼處理？',
    caption: '同一筆交易，從高點回落',
    summary: '股價的漲幅從 8% 回到 4%，仍高於買進價。',
    charts: [{
      title: '漲幅少了一半',
      description: '股價從上漲 8% 回落到上漲 4%，仍高於買進價。',
      note: '還有 4% 獲利',
      range: [98, 110],
      candles: candleSeries([...riseAfterEntry, 106.8, 105.7, 104], 0.26),
      guides: entryGuide,
      markLast: true,
    }],
  },
  'face-v2-21': {
    type: 'charts',
    context: ['你最有把握的那檔股票，也是你放最多資金的一檔。', '買進理由沒變，整體虧損你也還能接受。'],
    question: '這時你會怎麼處理？',
    caption: 'K 線示意',
    summary: '市場指數突然下跌，你比重最大的持股也在同一段跟著跌。',
    charts: [
      {
        title: '市場指數',
        description: '市場指數突然下跌，示意跌幅小於右邊的大持股。',
        note: '突然下跌',
        range: [38, 86],
        bands: marketDrop,
        candles: [
          [74, 76, 72, 75], [75, 77, 74, 76], [76, 78, 75, 77], [77, 79, 75, 76], [76, 78, 75, 77],
          [77, 80, 76, 79], [79, 80, 66, 69], [69, 71, 63, 65], [65, 67, 60, 62], [62, 64, 59, 61],
        ],
      },
      {
        title: '你的大持股',
        description: '你比重最大的持股從同一段開始下跌，示意跌幅較大。',
        note: '跟著下跌',
        range: [38, 86],
        bands: marketDrop,
        candles: [
          [71, 75, 69, 74], [74, 77, 72, 75], [75, 78, 71, 72], [72, 77, 70, 76], [76, 79, 74, 78],
          [78, 82, 76, 81], [81, 82, 65, 67], [67, 70, 53, 55], [55, 58, 46, 47], [47, 50, 43, 45],
        ],
      },
    ],
  },
  'face-v2-22': {
    type: 'charts',
    context: ['你原本以為手上幾檔股票是不同類型。過了一週，你發現它們開始一起漲跌。'],
    question: '這時你會怎麼處理？',
    caption: '一週後的 K 線示意',
    summary: '兩檔的波動幅度不同，卻在同一段上漲、同一段下跌。',
    legend: [{ tone: 'rise', label: '一起漲' }, { tone: 'fall', label: '一起跌' }],
    charts: [
      {
        title: '持股甲',
        description: '波動較大的持股，在暖色區間上漲，在藍灰色區間下跌。',
        note: '波動較大',
        range: [38, 86],
        bands: moveTogether,
        candles: [
          [58, 64, 55, 61], [61, 64, 55, 57], [57, 65, 55, 62], [62, 65, 56, 60], [60, 70, 57, 67],
          [67, 76, 64, 74], [74, 84, 71, 82], [82, 83, 68, 72], [72, 75, 55, 61], [61, 65, 41, 48],
        ],
      },
      {
        title: '持股乙',
        description: '波動較小的持股，在同一個暖色區間上漲，在同一個藍灰色區間下跌。',
        note: '波動較小',
        range: [38, 86],
        bands: moveTogether,
        candles: [
          [59, 62, 58, 60], [60, 63, 59, 62], [62, 63, 59, 60], [60, 62, 58, 60], [60, 64, 59, 63],
          [63, 68, 62, 66], [66, 71, 65, 69], [69, 71, 63, 65], [65, 67, 59, 61], [61, 62, 55, 56],
        ],
      },
    ],
  },
  'face-v2-23': {
    type: 'portfolio',
    context: ['你有五檔股票，三檔在虧，只有一檔明顯較強。整體虧損還能接受。'],
    question: '這時你會怎麼處理？',
    caption: '五檔持股的狀況',
    summary: '甲較強，乙、丙、丁在虧損，戊是其餘一檔。',
    holdings: [
      { name: '甲', status: '較強', tone: 'rise' },
      { name: '乙', status: '虧損', tone: 'fall' },
      { name: '丙', status: '虧損', tone: 'fall' },
      { name: '丁', status: '虧損', tone: 'fall' },
      { name: '戊', status: '其餘' },
    ],
  },
  'face-v2-24': {
    type: 'portfolio',
    context: ['市場開始回穩。最強那檔先漲回來，其他持股還沒什麼動靜。'],
    question: '你會怎麼重新投入？',
    caption: '市場回穩後的同一組持股',
    summary: '甲先漲回來，另外四檔仍沒什麼動靜。',
    holdings: [
      { name: '甲', status: '先漲回', tone: 'rise' },
      { name: '乙', status: '沒動靜' },
      { name: '丙', status: '沒動靜' },
      { name: '丁', status: '沒動靜' },
      { name: '戊', status: '沒動靜' },
    ],
  },
};

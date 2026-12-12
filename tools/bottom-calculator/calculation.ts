export type TradeUnit = 1000 | 1;
export type AmountField = 'buyPrice' | 'stopPrice' | 'capital' | 'maxLoss';

interface CalculatorInput extends Record<AmountField, number> {
  unit: TradeUnit;
  includesEssentialFunds: boolean;
}

interface Reminder {
  tone: 'red' | 'green';
  message: string;
}

export const wholeNumber = new Intl.NumberFormat('zh-TW', { maximumFractionDigits: 0 });
export const priceNumber = new Intl.NumberFormat('zh-TW', { maximumFractionDigits: 2 });

export function parseAmount(raw: string, integerOnly: boolean): number {
  const value = raw.normalize('NFKC').trim();
  const whole = /^(?:\d+|\d{1,3}(?:,\d{3})+)$/;
  const decimal = /^(?:(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d*)?|\.\d+)$/;
  return (integerOnly ? whole : decimal).test(value) ? Number(value.replaceAll(',', '')) : NaN;
}

function maxUnits(budget: number, costPerUnit: number) {
  return Math.floor(budget / costPerUnit + 1e-9);
}

function decimalPlaces(value: number) {
  const [significand, exponent = '0'] = value.toString().split('e');
  return (significand.split('.')[1]?.length ?? 0) - Number(exponent);
}

export function calculate(input: CalculatorInput) {
  const { buyPrice, stopPrice, capital, maxLoss, unit, includesEssentialFunds } = input;
  const fields = (['buyPrice', 'stopPrice', 'capital', 'maxLoss'] as const).filter(
    (field) => !Number.isFinite(input[field]) || input[field] <= 0,
  );
  if (fields.length) {
    return { error: { message: '每個金額欄位都要填大於 0 的數字', fields } } as const;
  }
  if (stopPrice >= buyPrice) {
    return { error: { message: '認錯價要低於買進價', fields: ['stopPrice'] } } as const;
  }
  if (maxLoss > capital) {
    return { error: { message: '最多虧的錢不能超過總資金', fields: ['maxLoss'] } } as const;
  }

  const pricePrecision = Math.max(0, decimalPlaces(buyPrice), decimalPlaces(stopPrice));
  // Keep subtraction noise from changing a half-yuan display rounding.
  const atPricePrecision = (value: number) => pricePrecision <= 100 ? Number(value.toFixed(pricePrecision)) : value;
  const perShare = atPricePrecision(buyPrice - stopPrice);
  const perUnit = perShare * unit;
  const lossRatio = maxLoss / capital;
  const riskLimit = maxUnits(maxLoss, perUnit);
  const cashLimit = maxUnits(capital, buyPrice * unit);
  const count = Math.min(riskLimit, cashLimit);
  const loss = count === 0 ? 0 : atPricePrecision(count * perUnit);
  const cost = count === 0 ? 0 : atPricePrecision(count * buyPrice * unit);
  const firstBatch = Math.ceil((count * 2) / 5);
  const secondBatch = Math.ceil((count - firstBatch) / 2);
  const batches = [firstBatch, secondBatch, count - firstBatch - secondBatch];
  const reminders: Reminder[] = [];
  const wholeLot = unit === 1000;

  if (count === 0) {
    const oneUnit = wholeLot ? '一張' : '一股';
    reminders.push({
      tone: 'red',
      message: cashLimit === 0
        ? `總資金不夠買${oneUnit}。`
        : `${oneUnit}的風險就超過你能虧的上限。把認錯價設在更有道理的位置，或先不買。`,
    });
    if (wholeLot) {
      const shares = Math.min(maxUnits(maxLoss, perShare), maxUnits(capital, buyPrice));
      if (shares > 0) {
        reminders.push({ tone: 'green', message: `改用零股，最多約 ${wholeNumber.format(shares)} 股。` });
      }
    }
  }
  if (cashLimit < riskLimit && count > 0) {
    reminders.push({ tone: 'red', message: '錢不夠買到風險上限，張數改以總資金能買的數量為準。' });
  }
  if (!includesEssentialFunds && wholeLot && count > 0 && count < 3) {
    reminders.push({ tone: 'green', message: '張數太少分不成三批，可以改用零股分批。' });
  }
  const stopDistance = perShare / buyPrice;
  if (stopDistance > 0.2 + Number.EPSILON) {
    reminders.push({
      tone: 'red',
      message: `認錯價離買進價 ${(stopDistance * 100).toFixed(1)}%，太遠：張數會很少，也代表理由可能不夠明確。`,
    });
  }
  if (lossRatio >= 0.05) {
    reminders.push({
      tone: 'red',
      message: `這筆最多虧佔總資金 ${(lossRatio * 100).toFixed(1)}%，連錯幾次就很難回來。一般抓 1～2%。`,
    });
  }
  if (includesEssentialFunds) {
    const tighterStop = priceNumber.format(buyPrice - perShare / 2);
    reminders.push({ tone: 'red', message: '生活費、短期要用的錢、借來的錢，建議別買。' });
    reminders.push({
      tone: 'red',
      message: `真的要買：停損要更嚴，例如認錯價拉近到 ${tighterStop} 元；一次買完，不分批；也不要因為停損拉近就多買。`,
    });
  }
  if (count > 0 && !reminders.some(({ tone }) => tone === 'red')) {
    reminders.push({ tone: 'green', message: '算得出風險，就可以照計畫進場。記得：跌破認錯價就走。' });
  }

  return { count, perShare, perUnit, maxLoss, lossRatio, loss, cost, costRatio: cost / capital, batches, reminders };
}

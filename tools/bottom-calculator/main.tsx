import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { FaceWordmark } from '../../components/FaceWordmark';
import '../../styles/globals.css';
import { calculate, parseAmount, wholeNumber, type AmountField, type TradeUnit } from './calculation';
import './calculator.css';

const amountFields = [
  { id: 'buyPrice', label: '買進價', help: '打算買在多少', inputMode: 'decimal' },
  { id: 'stopPrice', label: '認錯價', help: '跌破這裡，代表你看錯', inputMode: 'decimal' },
  { id: 'capital', label: '總資金', help: '真的能拿來投資的錢', inputMode: 'numeric' },
  { id: 'maxLoss', label: '這筆最多虧', help: '跌到認錯價時，你能接受虧多少錢', inputMode: 'numeric' },
] as const;
const emptyAmounts = { buyPrice: '', stopPrice: '', capital: '', maxLoss: '' };
const exampleAmounts = { buyPrice: 100, stopPrice: 90, capital: 500000 };
const batchLabels = ['第一批', '第二批', '第三批'];
const formatMoney = (value: number) => `${wholeNumber.format(value)} 元`;

function BottomCalculator() {
  const [amounts, setAmounts] = useState<Record<AmountField, string>>(emptyAmounts);
  const [selectedPercent, setSelectedPercent] = useState<number | null>(null);
  const [unit, setUnit] = useState<TradeUnit>(1000);
  const [includesEssentialFunds, setIncludesEssentialFunds] = useState(false);
  const capital = amounts.capital === '' ? exampleAmounts.capital : parseAmount(amounts.capital, true);
  const validCapital = Number.isFinite(capital) && capital > 0;
  const suggestedLoss = Math.round(capital * 0.02);
  const placeholders = { ...exampleAmounts, maxLoss: validCapital ? suggestedLoss : '' };
  const result = calculate({
    buyPrice: amounts.buyPrice === '' ? exampleAmounts.buyPrice : parseAmount(amounts.buyPrice, false),
    stopPrice: amounts.stopPrice === '' ? exampleAmounts.stopPrice : parseAmount(amounts.stopPrice, false),
    capital,
    maxLoss: amounts.maxLoss === '' ? suggestedLoss : parseAmount(amounts.maxLoss, true),
    unit,
    includesEssentialFunds,
  });
  const numEmpty = Object.values(amounts).filter((value) => value === '').length;
  const error = result.error;
  const invalidFields: readonly AmountField[] = error?.fields ?? [];
  const unitLabel = unit === 1000 ? '張' : '股';

  function updateAmount(field: AmountField, value: string) {
    setAmounts((current) => ({ ...current, [field]: value }));
    if (field === 'maxLoss' || field === 'capital') setSelectedPercent(null);
  }

  function applyPercent(percent: number) {
    setAmounts((current) => ({ ...current, maxLoss: String(Math.round(capital * (percent / 100))) }));
    setSelectedPercent(percent);
  }

  return (
    <main className="bottom-calculator">
      <div className="calculator-layout">
        <div className="calculator-brand">
          <FaceWordmark className="calculator-wordmark" />
          <span>盤中急救包</span>
        </div>

        <header className="calculator-card calculator-hero">
          <h1>抄底計算機</h1>
          <p>什麼時候可以抄底？算得出風險的時候。<br className="calculator-hero-break" />輸入你自己的數字，10 秒算出最多能買幾張。</p>
        </header>

        <div className="calculator-columns">
          <section className="calculator-card calculator-inputs" aria-labelledby="calculator-inputs-title">
            <h2 id="calculator-inputs-title" className="calculator-section-title">輸入</h2>
            {amountFields.map(({ id, label, help, inputMode }) => {
              const invalid = invalidFields.includes(id);
              return (
                <div className="calculator-field" key={id}>
                  <div className="calculator-field-copy">
                    <label className="calculator-label" htmlFor={id}>{label}</label>
                    <p className="calculator-help" id={`${id}-help`}>{help}</p>
                  </div>
                  <div className="calculator-amount">
                    <input
                      id={id}
                      type="text"
                      inputMode={inputMode}
                      autoComplete="off"
                      spellCheck={false}
                      value={amounts[id]}
                      placeholder={String(placeholders[id])}
                      aria-invalid={invalid || undefined}
                      aria-describedby={`${id}-help${invalid ? ' calculator-error' : ''}`}
                      onChange={(event) => updateAmount(id, event.target.value)}
                    />
                    <span aria-hidden="true">元</span>
                  </div>
                </div>
              );
            })}
            <div className="calculator-shortcuts" role="group" aria-labelledby="calculator-shortcuts-label">
              <p className="calculator-help" id="calculator-shortcuts-label">不知道填多少？一般抓總資金的</p>
              <div className="calculator-options">
                {[1, 2, 3].map((percent) => (
                  <button
                    type="button"
                    key={percent}
                    disabled={!validCapital}
                    aria-pressed={selectedPercent === percent}
                    onClick={() => applyPercent(percent)}
                  >{percent}%</button>
                ))}
              </div>
            </div>
            <div className="calculator-unit" role="radiogroup" aria-labelledby="calculator-unit-label">
              <span className="calculator-label" id="calculator-unit-label">單位</span>
              <div className="calculator-options">
                <label className="calculator-option">
                  <input type="radio" name="tradeUnit" checked={unit === 1000} onChange={() => setUnit(1000)} />
                  <span>整張 <small>1,000 股</small></span>
                </label>
                <label className="calculator-option">
                  <input type="radio" name="tradeUnit" checked={unit === 1} onChange={() => setUnit(1)} />
                  <span>零股 <small>1 股</small></span>
                </label>
              </div>
            </div>
            <label className="calculator-funds">
              <input
                type="checkbox"
                checked={includesEssentialFunds}
                onChange={(event) => setIncludesEssentialFunds(event.target.checked)}
                aria-labelledby="calculator-funds-label"
                aria-describedby="calculator-funds-help"
              />
              <span>
                <span className="calculator-label" id="calculator-funds-label">資金來源</span>
                <span className="calculator-help" id="calculator-funds-help">這筆錢有一部分是生活費、短期要用的錢，或借來的錢</span>
              </span>
            </label>
          </section>

          <section className="calculator-card calculator-result" aria-labelledby="calculator-result-title">
            <div className="calculator-result-header">
              <h2 id="calculator-result-title" className="calculator-section-title">結果</h2>
              {!error && numEmpty === amountFields.length && <span className="calculator-example">範例數字</span>}
              {!error && numEmpty > 0 && numEmpty < amountFields.length && (
                <span className="calculator-help">空白欄位以提示值試算</span>
              )}
            </div>
            <div aria-live="polite" aria-atomic="true">
              {error ? (
                <p className="calculator-reminder calculator-error" id="calculator-error">{error.message}</p>
              ) : (
                <p className="calculator-total">
                  <span>最多買</span>{' '}
                  <strong>{wholeNumber.format(result.count)} <small>{unitLabel}</small></strong>
                </p>
              )}
            </div>
            {!error && (
              <>
                <dl className="calculator-metrics">
                  <div><dt>每股風險</dt><dd>{formatMoney(result.perShare)}</dd></div>
                  <div><dt>一{unitLabel}跌到認錯價會虧</dt><dd>{formatMoney(result.perUnit)}</dd></div>
                  <div><dt>你最多能虧</dt><dd>{formatMoney(result.maxLoss)} <small>（{(result.lossRatio * 100).toFixed(1)}%）</small></dd></div>
                  <div><dt>照最多{unitLabel}數實際會虧</dt><dd>{formatMoney(result.loss)}</dd></div>
                  <div><dt>要投入的錢</dt><dd>{formatMoney(result.cost)} <small>（{(result.costRatio * 100).toFixed(0)}%）</small></dd></div>
                </dl>
                {result.count > 0 && (includesEssentialFunds ? (
                  <p className="calculator-single">不分批：一次買 {wholeNumber.format(result.count)} {unitLabel}</p>
                ) : (
                  <div className="calculator-batch-plan">
                    <h3>別一次買滿，分三批</h3>
                    <ol className="calculator-batches">
                      {result.batches.map((quantity, index) => (
                        <li key={batchLabels[index]}>
                          <span>{batchLabels[index]}</span>
                          <strong>{wholeNumber.format(quantity)} <small>{unitLabel}</small></strong>
                        </li>
                      ))}
                    </ol>
                    <p className="calculator-help">第二、三批要在什麼情況才買？先寫下來，沒發生就不買。</p>
                  </div>
                ))}
                <ul className="calculator-reminders" aria-label="提醒燈號">
                  {result.reminders.map(({ tone, message }) => (
                    <li className={`calculator-reminder calculator-reminder--${tone}`} key={message}>
                      <span className="calculator-reminder-marker" aria-hidden="true">{tone === 'red' ? '!' : '✓'}</span>
                      <span>{message}</span>
                    </li>
                  ))}
                </ul>
              </>
            )}
            <p className="calculator-note">試算未含手續費、證交稅。跳空大跌時，成交價可能直接低於認錯價，實際虧損會更多。僅為觀念分享與試算工具，非投資建議。</p>
          </section>
        </div>
      </div>
    </main>
  );
}

const root = document.getElementById('root');
if (!root) throw new Error('Calculator root element not found');
createRoot(root).render(<StrictMode><BottomCalculator /></StrictMode>);

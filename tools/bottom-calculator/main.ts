import { calculate, parseAmount, priceNumber, wholeNumber, type AmountField } from './calculation';

function element<T extends HTMLElement = HTMLElement>(id: string): T {
  const node = document.getElementById(id);
  if (!node) throw new Error('Missing calculator element: ' + id);
  return node as T;
}

const amounts = {
  buyPrice: element<HTMLInputElement>('buyPrice'),
  stopPrice: element<HTMLInputElement>('stopPrice'),
  capital: element<HTMLInputElement>('capital'),
  maxLoss: element<HTMLInputElement>('maxLoss'),
};
const wholeLot = element<HTMLInputElement>('wholeLot');
const essentialFunds = element<HTMLInputElement>('essentialFunds');
const percentageButtons = document.querySelectorAll<HTMLButtonElement>('[data-percent]');
const batchQuantities = document.querySelectorAll('.calculator-batches strong');
const reminders = element('calculator-reminders');
const errorBox = element('calculator-error');
const formatMoney = (value: number) => wholeNumber.format(value) + ' 元';

function readAmount(field: AmountField) {
  const input = amounts[field];
  return parseAmount(input.value || input.placeholder, input.inputMode === 'numeric');
}

function setText(node: Element, value: string) {
  if (node.textContent !== value) node.textContent = value;
}

function selectPercent(selected?: HTMLButtonElement) {
  for (const button of percentageButtons) {
    button.setAttribute('aria-pressed', String(button === selected));
  }
}

function render() {
  const capital = readAmount('capital');
  const validCapital = Number.isFinite(capital) && capital > 0;
  amounts.maxLoss.placeholder = validCapital ? String(Math.round(capital * 0.02)) : '';
  for (const button of percentageButtons) button.disabled = !validCapital;

  const unit = wholeLot.checked ? 1000 : 1;
  const unitLabel = unit === 1000 ? '張' : '股';
  const result = calculate({
    buyPrice: readAmount('buyPrice'),
    stopPrice: readAmount('stopPrice'),
    capital,
    maxLoss: readAmount('maxLoss'),
    unit,
    includesEssentialFunds: essentialFunds.checked,
  });
  const { error } = result;
  const fields = Object.values(amounts);
  const emptyFields = fields.filter((input) => input.value === '').length;

  element('example').hidden = Boolean(error) || emptyFields !== fields.length;
  element('partial-example').hidden = Boolean(error) || emptyFields === 0 || emptyFields === fields.length;
  element('calculator-total').hidden = Boolean(error);
  element('result-details').hidden = Boolean(error);
  errorBox.hidden = !error;
  setText(errorBox, error?.message ?? '');
  const invalidFields: readonly AmountField[] = error?.fields ?? [];
  for (const input of fields) {
    const invalid = invalidFields.includes(input.id as AmountField);
    if (invalid) input.setAttribute('aria-invalid', 'true');
    else input.removeAttribute('aria-invalid');
    input.setAttribute('aria-describedby', input.id + '-help' + (invalid ? ' calculator-error' : ''));
  }
  if (error) return;

  const quantity = wholeNumber.format(result.count);
  const values = {
    'result-quantity': quantity,
    'result-unit': unitLabel,
    'result-share-risk': priceNumber.format(result.perShare) + ' 元',
    'result-unit-risk-label': '一' + unitLabel + '跌到認錯價會虧',
    'result-unit-risk': formatMoney(result.perUnit),
    'result-max-loss': formatMoney(result.maxLoss),
    'result-max-loss-ratio': '（' + (result.lossRatio * 100).toFixed(1) + '%）',
    'result-loss-label': '照最多' + unitLabel + '數實際會虧',
    'result-loss': formatMoney(result.loss),
    'result-cost': formatMoney(result.cost),
    'result-cost-ratio': '（' + (result.costRatio * 100).toFixed(0) + '%）',
    'single-purchase': '不分批：一次買 ' + quantity + ' ' + unitLabel,
  };
  for (const [id, value] of Object.entries(values)) setText(element(id), value);

  element('batch-plan').hidden = result.count === 0 || essentialFunds.checked;
  element('single-purchase').hidden = result.count === 0 || !essentialFunds.checked;
  for (const [index, amount] of result.batches.entries()) {
    setText(batchQuantities[index], wholeNumber.format(amount) + ' ' + unitLabel);
  }

  const items = result.reminders.map(({ tone, message }) => {
    const item = document.createElement('li');
    item.className = 'calculator-reminder calculator-reminder--' + tone;
    const marker = document.createElement('span');
    marker.className = 'calculator-reminder-marker';
    marker.setAttribute('aria-hidden', 'true');
    marker.textContent = tone === 'red' ? '!' : '✓';
    const copy = document.createElement('span');
    copy.textContent = message;
    item.append(marker, copy);
    return item;
  });
  reminders.replaceChildren(...items);
}

element('calculator-inputs').addEventListener('input', (event) => {
  if (event.target === amounts.capital || event.target === amounts.maxLoss) selectPercent();
  render();
});
for (const button of percentageButtons) {
  button.addEventListener('click', () => {
    const percent = Number(button.dataset.percent) / 100;
    amounts.maxLoss.value = String(Math.round(readAmount('capital') * percent));
    selectPercent(button);
    render();
  });
}
render();

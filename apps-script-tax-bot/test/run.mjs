// Прогоняет Code.gs на имитации Google Apps Script, Telegram и OpenAI (без сети)
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const code = fs.readFileSync(new URL('../Code.gs', import.meta.url), 'utf8');

// --- Имитация таблицы: храним то, что видно в ячейках ---
const fmtDate = (d) => [d.getDate(), d.getMonth() + 1, d.getFullYear()].map((x, i) => String(x).padStart(i < 2 ? 2 : 4, '0')).join('.');
const fmtNum = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
const shown = (v) => (v instanceof Date ? fmtDate(v) : typeof v === 'number' ? fmtNum(v) : String(v).replace(/^'/, ''));

function makeSheet(rows, name) {
  return {
    rows,
    name,
    getName() { return this.name; },
    setName(n) { this.name = n; sheets[n] = this; return this; },
    copyTo() {
      const copy = makeSheet(this.rows.map((r) => r.slice()), 'Копия');
      sheetOrder.push(copy);
      return copy;
    },
    getLastRow() { return this.rows.length; },
    getRange(a, c, nr, nc) {
      const sheet = this;
      if (typeof a === 'string') {
        const cell = (r, col) => ({
          getDisplayValue: () => sheet.rows[r][col],
          setValue: (v) => { sheet.rows[r][col] = shown(v); },
        });
        if (a === 'B4') return cell(3, 1);
        if (a === 'B6') return cell(5, 1);
        if (a === 'B7') return cell(6, 1);
        if (a === 'B25') return cell(24, 1);
        if (a === 'A26') return cell(25, 0);
        if (a === 'B4:B7') return { getDisplayValues: () => sheet.rows.slice(3, 7).map((r) => [r[1]]) };
        if (a === 'A4:B31') return { getDisplayValues: () => sheet.rows.slice(3, 31) };
        throw new Error('range ' + a);
      }
      return {
        getDisplayValues: () => sheet.rows.slice(a - 1, a - 1 + nr).map((r) => r.slice(c - 1, c - 1 + nc)),
        setValues: (vals) => {
          assert.equal(a, sheet.rows.length + 1, 'запись должна идти в конец листа');
          assert.equal(vals[0].length, nc);
          vals.forEach((v) => sheet.rows.push(v.map(shown)));
        },
      };
    },
  };
}

const itogRows = () => {
  const r = Array.from({ length: 31 }, () => ['', '']);
  const put = (row, a, b) => { r[row - 1] = [a, b]; };
  put(4, 'Начало периода', '01.10.2026');
  put(7, 'Конец периода', '31.12.2026');
  put(25, 'Оборот с 1 января до начала периода, ₸', '16 965 558');
  put(26, 'МРП 2026, ₸', '4 325');
  put(29, 'Оборот с начала года, ₸', '22 476 288');
  put(6, 'Ранее начислено по уведомлению, ₸', '146 000');
  put(9, 'Доходы за период, ₸', '3 003 530');
  put(10, 'Расходы по чекам за период, ₸', '692 173');
  put(11, 'Налогооблагаемая база, ₸', '2 311 357');
  put(12, 'ИПН, ₸', '231 136');
  put(13, 'Итого к уплате, ₸', '377 136');
  put(16, 'Следующая выписка с', '26.10.2026');
  put(17, 'Чеков за период', '28');
  put(18, 'Чеков без ИИН покупателя', '12');
  put(20, 'Следующие чеки с', '24.10.2026');
  put(28, 'Порог постановки на учёт по НДС, ₸', '43 250 000');
  put(30, 'Использовано порога', '46,2%');
  put(31, 'Осталось до порога, ₸', '23 280 912');
  return r;
};

const sheetOrder = [];
const sheets = {
  'Итог': makeSheet(itogRows(), 'Итог'),
  'Расходы': makeSheet([
    ['Дата', 'Поставщик', 'БИН', 'Что', 'Сумма', 'ФП', 'ИИН', 'Добавлено'],
    ['22.10.2026', 'ТОО «Gazoil Trade»', '230240001864', 'Бензин', '13 273', '1147961608663', 'нет', 'вручную'],
  ]),
  'Доходы': makeSheet([
    ['Дата', 'Отправитель', 'Сумма', 'Назначение', '№', 'Ключ'],
    ['21.10.2026', 'ТОО «InFit»', '84 000', 'двери', '498', '498|2026-10-21|84000'],
  ]),
  'Выписки': makeSheet([['Загружено', 'с', 'по', 'N', 'Сумма', 'Сверка']]),
};
for (const [n, sh] of Object.entries(sheets)) { sh.name = n; sheetOrder.push(sh); }

// --- Имитация Telegram и OpenAI ---
const sent = [];
const pendingUpdates = [];
const tgCalls = [];
let openaiReply = null;
const props = { TELEGRAM_TOKEN: 'T', OPENAI_KEY: 'K' };
const cache = {};

const UrlFetchApp = {
  fetch(url, opts = {}) {
    const ok = (obj, code = 200) => ({ getContentText: () => JSON.stringify(obj), getResponseCode: () => code });
    if (url.startsWith('https://api.telegram.org/file/')) {
      return { getBlob: () => ({ getBytes: () => [1, 2, 3] }) };
    }
    if (url.startsWith('https://api.telegram.org/botT/')) {
      const method = url.split('/').pop();
      const payload = JSON.parse(opts.payload);
      tgCalls.push({ method, payload });
      if (method === 'getFile') return ok({ ok: true, result: { file_path: 'photos/x.jpg' } });
      if (method === 'sendMessage') sent.push(payload);
      if (method === 'getUpdates') {
        const all = pendingUpdates.filter((u) => u.update_id >= (payload.offset || 0));
        return ok({ ok: true, result: all });
      }
      return ok({ ok: true, result: true });
    }
    if (url === 'https://api.openai.com/v1/chat/completions') {
      assert.equal(opts.headers.Authorization, 'Bearer K');
      const body = JSON.parse(opts.payload);
      assert.equal(body.model, 'gpt-5.5');
      if (openaiReply.error) return ok({ error: { message: openaiReply.error } }, 429);
      return ok({ choices: [{ message: { content: JSON.stringify(openaiReply) } }] });
    }
    throw new Error('неожиданный адрес ' + url);
  },
};

let nowYear = '2026';
const triggers = [];
const triggerBuilder = (fn) => {
  const b = { timeBased: () => b, onWeekDay: () => b, atHour: () => b, inTimezone: () => b, everyMinutes: () => b, at: (d) => { b.when = d; return b; }, create: () => { triggers.push({ fn, when: b.when }); } };
  return b;
};
const ctx = vm.createContext({
  ScriptApp: {
    getProjectTriggers: () => triggers.map((t) => ({ getHandlerFunction: () => t.fn, t })),
    deleteTrigger: (x) => triggers.splice(triggers.indexOf(x.t), 1),
    newTrigger: triggerBuilder,
    WeekDay: { MONDAY: 'MONDAY' },
  },
  console,
  JSON, Math, Date, String, Number, Array, Boolean, isNaN, parseFloat,
  SpreadsheetApp: {
    getActiveSpreadsheet: () => ({
      getSheetByName: (n) => sheetOrder.find((s) => s.name === n) || null,
      getSheets: () => sheetOrder,
      setActiveSheet: () => {},
      moveActiveSheet: () => {},
      getUrl: () => 'https://docs.google.com/spreadsheets/d/X/edit',
    }),
    flush: () => {},
  },
  PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => props[k] || null, setProperty: (k, v) => { props[k] = v; } }) },
  CacheService: { getScriptCache: () => ({ get: (k) => cache[k] || null, put: (k, v) => { cache[k] = v; }, remove: (k) => { delete cache[k]; } }) },
  LockService: { getScriptLock: () => ({ waitLock: () => {}, releaseLock: () => {} }) },
  Utilities: { base64Encode: (b) => Buffer.from(b).toString('base64'), formatDate: (d, tz, f) => (f === 'yyyy' ? nowYear : '2026-12-14') },
  UrlFetchApp,
});
vm.runInContext(code, ctx);

let updateId = 1;
const post = (message) => ctx.doPost({ postData: { contents: JSON.stringify({ update_id: updateId++, message }) } });
const me = { id: 525348362 };
const lastTexts = (n) => sent.slice(-n).map((m) => m.text);

// 1. Чужой chat id: бот отвечает только номером
post({ chat: { id: 111 }, text: '/итог' });
assert.match(lastTexts(1)[0], /Ваш chat id: <code>111<\/code>/);

// 2. /итог: полный расчёт с порогом НДС
post({ chat: me, text: '/Итог' });
assert.match(lastTexts(1)[0], /Итого к уплате: 377 136 ₸/);
assert.match(lastTexts(1)[0], /🟢 Порог НДС: использовано 46,2%/);
assert.match(lastTexts(1)[0], /чеки с <b>24\.10\.2026/);

// 3. Фото: новый чек, дубль, нечитаемый, чек до начала периода
openaiReply = { docs: [
  { date: '2026-12-14', seller: 'ТОО «Gazoil Trade»', seller_bin: '230240001864', items: 'Бензин АИ-95', total: 10994, fp: '1152515235675', buyer_iin: false, readable: true },
  { date: '2026-10-22', seller: 'ТОО «Gazoil Trade»', seller_bin: '', items: 'Бензин', total: 13273, fp: '1147961608663', buyer_iin: false, readable: true },
  { readable: false },
  { date: '2026-09-30', seller: 'АЗС', seller_bin: '', items: 'Бензин', total: 5000, fp: '777', buyer_iin: true, readable: true },
] };
post({ chat: me, photo: [{ file_id: 'small' }, { file_id: 'big' }] });
assert.equal(tgCalls.filter((c) => c.method === 'getFile').pop().payload.file_id, 'big');
const checkMsg = lastTexts(1)[0];
console.log('--- ответ на фото ---\n' + checkMsg);
assert.match(checkMsg, /✅ ТОО «Gazoil Trade»: 10 994 ₸ \(14\.12\.2026\), без вашего ИИН/);
assert.match(checkMsg, /↩️ Уже в таблице/);
assert.match(checkMsg, /Не смог прочитать/);
assert.match(checkMsg, /вне учётного периода, в налог не входит/);
const exp = sheets['Расходы'].rows;
assert.equal(exp.length, 4);
assert.equal(JSON.stringify(exp[2]), JSON.stringify(['14.12.2026', 'ТОО «Gazoil Trade»', '230240001864', 'Бензин АИ-95', '10 994', '1152515235675', 'нет', 'бот']));

// 4. Повторная доставка того же сообщения от Telegram не обрабатывается
const before = sent.length;
ctx.doPost({ postData: { contents: JSON.stringify({ update_id: updateId - 1, message: { chat: me, text: '/итог' } }) } });
assert.equal(sent.length, before);

// 5. Выписка PDF: сверка сошлась, один новый доход, свой перевод и возврат отсеяны
const st = {
  period_from: '2026-10-26', period_to: '2026-12-14', last_operation: '2026-12-13',
  opening_balance: 1000, total_debit: 300, total_credit: 622930, credit_count: 5,
  credits: [
    { doc: '498', date: '2026-10-21', sender: 'ТОО «InFit»', amount: 84000, knp: '859', purpose: 'двери' },
    { doc: '700', date: '2026-11-25', sender: 'ТОО «Новый клиент»', amount: 500000, knp: '859', purpose: 'ограждения' },
    { doc: '701', date: '2026-11-26', sender: 'Владимир Д.', amount: 20000, knp: '342', purpose: 'Перевод собственных средств' },
    { doc: '702', date: '2026-11-26', sender: 'Kaspi', amount: 17930, knp: '190', purpose: 'Отмена Клевое место' },
    { doc: '1', date: '2026-09-20', sender: 'ТОО «Старый»', amount: 1000, knp: '859', purpose: 'сентябрь' },
  ],
};
st.closing_balance = st.opening_balance + st.total_credit - st.total_debit;
openaiReply = st;
post({ chat: me, document: { file_id: 'pdf', file_name: 'Выписка.pdf', mime_type: 'application/pdf' } });
const [stMsg, sumMsg] = lastTexts(2);
console.log('\n--- ответ на выписку ---\n' + stMsg + '\n\n' + sumMsg);
assert.match(stMsg, /Новых поступлений: 1 на 500 000 ₸/);
assert.match(stMsg, /Не доход \(перевод своих денег\)/);
assert.match(stMsg, /Не доход \(возврат покупки\)/);
assert.match(sumMsg, /📊 Налог/);
assert.equal(sheets['Доходы'].rows.length, 3);
assert.equal(JSON.stringify(sheets['Доходы'].rows[2]), JSON.stringify(['25.11.2026', 'ТОО «Новый клиент»', '500 000', 'ограждения', '700', '700|2026-11-25|500000']));
assert.equal(JSON.stringify(sheets['Выписки'].rows[1]), JSON.stringify(['14.12.2026', '26.10.2026', '13.12.2026', '1', '500 000', 'сходится']));

// 6. Выписка, где модель потеряла поступление: ничего не пишем, предупреждаем
openaiReply = { ...st, credits: st.credits.slice(2) };
post({ chat: me, document: { file_id: 'pdf2', file_name: 'v.pdf', mime_type: 'application/pdf' } });
assert.match(lastTexts(1)[0], /Выписку не записал/);
assert.equal(sheets['Доходы'].rows.length, 3);
assert.equal(sheets['Выписки'].rows.length, 2);

// 7. Ошибка OpenAI (нет денег на балансе): бот сообщает, а не молчит
openaiReply = { error: 'You exceeded your current quota' };
post({ chat: me, photo: [{ file_id: 'p' }] });
assert.match(lastTexts(1)[0], /⚠️ Не получилось обработать: OpenAI: You exceeded your current quota/);

// 8. Excel и непонятный файл
post({ chat: me, document: { file_id: 'x', file_name: 'v.xlsx', mime_type: 'application/vnd.ms-excel' } });
assert.match(lastTexts(2)[0], /Excel-выписку я не принимаю/);
post({ chat: me, document: { file_id: 'z', file_name: 'a.zip', mime_type: 'application/zip' } });
assert.match(lastTexts(2)[0], /не понимаю/);

// 9. Напоминание по понедельникам
ctx.weeklyReminder();
assert.equal(sent.at(-1).chat_id, '525348362');
assert.match(sent.at(-1).text, /Напоминание/);
console.log('\n--- напоминание ---\n' + sent.at(-1).text);

// 10. Запасной режим: опрос раз в минуту забирает сообщения и не обрабатывает их повторно
pendingUpdates.push({ update_id: 500, message: { chat: me, text: '/итог' } }, { update_id: 501, message: { chat: { id: 7 }, text: 'hi' } });
let n = sent.length;
ctx.pollUpdates();
assert.equal(sent.length, n + 2);
assert.equal(props.UPDATE_OFFSET, '502');
n = sent.length;
ctx.pollUpdates();
assert.equal(sent.length, n, 'повторный опрос не должен отвечать второй раз');
assert.equal(cache.polling, undefined);

// 11. Переход на 2027 год
ctx.installNewYear();
assert.equal(triggers.find((t) => t.fn === 'newYear').when.toISOString(), '2027-01-01T04:00:00.000Z');
n = sent.length;
ctx.newYear();
assert.equal(sent.length, n, 'в декабре переход не срабатывает');
nowYear = '2027';
ctx.newYear();
const [yearMsg, startMsg] = sent.slice(n).map((m) => m.text);
console.log('\n--- итог года ---\n' + yearMsg + '\n\n' + startMsg);
assert.match(yearMsg, /Итог 2026 года/);
assert.match(yearMsg, /Оборот за год: <b>22 476 288 ₸/);
assert.match(yearMsg, /Итого налог за 2026: 377 136 ₸/);
assert.match(startMsg, /Начат 2027 год/);
const archive = sheetOrder.find((s) => s.name === 'Итог 2026');
assert.ok(archive, 'должен появиться лист «Итог 2026»');
assert.equal(archive.rows[3][1], '01.10.2026');
const cur = sheets['Итог'];
assert.equal(cur.rows[3][1], '01.01.2027');
assert.equal(cur.rows[6][1], '31.12.2027');
assert.equal(cur.rows[5][1], '0');
assert.equal(cur.rows[24][1], '0');
assert.equal(cur.rows[25][0], 'МРП 2027, ₸');
assert.equal(triggers.filter((t) => t.fn === 'newYear').length, 0);
n = sent.length;
ctx.newYear();
assert.equal(sent.length, n, 'повторный запуск ничего не делает');

// 12. Декабрьский чек, присланный в январе, попадает в «Итог 2026»
openaiReply = { docs: [{ date: '2026-12-30', seller: 'ТОО «Траст»', seller_bin: '', items: 'Труба', total: 7200, fp: '999111', buyer_iin: true, readable: true }] };
post({ chat: me, photo: [{ file_id: 'dec' }] });
assert.match(lastTexts(1)[0], /учтён в листе «Итог 2026»/);

console.log('\nВсе проверки пройдены');

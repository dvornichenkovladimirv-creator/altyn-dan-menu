/**
 * Налоговый бот ИП «МК»: Telegram -> Google-таблица «Налоги ИП МК».
 * Работает внутри таблицы (Расширения -> Apps Script), без n8n.
 * Установка: README.md рядом с этим файлом.
 */

// ===== НАСТРОЙКИ =====
// Кому бот отвечает (chat id в Telegram). Первый в списке получает напоминания.
const OWNER_CHAT_IDS = ['525348362'];
// Модель OpenAI с распознаванием изображений и PDF
const MODEL = 'gpt-5.5';
// ИИН покупателя, который должен быть в чеке
const BUYER_IIN = '870727350990';
// Часовой пояс для дат и напоминаний
const TZ = 'Asia/Almaty';
// Токен бота, ключ OpenAI и адрес веб-приложения хранятся в «Свойствах скрипта»:
// их задаёт меню «Налоговый бот -> Настроить и подключить бота».
// =====================

// ---------- Меню в таблице и настройка ----------

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('Налоговый бот')
    .addItem('Настроить и подключить бота', 'setupBot')
    .addItem('Проверить связь с Telegram', 'checkWebhook')
    .addItem('Отправить напоминание сейчас', 'weeklyReminder')
    .addToUi();
}

function setupBot() {
  const ui = SpreadsheetApp.getUi();
  const props = PropertiesService.getScriptProperties();
  const ask = (text, key) => {
    const r = ui.prompt('Налоговый бот', text, ui.ButtonSet.OK_CANCEL);
    if (r.getSelectedButton() !== ui.Button.OK) throw new Error('Настройка отменена');
    const value = r.getResponseText().trim();
    if (value) props.setProperty(key, value);
    return props.getProperty(key) || '';
  };

  const token = ask('Токен Telegram-бота из @BotFather.\nЕсли уже вводили и не меняли, оставьте пустым.', 'TELEGRAM_TOKEN');
  const key = ask('Ключ OpenAI API (начинается с sk-).\nЕсли уже вводили и не меняли, оставьте пустым.', 'OPENAI_KEY');
  const url = ask('Адрес веб-приложения: Начать развёртывание -> Управление развёртываниями -> URL (заканчивается на /exec).', 'WEBAPP_URL');

  if (!token || !key) throw new Error('Нужны и токен бота, и ключ OpenAI');
  if (!/^https:\/\/script\.google\.com\/.+\/exec$/.test(url)) {
    throw new Error('Адрес должен начинаться с https://script.google.com/ и заканчиваться на /exec');
  }

  const res = tg_('setWebhook', { url: url, drop_pending_updates: true, allowed_updates: ['message'] });
  removeTriggers_('pollUpdates');
  installReminder_();
  ui.alert(res.ok
    ? 'Готово. Бот подключён к таблице, напоминание стоит на понедельник 9:00.\nОтправьте боту /итог для проверки.'
    : 'Telegram не принял адрес: ' + res.description);
}

function checkWebhook() {
  const info = tg_('getWebhookInfo', {}).result || {};
  const lines = [
    'Адрес: ' + (info.url || 'не задан'),
    'Ожидают обработки: ' + (info.pending_update_count || 0),
    'Последняя ошибка: ' + (info.last_error_message || 'нет'),
  ];
  SpreadsheetApp.getUi().alert(lines.join('\n'));
}

function removeTriggers_(handler) {
  ScriptApp.getProjectTriggers()
    .filter((t) => t.getHandlerFunction() === handler)
    .forEach((t) => ScriptApp.deleteTrigger(t));
}

function installReminder_() {
  removeTriggers_('weeklyReminder');
  ScriptApp.newTrigger('weeklyReminder')
    .timeBased()
    .onWeekDay(ScriptApp.WeekDay.MONDAY)
    .atHour(9)
    .inTimezone(TZ)
    .create();
}

// ---------- Приём сообщений из Telegram ----------

function doPost(e) {
  try {
    const update = JSON.parse(e.postData.contents);
    if (isNewUpdate_(update.update_id)) handleUpdate_(update);
  } catch (err) {
    console.error(err);
  }
  // Ничего не возвращаем: тогда Google отвечает Telegram кодом 200 сразу, без перенаправления.
  // С ответом через ContentService или HtmlService Telegram получает 302, считает это ошибкой
  // и присылает следующие сообщения с задержкой.
}

// ---------- Запасной режим: опрос раз в минуту ----------
// Работает без веб-приложения и без его настроек доступа. Бот отвечает с задержкой до минуты.
// Включение: в редакторе выберите функцию switchToPolling и нажмите «Выполнить».
// Вернуться к мгновенным ответам: меню «Налоговый бот -> Настроить и подключить бота».
function switchToPolling() {
  tg_('deleteWebhook', { drop_pending_updates: false });
  removeTriggers_('pollUpdates');
  ScriptApp.newTrigger('pollUpdates').timeBased().everyMinutes(1).create();
  installReminder_();
  pollUpdates();
  console.log('Готово: бот проверяет новые сообщения раз в минуту.');
}

function pollUpdates() {
  const cache = CacheService.getScriptCache();
  if (cache.get('polling')) return; // предыдущий запуск ещё работает
  cache.put('polling', '1', 300);
  try {
    const props = PropertiesService.getScriptProperties();
    const offset = Number(props.getProperty('UPDATE_OFFSET') || 0);
    const res = tg_('getUpdates', { offset: offset, timeout: 0, allowed_updates: ['message'] });
    if (!res.ok) throw new Error('Telegram: ' + res.description);
    res.result.forEach((u) => {
      props.setProperty('UPDATE_OFFSET', String(u.update_id + 1));
      try {
        handleUpdate_(u);
      } catch (e) {
        console.error(e);
      }
    });
  } finally {
    cache.remove('polling');
  }
}

// Telegram может прислать одно сообщение дважды: обрабатываем каждое один раз
function isNewUpdate_(updateId) {
  return withLock_(() => {
    const cache = CacheService.getScriptCache();
    const key = 'upd_' + updateId;
    if (cache.get(key)) return false;
    cache.put(key, '1', 21600);
    return true;
  });
}

function handleUpdate_(update) {
  const m = update.message;
  if (!m || !m.chat) return;
  const chatId = String(m.chat.id);
  if (OWNER_CHAT_IDS.indexOf(chatId) === -1) {
    send_(chatId, 'Этот бот закрыт. Ваш chat id: <code>' + chatId + '</code>');
    return;
  }

  const route = routeOf_(m);
  const ctx = { route: route.kind, text: String(m.text || m.caption || '').trim() };
  try {
    if (route.kind === 'check') ctx.check = processCheck_(route.fileId, route.mime);
    if (route.kind === 'pdf') ctx.statement = processStatement_(route.fileId);
  } catch (err) {
    console.error(err);
    send_(chatId, '⚠️ Не получилось обработать: ' + esc_(err.message) + '\nПопробуйте ещё раз через минуту.');
    return;
  }
  buildMessages_(ctx, readSummary_()).forEach((text) => send_(chatId, text));
}

function routeOf_(m) {
  if (m.photo && m.photo.length) {
    return { kind: 'check', fileId: m.photo[m.photo.length - 1].file_id, mime: 'image/jpeg' };
  }
  if (m.document) {
    const mime = String(m.document.mime_type || '').toLowerCase();
    const name = String(m.document.file_name || '').toLowerCase();
    if (mime.indexOf('image/') === 0) return { kind: 'check', fileId: m.document.file_id, mime: mime };
    if (mime === 'application/pdf' || /\.pdf$/.test(name)) return { kind: 'pdf', fileId: m.document.file_id };
    if (/\.xlsx?$/.test(name) || mime.indexOf('spreadsheet') !== -1 || mime.indexOf('excel') !== -1) return { kind: 'xlsx' };
    return { kind: 'unknown' };
  }
  return { kind: 'command' };
}

// ---------- Чеки ----------

function processCheck_(fileId, mime) {
  const blob = tgFile_(fileId);
  const prompt = 'Ты бухгалтер ИП в Казахстане. На фото один или несколько фискальных чеков или накладных. Покупатель: ИП «МК», ИИН ' + BUYER_IIN + '.\n' +
    'Верни JSON строго такого вида:\n' +
    '{"docs":[{"date":"YYYY-MM-DD","seller":"название продавца","seller_bin":"БИН/ИИН продавца, 12 цифр, или пустая строка","items":"кратко что куплено, по-русски, до 80 символов","total":12345.67,"fp":"фискальный признак (ФП/ФБ), а если его нет, номер чека или накладной","buyer_iin":true,"readable":true}]}\n' +
    'Правила:\n' +
    '- total: итоговая сумма документа (ИТОГ / ЖИЫНЫ / БАРЛЫҒЫ / Сумма оплаты). Не сумма внесённых наличных и не сдача.\n' +
    '- buyer_iin: true, только если в документе напечатан ИИН покупателя ' + BUYER_IIN + '.\n' +
    '- Если документ не читается или не видно суммы и даты, readable=false.\n' +
    '- Ничего не придумывай. Одна запись на один документ.';
  const ai = openai_({
    model: MODEL,
    response_format: { type: 'json_object' },
    messages: [{
      role: 'user',
      content: [
        { type: 'text', text: prompt },
        { type: 'image_url', image_url: { url: 'data:' + (mime || 'image/jpeg') + ';base64,' + Utilities.base64Encode(blob.getBytes()) } },
      ],
    }],
  });
  return saveChecks_(ai.docs || []);
}

// Сверяет чеки с листом «Расходы» и дописывает новые
function saveChecks_(docs) {
  return withLock_(() => {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName('Расходы');
    const rows = dataRows_(sheet, 8);
    const periods = periods_(ss);
    const knownFp = {};
    const knownDateSum = {};
    rows.forEach((r) => {
      if (digits_(r[5])) knownFp[digits_(r[5])] = true;
      knownDateSum[toIso_(r[0]) + '|' + Math.round(num_(r[4]))] = true;
    });

    const values = [];
    const added = [];
    const dups = [];
    const bad = [];
    docs.forEach((d) => {
      const total = Number(d.total);
      if (!d.readable || !total || !/^\d{4}-\d{2}-\d{2}$/.test(String(d.date || ''))) {
        bad.push(d);
        return;
      }
      const fp = digits_(d.fp);
      const dateSum = d.date + '|' + Math.round(total);
      if ((fp && knownFp[fp]) || (!fp && knownDateSum[dateSum])) {
        dups.push(d);
        return;
      }
      if (fp) knownFp[fp] = true;
      knownDateSum[dateSum] = true;
      values.push([
        isoToDate_(d.date),
        d.seller || '',
        d.seller_bin ? "'" + digits_(d.seller_bin) : '',
        d.items || '',
        total,
        "'" + String(d.fp || ''),
        d.buyer_iin ? 'да' : 'нет',
        'бот',
      ]);
      const period = periodOf_(periods, d.date);
      added.push({ seller: d.seller, total: total, date: d.date, buyer_iin: d.buyer_iin, outOfPeriod: !period, archive: period && period.name !== 'Итог' ? period.name : '' });
    });

    if (values.length) sheet.getRange(sheet.getLastRow() + 1, 1, values.length, 8).setValues(values);
    return { added: added, dups: dups, bad: bad };
  });
}

// ---------- Выписки ----------

function processStatement_(fileId) {
  const blob = tgFile_(fileId);
  const prompt = 'Это банковская выписка Kaspi Bank по счёту ИП. Верни JSON строго такого вида:\n' +
    '{"period_from":"YYYY-MM-DD","period_to":"YYYY-MM-DD","last_operation":"YYYY-MM-DD","opening_balance":0,"closing_balance":0,"total_debit":0,"total_credit":0,"credit_count":0,"credits":[{"doc":"номер документа","date":"YYYY-MM-DD","sender":"название отправителя без БИН/ИИН","amount":0,"knp":"КНП","purpose":"назначение платежа, кратко, до 80 символов"}]}\n' +
    'Правила:\n' +
    '- last_operation: «Дата последнего движения» из шапки.\n' +
    '- credits: все операции с суммой в колонке «Кредит» (поступления на счёт). Списания не включай.\n' +
    '- total_debit, total_credit и credit_count бери из строк «Итого обороты» и «Итого операций за период» в конце выписки.\n' +
    '- Суммы переписывай точно, без округления, числом.';
  const st = openai_({
    model: MODEL,
    reasoning_effort: 'low',
    response_format: { type: 'json_object' },
    messages: [
      { role: 'system', content: prompt },
      {
        role: 'user',
        content: [{
          type: 'file',
          file: { filename: 'statement.pdf', file_data: 'data:application/pdf;base64,' + Utilities.base64Encode(blob.getBytes()) },
        }],
      },
    ],
  });
  if (!Array.isArray(st.credits)) st.credits = [];
  return saveStatement_(st);
}

// Отбирает новые поступления за период, сверяет выписку с её итогами и записывает
function saveStatement_(st) {
  return withLock_(() => {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const incomeSheet = ss.getSheetByName('Доходы');
    const rows = dataRows_(incomeSheet, 6);
    const periods = periods_(ss);
    const known = {};
    rows.forEach((r) => { known[String(r[5] || '').trim()] = true; });

    const values = [];
    const added = [];
    const skipped = [];
    st.credits.forEach((c) => {
      const amount = Number(c.amount);
      if (!amount || !/^\d{4}-\d{2}-\d{2}$/.test(String(c.date || ''))) return;
      if (!periodOf_(periods, c.date)) return; // вне учётных периодов, уже посчитано ранее
      const purpose = String(c.purpose || '');
      const p = purpose.toLowerCase();
      if (String(c.knp) === '342' || p.indexOf('собственных средств') !== -1) {
        skipped.push({ date: c.date, amount: amount, why: 'перевод своих денег' });
        return;
      }
      if (p.indexOf('отмена') !== -1 || p.indexOf('возврат') !== -1) {
        skipped.push({ date: c.date, amount: amount, why: 'возврат покупки' });
        return;
      }
      const key = String(c.doc || '').trim() + '|' + c.date + '|' + amount;
      if (known[key]) return; // уже есть в таблице
      known[key] = true;
      values.push([isoToDate_(c.date), c.sender || '', amount, purpose, "'" + String(c.doc || ''), "'" + key]);
      added.push({ date: c.date, sender: c.sender, amount: amount });
    });

    // Сверка: все поступления из выписки должны совпасть с итоговой строкой «Итого обороты»
    const round2 = (x) => Math.round(Number(x) * 100) / 100;
    const allCredits = round2(st.credits.reduce((s, c) => s + Number(c.amount || 0), 0));
    const problems = [];
    if (typeof st.total_credit !== 'number' || allCredits !== round2(st.total_credit)) {
      problems.push('сумма поступлений ' + allCredits + ' не равна итогу по кредиту ' + st.total_credit);
    }
    if (typeof st.credit_count === 'number' && st.credits.length !== st.credit_count) {
      problems.push('найдено ' + st.credits.length + ' поступлений, а в итоге выписки ' + st.credit_count);
    }
    if ([st.opening_balance, st.closing_balance, st.total_debit, st.total_credit].every((x) => typeof x === 'number') &&
        round2(st.opening_balance + st.total_credit - st.total_debit) !== round2(st.closing_balance)) {
      problems.push('остатки не сходятся');
    }
    const lastOp = st.last_operation || st.period_to || '';
    const sum = added.reduce((s, c) => s + c.amount, 0);
    const result = { invalid: problems.length > 0, problems: problems, added: added, skipped: skipped, sum: sum, periodFrom: ru_(st.period_from), lastOp: ru_(lastOp) };
    if (result.invalid) return result;

    if (values.length) incomeSheet.getRange(incomeSheet.getLastRow() + 1, 1, values.length, 6).setValues(values);
    const log = ss.getSheetByName('Выписки');
    log.getRange(log.getLastRow() + 1, 1, 1, 6).setValues([[
      isoToDate_(Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd')),
      st.period_from ? isoToDate_(st.period_from) : '',
      lastOp ? isoToDate_(lastOp) : '',
      added.length,
      sum,
      'сходится',
    ]]);
    return result;
  });
}

// ---------- Итог и ответы ----------

function readSummary_() {
  SpreadsheetApp.flush();
  return SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Итог').getRange('A4:B31').getDisplayValues();
}

function buildMessages_(ctx, rows) {
  const get = (label) => {
    const row = rows.filter((r) => r[0] === label)[0];
    return (row && row[1]) || '—';
  };
  const tax = get('Итого к уплате, ₸');
  const taxLine = '💰 Налог к уплате сейчас: <b>' + esc_(tax) + ' ₸</b>';
  const sheetUrl = SpreadsheetApp.getActiveSpreadsheet().getUrl();

  // Порог НДС: строка в сводке, а при 75% и больше ещё и в каждом ответе
  const pctRaw = get('Использовано порога');
  const pct = parseFloat(String(pctRaw).replace(',', '.'));
  const vatLeft = get('Осталось до порога, ₸');
  let vatLine;
  if (isNaN(pct)) {
    vatLine = '⚪ Порог НДС: впишите в таблицу оборот с 1 января до начала периода (лист «Итог», жёлтая ячейка).';
  } else if (pct >= 100) {
    vatLine = '🔴 <b>Порог НДС (' + esc_(get('Порог постановки на учёт по НДС, ₸')) + ' ₸) превышен.</b> Заявление о постановке на учёт по НДС нужно подать в течение 5 рабочих дней с даты превышения. Свяжитесь с бухгалтером.';
  } else if (pct >= 90) {
    vatLine = '🟠 <b>Порог НДС: использовано ' + esc_(pctRaw) + '</b>, осталось ' + esc_(vatLeft) + ' ₸. Перед каждым крупным заказом проверяйте остаток.';
  } else if (pct >= 75) {
    vatLine = '🟡 Порог НДС: использовано ' + esc_(pctRaw) + ', осталось ' + esc_(vatLeft) + ' ₸.';
  } else {
    vatLine = '🟢 Порог НДС: использовано ' + esc_(pctRaw) + ', осталось ' + esc_(vatLeft) + ' ₸.';
  }
  const vatAlert = !isNaN(pct) && pct >= 75;

  const pad = (label, value) => padEnd_(label, 14) + padStart_(String(value), 13) + ' ₸';
  const summary = [
    '<b>📊 Налог ИП «МК» с ' + esc_(get('Начало периода')) + '</b>',
    '<pre>' + [
      pad('Доходы', get('Доходы за период, ₸')),
      pad('Расходы', get('Расходы по чекам за период, ₸')),
      pad('База', get('Налогооблагаемая база, ₸')),
      pad('ИПН', get('ИПН, ₸')),
      pad('Ранее', '+' + get('Ранее начислено по уведомлению, ₸')),
    ].map(esc_).join('\n') + '</pre>',
    '<b>Итого к уплате: ' + esc_(tax) + ' ₸</b>',
    'Чеков за период: ' + esc_(get('Чеков за период')) + ', из них без вашего ИИН: ' + esc_(get('Чеков без ИИН покупателя')),
    vatLine,
    '',
    '<b>📌 Дальше пришлите:</b>',
    '• выписку Kaspi с <b>' + esc_(get('Следующая выписка с')) + '</b>',
    '• чеки с <b>' + esc_(get('Следующие чеки с')) + '</b>',
    '',
    '<a href="' + sheetUrl + '">Открыть таблицу</a>',
  ].join('\n');

  const messages = [];
  if (ctx.route === 'check') {
    const r = ctx.check;
    const lines = [];
    r.added.forEach((d) => {
      let line = '✅ ' + esc_(d.seller) + ': ' + money_(d.total) + ' (' + ru_(d.date) + ')';
      if (d.outOfPeriod) line += ', дата вне учётного периода, в налог не входит';
      else if (d.archive) line += ', учтён в листе «' + esc_(d.archive) + '»';
      else if (!d.buyer_iin) line += ', без вашего ИИН';
      lines.push(line);
    });
    r.dups.forEach((d) => lines.push('↩️ Уже в таблице: ' + esc_(d.seller) + ', ' + money_(d.total) + ' (' + ru_(d.date) + ')'));
    if (r.bad.length || (!r.added.length && !r.dups.length)) {
      lines.push('⚠️ Не смог прочитать чек. Переснимите ближе, ровно и при хорошем свете, чтобы были видны дата, итог и ФП.');
    }
    lines.push('', taxLine);
    if (vatAlert) lines.push(vatLine);
    messages.push(lines.join('\n'));
  } else if (ctx.route === 'pdf' && ctx.statement.invalid) {
    const r = ctx.statement;
    messages.push([
      '⚠️ <b>Выписку не записал</b>: сверка с итогами выписки не сошлась.',
    ].concat(r.problems.map((p) => '• ' + esc_(p))).concat([
      '',
      'Пришлите PDF ещё раз. Если повторится, проверьте, что это полная выписка Kaspi со строкой «Итого обороты».',
      '',
      taxLine,
    ]).join('\n'));
  } else if (ctx.route === 'pdf') {
    const r = ctx.statement;
    const lines = ['📄 <b>Выписка принята</b>: ' + esc_(r.periodFrom) + ' – ' + esc_(r.lastOp)];
    if (r.added.length) {
      lines.push('Новых поступлений: ' + r.added.length + ' на ' + money_(r.sum));
      r.added.forEach((c) => lines.push('• ' + ru_(c.date) + ' ' + esc_(c.sender) + ': ' + money_(c.amount)));
    } else {
      lines.push('Новых поступлений нет (всё уже было в таблице или вне периода).');
    }
    r.skipped.forEach((c) => lines.push('➖ Не доход (' + esc_(c.why) + '): ' + ru_(c.date) + ' ' + money_(c.amount)));
    lines.push('✔️ Сверка с «Итого обороты» сошлась.', '', taxLine);
    if (vatAlert) lines.push(vatLine);
    messages.push(lines.join('\n'));
    messages.push(summary);
  } else if (ctx.route === 'reminder') {
    messages.push([
      '⏰ <b>Напоминание: пора внести документы за неделю</b>',
      '• PDF-выписку Kaspi с <b>' + esc_(get('Следующая выписка с')) + '</b>',
      '• чеки с <b>' + esc_(get('Следующие чеки с')) + '</b>',
      '',
      taxLine,
      vatLine,
    ].join('\n'));
  } else {
    const t = ctx.text.toLowerCase();
    if (t.indexOf('/start') === 0 || t.indexOf('/help') === 0 || t === 'помощь') {
      messages.push([
        '👋 Я считаю налог ИП «МК».',
        '• Пришлите фото чека или накладной, и я внесу расход.',
        '• Пришлите PDF-выписку Kaspi, и я внесу поступления (сверю их с «Итого обороты»).',
        '• Команда /итог покажет текущий расчёт.',
      ].join('\n'));
    } else if (ctx.route === 'xlsx') {
      messages.push('Excel-выписку я не принимаю: в ней нет итоговой строки для сверки. Выгрузите выписку Kaspi в PDF и пришлите сюда.');
    } else if (ctx.route === 'unknown') {
      messages.push('Этот файл я не понимаю. Пришлите фото чека или PDF-выписку Kaspi.');
    }
    messages.push(summary);
  }
  return messages;
}

// Запускается по расписанию каждый понедельник в 9:00
function weeklyReminder() {
  buildMessages_({ route: 'reminder', text: '' }, readSummary_()).forEach((text) => send_(OWNER_CHAT_IDS[0], text));
}

// ---------- Учётные периоды и переход на новый год ----------

// Периоды берутся из листа «Итог» (текущий год) и архивных листов «Итог 2026» и т. п.:
// начало в B4, конец в B7. Документ с датой из архивного периода попадает в его итог.
function periods_(ss) {
  return ss.getSheets()
    .filter((sh) => /^Итог( \d{4})?$/.test(sh.getName()))
    .map((sh) => {
      const v = sh.getRange('B4:B7').getDisplayValues();
      return { name: sh.getName(), from: toIso_(v[0][0]), to: toIso_(v[3][0]) || '9999-12-31' };
    });
}

function periodOf_(periods, iso) {
  return periods.filter((p) => p.from && iso >= p.from && iso <= p.to)[0] || null;
}

// Один раз запустите из редактора: 1 января в 9:00 бот сам перейдёт на новый год
function installNewYear() {
  removeTriggers_('newYear');
  const itog = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Итог');
  const year = Number(toIso_(itog.getRange('B4').getDisplayValue()).slice(0, 4)) + 1;
  const at = new Date(year + '-01-01T09:00:00+05:00');
  ScriptApp.newTrigger('newYear').timeBased().at(at).create();
  console.log('Готово: переход на ' + year + ' год запланирован на 01.01.' + year + ' 9:00.');
}

// Сохраняет итог года на отдельном листе, присылает сводку и начинает новый год
function newYear() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const itog = ss.getSheetByName('Итог');
  const oldYear = Number(toIso_(itog.getRange('B4').getDisplayValue()).slice(0, 4));
  const archiveName = 'Итог ' + oldYear;
  // Переходим, только когда год периода уже закончился и архива ещё нет
  if (Number(Utilities.formatDate(new Date(), TZ, 'yyyy')) <= oldYear || ss.getSheetByName(archiveName)) return;
  const year = oldYear + 1;

  const rows = readSummary_();
  const get = (label) => {
    const row = rows.filter((r) => r[0] === label)[0];
    return (row && row[1]) || '—';
  };
  send_(OWNER_CHAT_IDS[0], [
    '🎆 <b>Итог ' + oldYear + ' года</b>',
    'Оборот за год: <b>' + esc_(get('Оборот с начала года, ₸')) + ' ₸</b>',
    'Порог НДС: использовано ' + esc_(get('Использовано порога')),
    '',
    'Расчёт ИПН с ' + esc_(get('Начало периода')) + ' по ' + esc_(get('Конец периода')) + ':',
    '• доходы: ' + esc_(get('Доходы за период, ₸')) + ' ₸',
    '• расходы по чекам: ' + esc_(get('Расходы по чекам за период, ₸')) + ' ₸',
    '• ИПН: ' + esc_(get('ИПН, ₸')) + ' ₸',
    '• ранее начислено: ' + esc_(get('Ранее начислено по уведомлению, ₸')) + ' ₸',
    '<b>Итого налог за ' + oldYear + ': ' + esc_(get('Итого к уплате, ₸')) + ' ₸</b>',
    '',
    'Итог сохранён на листе «' + archiveName + '». Чеки и выписку за декабрь можно присылать и сейчас: они попадут туда.',
  ].join('\n'));

  const archive = itog.copyTo(ss).setName(archiveName);
  ss.setActiveSheet(archive);
  ss.moveActiveSheet(ss.getSheets().length);

  itog.getRange('B4').setValue(new Date(year, 0, 1, 12));
  itog.getRange('B6').setValue(0);
  itog.getRange('B7').setValue(new Date(year, 11, 31, 12));
  itog.getRange('B25').setValue(0);
  itog.getRange('A26').setValue('МРП ' + year + ', ₸');
  SpreadsheetApp.flush();

  send_(OWNER_CHAT_IDS[0], [
    '📅 <b>Начат ' + year + ' год.</b> Налог и порог НДС считаются с 01.01.' + year + '.',
    '• Впишите в таблицу МРП на ' + year + ' год (лист «Итог», строка «МРП ' + year + '»), сейчас там прошлогодний.',
    '• Если по уведомлению за ' + year + ' год что-то уже начислено, впишите сумму в «Ранее начислено».',
  ].join('\n'));
  removeTriggers_('newYear');
}

// ---------- Telegram и OpenAI ----------

function prop_(key) {
  const value = PropertiesService.getScriptProperties().getProperty(key);
  if (!value) throw new Error('Не задано ' + key + ': запустите меню «Налоговый бот -> Настроить и подключить бота»');
  return value;
}

function tg_(method, payload) {
  const res = UrlFetchApp.fetch('https://api.telegram.org/bot' + prop_('TELEGRAM_TOKEN') + '/' + method, {
    method: 'post',
    contentType: 'application/json',
    payload: JSON.stringify(payload),
    muteHttpExceptions: true,
  });
  return JSON.parse(res.getContentText());
}

function tgFile_(fileId) {
  const info = tg_('getFile', { file_id: fileId });
  if (!info.ok) throw new Error('Telegram не отдал файл: ' + info.description);
  return UrlFetchApp.fetch('https://api.telegram.org/file/bot' + prop_('TELEGRAM_TOKEN') + '/' + info.result.file_path).getBlob();
}

function send_(chatId, text) {
  tg_('sendMessage', { chat_id: chatId, text: text, parse_mode: 'HTML', disable_web_page_preview: true });
}

function openai_(body) {
  const res = UrlFetchApp.fetch('https://api.openai.com/v1/chat/completions', {
    method: 'post',
    contentType: 'application/json',
    headers: { Authorization: 'Bearer ' + prop_('OPENAI_KEY') },
    payload: JSON.stringify(body),
    muteHttpExceptions: true,
  });
  let j;
  try {
    j = JSON.parse(res.getContentText());
  } catch (e) {
    throw new Error('OpenAI вернул не JSON, код ' + res.getResponseCode());
  }
  if (res.getResponseCode() !== 200) {
    throw new Error('OpenAI: ' + ((j.error && j.error.message) || 'код ' + res.getResponseCode()));
  }
  try {
    return JSON.parse(j.choices[0].message.content);
  } catch (e) {
    throw new Error('OpenAI вернул ответ не в том формате');
  }
}

// ---------- Вспомогательное ----------

function withLock_(fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(60000);
  try {
    return fn();
  } finally {
    lock.releaseLock();
  }
}

// Строки данных листа (без заголовка) в том виде, как они показаны в таблице
function dataRows_(sheet, cols) {
  const last = sheet.getLastRow();
  return last < 2 ? [] : sheet.getRange(2, 1, last - 1, cols).getDisplayValues();
}

function toIso_(s) {
  const m = String(s).match(/(\d{2})\.(\d{2})\.(\d{4})/);
  return m ? m[3] + '-' + m[2] + '-' + m[1] : String(s);
}

function ru_(iso) {
  return iso && /^\d{4}-\d{2}-\d{2}$/.test(iso) ? iso.split('-').reverse().join('.') : esc_(iso || '');
}

// Полдень, чтобы дата не съехала на соседний день при разных часовых поясах скрипта и таблицы
function isoToDate_(iso) {
  const p = String(iso).split('-').map(Number);
  return new Date(p[0], p[1] - 1, p[2], 12);
}

function digits_(s) {
  return String(s || '').replace(/\D/g, '');
}

function num_(s) {
  return parseFloat(String(s).replace(/[\s\u00a0\u202f]/g, '').replace(',', '.')) || 0;
}

function money_(n) {
  return String(Math.round(Number(n))).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' ₸';
}

function esc_(s) {
  return String(s === undefined || s === null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function padEnd_(s, n) {
  while (s.length < n) s += ' ';
  return s;
}

function padStart_(s, n) {
  while (s.length < n) s = ' ' + s;
  return s;
}

// ---------- Самопроверка ----------
// Запуск: в редакторе Apps Script выберите функцию diagnose и нажмите «Выполнить».
// Результат появится внизу, в «Журнале выполнения».
function diagnose() {
  const out = [];
  const props = PropertiesService.getScriptProperties();
  ['TELEGRAM_TOKEN', 'OPENAI_KEY', 'WEBAPP_URL'].forEach((k) => {
    out.push(k + ': ' + (props.getProperty(k) ? 'задан' : 'НЕ ЗАДАН (запустите меню «Настроить и подключить бота»)'));
  });

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  ['Итог', 'Расходы', 'Доходы', 'Выписки'].forEach((n) => {
    out.push('Лист «' + n + '»: ' + (ss.getSheetByName(n) ? 'есть' : 'НЕТ'));
  });

  if (props.getProperty('TELEGRAM_TOKEN')) {
    const me = tg_('getMe', {});
    out.push('Бот: ' + (me.ok ? '@' + me.result.username : 'ОШИБКА токена: ' + me.description));
    const w = tg_('getWebhookInfo', {}).result || {};
    out.push('Telegram шлёт сообщения на: ' + (w.url || 'НИКУДА (адрес не задан)'));
    out.push('Совпадает с адресом скрипта: ' + (w.url && w.url === props.getProperty('WEBAPP_URL') ? 'да' : 'НЕТ'));
    const errAt = w.last_error_date
      ? Utilities.formatDate(new Date(w.last_error_date * 1000), TZ, 'dd.MM.yyyy HH:mm')
      : '';
    out.push('Ожидают обработки: ' + (w.pending_update_count || 0));
    out.push('Последняя ошибка: ' + (w.last_error_message ? w.last_error_message + ' (' + errAt + ')' : 'нет'));
  }

  if (props.getProperty('OPENAI_KEY')) {
    const r = UrlFetchApp.fetch('https://api.openai.com/v1/models/' + MODEL, {
      headers: { Authorization: 'Bearer ' + props.getProperty('OPENAI_KEY') },
      muteHttpExceptions: true,
    });
    out.push('OpenAI ключ и модель ' + MODEL + ': ' + (r.getResponseCode() === 200 ? 'работают' : 'ОШИБКА ' + r.getResponseCode() + ' ' + r.getContentText().slice(0, 200)));
  }

  // Тот же путь, что у команды /итог, но без Telegram-вебхука
  try {
    handleUpdate_({ message: { chat: { id: OWNER_CHAT_IDS[0] }, text: '/итог' } });
    out.push('Тестовый /итог: отправлен в Telegram (проверьте чат с ботом)');
  } catch (e) {
    out.push('Тестовый /итог: ОШИБКА ' + e.message);
  }

  console.log(out.join('\n'));
}

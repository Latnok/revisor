import { escapeHtml } from '../reports/renderHtmlReport.js';

type ProfileView = {
  id: string;
  name: string;
  description: string | null;
  config: unknown;
  isBuiltin: boolean;
};

type JobView = {
  id: string;
  status: string;
  error?: string | null;
  report?: unknown;
  previewPath?: string | null;
};

type ProcessingLogView = {
  id: string;
  jobId: string;
  fileName: string | null;
  fileSizeBytes: number | null;
  browserFingerprint: string;
  ip: string | null;
  userAgent: string | null;
  link: string | null;
  status: string;
  error: string | null;
  createdAt: Date;
  updatedAt: Date;
};

function formatBytes(value: number | null): string {
  if (!value) return 'не указано';
  if (value < 1024) return `${value} B`;
  if (value < 1024 * 1024) return `${Math.round((value / 1024) * 10) / 10} KB`;
  return `${Math.round((value / 1024 / 1024) * 10) / 10} MB`;
}

export function layout(title: string, body: string): string {
  return `<!doctype html>
<html lang="ru">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(title)}</title>
  <style>
    :root { --ink:#1d1d1f; --muted:#6e6e73; --line:#d7d7dc; --accent:#007aff; --accent-pressed:#0066d6; --bg:#f5f5f7; --paper:#fff; --soft:#fbfbfd; --ok:#248a3d; --err:#d70015; --shadow:0 12px 32px rgba(0,0,0,.08); }
    * { box-sizing:border-box; }
    body { margin:0; color:var(--ink); background:var(--bg); font:15px/1.5 -apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", Roboto, Arial, sans-serif; }
    header { position:sticky; top:0; z-index:10; background:rgba(251,251,253,.86); color:var(--ink); border-bottom:1px solid rgba(0,0,0,.08); backdrop-filter:saturate(180%) blur(18px); }
    nav { max-width:1080px; margin:auto; padding:13px 22px; display:flex; justify-content:space-between; align-items:center; gap:16px; }
    nav strong { font-weight:700; }
    nav a { color:var(--ink); text-decoration:none; margin-left:10px; padding:6px 9px; border-radius:8px; }
    nav a:hover { background:#ececf0; }
    main { max-width:1080px; margin:26px auto; padding:0 22px; }
    section, .panel { background:var(--paper); border:1px solid rgba(0,0,0,.08); border-radius:8px; padding:22px; margin-bottom:18px; box-shadow:var(--shadow); }
    h1 { margin:0 0 18px; font-size:28px; line-height:1.15; letter-spacing:0; font-weight:700; }
    h2 { margin:0 0 14px; font-size:18px; letter-spacing:0; font-weight:700; }
    label { display:block; margin:14px 0 6px; font-size:13px; color:var(--muted); font-weight:650; }
    input, select, textarea { width:100%; padding:11px 12px; border:1px solid var(--line); border-radius:8px; background:var(--soft); color:var(--ink); font:inherit; outline:none; }
    input:focus, select:focus, textarea:focus { border-color:var(--accent); box-shadow:0 0 0 3px rgba(0,122,255,.16); background:#fff; }
    input[type="checkbox"] { width:auto; accent-color:var(--accent); }
    button, .button { display:inline-flex; align-items:center; justify-content:center; min-height:38px; border:0; border-radius:8px; background:var(--accent); color:#fff; padding:9px 14px; text-decoration:none; cursor:pointer; font:inherit; font-weight:650; }
    button:hover, .button:hover { background:var(--accent-pressed); }
    button[disabled] { opacity:.65; cursor:wait; }
    .row { display:grid; grid-template-columns:1fr 1fr; gap:16px; }
    .muted { color:var(--muted); }
    fieldset { border:1px solid var(--line); border-radius:8px; padding:16px; margin:16px 0; background:var(--soft); }
    legend { padding:0 8px; font-weight:700; color:var(--ink); }
    .field-head { display:flex; align-items:center; gap:8px; margin:14px 0 6px; }
    .field-head label { margin:0; }
    .help-button { width:22px; height:22px; min-height:22px; padding:0; border-radius:50%; border:1px solid var(--line); background:#fff; color:var(--muted); font-size:13px; font-weight:700; }
    .help-button:hover { background:#ececf0; color:var(--ink); }
    .hint { margin:6px 0 0; color:var(--muted); font-size:13px; }
    .check-row { display:flex; align-items:center; gap:8px; margin:14px 0 6px; }
    .check-row label { margin:0; color:var(--ink); font-size:15px; font-weight:500; }
    dialog { width:min(520px, calc(100vw - 32px)); border:0; border-radius:8px; padding:0; box-shadow:0 24px 72px rgba(0,0,0,.22); }
    dialog::backdrop { background:rgba(0,0,0,.28); }
    .modal-body { padding:22px; }
    .modal-body h2 { margin:0 0 10px; }
    .modal-body p { margin:0 0 14px; color:var(--muted); }
    .modal-body .actions { justify-content:flex-end; margin-top:18px; }
    table { width:100%; border-collapse:separate; border-spacing:0; overflow:hidden; border:1px solid var(--line); border-radius:8px; }
    th, td { border-bottom:1px solid var(--line); padding:10px 12px; text-align:left; vertical-align:top; }
    th { background:#f5f5f7; color:var(--muted); font-size:13px; font-weight:650; }
    tr:last-child td { border-bottom:0; }
    pre { overflow:auto; background:#f5f5f7; border:1px solid var(--line); border-radius:8px; padding:12px; }
    .progress-wrap { margin:20px 0; }
    .progress-label { display:flex; justify-content:space-between; gap:16px; margin-bottom:8px; color:var(--muted); }
    .progress { height:10px; background:#e8e8ed; border-radius:999px; overflow:hidden; }
    .progress-bar { height:100%; width:0; background:linear-gradient(90deg, #007aff, #34c759); border-radius:999px; transition:width .35s ease; }
    .steps { display:grid; grid-template-columns:repeat(4,1fr); gap:10px; margin:18px 0; }
    .step { border:1px solid var(--line); border-radius:8px; padding:12px; color:var(--muted); background:var(--soft); }
    .step.active { border-color:var(--accent); color:var(--ink); background:#eef5ff; }
    .step.done { border-color:#b8e2c1; color:var(--ok); background:#f0fff4; }
    .step.failed { border-color:#ffc4ca; color:var(--err); background:#fff1f2; }
    .actions { display:flex; flex-wrap:wrap; gap:10px; margin-top:16px; }
    .status-pill { display:inline-flex; padding:4px 9px; border:1px solid var(--line); border-radius:999px; background:var(--soft); font-size:13px; font-weight:650; }
    .status-pill.done { color:var(--ok); border-color:#b8e2c1; background:#f0fff4; }
    .status-pill.failed { color:var(--err); border-color:#ffc4ca; background:#fff1f2; }
    .intro { display:grid; grid-template-columns:minmax(0,1.15fr) minmax(280px,.85fr); gap:22px; align-items:stretch; }
    .intro h1 { font-size:34px; max-width:760px; }
    .lead { font-size:17px; color:var(--muted); max-width:760px; margin:0 0 18px; }
    .value-list { display:grid; gap:10px; margin:18px 0 0; padding:0; list-style:none; }
    .value-list li { display:flex; gap:10px; align-items:flex-start; }
    .mark { display:inline-grid; place-items:center; flex:0 0 24px; width:24px; height:24px; border-radius:50%; background:#eaf5ee; color:var(--ok); font-weight:750; }
    .signal-panel { background:#111827; color:#fff; border-radius:8px; padding:18px; display:grid; gap:12px; align-content:start; }
    .signal-panel h2 { color:#fff; margin-bottom:2px; }
    .signal-panel p { margin:0; color:#d1d5db; }
    .signal-row { display:flex; justify-content:space-between; gap:12px; padding:10px 0; border-bottom:1px solid rgba(255,255,255,.14); }
    .signal-row:last-child { border-bottom:0; }
    .signal-label { color:#d1d5db; }
    .signal-value { font-weight:750; text-align:right; }
    .band { background:transparent; border:0; box-shadow:none; padding:0; }
    .feature-grid { display:grid; grid-template-columns:repeat(3,1fr); gap:14px; }
    .feature { background:var(--paper); border:1px solid rgba(0,0,0,.08); border-radius:8px; padding:18px; box-shadow:var(--shadow); }
    .feature strong { display:block; margin-bottom:6px; font-size:16px; }
    .feature p { margin:0; color:var(--muted); }
    .workflow { display:grid; grid-template-columns:repeat(4,1fr); gap:10px; counter-reset:workflow; }
    .workflow-step { background:var(--soft); border:1px solid var(--line); border-radius:8px; padding:14px; counter-increment:workflow; }
    .workflow-step::before { content:counter(workflow); display:inline-grid; place-items:center; width:26px; height:26px; margin-bottom:10px; border-radius:50%; background:var(--accent); color:#fff; font-weight:750; }
    .workflow-step strong { display:block; margin-bottom:4px; }
    .upload-panel { border-color:rgba(0,122,255,.22); }
    .upload-panel h2 { font-size:22px; }
    @media (max-width:900px) { .intro, .feature-grid, .workflow { grid-template-columns:1fr; } }
    @media (max-width:720px) { .row, .steps { grid-template-columns:1fr; } nav { align-items:flex-start; flex-direction:column; } .intro h1 { font-size:28px; } }
  </style>
</head>
<body>
  <header><nav><strong>Prepress Checker</strong><div><a href="/">Загрузка</a><a href="/profiles">Профили</a><a href="/logs">Логи</a></div></nav></header>
  <main>${body}</main>
</body>
</html>`;
}

export function uploadPage(profiles: ProfileView[]): string {
  const options = profiles
    .map((profile) => `<option value="${escapeHtml(profile.id)}">${escapeHtml(profile.name)}</option>`)
    .join('');

  return layout(
    'Проверка PDF для печати',
    `<section class="intro">
      <div>
        <h1>Prepress Checker снижает риск брака до запуска PDF в печать</h1>
        <p class="lead">Сервис быстро проверяет макет по профилю типографии и показывает понятный отчет: что критично, где находится проблема и что исправить перед производством.</p>
        <ul class="value-list">
          <li><span class="mark">✓</span><span>Ловит типовые ошибки до печатной машины: RGB, невстроенные шрифты, низкий DPI, нехватку bleed, лишние spot colors, проблемы CutContour/Dieline и превышение суммы CMYK для флексо.</span></li>
          <li><span class="mark">✓</span><span>Дает оператору единый чек-лист вместо ручной проверки в нескольких инструментах.</span></li>
          <li><span class="mark">✓</span><span>Сохраняет отчет, preview и технические детали, чтобы быстро вернуть макет дизайнеру или клиенту.</span></li>
        </ul>
      </div>
      <aside class="signal-panel" aria-label="Ключевые проверки">
        <h2>Что проверяется</h2>
        <p>Профиль задает требования под конкретный тип печати.</p>
        <div class="signal-row"><span class="signal-label">Цвет</span><span class="signal-value">RGB, CMYK, spot, TAC</span></div>
        <div class="signal-row"><span class="signal-label">Техслои</span><span class="signal-value">CutContour, Dieline</span></div>
        <div class="signal-row"><span class="signal-label">Качество</span><span class="signal-value">DPI, fonts, bleed</span></div>
        <div class="signal-row"><span class="signal-label">Результат</span><span class="signal-value">HTML + JSON отчет</span></div>
      </aside>
    </section>

    <section class="band">
      <div class="feature-grid">
        <article class="feature">
          <strong>Для менеджера</strong>
          <p>Быстро понять, можно ли отдавать файл в работу или нужно вернуть его на правку.</p>
        </article>
        <article class="feature">
          <strong>Для препресса</strong>
          <p>Собрать повторяемую проверку под цифровую печать, флексо, этикетки, упаковку и резку.</p>
        </article>
        <article class="feature">
          <strong>Для производства</strong>
          <p>Снизить простои, перепечатки и спорные ситуации из-за некорректного PDF.</p>
        </article>
      </div>
    </section>

    <section>
      <h2>Как проходит проверка</h2>
      <div class="workflow">
        <div class="workflow-step"><strong>Загрузка</strong><span class="muted">Выберите PDF и профиль требований.</span></div>
        <div class="workflow-step"><strong>Анализ</strong><span class="muted">Worker запускает PDF-инструменты и собирает сигналы.</span></div>
        <div class="workflow-step"><strong>Отчет</strong><span class="muted">Сервис показывает ошибки, preview и технические детали.</span></div>
        <div class="workflow-step"><strong>Решение</strong><span class="muted">Файл можно принять или вернуть с понятным списком правок.</span></div>
      </div>
    </section>

    <section class="upload-panel" id="upload">
      <h2>Загрузить PDF на проверку</h2>
      <p class="muted">Выберите профиль, который ближе всего к реальному производственному процессу. Для флексо используйте профиль с ограничением spot colors и суммы CMYK.</p>
      <form id="upload-form" action="/jobs" method="post" enctype="multipart/form-data">
        <label for="file">PDF-файл</label>
        <input id="file" name="file" type="file" accept="application/pdf,.pdf" required>
        <label for="profileId">Профиль типографии</label>
        <select id="profileId" name="profileId" required>${options}</select>
        <p><button id="upload-button" type="submit">Запустить проверку</button></p>
      </form>
    </section>
    <script>
      const form = document.getElementById('upload-form');
      const button = document.getElementById('upload-button');
      form?.addEventListener('submit', () => {
        if (button) {
          button.disabled = true;
          button.textContent = 'Загружаем PDF...';
        }
      });
    </script>`
  );
}

export function profilesPage(profiles: ProfileView[]): string {
  const rows = profiles
    .map(
      (profile) => `<tr>
        <td><a href="/profiles/${escapeHtml(profile.id)}">${escapeHtml(profile.name)}</a></td>
        <td>${profile.isBuiltin ? 'Базовый' : 'Пользовательский'}</td>
        <td>${escapeHtml(profile.description ?? '')}</td>
      </tr>`
    )
    .join('');

  return layout(
    'Профили',
    `<section>
      <h1>Профили типографий</h1>
      <p><a class="button" href="/profiles/new">Добавить профиль</a></p>
      <table><thead><tr><th>Название</th><th>Тип</th><th>Описание</th></tr></thead><tbody>${rows}</tbody></table>
    </section>
    <section>
      <h2>Загрузить профиль из JSON</h2>
      <p class="muted">Импортируйте профиль, ранее скачанный из Prepress Checker. Если id уже занят, будет создан профиль с новым уникальным slug.</p>
      <form action="/profiles/import" method="post" enctype="multipart/form-data">
        <label for="profile-json-file">JSON-файл профиля</label>
        <input id="profile-json-file" name="file" type="file" accept="application/json,.json" required>
        <p><button type="submit">Загрузить профиль</button></p>
      </form>
    </section>`
  );
}

export function processingLogsPage(logs: ProcessingLogView[]): string {
  const rows = logs
    .map(
      (log) => `<tr>
        <td>${escapeHtml(new Date(log.createdAt).toLocaleString('ru-RU'))}</td>
        <td>${escapeHtml(new Date(log.updatedAt).toLocaleString('ru-RU'))}</td>
        <td><span class="status-pill ${escapeHtml(log.status)}">${escapeHtml(log.status)}</span></td>
        <td>${escapeHtml(log.fileName ?? 'PDF')}</td>
        <td>${escapeHtml(formatBytes(log.fileSizeBytes))}</td>
        <td><code>${escapeHtml(log.browserFingerprint)}</code><br><span class="muted">${escapeHtml(log.ip ?? '')}</span></td>
        <td>${log.link ? `<a href="${escapeHtml(log.link)}">${escapeHtml(log.link)}</a>` : ''}</td>
        <td>${escapeHtml(log.error ?? '')}</td>
      </tr>`
    )
    .join('');

  return layout(
    'Логи обработки',
    `<section>
      <h1>Логи обработки файлов</h1>
      <p class="muted">Страница закрыта авторизацией. Здесь показаны последние загрузки, browser fingerprint, размер файла, ссылка на отчет/job и итоговый статус.</p>
      <table>
        <thead><tr><th>Начало</th><th>Обновлено</th><th>Статус</th><th>Файл</th><th>Размер</th><th>Fingerprint</th><th>Ссылка</th><th>Ошибка</th></tr></thead>
        <tbody>${rows || '<tr><td colspan="8">Логов пока нет.</td></tr>'}</tbody>
      </table>
    </section>`
  );
}

export function newProfilePage(error?: string): string {
  return layout(
    'Новый профиль',
    `<section>
      <h1>Новый профиль типографии</h1>
      ${error ? `<p class="muted">${escapeHtml(error)}</p>` : ''}
      <form action="/profiles" method="post">
        <fieldset>
          <legend>Общие параметры профиля</legend>
          <div class="field-head">
            <label for="profile-name">Название</label>
            <button class="help-button" type="button" data-help-title="Название" data-help-body="Имя профиля, которое будет видно в списке при загрузке PDF. Используйте понятное название: например, Цифровая печать SRA3 или Флексо этикетка.">?</button>
          </div>
          <input id="profile-name" name="name" required>
          <p class="hint">Пример: Цифровая печать, Флексо этикетка, Плоттерная резка.</p>

          <div class="field-head">
            <label for="profile-description">Описание</label>
            <button class="help-button" type="button" data-help-title="Описание" data-help-body="Короткая заметка для оператора: материал, машина, формат, особые требования или когда применять этот профиль.">?</button>
          </div>
          <textarea id="profile-description" name="description" rows="3"></textarea>
        </fieldset>

        <fieldset>
          <legend>Тип печати: цифровая / офсетная</legend>
          <div class="row">
            <div>
              <div class="field-head">
                <label for="bleedMm">Bleed, мм</label>
                <button class="help-button" type="button" data-help-title="Bleed" data-help-body="Вылеты за линию реза. Для большинства печатных работ обычно ставят 2-3 мм. Если значение 3, PDF должен иметь bleed box минимум 3 мм.">?</button>
              </div>
              <input id="bleedMm" name="bleedMm" type="number" step="0.1" value="3">
              <p class="hint">Часто: 3 мм. Для внутренней продукции иногда 2 мм.</p>
            </div>
            <div>
              <div class="field-head">
                <label for="minDpi">Минимальный DPI</label>
                <button class="help-button" type="button" data-help-title="Минимальный DPI" data-help-body="Минимальное эффективное разрешение растровых изображений. 250 DPI подходит для большинства печатных работ, 300 DPI строже, 150 DPI допустимо только для крупноформата.">?</button>
              </div>
              <input id="minDpi" name="minDpi" type="number" value="250">
              <p class="hint">Часто: 250 или 300 DPI.</p>
            </div>
          </div>
          <div class="row">
            <div class="check-row">
              <input id="forbidRgb" name="forbidRgb" type="checkbox" checked>
              <label for="forbidRgb">Запрещать RGB</label>
              <button class="help-button" type="button" data-help-title="Запрещать RGB" data-help-body="Если включено, отчет покажет RGB-объекты и RGB-картинки. Для CMYK-печати это снижает риск непредсказуемого преобразования цвета на RIP.">?</button>
            </div>
            <div class="check-row">
              <input id="mustEmbedFonts" name="mustEmbedFonts" type="checkbox" checked>
              <label for="mustEmbedFonts">Требовать embedded fonts</label>
              <button class="help-button" type="button" data-help-title="Embedded fonts" data-help-body="Если включено, PDF должен содержать встроенные шрифты. Это защищает от замены шрифта, пропавших символов и изменения переносов.">?</button>
            </div>
          </div>
        </fieldset>

        <fieldset>
          <legend>Тип печати: этикетки / флексо</legend>
          <div class="row">
            <div>
              <div class="field-head">
                <label for="maxSpotColors">Максимум spot colors</label>
                <button class="help-button" type="button" data-help-title="Максимум spot colors" data-help-body="Ограничение количества плашечных красок. Для флексо это помогает контролировать число секций и специальных цветов. Оставьте пустым, если ограничение не нужно.">?</button>
              </div>
              <input id="maxSpotColors" name="maxSpotColors" type="number" min="1">
              <p class="hint">Пример: 6 или 8 для флексо, пусто для цифровой печати.</p>
            </div>
            <div>
              <div class="field-head">
                <label for="maxTotalInkPercent">Максимальная сумма CMYK, %</label>
                <button class="help-button" type="button" data-help-title="Сумма красок CMYK" data-help-body="Total Ink Coverage/TAC: сумма C+M+Y+K в одной точке. Для флексо лимит зависит от материала, красок, анилоксов и сушки; часто встречаются ограничения около 260-300%. Значение 280 означает, что 80C 80M 80Y 60K уже будет на лимите.">?</button>
              </div>
              <input id="maxTotalInkPercent" name="maxTotalInkPercent" type="number" min="1" max="400" placeholder="280">
              <p class="hint">Часто для флексо: 260-300%. Оставьте пустым, если не проверять.</p>
            </div>
          </div>

          <div class="row">
            <div class="check-row">
              <input id="enableDieline" name="enableDieline" type="checkbox">
              <label for="enableDieline">Требовать Dieline</label>
              <button class="help-button" type="button" data-help-title="Dieline" data-help-body="Проверяет наличие технической линии штанца/высечки. Используйте для этикеток, упаковки и работ, где нужен отдельный контур высечки.">?</button>
            </div>
            <div>
              <div class="field-head">
                <label for="dielineSpotNames">Spot names Dieline</label>
                <button class="help-button" type="button" data-help-title="Spot names Dieline" data-help-body="Список допустимых имен spot-цветов для линии высечки через запятую. PDF пройдет проверку, если найдено одно из этих имен.">?</button>
              </div>
              <input id="dielineSpotNames" name="dielineSpotNames" value="Dieline,DieCut,Cut">
            </div>
          </div>
        </fieldset>

        <fieldset>
          <legend>Тип печати: контурная резка</legend>
          <div class="row">
            <div class="check-row">
              <input id="enableCutContour" name="enableCutContour" type="checkbox">
              <label for="enableCutContour">Требовать CutContour</label>
              <button class="help-button" type="button" data-help-title="CutContour" data-help-body="Проверяет наличие отдельного spot-контура для плоттерной резки. Включайте для наклеек, стикеров и контурной резки.">?</button>
            </div>
            <div>
              <div class="field-head">
                <label for="cutContourSpotNames">Spot names CutContour</label>
                <button class="help-button" type="button" data-help-title="Spot names CutContour" data-help-body="Список допустимых имен spot-цветов для резки через запятую. Частые значения: CutContour, KissCut, ThruCut.">?</button>
              </div>
              <input id="cutContourSpotNames" name="cutContourSpotNames" value="CutContour,KissCut,ThruCut">
            </div>
          </div>
        </fieldset>
        <p><button type="submit">Сохранить профиль</button></p>
      </form>
      <dialog id="field-help">
        <div class="modal-body">
          <h2 id="field-help-title"></h2>
          <p id="field-help-body"></p>
          <div class="actions"><button id="field-help-close" type="button">Закрыть</button></div>
        </div>
      </dialog>
    </section>
    <script>
      const helpDialog = document.getElementById('field-help');
      const helpTitle = document.getElementById('field-help-title');
      const helpBody = document.getElementById('field-help-body');
      const helpClose = document.getElementById('field-help-close');
      document.querySelectorAll('.help-button').forEach((button) => {
        button.addEventListener('click', () => {
          helpTitle.textContent = button.dataset.helpTitle || '';
          helpBody.textContent = button.dataset.helpBody || '';
          if (typeof helpDialog.showModal === 'function') helpDialog.showModal();
        });
      });
      helpClose?.addEventListener('click', () => helpDialog.close());
      helpDialog?.addEventListener('click', (event) => {
        if (event.target === helpDialog) helpDialog.close();
      });
    </script>`
  );
}

export function profilePage(profile: ProfileView): string {
  return layout(
    profile.name,
    `<section>
      <h1>${escapeHtml(profile.name)}</h1>
      <p class="muted">${profile.isBuiltin ? 'Базовый профиль' : 'Пользовательский профиль'}</p>
      <p>${escapeHtml(profile.description ?? '')}</p>
      <p><a class="button" href="/profiles/${escapeHtml(profile.id)}/json">Скачать JSON</a></p>
      <h2>Конфигурация</h2>
      <pre>${escapeHtml(JSON.stringify(profile.config, null, 2))}</pre>
    </section>`
  );
}

export function jobCreatedPage(jobId: string): string {
  return jobStatusPage({ id: jobId, status: 'queued' });
}

export function jobStatusPage(job: JobView): string {
  const ready = Boolean(job.report);
  const initialProgress = progressForStatus(job.status, ready);
  return layout(
    'Статус проверки',
    `<section class="job-status" data-job-id="${escapeHtml(job.id)}">
      <h1>Проверяем PDF</h1>
      <p class="muted">После готовности отчета страница откроется автоматически.</p>
      <p>ID: <code>${escapeHtml(job.id)}</code></p>
      <p>Статус: <span id="status-pill" class="status-pill ${escapeHtml(job.status)}">${statusLabel(job.status)}</span></p>
      ${job.error ? `<p id="job-error" class="muted">Ошибка: ${escapeHtml(job.error)}</p>` : '<p id="job-error" class="muted" hidden></p>'}

      <div class="progress-wrap" aria-live="polite">
        <div class="progress-label"><span id="progress-text">${progressText(job.status, ready)}</span><strong id="progress-percent">${initialProgress}%</strong></div>
        <div class="progress"><div id="progress-bar" class="progress-bar" style="width:${initialProgress}%"></div></div>
      </div>

      <div class="steps">
        <div class="step" data-step="queued">1. В очереди</div>
        <div class="step" data-step="processing">2. Анализ PDF</div>
        <div class="step" data-step="report">3. Отчет и preview</div>
        <div class="step" data-step="done">4. Готово</div>
      </div>

      <div id="job-actions" class="actions" ${ready ? '' : 'hidden'}>
        <a class="button" href="/jobs/${escapeHtml(job.id)}/report.html">Открыть отчет сейчас</a>
        <a class="button" href="/jobs/${escapeHtml(job.id)}/report">JSON</a>
        <a class="button" href="/jobs/${escapeHtml(job.id)}/preview">Preview</a>
      </div>
    </section>
    <script>
      const root = document.querySelector('.job-status');
      const jobId = root?.dataset.jobId;
      const statusPill = document.getElementById('status-pill');
      const progressTextEl = document.getElementById('progress-text');
      const progressPercentEl = document.getElementById('progress-percent');
      const progressBar = document.getElementById('progress-bar');
      const actions = document.getElementById('job-actions');
      const errorEl = document.getElementById('job-error');
      const labels = { uploaded:'Файл загружен', queued:'В очереди', processing:'Анализируем PDF', done:'Готово', failed:'Ошибка' };
      const progress = { uploaded:20, queued:35, processing:70, done:100, failed:100 };
      const texts = { uploaded:'PDF загружен, готовим задачу...', queued:'Задача в очереди worker...', processing:'Worker анализирует PDF и собирает отчет...', done:'Проверка завершена. Открываем отчет...', failed:'Проверка остановлена из-за ошибки.' };
      let redirected = false;

      function updateSteps(status) {
        const index = status === 'done' ? 3 : status === 'processing' ? 1 : status === 'failed' ? 1 : 0;
        document.querySelectorAll('.step').forEach((step, stepIndex) => {
          step.classList.remove('active', 'done', 'failed');
          if (status === 'failed' && stepIndex === index) step.classList.add('failed');
          else if (stepIndex < index || status === 'done') step.classList.add('done');
          else if (stepIndex === index) step.classList.add('active');
        });
      }

      function openReport(job) {
        const url = job.htmlReportUrl || ('/jobs/' + encodeURIComponent(jobId) + '/report.html');
        if (!redirected) {
          redirected = true;
          window.location.assign(url);
        }
      }

      function render(job) {
        const status = job.status || 'queued';
        const percent = progress[status] ?? 35;
        statusPill.textContent = labels[status] || status;
        statusPill.className = 'status-pill ' + status;
        progressTextEl.textContent = texts[status] || 'Обновляем статус...';
        progressPercentEl.textContent = percent + '%';
        progressBar.style.width = percent + '%';
        updateSteps(status);
        if (job.error) {
          errorEl.hidden = false;
          errorEl.textContent = 'Ошибка: ' + job.error;
        }
        if (status === 'done' || job.htmlReportUrl) {
          actions.hidden = false;
          clearInterval(timer);
          openReport(job);
        }
        if (status === 'failed') clearInterval(timer);
      }

      async function poll() {
        if (!jobId) return;
        try {
          const response = await fetch('/jobs/' + encodeURIComponent(jobId), { headers: { Accept: 'application/json' } });
          if (!response.ok) return;
          render(await response.json());
        } catch {
          progressTextEl.textContent = 'Не удалось обновить статус. Следующая попытка через несколько секунд.';
        }
      }

      updateSteps('${escapeHtml(job.status)}');
      const timer = setInterval(poll, 1500);
      poll();
    </script>`
  );
}

function statusLabel(status: string): string {
  return (
    {
      uploaded: 'Файл загружен',
      queued: 'В очереди',
      processing: 'Анализируем PDF',
      done: 'Готово',
      failed: 'Ошибка'
    }[status] ?? escapeHtml(status)
  );
}

function progressForStatus(status: string, ready: boolean): number {
  if (ready || status === 'done') return 100;
  if (status === 'processing') return 70;
  if (status === 'uploaded') return 20;
  if (status === 'failed') return 100;
  return 35;
}

function progressText(status: string, ready: boolean): string {
  if (ready || status === 'done') return 'Проверка завершена. Открываем отчет...';
  if (status === 'processing') return 'Worker анализирует PDF и собирает отчет...';
  if (status === 'uploaded') return 'PDF загружен, готовим задачу...';
  if (status === 'failed') return 'Проверка остановлена из-за ошибки.';
  return 'Задача в очереди worker...';
}

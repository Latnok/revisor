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
    @media (max-width:720px) { .row, .steps { grid-template-columns:1fr; } nav { align-items:flex-start; flex-direction:column; } }
  </style>
</head>
<body>
  <header><nav><strong>Prepress Checker</strong><div><a href="/">Загрузка</a><a href="/profiles">Профили</a></div></nav></header>
  <main>${body}</main>
</body>
</html>`;
}

export function uploadPage(profiles: ProfileView[]): string {
  const options = profiles
    .map((profile) => `<option value="${escapeHtml(profile.id)}">${escapeHtml(profile.name)}</option>`)
    .join('');

  return layout(
    'Загрузка PDF',
    `<section>
      <h1>Проверка PDF для печати</h1>
      <form id="upload-form" action="/jobs" method="post" enctype="multipart/form-data">
        <label for="file">PDF-файл</label>
        <input id="file" name="file" type="file" accept="application/pdf,.pdf" required>
        <label for="profileId">Профиль типографии</label>
        <select id="profileId" name="profileId" required>${options}</select>
        <p><button id="upload-button" type="submit">Запустить preflight</button></p>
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
        <label>Название</label><input name="name" required>
        <label>Описание</label><textarea name="description" rows="3"></textarea>
        <div class="row">
          <div><label>Bleed, мм</label><input name="bleedMm" type="number" step="0.1" value="3"></div>
          <div><label>Минимальный DPI</label><input name="minDpi" type="number" value="250"></div>
        </div>
        <div class="row">
          <label><input name="forbidRgb" type="checkbox" checked> Запрещать RGB</label>
          <label><input name="mustEmbedFonts" type="checkbox" checked> Требовать embedded fonts</label>
        </div>
        <div class="row">
          <label><input name="enableCutContour" type="checkbox"> Требовать CutContour</label>
          <div><label>Spot names CutContour</label><input name="cutContourSpotNames" value="CutContour,KissCut,ThruCut"></div>
        </div>
        <div class="row">
          <label><input name="enableDieline" type="checkbox"> Требовать Dieline</label>
          <div><label>Spot names Dieline</label><input name="dielineSpotNames" value="Dieline,DieCut,Cut"></div>
        </div>
        <label>Максимум spot colors</label><input name="maxSpotColors" type="number" min="1">
        <p><button type="submit">Сохранить профиль</button></p>
      </form>
    </section>`
  );
}

export function profilePage(profile: ProfileView): string {
  return layout(
    profile.name,
    `<section>
      <h1>${escapeHtml(profile.name)}</h1>
      <p class="muted">${profile.isBuiltin ? 'Базовый профиль' : 'Пользовательский профиль'}</p>
      <p>${escapeHtml(profile.description ?? '')}</p>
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

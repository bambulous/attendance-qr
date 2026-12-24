// HTML rendering for the student and teacher dashboards.

const { thaiDate, fmtTime } = require('./dashboard');

function esc(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

const STATUS = {
  present: { label: 'มา', short: '✓', cls: 'st-present' },
  late: { label: 'สาย', short: 'ส', cls: 'st-late' },
  activity: { label: 'กิจกรรม', short: 'ก', cls: 'st-activity' },
  absent: { label: 'ขาด', short: '✗', cls: 'st-absent' },
  pending: { label: 'รอสแกน', short: '·', cls: 'st-pending' }
};

const LOCK_SVG = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>';

function layout(title, body, opts = {}) {
  return `<!DOCTYPE html>
<html lang="th">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="robots" content="noindex">
  <title>${esc(title)}</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: 'Segoe UI', Tahoma, sans-serif; background: #f0f2f5; color: #1f2937;
           min-height: 100vh; padding: 24px 16px; }
    .wrap { max-width: ${opts.wide ? '1200px' : '520px'}; margin: 0 auto; }
    .card { background: white; border-radius: 16px; padding: 28px; box-shadow: 0 4px 24px rgba(0,0,0,0.08);
            margin-bottom: 20px; }
    h1 { color: #1e3a5f; font-size: 1.4rem; margin-bottom: 6px; }
    h2 { color: #1e3a5f; font-size: 1.1rem; margin-bottom: 14px; }
    .muted { color: #6b7280; font-size: 0.88rem; }
    label { display: block; font-size: 0.9rem; color: #555; margin-bottom: 6px; font-weight: 600; }
    input, select { width: 100%; padding: 12px 14px; border: 1.5px solid #e5e7eb; border-radius: 10px;
                    font-size: 1rem; font-family: inherit; margin-bottom: 16px; outline: none; background: white; }
    input:focus, select:focus { border-color: #3b82f6; }
    .btn { display: inline-block; padding: 12px 18px; background: #3b82f6; color: white; border: none;
           border-radius: 10px; font-size: 1rem; font-weight: 600; cursor: pointer; font-family: inherit;
           text-decoration: none; text-align: center; }
    .btn:hover { background: #2563eb; }
    .btn.full { width: 100%; }
    .btn.ghost { background: #eef2f7; color: #1e3a5f; }
    .btn.ghost:hover { background: #e2e8f0; }
    .btn.small { padding: 8px 12px; font-size: 0.88rem; }
    .error-banner { background: #fef2f2; color: #dc2626; border-radius: 8px; padding: 10px 14px;
                    margin-bottom: 16px; font-size: 0.9rem; }
    .info-banner { background: #eff6ff; color: #1d4ed8; border-radius: 8px; padding: 10px 14px;
                   margin-bottom: 16px; font-size: 0.9rem; }
    .stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(100px, 1fr)); gap: 10px; margin: 16px 0; }
    .stat { background: #f9fafb; border-radius: 10px; padding: 12px; text-align: center; }
    .stat .n { font-size: 1.5rem; font-weight: 700; color: #1e3a5f; }
    .stat .l { font-size: 0.8rem; color: #6b7280; margin-top: 2px; }
    .stat.highlight { background: #fef2f2; }
    .stat.highlight .n { color: #dc2626; }
    table { width: 100%; border-collapse: collapse; font-size: 0.9rem; }
    th, td { padding: 8px 10px; border-bottom: 1px solid #eef0f3; text-align: left; white-space: nowrap; }
    th { color: #6b7280; font-weight: 600; font-size: 0.82rem; background: #fafbfc; position: sticky; top: 0; }
    td.num, th.num { text-align: center; }
    .scroll { overflow-x: auto; }
    .badge { display: inline-block; padding: 2px 10px; border-radius: 999px; font-size: 0.82rem; font-weight: 600; }
    .st-present { background: #dcfce7; color: #15803d; }
    .st-late { background: #fef3c7; color: #b45309; }
    .st-activity { background: #dbeafe; color: #1d4ed8; }
    .st-absent { background: #fee2e2; color: #b91c1c; }
    .st-pending { background: #f3f4f6; color: #6b7280; }
    table.daily { font-size: 1.1rem; }
    table.daily td, table.daily th { padding: 12px 14px; }
    table.daily th { font-size: 0.95rem; }
    table.daily .h-present { color: #15803d; } table.daily .h-late { color: #b45309; }
    table.daily .h-activity { color: #1d4ed8; } table.daily .h-absent { color: #b91c1c; }
    .pill { display: inline-block; min-width: 48px; padding: 6px 12px; border-radius: 10px;
            font-size: 1.25rem; font-weight: 800; text-align: center; }
    .pill.st-present { background: #16a34a; color: white; }
    .pill.st-late { background: #f59e0b; color: white; }
    .pill.st-activity { background: #2563eb; color: white; }
    .pill.st-absent { background: #dc2626; color: white; }
    .pill.st-pending { background: #e5e7eb; color: #374151; }
    .pill.zero { background: #f3f4f6; color: #9ca3af; font-weight: 600; }
    .cell-time { font-size: 0.72rem; color: #6b7280; margin-top: 2px; font-variant-numeric: tabular-nums; }
    .cell { display: inline-block; width: 26px; height: 26px; line-height: 26px; border-radius: 6px;
            text-align: center; font-weight: 700; font-size: 0.85rem; }
    .tabs { display: flex; flex-wrap: wrap; gap: 8px; margin: 12px 0 4px; }
    .tab { padding: 8px 14px; border-radius: 999px; background: #eef2f7; color: #1e3a5f; text-decoration: none;
           font-size: 0.9rem; }
    .tab.active { background: #1e3a5f; color: white; }
    .toolbar { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; justify-content: space-between; }
    .legend { display: flex; flex-wrap: wrap; gap: 12px; font-size: 0.82rem; color: #6b7280; margin-top: 10px; }
    .lock { position: fixed; right: 14px; bottom: 14px; color: #9ca3af; opacity: 0.5; padding: 8px;
            border-radius: 50%; display: flex; }
    .lock:hover { opacity: 1; color: #1e3a5f; background: white; }
    .sticky-col { position: sticky; left: 0; background: white; z-index: 1; }
  </style>
</head>
<body>
  <div class="wrap">
${body}
  </div>
  ${opts.lock ? `<a class="lock" href="/teacher" title="Teacher Dashboard" aria-label="Teacher Dashboard">${LOCK_SVG}</a>` : ''}
</body>
</html>`;
}

function badge(status) {
  const s = STATUS[status];
  return `<span class="badge ${s.cls}">${s.label}</span>`;
}

function statsBlock(r) {
  return `<div class="stats">
      <div class="stat"><div class="n">${r.held}</div><div class="l">คาบที่เรียนแล้ว</div></div>
      <div class="stat"><div class="n">${r.counts.present}</div><div class="l">มาตรงเวลา</div></div>
      <div class="stat"><div class="n">${r.counts.late}</div><div class="l">มาสาย</div></div>
      <div class="stat"><div class="n">${r.counts.activity}</div><div class="l">ร่วมกิจกรรม</div></div>
      <div class="stat"><div class="n">${r.counts.absent}</div><div class="l">ขาดเรียน</div></div>
      <div class="stat highlight"><div class="n">${r.totalAbsent}</div><div class="l">ขาดรวม (สาย 2 = ขาด 1)</div></div>
    </div>`;
}

// ---------------- Student ----------------

function renderMyLogin({ error, closed, studentId } = {}) {
  const body = closed
    ? `<div class="card">
      <h1>ตรวจสอบการเข้าเรียน</h1>
      <div class="info-banner" style="margin-top:16px">ระบบยังไม่เปิดให้ตรวจสอบข้อมูล กรุณารอประกาศจากอาจารย์</div>
    </div>`
    : `<div class="card">
      <h1>ตรวจสอบการเข้าเรียน</h1>
      <p class="muted" style="margin-bottom:20px">กรอกรหัสนักศึกษาและรหัสผ่านที่อาจารย์แจ้ง</p>
      ${error ? `<div class="error-banner">${esc(error)}</div>` : ''}
      <form method="POST" action="/my">
        <label for="studentId">รหัสนักศึกษา</label>
        <input type="text" id="studentId" name="studentId" required inputmode="numeric" autocomplete="off"
               value="${esc(studentId)}">
        <label for="password">รหัสผ่าน</label>
        <input type="password" id="password" name="password" required autocomplete="off">
        <button type="submit" class="btn full">ดูข้อมูล</button>
      </form>
    </div>`;
  return layout('ตรวจสอบการเข้าเรียน', body, { lock: true });
}

function gradeCard(grades) {
  if (!grades || !grades.items.length) return '';
  const rows = grades.items.map(i => `<tr><td>${esc(i.label)}</td><td class="num"><strong>${esc(i.value)}</strong></td></tr>`).join('');
  return `<div class="card">
      <h2>คะแนน</h2>
      <div class="scroll"><table><tbody>${rows}</tbody></table></div>
      <p class="muted" style="margin-top:12px">แสดงเฉพาะคะแนนที่อาจารย์เปิดให้ดู "-" หมายถึงยังไม่ได้บันทึก</p>
    </div>`;
}

function renderMyReport(report, model, grades) {
  const st = report.student;
  const rows = report.rows.slice().reverse().map(r => `
          <tr>
            <td>${esc(thaiDate(r.session.date))}${r.session.note ? ` <span class="muted">(${esc(r.session.note)})</span>` : ''}</td>
            <td>${r.scan ? fmtTime(r.scan.minutes) : '-'}</td>
            <td>${badge(r.status)}</td>
          </tr>`).join('');
  const body = `<div class="card">
      <h1>${esc(st.name || st.id)}</h1>
      <p class="muted"><strong>เลขที่ ${st.no}</strong> · รหัส ${esc(st.id)} · ${esc(st.section)}</p>
      ${statsBlock(report)}
      <p class="muted">เข้าเรียน ${report.percent == null ? '-' : report.percent + '%'} · สาย ${report.counts.late} ครั้ง คิดเป็นขาด ${report.lateAsAbsent} ครั้ง</p>
    </div>
    <div class="card">
      <h2>ประวัติรายคาบ</h2>
      ${report.rows.length ? `<div class="scroll"><table>
        <thead><tr><th>วันที่</th><th>เวลาสแกน</th><th>สถานะ</th></tr></thead>
        <tbody>${rows}</tbody>
      </table></div>` : '<p class="muted">ยังไม่มีคาบเรียน</p>'}
      <p class="muted" style="margin-top:14px">ข้อมูลอัปเดตทุก 1 นาที หากข้อมูลไม่ถูกต้อง กรุณาติดต่ออาจารย์</p>
    </div>
    ${gradeCard(grades)}
    <a class="btn ghost full" href="/my">ค้นหาใหม่</a>`;
  return layout(`การเข้าเรียน ${st.id}`, body, { lock: true });
}

// ---------------- Teacher ----------------

function renderTeacherLogin({ error, notConfigured } = {}) {
  const body = `<div class="card">
      <h1>Teacher Dashboard</h1>
      <p class="muted" style="margin-bottom:20px">สำหรับอาจารย์เท่านั้น</p>
      ${notConfigured ? '<div class="error-banner">ยังไม่ได้ตั้งค่า TEACHER_PASSWORD ใน Render</div>' : ''}
      ${error ? `<div class="error-banner">${esc(error)}</div>` : ''}
      <form method="POST" action="/teacher/login">
        <label for="password">รหัสผ่าน</label>
        <input type="password" id="password" name="password" required autofocus autocomplete="current-password">
        <button type="submit" class="btn full">เข้าสู่ระบบ</button>
      </form>
    </div>`;
  return layout('Teacher Dashboard', body);
}

function rosterImportCard(model, section) {
  const options = model.sections.map(s =>
    `<option value="${esc(s)}"${s === section ? ' selected' : ''}>${esc(s)}</option>`).join('');
  return `<div class="card">
      <h2>นำเข้ารายชื่อนักศึกษา</h2>
      <p class="muted" style="margin-bottom:14px">อัปโหลดไฟล์ใบรายชื่อจากระบบทะเบียน (.doc, .xls, .xlsx หรือ .csv)
        ระบบจะแทนที่รายชื่อเดิมของกลุ่มที่เลือกในแท็บ Roster</p>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px;align-items:end">
        <div><label for="rosterSection">กลุ่มเรียน</label>
          <select id="rosterSection">${options}</select></div>
        <div><label for="rosterFile">ไฟล์</label>
          <input type="file" id="rosterFile" accept=".doc,.rtf,.xls,.xlsx,.csv"></div>
        <div style="margin-bottom:16px"><button type="button" class="btn full" id="rosterPreviewBtn">ตรวจสอบไฟล์</button></div>
      </div>
      <div id="rosterResult"></div>
    </div>
    <script>
    (function () {
      const btn = document.getElementById('rosterPreviewBtn');
      const out = document.getElementById('rosterResult');
      const escHtml = v => String(v).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
      btn.addEventListener('click', async () => {
        const file = document.getElementById('rosterFile').files[0];
        const section = document.getElementById('rosterSection').value;
        if (!file) { out.innerHTML = '<div class="error-banner">กรุณาเลือกไฟล์</div>'; return; }
        btn.disabled = true; btn.textContent = 'กำลังอ่านไฟล์...';
        try {
          const res = await fetch('/teacher/roster/preview?section=' + encodeURIComponent(section), {
            method: 'POST', headers: { 'Content-Type': 'application/octet-stream' }, body: file
          });
          const data = await res.json();
          if (!res.ok) { out.innerHTML = '<div class="error-banner">' + escHtml(data.error) + '</div>'; return; }
          const rows = data.students.map((s, i) =>
            '<tr><td class="num">' + (i + 1) + '</td><td>' + escHtml(s.id) + '</td><td>' + escHtml(s.name) + '</td></tr>').join('');
          out.innerHTML =
            (data.warning ? '<div class="error-banner">' + escHtml(data.warning) + '</div>' : '') +
            '<div class="info-banner">พบนักศึกษา ' + data.students.length + ' คน สำหรับ <strong>' + escHtml(section) +
            '</strong> (รายชื่อเดิมของกลุ่มนี้ ' + data.existing + ' คน จะถูกแทนที่)</div>' +
            '<div class="scroll" style="max-height:320px;overflow-y:auto;margin-bottom:14px"><table>' +
            '<thead><tr><th class="num">#</th><th>รหัส</th><th>ชื่อ-นามสกุล</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
            '<form method="POST" action="/teacher/roster/confirm"><input type="hidden" name="token" value="' + escHtml(data.token) + '">' +
            '<button type="submit" class="btn">ยืนยันบันทึกลงแท็บ Roster</button></form>';
        } catch (err) {
          out.innerHTML = '<div class="error-banner">อัปโหลดไม่สำเร็จ: ' + escHtml(err.message) + '</div>';
        } finally {
          btn.disabled = false; btn.textContent = 'ตรวจสอบไฟล์';
        }
      });
    })();
    </script>`;
}

// Card for cancelling class (no check-in) by date. Rows are stored in the Calendar tab.
function noClassCard(model, section, flash) {
  const { semStart, semEnd } = model.settings;
  const options = model.sections.map(s => `<option value="${esc(s)}">${esc(s)}</option>`).join('');
  const rows = model.cancels.slice().sort((a, b) => a.date.localeCompare(b.date)).map(c => `
          <tr>
            <td>${esc(thaiDate(c.date))}</td>
            <td>${esc(c.section || 'ทุกกลุ่มเรียน')}</td>
            <td>${esc(c.type)}</td>
            <td>${esc(c.note)}</td>
            <td><form method="POST" action="/teacher/no-class" onsubmit="return confirm('ยกเลิกการงดเช็คชื่อวันนี้? คาบเรียนจะกลับมา และผู้ที่ไม่ได้สแกนจะถูกนับว่าขาด')">
              <input type="hidden" name="mode" value="remove">
              <input type="hidden" name="back" value="${esc(section)}">
              <input type="hidden" name="section" value="${esc(c.section)}">
              <input type="hidden" name="from" value="${esc(c.date)}">
              <button type="submit" class="btn small ghost">ยกเลิก</button>
            </form></td>
          </tr>`).join('');
  return `<div class="card" id="noclass">
      <details${flash && flash.noClass ? ' open' : ''}>
        <summary style="cursor:pointer"><h2 style="display:inline">งดเช็คชื่อ / วันหยุด</h2>
          <span class="muted"> · คลิกเพื่อเปิด/ปิด</span></summary>
        <p class="muted" style="margin:10px 0 12px">วันที่งดเช็คชื่อจะไม่นับเป็นคาบเรียน และไม่นับขาด
          ถ้างดวันเดียว ให้เว้นช่อง "ถึงวันที่" ว่างไว้</p>
        <form method="POST" action="/teacher/no-class">
          <input type="hidden" name="mode" value="add">
          <input type="hidden" name="back" value="${esc(section)}">
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:0 12px;align-items:end">
            <div><label for="ncFrom">วันที่</label>
              <input type="date" id="ncFrom" name="from" required min="${semStart}" max="${semEnd}"></div>
            <div><label for="ncTo">ถึงวันที่ (ไม่บังคับ)</label>
              <input type="date" id="ncTo" name="to" min="${semStart}" max="${semEnd}"></div>
            <div><label for="ncSection">กลุ่มเรียน</label>
              <select id="ncSection" name="section"><option value="">ทุกกลุ่มเรียน</option>${options}</select></div>
            <div><label for="ncType">ประเภท</label>
              <select id="ncType" name="type"><option value="หยุด">วันหยุด</option><option value="งดสอน">งดสอน</option></select></div>
            <div><label for="ncNote">หมายเหตุ (ไม่บังคับ)</label>
              <input type="text" id="ncNote" name="note" maxlength="200"></div>
            <div style="margin-bottom:16px"><button type="submit" class="btn full">งดเช็คชื่อ</button></div>
          </div>
        </form>
        ${rows ? `<div class="scroll"><table>
          <thead><tr><th>วันที่</th><th>กลุ่มเรียน</th><th>ประเภท</th><th>หมายเหตุ</th><th></th></tr></thead>
          <tbody>${rows}</tbody>
        </table></div>` : '<p class="muted">ยังไม่มีวันที่งดเช็คชื่อ</p>'}
      </details>
    </div>`;
}

function renderTeacherDashboard(model, sectionName, flash) {
  const section = model.sections.includes(sectionName) ? sectionName : model.sections[0];
  const tabs = model.sections.map(s =>
    `<a class="tab${s === section ? ' active' : ''}" href="/teacher?section=${encodeURIComponent(s)}">${esc(s)}</a>`
  ).join('');

  let content = '<div class="card"><p class="muted">ยังไม่มีกลุ่มเรียนในแท็บ Schedule</p></div>';
  if (section) {
    const rep = model.sectionReport(section);
    const done = rep.sessions.filter(s => s.state === 'done').length;
    const avg = rep.reports.filter(r => r.percent != null);
    const avgPct = avg.length ? Math.round(avg.reduce((a, r) => a + r.percent, 0) / avg.length) : null;

    const lateText = se => (se.lateAfter == null ? 'ไม่เช็คสาย' : `สายหลัง ${fmtTime(se.lateAfter)}`) +
      (se.lateOverridden ? ' <span class="badge st-late" style="font-size:0.72rem">ปรับแล้ว</span>' : '');
    const stateLabel = { done: 'เรียนแล้ว', ongoing: 'วันนี้', future: 'ยังไม่ถึง' };
    const lateRows = model.sessions.filter(se => se.section === section).map(se => `
          <tr${se.lateOverridden ? ' class="overridden"' : ''}>
            <td class="num">${se.week}</td>
            <td>${esc(thaiDate(se.date))}${se.note ? ` <span class="muted">(${esc(se.note)})</span>` : ''}</td>
            <td><span class="muted">${stateLabel[se.state]}</span></td>
            <td>${se.defaultLateAfter == null ? 'ไม่เช็คสาย' : fmtTime(se.defaultLateAfter)}</td>
            <td><strong>${se.lateAfter == null ? 'ไม่เช็คสาย' : fmtTime(se.lateAfter)}</strong>${se.lateOverridden ? ' <span class="badge st-late" style="font-size:0.72rem">ปรับแล้ว</span>' : ''}</td>
            <td>
              <form method="POST" action="/teacher/late-time" class="late-form">
                <input type="hidden" name="section" value="${esc(section)}">
                <input type="hidden" name="date" value="${se.date}">
                <input type="time" name="lateAfter" value="${se.lateAfter == null ? '' : fmtTime(se.lateAfter)}" step="60">
                <button type="submit" name="mode" value="set" class="btn small">บันทึก</button>
                <button type="submit" name="mode" value="none" class="btn small ghost">ไม่เช็คสาย</button>
                ${se.lateOverridden ? '<button type="submit" name="mode" value="reset" class="btn small ghost">ใช้ค่าปกติ</button>' : ''}
              </form>
            </td>
          </tr>`).join('');
    const pill = (n, cls) => `<span class="pill ${n ? cls : 'zero'}">${n}</span>`;
    const daily = rep.daily.slice().reverse().map(d => `
          <tr>
            <td>${esc(thaiDate(d.session.date))} ${d.session.note ? `<span class="muted">(${esc(d.session.note)})</span>` : ''}
                ${d.session.state === 'ongoing' ? '<span class="badge st-pending">วันนี้</span>' : ''}
                <div class="muted" style="font-size:0.82rem">${lateText(d.session)}</div></td>
            <td class="num">${pill(d.counts.present, 'st-present')}</td>
            <td class="num">${pill(d.counts.late, 'st-late')}</td>
            <td class="num">${pill(d.counts.activity, 'st-activity')}</td>
            <td class="num">${d.session.state === 'done' ? pill(d.counts.absent, 'st-absent') : pill(d.counts.pending, 'st-pending')}</td>
            <td class="num"><strong>${rep.students.length}</strong></td>
          </tr>`).join('');

    const head = rep.sessions.map(s => {
      const d = new Date(s.date + 'T00:00:00Z');
      return `<th class="num" title="${esc(thaiDate(s.date))}">${d.getUTCDate()}/${d.getUTCMonth() + 1}</th>`;
    }).join('');
    const matrix = rep.reports.map(r => `
          <tr>
            <td class="sticky-col num"><strong>${r.student.no}</strong></td>
            <td>${esc(r.student.id)}</td>
            <td>${esc(r.student.name)}</td>
            ${r.rows.map(x => `<td class="num edit-cell" data-date="${x.session.date}" data-id="${esc(r.student.id)}" data-name="${esc(r.student.name)}"
                data-status="${x.status}" data-adjusted="${x.adjusted ? '1' : ''}" data-note="${esc(x.adjusted ? x.note : '')}"
                data-scan="${x.scan ? fmtTime(x.scan.minutes) : ''}" data-day="${esc(thaiDate(x.session.date))}"><span class="cell ${STATUS[x.status].cls}${x.adjusted ? ' adj' : ''}" title="${esc(thaiDate(x.session.date))} ${STATUS[x.status].label}${x.scan ? ' ' + fmtTime(x.scan.minutes) : ''}${x.note ? ' · ' + esc(x.note) : ''}">${STATUS[x.status].short}</span><div class="cell-time">${x.scan ? fmtTime(x.scan.minutes) : (x.note ? 'ปรับ' : '&nbsp;')}</div></td>`).join('')}
            <td class="num">${r.counts.present}</td>
            <td class="num">${r.counts.late}</td>
            <td class="num">${r.counts.activity}</td>
            <td class="num">${r.counts.absent}</td>
            <td class="num"><strong>${r.totalAbsent}</strong></td>
            <td class="num">${r.percent == null ? '-' : r.percent + '%'}</td>
          </tr>`).join('');

    content = `<div class="card">
      <div class="toolbar">
        <h2 style="margin:0">${esc(section)}</h2>
        <a class="btn small" href="/teacher/export.csv?section=${encodeURIComponent(section)}">ดาวน์โหลด Excel (CSV)</a>
      </div>
      <div class="stats">
        <div class="stat"><div class="n">${rep.students.length}</div><div class="l">นักศึกษาในรายชื่อ</div></div>
        <div class="stat"><div class="n">${done}</div><div class="l">คาบที่เรียนแล้ว</div></div>
        <div class="stat"><div class="n">${avgPct == null ? '-' : avgPct + '%'}</div><div class="l">เข้าเรียนเฉลี่ย</div></div>
      </div>
      ${rep.students.length ? '' : '<div class="info-banner">ยังไม่มีรายชื่อนักศึกษาของกลุ่มนี้ในแท็บ Roster ระบบจึงนับขาดเรียนไม่ได้</div>'}
    </div>

    <div class="card">
      <h2>สรุปรายวัน</h2>
      ${rep.daily.length ? `<div class="scroll"><table class="daily">
        <thead><tr><th>วันที่</th><th class="num h-present">มา</th><th class="num h-late">สาย</th><th class="num h-activity">กิจกรรม</th><th class="num h-absent">ขาด</th><th class="num">ทั้งหมด</th></tr></thead>
        <tbody>${daily}</tbody>
      </table></div>` : '<p class="muted">ยังไม่มีคาบเรียน</p>'}
    </div>

    ${noClassCard(model, section, flash)}

    <div class="card" id="late">
      <details${flash && flash.late ? ' open' : ''}>
        <summary style="cursor:pointer"><h2 style="display:inline">กำหนดเวลาสายรายคาบ</h2>
          <span class="muted"> · คลิกเพื่อเปิด/ปิด</span></summary>
        <p class="muted" style="margin:10px 0 12px">ปรับเวลาสายของคาบใดก็ได้ ทั้งคาบที่ผ่านแล้วและคาบล่วงหน้า
          ระบบคำนวณการเข้าเรียนและคะแนนเข้าเรียนใหม่ทันที · สแกนหลังเวลาที่ตั้ง 1 นาทีขึ้นไปนับเป็นสาย
          (ตั้ง 09:45 → 09:46:00 สาย) · ค่าปกติตั้งในแท็บ Schedule</p>
        <style>.late-form{display:flex;gap:6px;align-items:center;flex-wrap:wrap}
          .late-form input{width:auto;margin:0;padding:6px 8px;font-size:0.9rem}
          tr.overridden td{background:#fffbeb}</style>
        <div class="scroll"><table>
          <thead><tr><th class="num">สัปดาห์</th><th>วันที่</th><th>สถานะ</th><th>เวลาสายปกติ</th><th>ที่ใช้อยู่</th><th>ปรับเวลา</th></tr></thead>
          <tbody>${lateRows}</tbody>
        </table></div>
      </details>
    </div>

    <div class="card">
      <h2>รายบุคคล</h2>
      <p class="muted" style="margin-bottom:10px">คลิกช่องของนักศึกษาเพื่อแก้สถานะ (มา / สาย / กิจกรรม / ขาด) · ช่องที่มีกรอบคือช่องที่อาจารย์แก้แล้ว</p>
      ${rep.reports.length ? `<div class="scroll"><table id="matrix">
        <thead><tr><th class="sticky-col num">เลขที่</th><th>รหัส</th><th>ชื่อ-นามสกุล</th>${head}
          <th class="num">มา</th><th class="num">สาย</th><th class="num">กิจกรรม</th><th class="num">ขาด</th><th class="num">ขาดรวม</th><th class="num">%</th></tr></thead>
        <tbody>${matrix}</tbody>
      </table></div>
      <div class="legend">
        ${Object.values(STATUS).map(s => `<span><span class="cell ${s.cls}">${s.short}</span> ${s.label}</span>`).join('')}
        <span>ขาดรวม = ขาด + (สาย ÷ 2 ปัดลง)</span>
      </div>` : '<p class="muted">ไม่มีข้อมูล</p>'}
    </div>
    <div class="modal" id="adjModal" hidden>
      <div class="modal-box">
        <h2 id="adjTitle"></h2>
        <p class="muted" id="adjInfo" style="margin-bottom:14px"></p>
        <form method="POST" action="/teacher/attendance-adjust" id="adjForm">
          <input type="hidden" name="section" value="${esc(section)}">
          <input type="hidden" name="date" id="adjDate">
          <input type="hidden" name="studentId" id="adjId">
          <div class="adj-choices">
            ${[['มา', 'st-present'], ['สาย', 'st-late'], ['กิจกรรม', 'st-activity'], ['ขาด', 'st-absent']].map(([v, c]) =>
              `<label class="adj-choice ${c}"><input type="radio" name="status" value="${v}" required> ${v}</label>`).join('')}
          </div>
          <label for="adjNote" style="margin-top:12px">หมายเหตุ (ไม่บังคับ)</label>
          <input type="text" name="note" id="adjNote" maxlength="200" placeholder="เช่น กีฬามหาวิทยาลัย, ติดต่ออาจารย์แล้ว">
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button type="submit" name="mode" value="set" class="btn">บันทึก</button>
            <button type="submit" name="mode" value="reset" class="btn ghost" id="adjReset" formnovalidate>กลับไปใช้ผลสแกน</button>
            <button type="button" class="btn ghost" id="adjCancel">ยกเลิก</button>
          </div>
        </form>
      </div>
    </div>
    <style>
      td.edit-cell { cursor: pointer; }
      td.edit-cell:hover { background: #f1f5f9; }
      .cell.adj { outline: 2px solid #1e3a5f; outline-offset: 1px; }
      .modal { position: fixed; inset: 0; background: rgba(15,23,42,0.45); display: flex; align-items: center;
               justify-content: center; padding: 16px; z-index: 20; }
      .modal[hidden] { display: none; }
      .modal-box { background: white; border-radius: 16px; padding: 24px; max-width: 440px; width: 100%; }
      .adj-choices { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; }
      .adj-choice { display: flex; align-items: center; justify-content: center; gap: 6px; padding: 12px 6px; border-radius: 10px;
                    cursor: pointer; margin: 0; font-weight: 700; border: 2px solid transparent; }
      .adj-choice input { width: auto; margin: 0; }
      #adjReset[hidden] { display: none; }
      .adj-choice:has(input:checked) { border-color: #1e3a5f; }
    </style>
    <script>
    (function () {
      const modal = document.getElementById('adjModal');
      const table = document.getElementById('matrix');
      if (!table) return;
      const labels = { present: 'มา', late: 'สาย', activity: 'กิจกรรม', absent: 'ขาด', pending: 'รอสแกน' };
      table.addEventListener('click', e => {
        const td = e.target.closest('td.edit-cell');
        if (!td) return;
        const d = td.dataset;
        document.getElementById('adjTitle').textContent = d.name;
        document.getElementById('adjInfo').textContent = 'รหัส ' + d.id + ' · ' + d.day + ' · ตอนนี้: ' + labels[d.status] +
          (d.scan ? ' (สแกน ' + d.scan + ')' : ' (ไม่มีการสแกน)') + (d.adjusted ? ' · แก้โดยอาจารย์' : '');
        document.getElementById('adjDate').value = d.date;
        document.getElementById('adjId').value = d.id;
        document.getElementById('adjNote').value = d.note || '';
        document.querySelectorAll('#adjForm input[name=status]').forEach(i => { i.checked = i.value === labels[d.status]; });
        document.getElementById('adjReset').hidden = !d.adjusted;
        modal.hidden = false;
      });
      document.getElementById('adjCancel').addEventListener('click', () => { modal.hidden = true; });
      modal.addEventListener('click', e => { if (e.target === modal) modal.hidden = true; });
      document.addEventListener('keydown', e => { if (e.key === 'Escape') modal.hidden = true; });
    })();
    </script>`;
  }

  // Scans on a class day but outside the scan window: one-click approve for the student who scanned.
  // Default is มา: an out-of-hours scan usually means the class was moved to another time that day.
  const approveForm = e => {
    const status = 'มา';
    return `<form method="POST" action="/teacher/fix-scan" class="fix-form">
        <input type="hidden" name="row" value="${e.row}">
        <input type="hidden" name="back" value="${esc(section || '')}">
        <input type="hidden" name="studentId" value="${esc(e.id)}">
        <span class="muted" style="font-size:0.85rem">นับเป็น</span>
        <select name="status">
          ${['มา', 'สาย', 'กิจกรรม'].map(v => `<option${v === status ? ' selected' : ''}>${v}</option>`).join('')}
        </select>
        <button type="submit" class="btn small approve-btn">อนุมัติ</button>
      </form>`;
  };
  const canApprove = e => e.outside && model.studentById[e.id];
  const fixForm = e => {
    if (canApprove(e)) return approveForm(e);
    const opts = e.fix.candidates.map(st =>
      `<option value="${esc(st.id)}"${st.id === e.fix.suggestedId ? ' selected' : ''}>${esc(st.id)} ${esc(st.name)}</option>`).join('');
    const status = e.fix.defaultStatus || 'มา';
    return `<form method="POST" action="/teacher/fix-scan" class="fix-form">
        <input type="hidden" name="row" value="${e.row}">
        <input type="hidden" name="back" value="${esc(section || '')}">
        <select name="studentId" required>
          <option value=""${e.fix.suggestedId ? '' : ' selected'} disabled>-- เลือกนักศึกษา --</option>${opts}
        </select>
        <select name="status">
          ${['มา', 'สาย', 'กิจกรรม'].map(v => `<option${v === status ? ' selected' : ''}>${v}</option>`).join('')}
        </select>
        <button type="submit" class="btn small">บันทึก</button>
      </form>`;
  };
  const errors = model.errors.slice().reverse().map(e => `
          <tr>
            <td>${esc(thaiDate(e.date))} ${fmtTime(e.minutes)}</td>
            <td>${esc(e.id)}</td>
            <td>${esc(e.name)}</td>
            <td><div style="display:flex;gap:6px;align-items:center">${fixForm(e)}
              <form method="POST" action="/teacher/ignore-scan" onsubmit="return confirm('ลบรายการของ ${esc(String(e.name || e.id).replace(/['"\\]/g, ''))} ออกจากรายการรอตรวจสอบ?\\nระบบจะไม่นับการสแกนนี้')">
                <input type="hidden" name="row" value="${e.row}">
                <input type="hidden" name="back" value="${esc(section || '')}">
                <button type="submit" class="btn small del-btn" title="นักศึกษาไม่เกี่ยวข้องกับรายวิชานี้">ลบ</button>
              </form></div></td>
            <td>${esc(e.reason)}</td>
            <td>${esc(e.section)}</td>
            <td>${esc(e.email)}</td>
            <td class="num">${e.row}</td>
          </tr>`).join('');

  const body = `<div class="card">
      ${teacherNav('attendance')}
      <div class="toolbar">
        <div>
          <h1>Teacher Dashboard</h1>
          <p class="muted">อัปเดต ${esc(new Date(model.loadedAt).toLocaleString('th-TH', { timeZone: 'Asia/Bangkok' }))} ·
          </p>
          <div style="margin-top:8px">${studentPageToggle(model, '/teacher?section=' + encodeURIComponent(section || ''))}</div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <a class="btn ghost small" href="/teacher?section=${encodeURIComponent(section || '')}&refresh=1">รีเฟรชข้อมูล</a>
          <a class="btn ghost small" href="/teacher.html" target="_blank">เปิด QR Code</a>
          <a class="btn ghost small" href="/teacher/logout">ออกจากระบบ</a>
        </div>
      </div>
      <div class="tabs">${tabs}</div>
    </div>
    ${flash ? `<div class="${flash.ok ? 'info-banner' : 'error-banner'}">${esc(flash.message)}</div>` : ''}
    ${content}
    ${model.sections.length ? rosterImportCard(model, section) : ''}
    <div class="card">
      <div class="toolbar">
        <h2 style="margin:0">รอตรวจสอบ (${model.errors.length})</h2>
        ${model.errors.filter(canApprove).length ? `<form method="POST" action="/teacher/approve-outside"
            onsubmit="return confirm('อนุมัติการสแกนนอกเวลาเรียนทั้งหมด ${model.errors.filter(canApprove).length} รายการ?')">
          <input type="hidden" name="back" value="${esc(section || '')}">
          <button type="submit" class="btn small approve-btn">อนุมัติทั้งหมดที่สแกนนอกเวลา (${model.errors.filter(canApprove).length})</button>
        </form>` : ''}
      </div>
      <p class="muted" style="margin-bottom:12px">การสแกนที่ระบบนับให้ไม่ได้ เลือกนักศึกษาที่ถูกต้องแล้วกดบันทึก
        (ระบบเลือกให้จากชื่อ อีเมล หรือรหัสที่ใกล้เคียง และตั้งสถานะตามเวลาสแกน) ·
        ถ้านักศึกษาไม่อยู่ในรายชื่อจริง ให้นำเข้ารายชื่อใหม่แทน
        ${model.resolvedCount ? ` · แก้ไขแล้ว ${model.resolvedCount} รายการ (ดูในแท็บ Adjustment)` : ''}
        ${model.ignoredCount ? ` · ลบแล้ว ${model.ignoredCount} รายการ (กู้คืนได้โดยเปลี่ยน Ignored เป็น Present ในคอลัมน์ Status ของ Sheet1)` : ''}</p>
      <style>.del-btn{background:#fee2e2;color:#b91c1c}.del-btn:hover{background:#fecaca}
        .approve-btn{background:#16a34a}.approve-btn:hover{background:#15803d}</style>
      <style>.fix-form{display:flex;gap:6px;align-items:center}.fix-form select{width:auto;max-width:260px;margin:0;padding:6px 8px;font-size:0.85rem}</style>
      ${model.errors.length ? `<div class="scroll"><table>
        <thead><tr><th>วันเวลา</th><th>รหัส</th><th>ชื่อ</th><th>แก้ไขเป็น</th><th>สาเหตุ</th><th>กลุ่มเรียน</th><th>อีเมล</th><th class="num">แถวใน Sheet</th></tr></thead>
        <tbody>${errors}</tbody>
      </table></div>` : '<p class="muted">ไม่มีรายการ</p>'}
    </div>`;
  return layout('Teacher Dashboard', body, { wide: true });
}

function csvCell(v) {
  const s = String(v == null ? '' : v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function renderSectionCsv(model, section) {
  const rep = model.sectionReport(section);
  const header = ['Section', 'No.', 'StudentID', 'Name',
    ...rep.sessions.map(s => s.date),
    'มา', 'สาย', 'กิจกรรม', 'ขาด', 'สายคิดเป็นขาด', 'ขาดรวม', 'เข้าเรียน %'];
  const lines = [header];
  rep.reports.forEach(r => {
    lines.push([
      section, r.student.no, r.student.id, r.student.name,
      ...r.rows.map(x => STATUS[x.status].label + (x.scan ? ` ${fmtTime(x.scan.minutes)}` : '')),
      r.counts.present, r.counts.late, r.counts.activity, r.counts.absent,
      r.lateAsAbsent, r.totalAbsent, r.percent == null ? '' : r.percent
    ]);
  });
  // BOM so Excel reads Thai text as UTF-8.
  return '﻿' + lines.map(l => l.map(csvCell).join(',')).join('\r\n');
}

function renderDataError(message) {
  return layout('เกิดข้อผิดพลาด', `<div class="card">
      <h1>โหลดข้อมูลไม่สำเร็จ</h1>
      <div class="error-banner" style="margin-top:16px">${esc(message)}</div>
      <a class="btn ghost" href="javascript:location.reload()">ลองใหม่</a>
    </div>`);
}

// Open/close button for the whole student page (/my).
function studentPageToggle(model, back) {
  const on = model.settings.studentDashboardOn;
  return `<form method="POST" action="/teacher/student-page" style="display:inline-flex;align-items:center;gap:10px;flex-wrap:wrap">
      <input type="hidden" name="back" value="${esc(back)}">
      <input type="hidden" name="value" value="${on ? 'off' : 'on'}">
      <span>หน้านักศึกษา (/my): <span class="badge ${on ? 'st-present' : 'st-absent'}">${on ? 'เปิดอยู่' : 'ปิดอยู่'}</span></span>
      <button type="submit" class="btn small${on ? ' ghost' : ''}">${on ? 'ปิดหน้านักศึกษา' : 'เปิดหน้านักศึกษา'}</button>
    </form>`;
}

function teacherNav(active) {
  const item = (key, href, label) =>
    `<a class="tab${active === key ? ' active' : ''}" href="${href}">${label}</a>`;
  return `<div class="tabs" style="margin:0 0 12px">${item('attendance', '/teacher', 'เช็คชื่อ')}${item('grades', '/teacher/grades', 'คะแนน')}</div>`;
}

module.exports = {
  layout, teacherNav, studentPageToggle, STATUS, renderMyLogin, renderMyReport, renderTeacherLogin, renderTeacherDashboard, renderSectionCsv, renderDataError, esc
};

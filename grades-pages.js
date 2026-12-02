// Grade entry page, exports and the student grade view.

const XLSX = require('xlsx');
const { layout, teacherNav, studentPageToggle, esc } = require('./dashboard-pages');
const { itemLabels, visKey, isBlank, f2 } = require('./grades');

// Data the browser needs for one student row.
function rowPayload(r) {
  return {
    id: r.student.id,
    no: r.student.no,
    name: r.student.name,
    rec: r.rec,
    calc: {
      autoAttendance: r.calc.autoAttendance,
      attendance: r.calc.attendance,
      parts: r.calc.parts,
      grid: r.calc.grid,
      total: r.calc.total,
      uni: r.calc.uni,
      missing: r.calc.missing,
      complete: r.calc.complete
    }
  };
}

function renderGradesPage(model, cfg, view, flash) {
  const scheme = view ? view.scheme : null;
  const defs = scheme ? scheme.fields(cfg) : [];
  const sectionTabs = cfg.sections.map(s =>
    `<a class="tab${view && s === view.section ? ' active' : ''}" href="/teacher/grades?section=${encodeURIComponent(s)}">${esc(s)}</a>`
  ).join('');

  const header = `<div class="card">
      ${teacherNav('grades')}
      <div class="toolbar">
        <div>
          <h1>บันทึกคะแนน</h1>
          <p class="muted">ภาคการศึกษา ${esc(cfg.term)}${scheme ? ` · รายวิชา: ${esc(scheme.title)} · คะแนนเต็มดิบ: ${esc(scheme.maxNote(cfg))} (แก้ในแท็บ Settings)` : ''}</p>
        </div>
        ${view ? `<div style="display:flex;gap:8px;flex-wrap:wrap">
          <button type="button" class="btn small mask-btn" id="maskToggle">ซ่อนทุกคอลัมน์</button>
          <a class="btn small" href="/teacher/grades/export.xlsx?section=${encodeURIComponent(view.section)}">ดาวน์โหลด Excel</a>
          <a class="btn ghost small" href="/teacher/grades/export.csv?section=${encodeURIComponent(view.section)}">CSV</a>
          <a class="btn ghost small" href="/teacher/logout">ออกจากระบบ</a>
        </div>` : ''}
      </div>
      <div class="tabs">${sectionTabs}</div>
    </div>
    ${flash ? `<div class="${flash.ok ? 'info-banner' : 'error-banner'}">${esc(flash.message)}</div>` : ''}`;

  if (!view) {
    return layout('บันทึกคะแนน', header + '<div class="card"><p class="muted">ไม่มีกลุ่มเรียนที่ใช้ระบบคะแนน</p></div>', { wide: true });
  }

  const sm = view.summary;
  const itemLabel = { attendance: 'เข้าเรียน' };
  defs.forEach(d => { if (d.key !== 'attendance_override') itemLabel[d.key] = d.short; });
  const completion = Object.entries(view.itemCompletion).map(([k, n]) =>
    `<span class="chip${n === sm.enrolled ? ' full' : ''}">${esc(itemLabel[k] || k)} ${n}/${sm.enrolled}</span>`).join('');

  const summary = `<div class="card">
      <h2>${esc(view.section)}</h2>
      <div class="stats">
        <div class="stat"><div class="n">${sm.enrolled}</div><div class="l">นักศึกษา</div></div>
        <div class="stat"><div class="n">${sm.complete}</div><div class="l">กรอกครบ (ผลสุดท้าย)</div></div>
        <div class="stat highlight"><div class="n">${sm.missing}</div><div class="l">ยังไม่ครบ (ชั่วคราว)</div></div>
        <div class="stat"><div class="n score" data-mask="${sm.average == null ? '-' : '*'}">${sm.average == null ? '-' : f2(sm.average)}</div><div class="l">เฉลี่ยทั้งห้อง*</div></div>
        <div class="stat"><div class="n score" data-mask="${sm.highest == null ? '-' : '*'}">${sm.highest == null ? '-' : f2(sm.highest)}</div><div class="l">สูงสุด*</div></div>
        <div class="stat"><div class="n score" data-mask="${sm.lowest == null ? '-' : '*'}">${sm.lowest == null ? '-' : f2(sm.lowest)}</div><div class="l">ต่ำสุด*</div></div>
      </div>
      <p class="muted" style="margin-bottom:10px">* คิดจากคะแนนที่บันทึกแล้ว รวมผลชั่วคราว
        ${sm.completeAverage == null ? '' : ` · เฉลี่ยเฉพาะผู้ที่กรอกครบ ${f2(sm.completeAverage)}`}</p>
      <div class="chips">${completion}</div>
    </div>`;

  const visibleDefs = scheme.visibleItems(cfg);
  const visibility = `<div class="card vis-card">
      <h2>เปิดคะแนนให้นักศึกษาดู</h2>
      <div style="margin-bottom:12px">${studentPageToggle(model, '/teacher/grades?section=' + encodeURIComponent(view.section))}</div>
      ${model.settings.studentDashboardOn ? '' : '<div class="error-banner">หน้านักศึกษายังปิดอยู่ นักศึกษาจะยังไม่เห็นทั้งการเข้าเรียนและคะแนน จนกว่าจะกดเปิดหน้านักศึกษา</div>'}
      <p class="muted" style="margin-bottom:12px">เลือกคะแนนที่จะแสดง ใช้กับทุกกลุ่มของรายวิชา ${esc(scheme.title)}</p>
      <form method="POST" action="/teacher/grades/visibility">
        <input type="hidden" name="section" value="${esc(view.section)}">
        <div class="checks">
          ${visibleDefs.map(d => `<label class="check"><input type="checkbox" name="items" value="${d.key}"${cfg.visible.has(visKey(scheme, d.key)) ? ' checked' : ''}> ${esc(d.label)}</label>`).join('')}
        </div>
        <button type="submit" class="btn small" style="margin-top:12px">บันทึกการเปิดคะแนน</button>
      </form>
    </div>`;

  const eye = k => `<button type="button" class="col-eye" data-col="${k}" title="ซ่อน/แสดงคอลัมน์นี้">ซ่อน</button>`;
  const head1 = defs.map(d => `<th class="num" data-col="${d.key}">${esc(d.short)}${d.max ? `<div class="mx">/${d.max}</div>` : ''}${eye(d.key)}</th>`).join('');
  const bulk = `<div class="card" id="bulk">
      <h2>วางคะแนนทีละช่อง</h2>
      <p class="muted" style="margin-bottom:12px">เลือกช่องคะแนน แล้ววางข้อมูลจาก Excel หรือ Google Sheets บรรทัดละ 1 คน
        (รหัสนักศึกษา และคะแนน มีชื่อคั่นกลางได้ รหัสมีขีดหรือไม่มีก็ได้) กด "ตรวจสอบ" ระบบจะใส่คะแนนลงตารางให้
        ตรวจแล้วกด "บันทึก" · Pre/Post-test ใช้ ทำ / ไม่ทำ หรือ 1 / 0</p>
      <div class="bulk-grid">
        <div>
          <label for="bulkField">ช่องคะแนน</label>
          <select id="bulkField">
            ${defs.map(d => `<option value="${d.key}">${esc(d.label)}${d.max ? ` (เต็ม ${d.max})` : ''}</option>`).join('')}
          </select>
          <label for="bulkText">ข้อมูลที่วาง</label>
          <textarea id="bulkText" rows="8" placeholder="68501010002-0&#9;12&#10;685010100095&#9;14.5&#10;68501010013-7  นางสาวธนพร  10"></textarea>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button type="button" class="btn small" id="bulkCheck">ตรวจสอบและใส่ลงตาราง</button>
            <button type="button" class="btn small" id="bulkSave" disabled>บันทึก</button>
            <button type="button" class="btn small ghost" id="bulkClear">ล้าง</button>
          </div>
        </div>
        <div id="bulkResult" class="muted">ผลการตรวจสอบจะแสดงที่นี่</div>
      </div>
    </div>`;

  const table = `<div class="card">
      <div class="toolbar" style="margin-bottom:12px">
        <input type="search" id="gradeSearch" placeholder="ค้นหาเลขที่ รหัส หรือชื่อ" style="max-width:280px;margin:0">
        <span id="saveStatus" class="save-status">บันทึกอัตโนมัติเมื่อออกจากช่อง</span>
      </div>
      <p class="muted" style="margin-bottom:10px">ช่องว่าง = ยังไม่ได้บันทึก (ต่างจาก 0) ·
        ช่องเข้าเรียนคำนวณจากการเช็คชื่อ (ตัวเลขสีเทา) พิมพ์ทับได้ ลบออกเพื่อกลับไปใช้ค่าอัตโนมัติ ·
        วางข้อมูลจาก Excel ได้โดยคลิกช่องแรกแล้วกด Ctrl+V</p>
      <div class="grid-wrap">
        <table class="grid" id="gradeGrid">
          <thead><tr>
            <th class="sc0">เลขที่</th><th class="sc1">รหัส</th><th class="sc2">ชื่อ-นามสกุล</th>
            ${head1}
            ${scheme.gridParts.map(g => `<th class="num w" data-col="g_${g.key}">${esc(g.label)}<div class="mx">/${g.max}</div>${eye('g_' + g.key)}</th>`).join('')}
            <th class="num w uni" data-col="uni_cw">เก็บ<div class="mx">/${scheme.uniMax.coursework}</div>${eye('uni_cw')}</th>
            <th class="num w uni" data-col="uni_mid">กลางภาค<div class="mx">/${scheme.uniMax.midterm}</div>${eye('uni_mid')}</th>
            <th class="num w uni" data-col="uni_fin">ปลายภาค<div class="mx">/${scheme.uniMax.final}</div>${eye('uni_fin')}</th>
            <th class="num w" data-col="total">รวม<div class="mx">/100</div>${eye('total')}</th>
            <th>สถานะ</th>
          </tr></thead>
          <tbody></tbody>
        </table>
      </div>
      <p class="muted" style="margin-top:10px">คอลัมน์สีฟ้า = 3 ช่องสำหรับกรอกเว็บมหาวิทยาลัย (ทศนิยม 2 ตำแหน่ง) · คลิกชื่อเพื่อดูรายละเอียด</p>
    </div>
    <div class="modal" id="detail" hidden><div class="modal-box" id="detailBox"></div></div>`;

  const style = `<style>
    .chips { display:flex; flex-wrap:wrap; gap:6px; }
    .chip { font-size:0.8rem; padding:3px 9px; border-radius:999px; background:#fef3c7; color:#92400e; }
    .chip.full { background:#dcfce7; color:#166534; }
    .checks { display:grid; grid-template-columns:repeat(auto-fill,minmax(190px,1fr)); gap:6px 14px; }
    .check { display:flex; align-items:center; gap:8px; font-weight:400; margin:0; font-size:0.9rem; color:#374151; }
    .check input { width:auto; margin:0; }
    .grid-wrap { overflow:auto; max-height:70vh; border:1px solid #eef0f3; border-radius:10px; }
    table.grid { border-collapse:separate; border-spacing:0; font-size:0.88rem; }
    table.grid th, table.grid td { padding:4px 6px; border-bottom:1px solid #eef0f3; background:white; }
    table.grid th { position:sticky; top:0; z-index:2; background:#fafbfc; text-align:center; }
    table.grid .mx { font-weight:400; font-size:0.72rem; color:#9ca3af; }
    .sc0, .sc1, .sc2 { position:sticky; z-index:1; background:white; text-align:left !important; }
    .sc0 { left:0; width:52px; min-width:52px; max-width:52px; text-align:center !important; font-weight:700; }
    .sc1 { left:52px; min-width:120px; }
    .sc2 { left:172px; min-width:190px; border-right:2px solid #e5e7eb !important; }
    table.grid th.sc0, table.grid th.sc1, table.grid th.sc2 { z-index:4; background:#fafbfc; }
    .sc2 a { color:#1e3a5f; text-decoration:none; cursor:pointer; }
    .sc2 a:hover { text-decoration:underline; }
    table.grid input, table.grid select { width:62px; padding:5px 4px; margin:0; font-size:0.88rem; text-align:center;
      border:1px solid #e5e7eb; border-radius:6px; }
    table.grid select { width:92px; }
    table.grid input.bad, table.grid select.bad { border-color:#dc2626; background:#fef2f2; }
    table.grid input.dirty, table.grid select.dirty { border-color:#f59e0b; }
    table.grid input.saved, table.grid select.saved { border-color:#22c55e; }
    table.grid input::placeholder { color:#9ca3af; }
    td.w { text-align:right; font-variant-numeric:tabular-nums; color:#374151; min-width:62px; }
    td.uni { background:#eff6ff !important; font-weight:600; }
    th.uni { background:#dbeafe !important; }
    .save-status { font-size:0.88rem; color:#6b7280; }
    .save-status.ok { color:#15803d; } .save-status.err { color:#dc2626; } .save-status.busy { color:#b45309; }
    .bulk-grid { display:grid; grid-template-columns:minmax(260px,360px) 1fr; gap:20px; }
    @media (max-width: 800px) { .bulk-grid { grid-template-columns:1fr; } }
    #bulk textarea { width:100%; padding:10px 12px; border:1.5px solid #e5e7eb; border-radius:10px; font-family:ui-monospace,Consolas,monospace;
      font-size:0.9rem; margin-bottom:12px; resize:vertical; }
    #bulk select { margin-bottom:12px; }
    #bulkResult table { font-size:0.85rem; }
    #bulkResult .res-scroll { max-height:320px; overflow:auto; }
    table.grid input.staged, table.grid select.staged { border-color:#7c3aed; background:#f5f3ff; }
    .tag { display:inline-block; padding:1px 8px; border-radius:999px; font-size:0.78rem; font-weight:600; }
    .tag.ok { background:#ede9fe; color:#6d28d9; } .tag.same { background:#f3f4f6; color:#6b7280; }
    .tag.bad { background:#fee2e2; color:#b91c1c; }
    .mask-btn { background:#1e3a5f; }
    td.masked-cell { position:relative; }
    td.masked-cell > input, td.masked-cell > select { visibility:hidden; }
    td.masked-cell::after, body.totals-hidden .stat .n.score::after {
      content:attr(data-mask); position:absolute; inset:0; display:flex; align-items:center; justify-content:center;
      font-weight:700; color:#374151; }
    td.w.masked-cell, body.totals-hidden .stat .n.score { color:transparent; }
    body.totals-hidden .stat .n.score { position:relative; }
    body.some-hidden .sc2 a { cursor:default; text-decoration:none; }
    th.col-hidden { background:#e5e7eb !important; }
    .col-eye { display:block; margin:3px auto 0; padding:1px 6px; font-size:0.68rem; border:1px solid #d1d5db; border-radius:6px;
      background:white; color:#6b7280; cursor:pointer; font-family:inherit; }
    th.col-hidden .col-eye { background:#1e3a5f; color:white; border-color:#1e3a5f; }
    .modal { position:fixed; inset:0; background:rgba(15,23,42,0.45); display:flex; align-items:center; justify-content:center; padding:16px; z-index:20; }
    .modal[hidden] { display:none; }
    .modal-box { background:white; border-radius:16px; padding:24px; max-width:620px; width:100%; max-height:90vh; overflow:auto; }
    #detailBox td, #detailBox th { white-space:normal; }
    #detailBox td.num { white-space:nowrap; }
  </style>`;

  const data = { section: view.section, scheme: scheme.key, defs, gridParts: scheme.gridParts.map(g => g.key), uniMax: scheme.uniMax, rows: view.rows.map(rowPayload) };
  const script = `<script>
  (function () {
    const DATA = ${JSON.stringify(data).replace(/</g, '\\u003c')};
    const defs = DATA.defs;
    const byId = {};
    DATA.rows.forEach(r => { byId[r.id] = r; });
    const tbody = document.querySelector('#gradeGrid tbody');
    const statusEl = document.getElementById('saveStatus');
    const DONE = ['done','ทำ','ทำแล้ว','1','true','yes','y','✓','x'];
    const NOT_DONE = ['not_done','ไม่ทำ','ไม่ได้ทำ','0','false','no','n','-'];
    const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    const f2 = n => (n == null ? '' : (Math.round((n + Number.EPSILON) * 100) / 100).toFixed(2));
    const blank = v => v === '' || v == null;

    function validate(def, raw) {
      const s = String(raw == null ? '' : raw).trim();
      if (def.type === 'completion') {
        const k = s.toLowerCase();
        if (k === '') return { value: '' };
        if (DONE.includes(k)) return { value: 'done' };
        if (NOT_DONE.includes(k)) return { value: 'not_done' };
        return { error: def.label + ': ใช้ได้เฉพาะ ทำแล้ว / ไม่ได้ทำ' };
      }
      if (s === '') return { value: '' };
      if (!/^\\d+(\\.\\d+)?$/.test(s)) return { error: def.label + ': ต้องเป็นตัวเลขไม่ติดลบ' };
      if (Number(s) > def.max) return { error: def.label + ': เกินคะแนนเต็ม ' + def.max };
      return { value: Number(s) };
    }

    function cellHtml(r, def) {
      const v = r.rec[def.key];
      if (def.type === 'completion') {
        return '<select data-id="' + esc(r.id) + '" data-field="' + def.key + '">' +
          '<option value=""' + (blank(v) ? ' selected' : '') + '>—</option>' +
          '<option value="done"' + (v === 'done' ? ' selected' : '') + '>ทำแล้ว</option>' +
          '<option value="not_done"' + (v === 'not_done' ? ' selected' : '') + '>ไม่ได้ทำ</option></select>';
      }
      const ph = def.key === 'attendance_override' && r.calc.autoAttendance != null ? f2(r.calc.autoAttendance) : '';
      return '<input inputmode="decimal" data-id="' + esc(r.id) + '" data-field="' + def.key + '" value="' + esc(blank(v) ? '' : v) + '" placeholder="' + ph + '">';
    }

    function calcHtml(r) {
      const c = r.calc;
      const status = c.complete ? '<span class="badge st-present">ครบ</span>'
        : '<span class="badge st-late" title="ยังไม่กรอก ' + c.missing.length + ' ช่อง">ชั่วคราว (' + c.missing.length + ')</span>';
      const wc = (col, cls, v, inner) => '<td class="' + cls + (hidden.has(col) ? ' masked-cell' : '') + '" data-col="' + col + '" data-mask="' + (v > 0 ? '*' : '-') + '">' + (inner || f2(v)) + '</td>';
      return DATA.gridParts.map(k => wc('g_' + k, 'w', c.grid[k])).join('') +
        wc('uni_cw', 'w uni', c.uni.coursework) + wc('uni_mid', 'w uni', c.uni.midterm) + wc('uni_fin', 'w uni', c.uni.final) +
        wc('total', 'w', c.total, '<strong>' + f2(c.total) + '</strong>') + '<td>' + status + '</td>';
    }

    // Projector mode, per column: recorded score = *, not recorded = -
    const HIDE_KEY = 'gradesHidden:' + DATA.scheme;
    let hidden = new Set();
    try { hidden = new Set(JSON.parse(localStorage.getItem(HIDE_KEY) || '[]')); } catch (e) {}
    function maskOf(r, d) {
      if (d.key === 'attendance_override') return r.calc.attendance == null ? '-' : '*';
      return blank(r.rec[d.key]) ? '-' : '*';
    }

    function rowHtml(r) {
      return '<tr data-row="' + esc(r.id) + '"><td class="sc0">' + r.no + '</td><td class="sc1">' + esc(r.id) + '</td>' +
        '<td class="sc2"><a data-detail="' + esc(r.id) + '">' + esc(r.name) + '</a></td>' +
        defs.map(d => '<td data-col="' + d.key + '"' + (hidden.has(d.key) ? ' class="masked-cell"' : '') + ' data-mask="' + maskOf(r, d) + '">' + cellHtml(r, d) + '</td>').join('') + calcHtml(r) + '</tr>';
    }

    tbody.innerHTML = DATA.rows.map(rowHtml).join('') ||
      '<tr><td colspan="30" class="muted" style="padding:16px">ยังไม่มีรายชื่อในแท็บ Roster</td></tr>';

    function refreshRow(id) {
      const tr = tbody.querySelector('tr[data-row="' + CSS.escape(id) + '"]');
      if (!tr) return;
      const cells = tr.children;
      const n = 3 + defs.length;
      while (tr.children.length > n) tr.removeChild(tr.lastChild);
      tr.insertAdjacentHTML('beforeend', calcHtml(byId[id]));
      defs.forEach(d => {
        const el = tr.querySelector('[data-field="' + d.key + '"]');
        if (el) el.parentElement.dataset.mask = maskOf(byId[id], d);
      });
      const att = tr.querySelector('[data-field="attendance_override"]');
      if (att) att.placeholder = byId[id].calc.autoAttendance != null ? f2(byId[id].calc.autoAttendance) : '';
    }

    // ---- saving ----
    let pending = {};
    let timer = null;
    let inFlight = 0;
    function setStatus(text, cls) { statusEl.textContent = text; statusEl.className = 'save-status ' + (cls || ''); }

    function queue(el) {
      if (typeof staged !== 'undefined' && staged[el.dataset.id] && staged[el.dataset.id].field === el.dataset.field) {
        delete staged[el.dataset.id];
        el.classList.remove('staged');
      }
      const def = defs.find(d => d.key === el.dataset.field);
      const res = validate(def, el.value);
      el.title = res.error || '';
      el.classList.toggle('bad', !!res.error);
      if (res.error) { setStatus(res.error + ' (ยังไม่บันทึก)', 'err'); return; }
      const r = byId[el.dataset.id];
      const old = blank(r.rec[def.key]) ? '' : r.rec[def.key];
      if (String(old) === String(res.value)) { el.classList.remove('dirty'); return; }
      el.classList.add('dirty'); el.classList.remove('saved');
      pending[el.dataset.id + '|' + def.key] = { studentId: el.dataset.id, field: def.key, value: res.value === '' ? '' : String(res.value) };
      clearTimeout(timer);
      timer = setTimeout(flush, 500);
    }

    async function flush() {
      const changes = Object.values(pending);
      if (!changes.length) return;
      pending = {};
      inFlight++;
      setStatus('กำลังบันทึก ' + changes.length + ' ช่อง...', 'busy');
      try {
        const res = await fetch('/teacher/grades/save', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ section: DATA.section, changes })
        });
        const data = await res.json().catch(() => ({ error: 'เซิร์ฟเวอร์ตอบกลับผิดรูปแบบ' }));
        if (res.status === 401) { setStatus('หมดเวลาเข้าสู่ระบบ กรุณา login ใหม่ (ข้อมูลยังไม่บันทึก)', 'err'); return; }
        Object.entries(data.rows || {}).forEach(([id, row]) => { byId[id].rec = row.rec; byId[id].calc = row.calc; refreshRow(id); });
        const failed = new Set((data.errors || []).map(e => e.studentId + '|' + e.field));
        changes.forEach(ch => {
          const el = tbody.querySelector('[data-id="' + CSS.escape(ch.studentId) + '"][data-field="' + ch.field + '"]');
          if (!el) return;
          el.classList.remove('dirty');
          if (failed.has(ch.studentId + '|' + ch.field) || !res.ok) el.classList.add('bad');
          else { el.classList.add('saved'); setTimeout(() => el.classList.remove('saved'), 1500); }
        });
        if (!res.ok || (data.errors && data.errors.length)) {
          setStatus('บันทึกไม่สำเร็จบางช่อง: ' + (data.error || data.errors.map(e => e.message).slice(0, 3).join(', ')), 'err');
        } else {
          const bad = tbody.querySelectorAll('.bad').length;
          if (bad) setStatus('บันทึกแล้ว · มี ' + bad + ' ช่องไม่ถูกต้อง (สีแดง) ยังไม่บันทึก', 'err');
          else setStatus('บันทึกแล้ว ' + new Date().toLocaleTimeString('th-TH'), 'ok');
        }
      } catch (err) {
        changes.forEach(ch => { pending[ch.studentId + '|' + ch.field] = ch; });
        setStatus('เชื่อมต่อไม่ได้ จะลองใหม่ใน 5 วินาที', 'err');
        clearTimeout(timer); timer = setTimeout(flush, 5000);
      } finally { inFlight--; }
    }

    tbody.addEventListener('change', e => { if (e.target.dataset.field) queue(e.target); });
    tbody.addEventListener('input', e => {
      const el = e.target;
      if (!el.dataset.field || el.tagName !== 'INPUT') return;
      const res = validate(defs.find(d => d.key === el.dataset.field), el.value);
      el.classList.toggle('bad', !!res.error);
      el.title = res.error || '';
    });
    tbody.addEventListener('keydown', e => {
      if (e.key !== 'Enter' || !e.target.dataset.field) return;
      e.preventDefault();
      const tr = e.target.closest('tr');
      let next = tr.nextElementSibling;
      while (next && next.hidden) next = next.nextElementSibling;
      const el = next && next.querySelector('[data-field="' + e.target.dataset.field + '"]');
      if (el) el.focus(); else e.target.blur();
    });

    // ---- paste from Excel / Google Sheets ----
    tbody.addEventListener('paste', e => {
      const start = e.target;
      if (!start.dataset || !start.dataset.field) return;
      const text = (e.clipboardData || window.clipboardData).getData('text');
      if (!/[\\t\\n]/.test(text.trim())) return; // single value: normal paste
      e.preventDefault();
      const lines = text.replace(/\\r/g, '').replace(/\\n$/, '').split('\\n').map(l => l.split('\\t'));
      const rows = Array.from(tbody.querySelectorAll('tr[data-row]')).filter(tr => !tr.hidden);
      const rowIdx = rows.indexOf(start.closest('tr'));
      const colIdx = defs.findIndex(d => d.key === start.dataset.field);
      let bad = 0;
      lines.forEach((cols, i) => {
        const tr = rows[rowIdx + i];
        if (!tr) return;
        cols.forEach((val, j) => {
          const def = defs[colIdx + j];
          if (!def) return;
          const el = tr.querySelector('[data-field="' + def.key + '"]');
          if (hidden.has(def.key)) return;
          const res = validate(def, val);
          if (el.tagName === 'SELECT') { if (!res.error) el.value = res.value; }
          else el.value = val.trim();
          if (res.error) { bad++; el.classList.add('bad'); el.title = res.error; return; }
          queue(el);
        });
      });
      if (bad) setStatus('วางข้อมูลแล้ว แต่มี ' + bad + ' ช่องไม่ถูกต้อง (ช่องสีแดงยังไม่บันทึก)', 'err');
    });

    // ---- paste one column (ID + score), fill the grid, save on demand ----
    let staged = {};
    const bulkResult = document.getElementById('bulkResult');
    const bulkSave = document.getElementById('bulkSave');
    const ID_RE = /^\\d{8,13}(-\\d)?$/;

    function cellOf(id, field) {
      return tbody.querySelector('[data-id="' + CSS.escape(id) + '"][data-field="' + field + '"]');
    }
    function clearStaged() {
      Object.values(staged).forEach(ch => {
        const el = cellOf(ch.studentId, ch.field);
        if (!el) return;
        const v = byId[ch.studentId].rec[ch.field];
        el.value = blank(v) ? '' : v;
        el.classList.remove('staged', 'bad');
      });
      staged = {};
      bulkSave.disabled = true; bulkSave.textContent = 'บันทึก';
    }
    function shown(def, v) {
      if (blank(v)) return '<span class="muted">ว่าง</span>';
      if (hidden.has(def.key)) return '*';
      if (def.type === 'completion') return v === 'done' ? 'ทำแล้ว' : 'ไม่ได้ทำ';
      return esc(v);
    }

    document.getElementById('bulkCheck').addEventListener('click', () => {
      clearStaged();
      const field = document.getElementById('bulkField').value;
      const def = defs.find(d => d.key === field);
      const lines = document.getElementById('bulkText').value.replace(/\\r/g, '').split('\\n');
      const results = [];
      const seen = {};
      let skipped = 0;
      lines.forEach((line, i) => {
        if (!line.trim()) return;
        const tokens = line.split(/[\\t,;]+|\\s+/).map(t => t.trim()).filter(Boolean);
        const idIdx = tokens.findIndex(t => ID_RE.test(t));
        if (idIdx < 0) { skipped++; return; }
        const id = tokens[idIdx].replace(/-/g, '');
        const rest = tokens.slice(idIdx + 1);
        let raw = null;
        for (let j = rest.length - 1; j >= 0; j--) {
          const ok = def.type === 'completion' ? !validate(def, rest[j]).error && rest[j] !== '' : /^-?\\d+(\\.\\d+)?$/.test(rest[j]);
          if (ok) { raw = rest[j]; break; }
        }
        const r = byId[id];
        const item = { line: i + 1, id, name: r ? r.name : '', raw };
        if (!r) { item.state = 'bad'; item.msg = 'ไม่พบรหัสในกลุ่มนี้'; }
        else if (raw == null) { item.state = 'bad'; item.msg = 'ไม่พบคะแนนในบรรทัดนี้'; }
        else {
          const v = validate(def, raw);
          if (v.error) { item.state = 'bad'; item.msg = v.error.replace(def.label + ': ', ''); }
          else {
            item.value = v.value;
            const old = blank(r.rec[field]) ? '' : r.rec[field];
            item.old = old;
            item.state = String(old) === String(v.value) ? 'same' : 'ok';
            if (seen[id]) { seen[id].state = 'bad'; seen[id].msg = 'รหัสซ้ำ ใช้บรรทัดหลังแทน'; }
            seen[id] = item;
          }
        }
        results.push(item);
      });

      results.filter(x => x.state === 'ok').forEach(x => {
        const el = cellOf(x.id, field);
        if (!el) return;
        el.value = x.value;
        el.classList.add('staged'); el.classList.remove('bad', 'dirty', 'saved');
        staged[x.id] = { studentId: x.id, field, value: String(x.value) };
      });

      const n = Object.keys(staged).length;
      const bad = results.filter(x => x.state === 'bad').length;
      const same = results.filter(x => x.state === 'same').length;
      const missing = DATA.rows.filter(r => !results.some(x => x.id === r.id)).length;
      bulkSave.disabled = !n;
      bulkSave.textContent = n ? 'บันทึก ' + def.label + ' (' + n + ' คน)' : 'บันทึก';
      const label = { ok: '<span class="tag ok">จะบันทึก</span>', same: '<span class="tag same">เท่าเดิม</span>' };
      bulkResult.innerHTML =
        '<p style="margin-bottom:8px"><strong>' + esc(def.label) + '</strong>: จะบันทึก ' + n + ' คน · เท่าเดิม ' + same +
        ' · มีปัญหา <span style="color:#b91c1c">' + bad + '</span> · ไม่มีในข้อมูลที่วาง ' + missing + ' คน (ไม่เปลี่ยนแปลง)' +
        (skipped ? ' · ข้าม ' + skipped + ' บรรทัดที่ไม่มีรหัส' : '') + '</p>' +
        (results.length ? '<div class="res-scroll"><table><thead><tr><th>บรรทัด</th><th>รหัส</th><th>ชื่อ</th><th>เดิม</th><th>ใหม่</th><th>ผล</th></tr></thead><tbody>' +
          results.map(x => '<tr><td class="num">' + x.line + '</td><td>' + esc(x.id) + '</td><td>' + esc(x.name) + '</td><td>' +
            (x.old !== undefined ? shown(def, x.old) : '') + '</td><td>' + (x.value !== undefined ? shown(def, x.value) : esc(x.raw || '')) + '</td><td>' +
            (x.state === 'bad' ? '<span class="tag bad">' + esc(x.msg) + '</span>' : label[x.state]) + '</td></tr>').join('') +
          '</tbody></table></div>' : '<p>ไม่พบรหัสนักศึกษาในข้อมูลที่วาง</p>');
      if (n) cellOf(Object.keys(staged)[0], field).scrollIntoView({ block: 'nearest', inline: 'center' });
    });

    bulkSave.addEventListener('click', () => {
      Object.values(staged).forEach(ch => {
        pending[ch.studentId + '|' + ch.field] = ch;
        const el = cellOf(ch.studentId, ch.field);
        if (el) { el.classList.remove('staged'); el.classList.add('dirty'); }
      });
      staged = {};
      bulkSave.disabled = true; bulkSave.textContent = 'บันทึก';
      document.getElementById('bulkText').value = '';
      bulkResult.innerHTML = 'ส่งข้อมูลไปบันทึกแล้ว ดูสถานะที่มุมขวาบนของตาราง';
      clearTimeout(timer);
      flush();
    });

    document.getElementById('bulkClear').addEventListener('click', () => {
      clearStaged();
      document.getElementById('bulkText').value = '';
      bulkResult.innerHTML = 'ผลการตรวจสอบจะแสดงที่นี่';
    });

    // ---- hide columns (projector mode) ----
    const maskBtn = document.getElementById('maskToggle');
    const allCols = Array.from(document.querySelectorAll('#gradeGrid th[data-col]')).map(th => th.dataset.col);
    function applyHidden() {
      document.querySelectorAll('#gradeGrid [data-col]').forEach(el => {
        if (el.tagName === 'TD') el.classList.toggle('masked-cell', hidden.has(el.dataset.col));
        if (el.tagName === 'TH') {
          el.classList.toggle('col-hidden', hidden.has(el.dataset.col));
          const b = el.querySelector('.col-eye');
          if (b) b.textContent = hidden.has(el.dataset.col) ? 'แสดง' : 'ซ่อน';
        }
      });
      const any = hidden.size > 0;
      document.body.classList.toggle('some-hidden', any);
      document.body.classList.toggle('totals-hidden', hidden.has('total'));
      maskBtn.textContent = hidden.size === allCols.length ? 'แสดงทุกคอลัมน์' : 'ซ่อนทุกคอลัมน์';
      if (any) document.getElementById('detail').hidden = true;
      if (document.activeElement && document.activeElement.closest && document.activeElement.closest('td.masked-cell')) document.activeElement.blur();
      try { localStorage.setItem(HIDE_KEY, JSON.stringify([...hidden])); } catch (e) {}
    }
    document.querySelector('#gradeGrid thead').addEventListener('click', e => {
      const b = e.target.closest('.col-eye');
      if (!b) return;
      if (hidden.has(b.dataset.col)) hidden.delete(b.dataset.col); else hidden.add(b.dataset.col);
      applyHidden();
    });
    maskBtn.addEventListener('click', () => {
      hidden = hidden.size === allCols.length ? new Set() : new Set(allCols);
      applyHidden();
    });
    applyHidden();

    // ---- search ----
    document.getElementById('gradeSearch').addEventListener('input', e => {
      const q = e.target.value.trim().toLowerCase();
      tbody.querySelectorAll('tr[data-row]').forEach(tr => {
        const r = byId[tr.dataset.row];
        tr.hidden = q && !(r.id.toLowerCase().includes(q) || r.name.toLowerCase().includes(q) || String(r.no) === q);
      });
    });

    // ---- detail ----
    const modal = document.getElementById('detail');
    tbody.addEventListener('click', e => {
      const a = e.target.closest('[data-detail]');
      if (!a || hidden.size) return;
      const r = byId[a.dataset.detail], c = r.calc;
      document.getElementById('detailBox').innerHTML =
        '<h2>' + esc(r.name) + '</h2><p class="muted" style="margin-bottom:12px">เลขที่ ' + r.no + ' · รหัส ' + esc(r.id) + ' · ' +
        (c.complete ? 'กรอกครบแล้ว' : 'ผลชั่วคราว ยังไม่กรอก ' + c.missing.length + ' ช่อง') + '</p>' +
        '<table><thead><tr><th>รายการ</th><th>คะแนนดิบ</th><th class="num">ถ่วงน้ำหนัก</th></tr></thead><tbody>' +
        c.parts.map(p => '<tr><td>' + esc(p.label) + '</td><td>' + esc(p.raw) + '</td><td class="num">' + f2(p.weighted) + ' / ' + p.max + '</td></tr>').join('') +
        '<tr><td colspan="2"><strong>รวม</strong></td><td class="num"><strong>' + f2(c.total) + ' / 100</strong></td></tr>' +
        '</tbody></table>' +
        '<h2 style="margin-top:18px">สำหรับเว็บมหาวิทยาลัย</h2><table><tbody>' +
        '<tr><td>คะแนนเก็บ</td><td class="num">' + f2(c.uni.coursework) + ' / ' + DATA.uniMax.coursework + '</td></tr>' +
        '<tr><td>สอบกลางภาค</td><td class="num">' + f2(c.uni.midterm) + ' / ' + DATA.uniMax.midterm + '</td></tr>' +
        '<tr><td>สอบปลายภาค</td><td class="num">' + f2(c.uni.final) + ' / ' + DATA.uniMax.final + '</td></tr></tbody></table>' +
        '<button class="btn ghost full" style="margin-top:16px" id="closeDetail">ปิด</button>';
      modal.hidden = false;
    });
    modal.addEventListener('click', e => { if (e.target === modal || e.target.id === 'closeDetail') modal.hidden = true; });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') modal.hidden = true; });

    window.addEventListener('beforeunload', e => {
      if (Object.keys(pending).length || Object.keys(staged).length || inFlight) { e.preventDefault(); e.returnValue = ''; }
    });
  })();
  </script>`;

  return layout('บันทึกคะแนน', style + header + summary + bulk + table + visibility + script, { wide: true });
}

// ---------------- Export ----------------

function exportRows(view, cfg) {
  const scheme = view.scheme;
  const defs = scheme.fields(cfg).filter(d => d.key !== 'attendance_override');
  const labels = itemLabels(scheme, cfg);
  const sample = view.rows[0] ? view.rows[0].calc.parts : scheme.compute({}, null, cfg).parts;
  const header = ['No.', 'StudentID', 'Name', 'เข้าเรียน (10)',
    ...defs.map(d => `${d.label}${d.max ? ` (${d.max})` : ''}`),
    ...sample.map(p => `W ${p.label} (${p.max})`),
    `คะแนนเก็บ (${scheme.uniMax.coursework})`, `สอบกลางภาค (${scheme.uniMax.midterm})`, `สอบปลายภาค (${scheme.uniMax.final})`,
    'รวม (100)', 'สถานะ', 'ยังไม่บันทึก'];
  const num = n => (n == null ? '' : Math.round((n + Number.EPSILON) * 100) / 100);
  const rows = view.rows.map(r => {
    const rec = r.rec, c = r.calc;
    const val = d => (d.type === 'completion'
      ? (rec[d.key] === 'done' ? 'ทำแล้ว' : rec[d.key] === 'not_done' ? 'ไม่ได้ทำ' : '')
      : (isBlank(rec[d.key]) ? '' : rec[d.key]));
    return [
      r.student.no, r.student.id, r.student.name, num(c.attendance),
      ...defs.map(val),
      ...c.parts.map(p => num(p.weighted)),
      c.uni.coursework, c.uni.midterm, c.uni.final, num(c.total),
      c.complete ? 'ครบ' : 'ชั่วคราว',
      c.missing.map(k => labels[k] || k).join(', ')
    ];
  });
  return [header, ...rows];
}

function gradesXlsx(view, cfg) {
  const ws = XLSX.utils.aoa_to_sheet(exportRows(view, cfg));
  ws['!cols'] = [{ wch: 6 }, { wch: 14 }, { wch: 28 }];
  ws['!freeze'] = { xSplit: 3, ySplit: 1 };
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, view.section.slice(0, 31));
  return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
}

function gradesCsv(view, cfg) {
  const cell = v => { const s = String(v == null ? '' : v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  return '﻿' + exportRows(view, cfg).map(r => r.map(cell).join(',')).join('\r\n');
}

module.exports = { renderGradesPage, gradesXlsx, gradesCsv, rowPayload };

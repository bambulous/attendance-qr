// Grade management: scoring schemes per course, calculation, validation and storage in the Grades tab.
//
// Each section uses one scheme, chosen from the section name:
//   geneng        Gen Eng sections         (attendance, quiz x4, conversation x6, midterm, final, Speexx, pre/post-test)
//   conversation  Sec 1 สนทนาภาษาอังกฤษ...  (attendance, WE01-WE10, speaking midterm, midterm project, final)

const { str } = require('./dashboard');

// Column order in the Grades tab. New columns are only ever added at the end.
const GRADE_COLUMNS = [
  'Term', 'Section', 'StudentID', 'attendance_override',
  'quiz_1', 'quiz_2', 'quiz_3', 'quiz_4',
  'conversation_1', 'conversation_2', 'conversation_3', 'conversation_4', 'conversation_5', 'conversation_6',
  'midterm_score', 'final_score', 'speexx_score', 'pretest', 'posttest', 'UpdatedAt',
  'midterm_project', 'we_1', 'we_2', 'we_3', 'we_4', 'we_5', 'we_6', 'we_7', 'we_8', 'we_9', 'we_10'
];

function colLetter(i) {
  let s = '';
  for (let n = i + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  return s;
}
const LAST_COL = colLetter(GRADE_COLUMNS.length - 1);

const QUIZ = ['quiz_1', 'quiz_2', 'quiz_3', 'quiz_4'];
const CONV = ['conversation_1', 'conversation_2', 'conversation_3', 'conversation_4', 'conversation_5', 'conversation_6'];
const WE = ['we_1', 'we_2', 'we_3', 'we_4', 'we_5', 'we_6', 'we_7', 'we_8', 'we_9', 'we_10'];
const COMPLETION = ['pretest', 'posttest'];

// ---------------- Helpers ----------------

const f2 = n => (n == null ? '' : (Math.round((n + Number.EPSILON) * 100) / 100).toFixed(2));
const round2 = n => Math.round((n + Number.EPSILON) * 100) / 100;

function isBlank(v) {
  return v === '' || v == null;
}

function sumRecorded(rec, keys) {
  return keys.reduce((a, k) => a + (isBlank(rec[k]) ? 0 : Number(rec[k])), 0);
}

function positiveNumber(v, fallback) {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

function rawText(rec, k, max) {
  return isBlank(rec[k]) ? 'ยังไม่บันทึก' : `${rec[k]} / ${max}`;
}

function listText(rec, keys) {
  return keys.map(k => (isBlank(rec[k]) ? '–' : rec[k])).join(', ');
}

function completionText(v) {
  return v === 'done' ? 'ทำแล้ว' : v === 'not_done' ? 'ไม่ได้ทำ' : 'ยังไม่บันทึก';
}

// Attendance score out of 10 from check-ins: 10 x (held - total absences) / held, two lates = one absence.
function attendanceOf(rec, attendanceReport) {
  const held = attendanceReport ? attendanceReport.held : 0;
  const autoAttendance = held > 0 ? Math.max(0, 10 * (held - attendanceReport.totalAbsent) / held) : null;
  const override = isBlank(rec.attendance_override) ? null : Number(rec.attendance_override);
  return { autoAttendance, override, attendance: override != null ? override : autoAttendance };
}

function attendanceText(a) {
  if (a.attendance == null) return 'ยังไม่มีคาบเรียน';
  return a.override != null ? `${f2(a.attendance)} (แก้โดยอาจารย์ · อัตโนมัติ ${f2(a.autoAttendance)})` : `${f2(a.attendance)} (อัตโนมัติ)`;
}

function finish(a, parts, grid, uni, missing) {
  const total = parts.reduce((s, p) => s + p.weighted, 0);
  uni.total = round2(uni.coursework + uni.midterm + uni.final);
  return {
    attendance: a.attendance, autoAttendance: a.autoAttendance, override: a.override,
    parts, grid, total, uni, missing, complete: missing.length === 0
  };
}

// ---------------- Schemes ----------------

const GENENG = {
  key: 'geneng',
  title: 'Gen Eng',
  match: s => /gen\s*eng/i.test(s),
  uniMax: { coursework: 60, midterm: 20, final: 20 },
  gridParts: [{ key: 'quiz', label: 'Quiz', max: 15 }, { key: 'conversation', label: 'Conv.', max: 15 }],
  maxNote: cfg => `กลางภาค ${cfg.midtermMax}, ปลายภาค ${cfg.finalMax}, Speexx ${cfg.speexxMax}`,
  fields: cfg => [
    { key: 'attendance_override', label: 'เข้าเรียน', short: 'เข้าเรียน', max: 10, type: 'number' },
    ...QUIZ.map((k, i) => ({ key: k, label: `Quiz ${i + 1}`, short: `Q${i + 1}`, max: 15, type: 'number' })),
    ...CONV.map((k, i) => ({ key: k, label: `Conversation ${i + 1}`, short: `C${i + 1}`, max: 5, type: 'number' })),
    { key: 'midterm_score', label: 'สอบกลางภาค', short: 'กลางภาค', max: cfg.midtermMax, type: 'number' },
    { key: 'final_score', label: 'สอบปลายภาค', short: 'ปลายภาค', max: cfg.finalMax, type: 'number' },
    { key: 'speexx_score', label: 'Speexx', short: 'Speexx', max: cfg.speexxMax, type: 'number' },
    { key: 'pretest', label: 'Pre-test', short: 'Pre', type: 'completion' },
    { key: 'posttest', label: 'Post-test', short: 'Post', type: 'completion' }
  ],
  itemKeys: ['attendance', ...QUIZ, ...CONV, 'midterm_score', 'final_score', 'speexx_score', ...COMPLETION],
  compute(rec, attendanceReport, cfg) {
    const a = attendanceOf(rec, attendanceReport);
    const w = {
      attendance: a.attendance == null ? 0 : a.attendance,
      quiz: sumRecorded(rec, QUIZ) / 60 * 15,
      conversation: sumRecorded(rec, CONV) / 30 * 15,
      midterm: isBlank(rec.midterm_score) ? 0 : Number(rec.midterm_score) / cfg.midtermMax * 20,
      final: isBlank(rec.final_score) ? 0 : Number(rec.final_score) / cfg.finalMax * 20,
      speexx: isBlank(rec.speexx_score) ? 0 : Number(rec.speexx_score) / cfg.speexxMax * 10,
      pretest: rec.pretest === 'done' ? 5 : 0,
      posttest: rec.posttest === 'done' ? 5 : 0
    };
    const parts = [
      { key: 'attendance', label: 'เข้าเรียน', weighted: w.attendance, max: 10, raw: attendanceText(a) },
      { key: 'quiz', label: 'Quiz 1-4', weighted: w.quiz, max: 15, raw: `${listText(rec, QUIZ)} (เต็ม 15)` },
      { key: 'conversation', label: 'Conversation 1-6', weighted: w.conversation, max: 15, raw: `${listText(rec, CONV)} (เต็ม 5)` },
      { key: 'midterm', label: 'สอบกลางภาค', weighted: w.midterm, max: 20, raw: rawText(rec, 'midterm_score', cfg.midtermMax) },
      { key: 'final', label: 'สอบปลายภาค', weighted: w.final, max: 20, raw: rawText(rec, 'final_score', cfg.finalMax) },
      { key: 'speexx', label: 'Speexx', weighted: w.speexx, max: 10, raw: rawText(rec, 'speexx_score', cfg.speexxMax) },
      { key: 'pretest', label: 'Pre-test', weighted: w.pretest, max: 5, raw: completionText(rec.pretest) },
      { key: 'posttest', label: 'Post-test', weighted: w.posttest, max: 5, raw: completionText(rec.posttest) }
    ];
    const coursework = w.attendance + w.quiz + w.conversation + w.speexx + w.pretest + w.posttest;
    const missing = [];
    if (a.attendance == null) missing.push('attendance');
    this.itemKeys.slice(1).forEach(k => { if (isBlank(rec[k])) missing.push(k); });
    return finish(a, parts, { quiz: w.quiz, conversation: w.conversation },
      { coursework: round2(coursework), midterm: round2(w.midterm), final: round2(w.final) }, missing);
  },
  visibleItems: cfg => [
    { key: 'attendance', label: 'คะแนนเข้าเรียน (10)' },
    ...QUIZ.map((k, i) => ({ key: k, label: `Quiz ${i + 1} (15)` })),
    ...CONV.map((k, i) => ({ key: k, label: `Conversation ${i + 1} (5)` })),
    { key: 'midterm_score', label: `สอบกลางภาค (${cfg.midtermMax})` },
    { key: 'final_score', label: `สอบปลายภาค (${cfg.finalMax})` },
    { key: 'speexx_score', label: `Speexx (${cfg.speexxMax})` },
    { key: 'pretest', label: 'Pre-test' },
    { key: 'posttest', label: 'Post-test' },
    { key: 'total', label: 'คะแนนรวม (100)' }
  ]
};

const CONVERSATION = {
  key: 'conversation',
  title: 'สนทนาภาษาอังกฤษในงานบริการ',
  match: s => /สนทนา|conversation/i.test(s),
  uniMax: { coursework: 70, midterm: 10, final: 20 },
  gridParts: [{ key: 'we', label: 'WE รวม', max: 40 }],
  maxNote: cfg => `สอบกลางภาค (พูดเดี่ยว) ${cfg.convMidtermMax}, Midterm Project ${cfg.convProjectMax}, Final ${cfg.convFinalMax}`,
  fields: cfg => [
    { key: 'attendance_override', label: 'เข้าเรียน', short: 'เข้าเรียน', max: 10, type: 'number' },
    ...WE.map((k, i) => ({ key: k, label: `WE${String(i + 1).padStart(2, '0')}`, short: `WE${String(i + 1).padStart(2, '0')}`, max: 4, type: 'number' })),
    { key: 'midterm_score', label: 'สอบกลางภาค (พูดเดี่ยว)', short: 'กลางภาค', max: cfg.convMidtermMax, type: 'number' },
    { key: 'midterm_project', label: 'Midterm Project', short: 'Project', max: cfg.convProjectMax, type: 'number' },
    { key: 'final_score', label: 'Final Exam', short: 'Final', max: cfg.convFinalMax, type: 'number' }
  ],
  itemKeys: ['attendance', ...WE, 'midterm_score', 'midterm_project', 'final_score'],
  compute(rec, attendanceReport, cfg) {
    const a = attendanceOf(rec, attendanceReport);
    const w = {
      attendance: a.attendance == null ? 0 : a.attendance,
      we: sumRecorded(rec, WE) / 40 * 40,
      midterm: isBlank(rec.midterm_score) ? 0 : Number(rec.midterm_score) / cfg.convMidtermMax * 10,
      project: isBlank(rec.midterm_project) ? 0 : Number(rec.midterm_project) / cfg.convProjectMax * 20,
      final: isBlank(rec.final_score) ? 0 : Number(rec.final_score) / cfg.convFinalMax * 20
    };
    const parts = [
      { key: 'attendance', label: 'เข้าเรียน', weighted: w.attendance, max: 10, raw: attendanceText(a) },
      { key: 'we', label: 'Weekly Exit Exam (WE01-WE10)', weighted: w.we, max: 40, raw: `${listText(rec, WE)} (เต็มช่องละ 4)` },
      { key: 'midterm', label: 'สอบกลางภาค (พูดเดี่ยว)', weighted: w.midterm, max: 10, raw: rawText(rec, 'midterm_score', cfg.convMidtermMax) },
      { key: 'project', label: 'Midterm Project', weighted: w.project, max: 20, raw: rawText(rec, 'midterm_project', cfg.convProjectMax) },
      { key: 'final', label: 'Final Exam', weighted: w.final, max: 20, raw: rawText(rec, 'final_score', cfg.convFinalMax) }
    ];
    const coursework = w.attendance + w.we + w.project;
    const missing = [];
    if (a.attendance == null) missing.push('attendance');
    this.itemKeys.slice(1).forEach(k => { if (isBlank(rec[k])) missing.push(k); });
    return finish(a, parts, { we: w.we },
      { coursework: round2(coursework), midterm: round2(w.midterm), final: round2(w.final) }, missing);
  },
  visibleItems: cfg => [
    { key: 'attendance', label: 'คะแนนเข้าเรียน (10)' },
    ...WE.map((k, i) => ({ key: k, label: `WE${String(i + 1).padStart(2, '0')} (4)` })),
    { key: 'midterm_score', label: `สอบกลางภาค พูดเดี่ยว (${cfg.convMidtermMax})` },
    { key: 'midterm_project', label: `Midterm Project (${cfg.convProjectMax})` },
    { key: 'final_score', label: `Final Exam (${cfg.convFinalMax})` },
    { key: 'total', label: 'คะแนนรวม (100)' }
  ]
};

const SCHEMES = [GENENG, CONVERSATION];

function schemeFor(section) {
  return SCHEMES.find(s => s.match(str(section))) || null;
}

// Visibility keys are shared in one Settings value. Gen Eng keys stay unprefixed (older data);
// other schemes use "<scheme>:<key>".
function visKey(scheme, key) {
  return scheme.key === 'geneng' ? key : `${scheme.key}:${key}`;
}

function gradeConfig(model) {
  const raw = model.settings.raw || {};
  return {
    term: str(raw.term) || '2/2569',
    sections: model.sections.filter(s => schemeFor(s)),
    schemeFor,
    midtermMax: positiveNumber(raw.midterm_max, 60),
    finalMax: positiveNumber(raw.final_max, 60),
    speexxMax: positiveNumber(raw.speexx_max, 10),
    convMidtermMax: positiveNumber(raw.conv_midterm_max, 10),
    convProjectMax: positiveNumber(raw.conv_project_max, 20),
    convFinalMax: positiveNumber(raw.conv_final_max, 20),
    visible: new Set(str(raw.grades_visible).split(',').map(s => s.trim()).filter(Boolean))
  };
}

function itemLabels(scheme, cfg) {
  const labels = { attendance: 'เข้าเรียน' };
  scheme.fields(cfg).forEach(d => { if (d.key !== 'attendance_override') labels[d.key] = d.label; });
  return labels;
}

// ---------------- Validation ----------------

const DONE = ['done', 'ทำ', 'ทำแล้ว', '1', 'true', 'yes', 'y', '✓', 'x'];
const NOT_DONE = ['not_done', 'ไม่ทำ', 'ไม่ได้ทำ', '0', 'false', 'no', 'n', '-'];

// Returns { value } with '' for blank, or { error }.
function validateValue(def, input) {
  const s = str(input);
  if (def.type === 'completion') {
    const k = s.toLowerCase();
    if (k === '') return { value: '' };
    if (DONE.includes(k)) return { value: 'done' };
    if (NOT_DONE.includes(k)) return { value: 'not_done' };
    return { error: `${def.label}: ใช้ได้เฉพาะ ทำแล้ว / ไม่ได้ทำ` };
  }
  if (s === '') return { value: '' };
  if (!/^\d+(\.\d+)?$/.test(s)) return { error: `${def.label}: ต้องเป็นตัวเลขไม่ติดลบ` };
  const n = Number(s);
  if (n > def.max) return { error: `${def.label}: เกินคะแนนเต็ม ${def.max}` };
  return { value: n };
}

// ---------------- Student view ----------------

function studentGradeItems(scheme, rec, calc, cfg) {
  const items = [];
  const labels = itemLabels(scheme, cfg);
  const defs = scheme.fields(cfg);
  scheme.visibleItems(cfg).forEach(item => {
    if (!cfg.visible.has(visKey(scheme, item.key))) return;
    if (item.key === 'attendance') {
      items.push({ label: 'คะแนนเข้าเรียน', value: calc.attendance == null ? '-' : `${f2(calc.attendance)} / 10` });
    } else if (item.key === 'total') {
      items.push({ label: calc.complete ? 'คะแนนรวม' : 'คะแนนรวม (ชั่วคราว)', value: `${f2(calc.total)} / 100` });
    } else {
      const def = defs.find(d => d.key === item.key);
      const v = rec[item.key];
      const value = def.type === 'completion'
        ? (v === 'done' ? 'ทำแล้ว' : v === 'not_done' ? 'ไม่ได้ทำ' : '-')
        : (isBlank(v) ? '-' : `${v} / ${def.max}`);
      items.push({ label: labels[item.key], value });
    }
  });
  return items;
}

// ---------------- Storage ----------------

function createGradeStore(getSheetsClient, spreadsheetId, dataSource) {
  let cache = null;
  let cacheAt = 0;
  let queue = Promise.resolve();
  let headerOk = false;

  async function readRows(sheets) {
    const res = await sheets.spreadsheets.values.get({
      spreadsheetId, range: `Grades!A:${LAST_COL}`, valueRenderOption: 'UNFORMATTED_VALUE'
    });
    const rows = res.data.values || [];
    // Older sheets have a header that ends at UpdatedAt; extend it once.
    if (!headerOk) {
      const head = rows[0] || [];
      if (head.length < GRADE_COLUMNS.length || GRADE_COLUMNS.some((c, i) => str(head[i]) !== c)) {
        await sheets.spreadsheets.values.update({
          spreadsheetId, range: `Grades!A1:${LAST_COL}1`, valueInputOption: 'RAW', requestBody: { values: [GRADE_COLUMNS] }
        });
      }
      headerOk = true;
    }
    return rows;
  }

  function toRecords(rows) {
    const map = {};
    rows.slice(1).forEach((r, i) => {
      const rec = { _row: i + 2 };
      GRADE_COLUMNS.forEach((c, j) => { rec[c] = r[j] == null ? '' : r[j]; });
      rec.StudentID = str(rec.StudentID);
      if (!rec.StudentID) return;
      map[`${str(rec.Term)}|${str(rec.Section)}|${rec.StudentID}`] = rec;
    });
    return map;
  }

  async function load(force) {
    if (!force && cache && Date.now() - cacheAt < 60 * 1000) return cache;
    await dataSource.ensure();
    const sheets = await getSheetsClient();
    cache = toRecords(await readRows(sheets));
    cacheAt = Date.now();
    return cache;
  }

  function get(records, term, section, id) {
    return records[`${term}|${section}|${id}`] || { Term: term, Section: section, StudentID: id };
  }

  // changes: [{ studentId, field, value }] already validated. Saves are serialised so
  // two requests cannot create duplicate rows for the same student.
  function save(term, section, changes, editor) {
    const run = queue.then(async () => {
      await dataSource.ensure();
      const sheets = await getSheetsClient();
      const records = toRecords(await readRows(sheets));
      const now = new Date().toISOString();
      const updates = [];
      const appends = [];
      const history = [];
      const touched = {};

      changes.forEach(ch => {
        const key = `${term}|${section}|${ch.studentId}`;
        const rec = touched[key] || records[key] || { Term: term, Section: section, StudentID: ch.studentId };
        const old = rec[ch.field] == null ? '' : rec[ch.field];
        if (String(old) === String(ch.value)) return;
        rec[ch.field] = ch.value;
        rec.UpdatedAt = now;
        touched[key] = rec;
        history.push([now, editor, term, section, ch.studentId, ch.field, String(old), String(ch.value)]);
      });

      Object.values(touched).forEach(rec => {
        const row = GRADE_COLUMNS.map(c => (rec[c] == null ? '' : rec[c]));
        if (rec._row) updates.push({ range: `Grades!A${rec._row}:${LAST_COL}${rec._row}`, values: [row] });
        else appends.push(row);
      });

      if (updates.length) {
        await sheets.spreadsheets.values.batchUpdate({
          spreadsheetId, requestBody: { valueInputOption: 'RAW', data: updates }
        });
      }
      if (appends.length) {
        await sheets.spreadsheets.values.append({
          spreadsheetId, range: `Grades!A:${LAST_COL}`, valueInputOption: 'RAW', insertDataOption: 'INSERT_ROWS',
          requestBody: { values: appends }
        });
      }
      if (history.length) {
        await sheets.spreadsheets.values.append({
          spreadsheetId, range: 'GradeHistory!A:H', valueInputOption: 'RAW', insertDataOption: 'INSERT_ROWS',
          requestBody: { values: history }
        });
      }
      cache = null;
      return { changed: history.length };
    });
    queue = run.catch(() => {});
    return run;
  }

  return { load, get, save };
}

// ---------------- Section view ----------------

function computeFor(model, cfg, section, st, rec) {
  return schemeFor(section).compute(rec, model.studentReport(st), cfg);
}

function sectionGrades(model, records, store, cfg, section) {
  const scheme = schemeFor(section);
  const students = model.students.filter(s => s.section === section).sort((a, b) => a.id.localeCompare(b.id));
  const rows = students.map(st => {
    const rec = store.get(records, cfg.term, section, st.id);
    return { student: st, rec, calc: scheme.compute(rec, model.studentReport(st), cfg) };
  });
  const totals = rows.map(r => r.calc.total);
  const completeRows = rows.filter(r => r.calc.complete);
  const itemCompletion = {};
  scheme.itemKeys.forEach(k => { itemCompletion[k] = rows.filter(r => !r.calc.missing.includes(k)).length; });
  const avg = arr => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : null);
  return {
    section, scheme, rows,
    summary: {
      enrolled: rows.length,
      complete: completeRows.length,
      missing: rows.length - completeRows.length,
      average: avg(totals),
      highest: totals.length ? Math.max(...totals) : null,
      lowest: totals.length ? Math.min(...totals) : null,
      completeAverage: avg(completeRows.map(r => r.calc.total))
    },
    itemCompletion
  };
}

module.exports = {
  GRADE_COLUMNS, SCHEMES, schemeFor, visKey, gradeConfig, itemLabels, validateValue, isBlank, f2,
  createGradeStore, sectionGrades, computeFor, studentGradeItems
};

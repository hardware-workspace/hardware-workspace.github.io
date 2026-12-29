// Zero-dependency OOXML (.xlsx) workbook generator for Hardware Workspace.
// Produces a standards-compliant ZIP archive with styled Tasks + Summary sheets,
// frozen header, AutoFilter, column widths, status/overdue styling, and live Excel formulas.

export const EXCEL_TASK_COLUMNS = [
  { key: 'taskNumber', header: 'Task #', width: 9, align: 'center' },
  { key: 'project', header: 'Project', width: 22, align: 'left' },
  { key: 'product', header: 'Product', width: 22, align: 'left' },
  { key: 'title', header: 'Task Title', width: 32, align: 'left', wrap: true },
  { key: 'details', header: 'Details', width: 36, align: 'left', wrap: true },
  { key: 'assignee', header: 'Assignee', width: 20, align: 'left' },
  { key: 'priority', header: 'Priority', width: 9, align: 'center' },
  { key: 'criticality', header: 'Criticality', width: 12, align: 'center' },
  { key: 'weight', header: 'Weight', width: 9, align: 'center', isNumber: true, numFmt: '0' },
  { key: 'status', header: 'Status', width: 14, align: 'center' },
  { key: 'startDate', header: 'Start Date', width: 13, align: 'center' },
  { key: 'dueDate', header: 'Due Date', width: 13, align: 'center' },
  { key: 'completedDate', header: 'Completed Date', width: 15, align: 'center' },
  { key: 'plannedDays', header: 'Planned Days', width: 13, align: 'right', isNumber: true, numFmt: '0.##', sum: true },
  { key: 'actualDays', header: 'Actual Days', width: 13, align: 'right', isNumber: true, numFmt: '0.##', sum: true },
  { key: 'blockedDays', header: 'Blocked Days', width: 13, align: 'right', isNumber: true, numFmt: '0.##', sum: true },
  { key: 'overdue', header: 'Overdue', width: 10, align: 'center' },
  { key: 'dependsOn', header: 'Depends On', width: 28, align: 'left', wrap: true },
  { key: 'blockedReason', header: 'Blocked Reason', width: 26, align: 'left', wrap: true },
  { key: 'fullId', header: 'Full Task ID', width: 24, align: 'left' },
];

// Style indices matching BUILD_STYLES_XML below
const STYLES = {
  headerLeft: 1,
  headerCenter: 2,
  headerRight: 3,
  dataLeft: 4,
  dataLeftWrap: 5,
  dataCenter: 6,
  dataRightNum: 7,
  dataCenterInt: 8,
  zebraLeft: 9,
  zebraLeftWrap: 10,
  zebraCenter: 11,
  zebraRightNum: 12,
  zebraCenterInt: 13,
  statusBacklog: 14,
  statusInProgress: 15,
  statusBlocked: 16,
  statusDone: 17,
  overdueYes: 18,
  critCritical: 19,
  critHigh: 20,
  critMedium: 21,
  critLow: 22,
  totalLeft: 23,
  totalCenterInt: 24,
  totalRightNum: 25,
  titleBanner: 26,
  sectionHeader: 27,
  metaLabel: 28,
  metaValue: 29,
  summaryInt: 30,
  summaryIntZebra: 31,
  summaryNum: 32,
  summaryNumZebra: 33,
  overdueLabel: 34,
};

const STATUS_STYLE_MAP = {
  backlog: STYLES.statusBacklog,
  in_progress: STYLES.statusInProgress,
  blocked: STYLES.statusBlocked,
  done: STYLES.statusDone,
};

const CRIT_STYLE_MAP = {
  critical: STYLES.critCritical,
  high: STYLES.critHigh,
  medium: STYLES.critMedium,
  low: STYLES.critLow,
};

function buildStylesXml() {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <numFmts count="1">
    <numFmt numFmtId="164" formatCode="0.##"/>
  </numFmts>
  <fonts count="11">
    <font><sz val="10"/><color rgb="FF0F172A"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
    <font><b/><sz val="14"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
    <font><b/><sz val="10"/><color rgb="FF334155"/><name val="Calibri"/></font>
    <font><b/><sz val="10"/><color rgb="FF0369A1"/><name val="Calibri"/></font>
    <font><b/><sz val="10"/><color rgb="FF92400E"/><name val="Calibri"/></font>
    <font><b/><sz val="10"/><color rgb="FF065F46"/><name val="Calibri"/></font>
    <font><b/><sz val="10"/><color rgb="FFDC2626"/><name val="Calibri"/></font>
    <font><b/><sz val="10"/><color rgb="FFEA580C"/><name val="Calibri"/></font>
    <font><b/><sz val="10"/><color rgb="FF1E1B4B"/><name val="Calibri"/></font>
    <font><sz val="10"/><color rgb="FF475569"/><name val="Calibri"/></font>
  </fonts>
  <fills count="10">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF312E81"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFF8FAFC"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFF1F5F9"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFE0F2FE"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFFEF3C7"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFD1FAE5"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFFEE2E2"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFEEF2FF"/></patternFill></fill>
  </fills>
  <borders count="3">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border>
      <left style="thin"><color rgb="FFE2E8F0"/></left>
      <right style="thin"><color rgb="FFE2E8F0"/></right>
      <top style="thin"><color rgb="FFCBD5E1"/></top>
      <bottom style="thin"><color rgb="FFCBD5E1"/></bottom>
      <diagonal/>
    </border>
    <border>
      <left style="thin"><color rgb="FFE2E8F0"/></left>
      <right style="thin"><color rgb="FFE2E8F0"/></right>
      <top style="medium"><color rgb="FF4338CA"/></top>
      <bottom style="double"><color rgb="FF4338CA"/></bottom>
      <diagonal/>
    </border>
  </borders>
  <cellStyleXfs count="1">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>
  </cellStyleXfs>
  <cellXfs count="35">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>
    <xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
    <xf numFmtId="1" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="0" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>
    <xf numFmtId="0" fontId="0" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="0" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="164" fontId="0" fillId="3" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
    <xf numFmtId="1" fontId="0" fillId="3" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="3" fillId="4" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="4" fillId="5" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="5" fillId="6" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="6" fillId="7" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="7" fillId="8" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="7" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="8" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="5" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="10" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="9" fillId="9" borderId="2" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>
    <xf numFmtId="1" fontId="9" fillId="9" borderId="2" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="164" fontId="9" fillId="9" borderId="2" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
    <xf numFmtId="0" fontId="2" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment horizontal="left" vertical="center" indent="1"/></xf>
    <xf numFmtId="0" fontId="9" fillId="9" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>
    <xf numFmtId="0" fontId="3" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>
    <xf numFmtId="1" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="1" fontId="0" fillId="3" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="164" fontId="0" fillId="3" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="7" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>
  </cellXfs>
  <cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;
}

function escapeXml(value) {
  return String(value ?? '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function toColumnLetter(indexZeroBased) {
  let num = indexZeroBased + 1;
  let letters = '';
  while (num > 0) {
    const rem = (num - 1) % 26;
    letters = String.fromCharCode(65 + rem) + letters;
    num = Math.floor((num - 1) / 26);
  }
  return letters;
}

function cellRef(colZeroBased, rowOneBased) {
  return `${toColumnLetter(colZeroBased)}${rowOneBased}`;
}

function makeStrCell(ref, value, styleId) {
  const s = styleId ? ` s="${styleId}"` : '';
  const text = escapeXml(value);
  const preserve = /^\s|\s$|\n/.test(String(value ?? '')) ? ' xml:space="preserve"' : '';
  return `<c r="${ref}" t="inlineStr"${s}><is><t${preserve}>${text}</t></is></c>`;
}

function makeNumCell(ref, value, styleId) {
  const s = styleId ? ` s="${styleId}"` : '';
  const num = Number.isFinite(Number(value)) ? Number(value) : 0;
  return `<c r="${ref}"${s}><v>${num}</v></c>`;
}

function makeFormulaCell(ref, formula, styleId) {
  const s = styleId ? ` s="${styleId}"` : '';
  return `<c r="${ref}"${s}><f>${escapeXml(formula)}</f></c>`;
}

function toDateOnly(value) {
  if (!value) return '';
  const text = String(value);
  return /^\d{4}-\d{2}-\d{2}/.test(text) ? text.slice(0, 10) : text;
}

function toSafeNumber(value, fallback = 0) {
  const num = Number(value);
  return Number.isFinite(num) ? num : fallback;
}

export function sanitizeExcelFilenamePart(text) {
  const cleaned = String(text || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned.slice(0, 48) || 'all';
}

export function buildExcelExportFilename({ scopeLabel, todayIso }) {
  const datePart = toDateOnly(todayIso) || new Date().toISOString().slice(0, 10);
  const scopePart = sanitizeExcelFilenamePart(scopeLabel || 'all');
  return `hardware_tasks_${scopePart}_${datePart}.xlsx`;
}

export function filterTasksForExcelExport(
  tasks = [],
  {
    projectMap = {},
    productLineMap = {},
    projectIds = [],
    productIds = [],
    assigneeIds = [],
    statuses = [],
    priorities = [],
    criticalities = [],
    overdueOnly = false,
    dateFrom = '',
    dateTo = '',
    isTaskOverdue = () => false,
    includeDone = true,
  } = {}
) {
  const projectSet = new Set(projectIds);
  const productSet = new Set(productIds);
  const assigneeSet = new Set(assigneeIds);
  const statusSet = new Set(statuses);
  const prioritySet = new Set(priorities.map(Number));
  const criticalitySet = new Set(criticalities);
  const fromIso = toDateOnly(dateFrom);
  const toIso = toDateOnly(dateTo);

  return tasks.filter((task) => {
    const prod = projectMap[task.project_id];
    if (!prod || prod.archived) return false;
    if (productLineMap[prod.product_line_id]?.archived) return false;
    if (!includeDone && task.status === 'done') return false;
    if (statusSet.size > 0 && !statusSet.has(task.status || 'backlog')) return false;
    if (prioritySet.size > 0 && !prioritySet.has(Number(task.priority))) return false;
    if (criticalitySet.size > 0 && !criticalitySet.has(task.criticality || 'medium')) return false;
    if (overdueOnly && !isTaskOverdue(task)) return false;
    if (fromIso || toIso) {
      const start = toDateOnly(task.start_date);
      const end = toDateOnly(task.due_date) || start;
      if (!start && !end) return false;
      if (fromIso && (end || start) < fromIso) return false;
      if (toIso && (start || end) > toIso) return false;
    }
    if (projectSet.size > 0 && !projectSet.has(prod.product_line_id)) return false;
    if (productSet.size > 0 && !productSet.has(prod.id)) return false;
    if (assigneeSet.size > 0) {
      const key = task.assignee_id || 'unassigned';
      if (!assigneeSet.has(key)) return false;
    }
    return true;
  });
}

export function buildExcelExportData({
  tasks = [],
  productLineMap = {},
  projectMap = {},
  userMap = {},
  taskMap = {},
  getPrerequisiteIds = (task) => task?.depends_on_ids || (task?.depends_on_id ? [task.depends_on_id] : []),
  isTaskOverdue = () => false,
  itemNumber = (id) => String(id || '').slice(-4),
  statusMeta = {},
  criticalityMeta = {},
}) {
  const statusCounts = { backlog: 0, in_progress: 0, blocked: 0, done: 0 };
  let overdueCount = 0;

  const byAssignee = new Map();
  const byProjectProduct = new Map();

  const rows = tasks.map((task) => {
    const proj = projectMap[task.project_id] || null;
    const pl = proj ? productLineMap[proj.product_line_id] || null : null;
    const projectName = pl?.name || '';
    const productName = proj?.name || '';
    const assignee = task.assignee_id ? userMap[task.assignee_id]?.name || 'Unknown' : 'Unassigned';
    const statusKey = task.status || 'backlog';
    const statusLabel = statusMeta[statusKey]?.label || statusKey;
    const criticalityKey = task.criticality || 'medium';
    const criticalityLabel = criticalityMeta[criticalityKey]?.label || criticalityKey;
    const overdue = Boolean(isTaskOverdue(task));
    const plannedDays = toSafeNumber(task.planned_days, 0);
    const actualDays = toSafeNumber(task.actual_days, 0);
    const blockedDays = toSafeNumber(task.blocked_days, 0);
    const weight = task.weight == null ? 5 : toSafeNumber(task.weight, 5);
    const dependsOn = getPrerequisiteIds(task)
      .map((id) => {
        const prereq = taskMap[id];
        return prereq ? `${prereq.title} (#${itemNumber(prereq.id)})` : String(id);
      })
      .join(' | ');

    if (statusKey in statusCounts) statusCounts[statusKey] += 1;
    if (overdue) overdueCount += 1;

    const aEntry = byAssignee.get(assignee) || {
      name: assignee,
      total: 0,
      open: 0,
      done: 0,
      blocked: 0,
      overdue: 0,
      plannedDays: 0,
      actualDays: 0,
    };
    aEntry.total += 1;
    if (statusKey === 'done') aEntry.done += 1;
    else aEntry.open += 1;
    if (statusKey === 'blocked') aEntry.blocked += 1;
    if (overdue) aEntry.overdue += 1;
    aEntry.plannedDays += plannedDays;
    aEntry.actualDays += actualDays;
    byAssignee.set(assignee, aEntry);

    const ppKey = `${projectName}|||${productName}`;
    const ppEntry = byProjectProduct.get(ppKey) || {
      project: projectName || '—',
      product: productName || '—',
      total: 0,
      open: 0,
      done: 0,
      plannedDays: 0,
      actualDays: 0,
    };
    ppEntry.total += 1;
    if (statusKey === 'done') ppEntry.done += 1;
    else ppEntry.open += 1;
    ppEntry.plannedDays += plannedDays;
    ppEntry.actualDays += actualDays;
    byProjectProduct.set(ppKey, ppEntry);

    return {
      _statusKey: statusKey,
      _criticalityKey: criticalityKey,
      _overdue: overdue,
      taskNumber: String(itemNumber(task.id)),
      project: projectName,
      product: productName,
      title: task.title || '',
      details: task.details || '',
      assignee,
      priority: task.priority ? `P${task.priority}` : '',
      criticality: criticalityLabel,
      weight,
      status: statusLabel,
      startDate: toDateOnly(task.start_date),
      dueDate: toDateOnly(task.due_date),
      completedDate: toDateOnly(task.completed_at),
      plannedDays,
      actualDays,
      blockedDays,
      overdue: overdue ? 'YES' : 'NO',
      dependsOn,
      blockedReason: task.blocked_reason || '',
      fullId: String(task.id || ''),
    };
  });

  rows.sort((a, b) =>
    a.project.localeCompare(b.project)
    || a.product.localeCompare(b.product)
    || (a.startDate || '9999-99-99').localeCompare(b.startDate || '9999-99-99')
    || a.title.localeCompare(b.title)
  );

  const assigneeSummary = [...byAssignee.values()].sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));
  const projectSummary = [...byProjectProduct.values()].sort(
    (a, b) => a.project.localeCompare(b.project) || a.product.localeCompare(b.product)
  );

  return { rows, statusCounts, overdueCount, assigneeSummary, projectSummary };
}

function autoFitWidth(columnDef, rows, minWidth = 8, maxWidth = 48) {
  let maxLen = columnDef.header.length + 2;
  for (const row of rows) {
    const raw = row[columnDef.key];
    if (raw == null) continue;
    const longestLine = String(raw)
      .split(/\r?\n/)
      .reduce((max, line) => Math.max(max, line.length), 0);
    if (longestLine > maxLen) maxLen = longestLine;
  }
  return Math.max(minWidth, Math.min(maxWidth, Math.max(columnDef.width || 12, maxLen + 2)));
}

function buildTasksSheetXml(rows) {
  const colsXml = EXCEL_TASK_COLUMNS.map(
    (col, idx) => `<col min="${idx + 1}" max="${idx + 1}" width="${autoFitWidth(col, rows)}" customWidth="1"/>`
  ).join('');

  const sheetRows = [];
  const headerCells = EXCEL_TASK_COLUMNS.map((col, idx) => {
    const style = col.align === 'center' ? STYLES.headerCenter : col.align === 'right' ? STYLES.headerRight : STYLES.headerLeft;
    return makeStrCell(cellRef(idx, 1), col.header, style);
  }).join('');
  sheetRows.push(`<row r="1" ht="26" customHeight="1">${headerCells}</row>`);

  rows.forEach((rowData, rowIdx) => {
    const excelRowNum = rowIdx + 2;
    const isEven = rowIdx % 2 === 1;
    const cells = EXCEL_TASK_COLUMNS.map((col, colIdx) => {
      const ref = cellRef(colIdx, excelRowNum);
      if (col.key === 'status') {
        return makeStrCell(ref, rowData.status, STATUS_STYLE_MAP[rowData._statusKey] || STYLES.dataCenter);
      }
      if (col.key === 'criticality') {
        return makeStrCell(ref, rowData.criticality, CRIT_STYLE_MAP[rowData._criticalityKey] || STYLES.dataCenter);
      }
      if (col.key === 'overdue') {
        return makeStrCell(ref, rowData.overdue, rowData._overdue ? STYLES.overdueYes : isEven ? STYLES.zebraCenter : STYLES.dataCenter);
      }
      if (col.isNumber) {
        const style = col.align === 'right'
          ? (isEven ? STYLES.zebraRightNum : STYLES.dataRightNum)
          : (isEven ? STYLES.zebraCenterInt : STYLES.dataCenterInt);
        return makeNumCell(ref, rowData[col.key], style);
      }
      const style = col.align === 'center'
        ? (isEven ? STYLES.zebraCenter : STYLES.dataCenter)
        : col.wrap
          ? (isEven ? STYLES.zebraLeftWrap : STYLES.dataLeftWrap)
          : (isEven ? STYLES.zebraLeft : STYLES.dataLeft);
      return makeStrCell(ref, rowData[col.key], style);
    }).join('');
    sheetRows.push(`<row r="${excelRowNum}">${cells}</row>`);
  });

  const lastDataRow = rows.length + 1;
  const lastColLetter = toColumnLetter(EXCEL_TASK_COLUMNS.length - 1);

  if (rows.length > 0) {
    const totalRowNum = lastDataRow + 1;
    const totalCells = EXCEL_TASK_COLUMNS.map((col, colIdx) => {
      const ref = cellRef(colIdx, totalRowNum);
      const colLetter = toColumnLetter(colIdx);
      if (col.key === 'taskNumber') return makeFormulaCell(ref, `COUNTA(A2:A${lastDataRow})`, STYLES.totalCenterInt);
      if (col.key === 'title') return makeStrCell(ref, 'TOTAL', STYLES.totalLeft);
      if (col.sum) return makeFormulaCell(ref, `SUM(${colLetter}2:${colLetter}${lastDataRow})`, STYLES.totalRightNum);
      if (col.key === 'overdue') return makeFormulaCell(ref, `COUNTIF(${colLetter}2:${colLetter}${lastDataRow},"YES")`, STYLES.totalCenterInt);
      return makeStrCell(ref, '', STYLES.totalLeft);
    }).join('');
    sheetRows.push(`<row r="${totalRowNum}" ht="24" customHeight="1">${totalCells}</row>`);
  }

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetViews>
    <sheetView workbookViewId="0">
      <pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>
    </sheetView>
  </sheetViews>
  <cols>${colsXml}</cols>
  <sheetData>${sheetRows.join('')}</sheetData>
  <autoFilter ref="A1:${lastColLetter}${Math.max(1, lastDataRow)}"/>
</worksheet>`;
}

function buildSummarySheetXml({ rows, statusCounts, overdueCount, assigneeSummary, projectSummary, statusMeta, scopeLabel, filterSummary, todayIso }) {
  const widths = [28, 26, 12, 12, 12, 12, 14, 14];
  const colsXml = widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('');

  const sheetRows = [];
  const merges = [];
  let r = 1;

  const pushBanner = (text) => {
    sheetRows.push(`<row r="${r}" ht="30" customHeight="1">${makeStrCell(`A${r}`, text, STYLES.titleBanner)}</row>`);
    merges.push(`A${r}:H${r}`);
    r += 1;
  };
  const pushMeta = (label, value, isNum = false) => {
    const valCell = isNum ? makeNumCell(`B${r}`, value, STYLES.metaValue) : makeStrCell(`B${r}`, value, STYLES.metaValue);
    sheetRows.push(`<row r="${r}" ht="18" customHeight="1">${makeStrCell(`A${r}`, label, STYLES.metaLabel)}${valCell}</row>`);
    r += 1;
  };
  const pushSection = (text) => {
    r += 1;
    sheetRows.push(`<row r="${r}" ht="22" customHeight="1">${makeStrCell(`A${r}`, text, STYLES.sectionHeader)}</row>`);
    merges.push(`A${r}:H${r}`);
    r += 1;
  };
  const pushTableHeader = (headers, leftCols = 1) => {
    const cells = headers.map((h, i) =>
      makeStrCell(cellRef(i, r), h, i < leftCols ? STYLES.headerLeft : STYLES.headerCenter)
    ).join('');
    sheetRows.push(`<row r="${r}" ht="22" customHeight="1">${cells}</row>`);
    r += 1;
  };

  pushBanner('Hardware Workspace — Task Export Summary');
  pushMeta('Export Scope', scopeLabel);
  pushMeta('Filter Applied', filterSummary);
  pushMeta('Export Date (Cairo)', toDateOnly(todayIso) || new Date().toISOString().slice(0, 10));
  pushMeta('Total Tasks Exported', rows.length, true);

  const lastDataRow = rows.length + 1;
  const statusColLetter = toColumnLetter(EXCEL_TASK_COLUMNS.findIndex((c) => c.key === 'status'));
  const overdueColLetter = toColumnLetter(EXCEL_TASK_COLUMNS.findIndex((c) => c.key === 'overdue'));

  pushSection('Status Breakdown');
  pushTableHeader(['Status / Metric', 'Count'], 1);
  const statusItems = [
    ['Backlog', statusCounts.backlog, statusMeta.backlog?.label || 'Backlog'],
    ['In Progress', statusCounts.in_progress, statusMeta.in_progress?.label || 'In Progress'],
    ['Blocked', statusCounts.blocked, statusMeta.blocked?.label || 'Blocked'],
    ['Done', statusCounts.done, statusMeta.done?.label || 'Done'],
  ];
  statusItems.forEach(([label, count, match], idx) => {
    const isEven = idx % 2 === 1;
    const countCell = rows.length > 0
      ? makeFormulaCell(`B${r}`, `COUNTIF(Tasks!${statusColLetter}2:${statusColLetter}${lastDataRow},"${String(match).replace(/"/g, '""')}")`, isEven ? STYLES.summaryIntZebra : STYLES.summaryInt)
      : makeNumCell(`B${r}`, count, isEven ? STYLES.summaryIntZebra : STYLES.summaryInt);
    sheetRows.push(`<row r="${r}">${makeStrCell(`A${r}`, label, isEven ? STYLES.zebraLeft : STYLES.dataLeft)}${countCell}</row>`);
    r += 1;
  });
  const overdueCell = rows.length > 0
    ? makeFormulaCell(`B${r}`, `COUNTIF(Tasks!${overdueColLetter}2:${overdueColLetter}${lastDataRow},"YES")`, STYLES.overdueYes)
    : makeNumCell(`B${r}`, overdueCount, STYLES.overdueYes);
  sheetRows.push(`<row r="${r}">${makeStrCell(`A${r}`, 'Overdue', STYLES.overdueLabel)}${overdueCell}</row>`);
  r += 1;

  pushSection('By Assignee');
  pushTableHeader(['Assignee', 'Tasks', 'Open', 'Done', 'Blocked', 'Overdue', 'Planned Days', 'Actual Days'], 1);
  assigneeSummary.forEach((item, idx) => {
    const isEven = idx % 2 === 1;
    const intStyle = isEven ? STYLES.summaryIntZebra : STYLES.summaryInt;
    const numStyle = isEven ? STYLES.summaryNumZebra : STYLES.summaryNum;
    const cells = [
      makeStrCell(`A${r}`, item.name, isEven ? STYLES.zebraLeft : STYLES.dataLeft),
      makeNumCell(`B${r}`, item.total, intStyle),
      makeNumCell(`C${r}`, item.open, intStyle),
      makeNumCell(`D${r}`, item.done, intStyle),
      makeNumCell(`E${r}`, item.blocked, intStyle),
      makeNumCell(`F${r}`, item.overdue, intStyle),
      makeNumCell(`G${r}`, item.plannedDays, numStyle),
      makeNumCell(`H${r}`, item.actualDays, numStyle),
    ].join('');
    sheetRows.push(`<row r="${r}">${cells}</row>`);
    r += 1;
  });

  pushSection('By Project / Product');
  pushTableHeader(['Project', 'Product', 'Tasks', 'Open', 'Done', 'Planned Days', 'Actual Days'], 2);
  projectSummary.forEach((item, idx) => {
    const isEven = idx % 2 === 1;
    const intStyle = isEven ? STYLES.summaryIntZebra : STYLES.summaryInt;
    const numStyle = isEven ? STYLES.summaryNumZebra : STYLES.summaryNum;
    const cells = [
      makeStrCell(`A${r}`, item.project, isEven ? STYLES.zebraLeft : STYLES.dataLeft),
      makeStrCell(`B${r}`, item.product, isEven ? STYLES.zebraLeft : STYLES.dataLeft),
      makeNumCell(`C${r}`, item.total, intStyle),
      makeNumCell(`D${r}`, item.open, intStyle),
      makeNumCell(`E${r}`, item.done, intStyle),
      makeNumCell(`F${r}`, item.plannedDays, numStyle),
      makeNumCell(`G${r}`, item.actualDays, numStyle),
    ].join('');
    sheetRows.push(`<row r="${r}">${cells}</row>`);
    r += 1;
  });

  const mergeXml = merges.length
    ? `<mergeCells count="${merges.length}">${merges.map((ref) => `<mergeCell ref="${ref}"/>`).join('')}</mergeCells>`
    : '';

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <cols>${colsXml}</cols>
  <sheetData>${sheetRows.join('')}</sheetData>
  ${mergeXml}
</worksheet>`;
}

// -----------------------------------------------------------------------------
// Minimal STORE-mode ZIP writer (zero dependencies, works in Browser + Node)
// -----------------------------------------------------------------------------
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let c = i;
    for (let j = 0; j < 8; j += 1) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes) {
  let c = 0xFFFFFFFF;
  for (let i = 0; i < bytes.length; i += 1) c = CRC_TABLE[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}

function buildZip(entries) {
  const encoder = new TextEncoder();
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const { name, content } of entries) {
    const nameBytes = encoder.encode(name);
    const dataBytes = typeof content === 'string' ? encoder.encode(content) : content;
    const crc = crc32(dataBytes);

    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034B50, true); // Local file header signature
    lv.setUint16(4, 20, true);         // Version needed to extract
    lv.setUint16(6, 0x0800, true);     // UTF-8 filename flag
    lv.setUint16(8, 0, true);          // Compression method: STORE
    lv.setUint16(10, 0, true);         // Mod time
    lv.setUint16(12, 0x5421, true);    // Mod date
    lv.setUint32(14, crc, true);
    lv.setUint32(18, dataBytes.length, true);
    lv.setUint32(22, dataBytes.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    localHeader.set(nameBytes, 30);

    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(centralHeader.buffer);
    cv.setUint32(0, 0x02014B50, true); // Central directory header signature
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0x5421, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, dataBytes.length, true);
    cv.setUint32(24, dataBytes.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    centralHeader.set(nameBytes, 46);

    localParts.push(localHeader, dataBytes);
    centralParts.push(centralHeader);
    offset += localHeader.length + dataBytes.length;
  }

  const centralSize = centralParts.reduce((sum, part) => sum + part.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054B50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  const totalSize = offset + centralSize + eocd.length;
  const output = new Uint8Array(totalSize);
  let pos = 0;
  for (const part of [...localParts, ...centralParts, eocd]) {
    output.set(part, pos);
    pos += part.length;
  }
  return output;
}

export function buildExcelWorkbookBytes(options) {
  const {
    scopeLabel = 'All Tasks',
    filterSummary = 'All visible tasks',
    todayIso,
    statusMeta = {},
  } = options;
  const data = buildExcelExportData(options);

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
</Types>`;

  const rootRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

  const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    <sheet name="Tasks" sheetId="1" r:id="rId1"/>
    <sheet name="Summary" sheetId="2" r:id="rId2"/>
  </sheets>
</workbook>`;

  const workbookRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/>
  <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;

  const bytes = buildZip([
    { name: '[Content_Types].xml', content: contentTypesXml },
    { name: '_rels/.rels', content: rootRelsXml },
    { name: 'xl/workbook.xml', content: workbookXml },
    { name: 'xl/_rels/workbook.xml.rels', content: workbookRelsXml },
    { name: 'xl/styles.xml', content: buildStylesXml() },
    { name: 'xl/worksheets/sheet1.xml', content: buildTasksSheetXml(data.rows) },
    {
      name: 'xl/worksheets/sheet2.xml',
      content: buildSummarySheetXml({
        ...data,
        statusMeta,
        scopeLabel,
        filterSummary,
        todayIso,
      }),
    },
  ]);

  return {
    bytes,
    count: data.rows.length,
    filename: buildExcelExportFilename({ scopeLabel, todayIso }),
  };
}

export async function exportTasksToExcel(options) {
  const { bytes, count, filename } = buildExcelWorkbookBytes(options);
  const blob = new Blob([bytes], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return { filename, count };
}

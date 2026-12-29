import assert from 'node:assert/strict';
import {
  buildExcelExportData,
  buildExcelExportFilename,
  buildExcelWorkbookBytes,
  filterTasksForExcelExport,
  sanitizeExcelFilenamePart,
} from './excelExport.js';

assert.equal(sanitizeExcelFilenamePart('Hazem Ahmed'), 'hazem-ahmed');
assert.equal(sanitizeExcelFilenamePart('All Tasks / 2026'), 'all-tasks-2026');
assert.equal(sanitizeExcelFilenamePart('   '), 'all');

assert.equal(
  buildExcelExportFilename({ scopeLabel: 'Hazem Ahmed', todayIso: '2026-12-27' }),
  'hardware_tasks_hazem-ahmed_2026-12-27.xlsx'
);

const data = buildExcelExportData({
  tasks: [
    {
      id: 'task-alpha-7719',
      project_id: 'prod-1',
      title: 'SVN and EL update',
      details: 'Update schematic & layout files',
      assignee_id: 'u1',
      priority: 2,
      criticality: 'high',
      weight: 1,
      status: 'done',
      start_date: '2026-12-15',
      due_date: '2026-12-15',
      completed_at: '2026-12-18T10:30:00Z',
      planned_days: 1,
      actual_days: 4,
      blocked_days: 0,
      depends_on_ids: ['task-beta-2708'],
    },
    {
      id: 'task-beta-2708',
      project_id: 'prod-2',
      title: 'SVN and EL update',
      assignee_id: 'u1',
      priority: 3,
      criticality: 'medium',
      weight: 1,
      status: 'blocked',
      start_date: '2026-12-10',
      due_date: '2026-12-11',
      planned_days: 1,
      actual_days: 0,
      blocked_days: 2,
      blocked_reason: 'Waiting for BOM signoff',
    },
  ],
  productLineMap: {
    pl1: { id: 'pl1', name: 'Project Alpha' },
    pl2: { id: 'pl2', name: 'Project Beta' },
  },
  projectMap: {
    'prod-1': { id: 'prod-1', product_line_id: 'pl1', name: 'Board Rev A' },
    'prod-2': { id: 'prod-2', product_line_id: 'pl2', name: 'Board Rev B' },
  },
  userMap: {
    u1: { id: 'u1', name: 'Hazem Ahmed' },
  },
  taskMap: {
    'task-beta-2708': { id: 'task-beta-2708', title: 'SVN and EL update' },
  },
  itemNumber: (id) => String(id).slice(-4),
  isTaskOverdue: (task) => task.id === 'task-beta-2708',
  statusMeta: {
    done: { label: 'Done' },
    blocked: { label: 'Blocked' },
  },
  criticalityMeta: {
    high: { label: 'High' },
    medium: { label: 'Medium' },
  },
});

assert.equal(data.rows.length, 2);
assert.equal(data.rows[0].project, 'Project Alpha');
assert.equal(data.rows[0].product, 'Board Rev A');
assert.equal(data.rows[0].completedDate, '2026-12-18');
assert.equal(data.rows[0].dependsOn, 'SVN and EL update (#2708)');
assert.equal(data.rows[0].taskNumber, '7719');
assert.equal(data.rows[1].project, 'Project Beta');
assert.equal(data.rows[1].overdue, 'YES');
assert.equal(data.overdueCount, 1);
assert.equal(data.statusCounts.done, 1);
assert.equal(data.statusCounts.blocked, 1);
assert.equal(data.assigneeSummary.length, 1);
assert.equal(data.assigneeSummary[0].plannedDays, 2);
assert.equal(data.assigneeSummary[0].actualDays, 4);
assert.equal(data.projectSummary.length, 2);

const workbook = buildExcelWorkbookBytes({
  tasks: [
    {
      id: 'task-alpha-7719',
      project_id: 'prod-1',
      title: 'SVN & EL update <rev 2>',
      details: '=1+1 should stay literal text',
      assignee_id: 'u1',
      priority: 2,
      criticality: 'high',
      weight: 1,
      status: 'done',
      start_date: '2026-12-15',
      due_date: '2026-12-15',
      completed_at: '2026-12-18T10:30:00Z',
      planned_days: 1,
      actual_days: 4,
      blocked_days: 0,
    },
  ],
  productLineMap: { pl1: { id: 'pl1', name: 'Project Alpha' } },
  projectMap: { 'prod-1': { id: 'prod-1', product_line_id: 'pl1', name: 'Board Rev A' } },
  userMap: { u1: { id: 'u1', name: 'Hazem Ahmed' } },
  taskMap: {},
  itemNumber: (id) => String(id).slice(-4),
  isTaskOverdue: () => false,
  statusMeta: { done: { label: 'Done' }, backlog: { label: 'Backlog' }, in_progress: { label: 'In Progress' }, blocked: { label: 'Blocked' } },
  criticalityMeta: { high: { label: 'High' } },
  scopeLabel: 'Hazem Ahmed',
  filterSummary: 'Assignee: Hazem Ahmed',
  todayIso: '2026-12-27',
});

assert.equal(workbook.filename, 'hardware_tasks_hazem-ahmed_2026-12-27.xlsx');
assert.equal(workbook.count, 1);
assert.equal(workbook.bytes[0], 0x50); // P
assert.equal(workbook.bytes[1], 0x4b); // K
assert.equal(workbook.bytes[2], 0x03);
assert.equal(workbook.bytes[3], 0x04);
const rawText = new TextDecoder().decode(workbook.bytes);
assert.ok(rawText.includes('[Content_Types].xml'));
assert.ok(rawText.includes('xl/worksheets/sheet1.xml'));
assert.ok(rawText.includes('xl/worksheets/sheet2.xml'));
assert.ok(rawText.includes('xl/styles.xml'));
assert.ok(rawText.includes('SVN &amp; EL update &lt;rev 2&gt;'));
assert.ok(rawText.includes('<t>=1+1 should stay literal text</t>'));
assert.ok(rawText.includes('<f>SUM(N2:N2)</f>'));
assert.ok(rawText.includes('COUNTIF(Tasks!J2:J2,&quot;Done&quot;)'));

const filterTasks = [
  { id: 't1', project_id: 'p1', assignee_id: 'u1', status: 'in_progress' },
  { id: 't2', project_id: 'p1', assignee_id: 'u1', status: 'done' },
  { id: 't3', project_id: 'p2', assignee_id: 'u2', status: 'backlog' },
  { id: 't4', project_id: 'p3', assignee_id: null, status: 'blocked' },
  { id: 't5', project_id: 'p-arch', assignee_id: 'u1', status: 'backlog' },
];
const fProjectMap = {
  p1: { id: 'p1', product_line_id: 'pl1' },
  p2: { id: 'p2', product_line_id: 'pl1' },
  p3: { id: 'p3', product_line_id: 'pl2' },
  'p-arch': { id: 'p-arch', product_line_id: 'pl1', archived: true },
};
const fLineMap = { pl1: { id: 'pl1' }, pl2: { id: 'pl2' } };
assert.equal(filterTasksForExcelExport(filterTasks, { projectMap: fProjectMap, productLineMap: fLineMap }).length, 4);
assert.equal(filterTasksForExcelExport(filterTasks, { projectMap: fProjectMap, productLineMap: fLineMap, projectIds: ['pl1'] }).length, 3);
assert.equal(filterTasksForExcelExport(filterTasks, { projectMap: fProjectMap, productLineMap: fLineMap, projectIds: ['pl1'], productIds: ['p1'] }).length, 2);
assert.equal(filterTasksForExcelExport(filterTasks, { projectMap: fProjectMap, productLineMap: fLineMap, projectIds: ['pl1'], productIds: ['p1'], includeDone: false }).length, 1);
assert.deepEqual(
  filterTasksForExcelExport(filterTasks, { projectMap: fProjectMap, productLineMap: fLineMap, assigneeIds: ['unassigned'] }).map((t) => t.id),
  ['t4']
);

const extraTasks = [
  { id: 'e1', project_id: 'p1', assignee_id: 'u1', status: 'in_progress', priority: 1, criticality: 'critical', start_date: '2026-12-01', due_date: '2026-12-05' },
  { id: 'e2', project_id: 'p1', assignee_id: 'u1', status: 'done', priority: 2, criticality: 'high', start_date: '2026-12-10', due_date: '2026-12-12' },
  { id: 'e3', project_id: 'p1', assignee_id: 'u1', status: 'blocked', priority: 3, criticality: 'low', start_date: '2026-12-20', due_date: '2026-12-25' },
  { id: 'e4', project_id: 'p1', assignee_id: 'u1', status: 'backlog', priority: 4, criticality: 'medium' },
];
assert.deepEqual(
  filterTasksForExcelExport(extraTasks, { projectMap: fProjectMap, productLineMap: fLineMap, statuses: ['in_progress', 'blocked'] }).map((t) => t.id),
  ['e1', 'e3']
);
assert.deepEqual(
  filterTasksForExcelExport(extraTasks, { projectMap: fProjectMap, productLineMap: fLineMap, priorities: [1, 2] }).map((t) => t.id),
  ['e1', 'e2']
);
assert.deepEqual(
  filterTasksForExcelExport(extraTasks, { projectMap: fProjectMap, productLineMap: fLineMap, criticalities: ['critical'] }).map((t) => t.id),
  ['e1']
);
assert.deepEqual(
  filterTasksForExcelExport(extraTasks, { projectMap: fProjectMap, productLineMap: fLineMap, overdueOnly: true, isTaskOverdue: (t) => t.id === 'e3' }).map((t) => t.id),
  ['e3']
);
assert.deepEqual(
  filterTasksForExcelExport(extraTasks, { projectMap: fProjectMap, productLineMap: fLineMap, dateFrom: '2026-12-08', dateTo: '2026-12-22' }).map((t) => t.id),
  ['e2', 'e3']
);

console.log('Excel export data, filename, filter, and OOXML workbook checks passed');

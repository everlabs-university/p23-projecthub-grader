import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { cp, mkdtemp, readFile, rename, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const GRADER_ROOT = fileURLToPath(new URL('..', import.meta.url));
const RUNNER = join('src', 'run.mjs');
const PASS_FIXTURE = join(GRADER_ROOT, 'fixtures', 'pr06-pass');
const FAIL_FIXTURE = join(GRADER_ROOT, 'fixtures', 'pr01-fail');
const TEMP_SUITE_DIRNAME = '.projecthub-grader';
const STUDENT_SHA = '0123456789abcdef0123456789abcdef01234567';
const RUN_TIMEOUT_MS = 180_000;
const UNCOPIED_SEGMENTS = new Set(['node_modules', '.git', 'fixtures']);
const BEHAVIOUR_STATUSES = new Set(['passed', 'failed', 'missing']);

async function graderVersion() {
  const raw = await readFile(join(GRADER_ROOT, 'published.json'), 'utf8');

  return JSON.parse(raw).graderVersion;
}

async function rubricBehaviours(labId) {
  const raw = await readFile(join(GRADER_ROOT, 'labs', labId, 'rubric.json'), 'utf8');
  return JSON.parse(raw).tests.map((entry) => entry.fullName);
}

async function readResult(path) {
  return JSON.parse(await readFile(path, 'utf8'));
}

function isIsoTimestamp(value) {
  return typeof value === 'string' && new Date(value).toISOString() === value;
}

function runGrader({ graderRoot = GRADER_ROOT, studentRoot, sha = STUDENT_SHA, summaryFile, resultFile }) {
  const args = [
    join(graderRoot, RUNNER),
    '--student-root',
    studentRoot,
    '--sha',
    sha,
    '--summary-file',
    summaryFile,
  ];

  if (resultFile !== undefined) args.push('--result-file', resultFile);

  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, args, {
      cwd: graderRoot,
      env: { ...process.env, CI: 'true', FORCE_COLOR: '0', NO_COLOR: '1' },
    });

    let stdout = '';
    let stderr = '';

    child.stdout.setEncoding('utf8');
    child.stderr.setEncoding('utf8');
    child.stdout.on('data', (chunk) => {
      stdout += chunk;
    });
    child.stderr.on('data', (chunk) => {
      stderr += chunk;
    });
    child.once('error', reject);
    child.once('close', (code) => {
      resolve({ code, stdout, stderr });
    });
  });
}

/** A copy of the grader repository so published.json can be broken without touching the real one. */
async function copyGraderRoot(destination) {
  await cp(GRADER_ROOT, destination, {
    recursive: true,
    filter: (source) =>
      !relative(GRADER_ROOT, source)
        .split(sep)
        .some((segment) => UNCOPIED_SEGMENTS.has(segment)),
  });

  await symlink(join(GRADER_ROOT, 'node_modules'), join(destination, 'node_modules'), 'junction');
}

async function copyStudentFixture(source, destination) {
  await cp(source, destination, {
    recursive: true,
    filter: (path) => !relative(source, path).split(sep).includes('node_modules'),
  });
  await symlink(join(GRADER_ROOT, 'node_modules'), join(destination, 'node_modules'), 'junction');
}

function assertTemporarySuiteRemoved(studentRoot) {
  assert.equal(
    existsSync(join(studentRoot, TEMP_SUITE_DIRNAME)),
    false,
    `runner must remove ${TEMP_SUITE_DIRNAME} from ${studentRoot}`,
  );
}

describe('node src/run.mjs', () => {
  let workspace;
  let summaryFile;
  let resultFile;

  beforeEach(async () => {
    workspace = await mkdtemp(join(tmpdir(), 'projecthub-run-'));
    summaryFile = join(workspace, 'summary.md');
    resultFile = join(workspace, 'result.json');
  });

  afterEach(async () => {
    await rm(workspace, { recursive: true, force: true });
    await rm(join(PASS_FIXTURE, TEMP_SUITE_DIRNAME), { recursive: true, force: true });
    await rm(join(FAIL_FIXTURE, TEMP_SUITE_DIRNAME), { recursive: true, force: true });
  });

  it(
    'scores the cumulative known-good fixture 80/80 in all nine practicals and exits 0',
    { timeout: RUN_TIMEOUT_MS },
    async () => {
      const version = await graderVersion();
      const studentCopy = join(workspace, 'student');
      await copyStudentFixture(PASS_FIXTURE, studentCopy);
      const result = await runGrader({ studentRoot: studentCopy, summaryFile });

      assert.equal(result.code, 0, `stderr:\n${result.stderr}`);

      const summary = await readFile(summaryFile, 'utf8');

      assert.match(summary, /80\/80/);
      assert.match(summary, /PASS/);
      assert.equal(
        summary.includes('FAIL'),
        false,
        'a fully passing run must not report FAIL',
      );
      assert.ok(summary.includes(STUDENT_SHA), 'summary must contain the supplied student SHA');
      assert.ok(summary.includes(version), 'summary must contain the grader version');
      assertTemporarySuiteRemoved(studentCopy);
    },
  );

  it(
    'isolates Practical 2 checks when a valid app keeps one query client at module scope',
    { timeout: RUN_TIMEOUT_MS },
    async () => {
      const graderCopy = join(workspace, 'grader');
      const studentCopy = join(workspace, 'student');
      await copyGraderRoot(graderCopy);
      await cp(PASS_FIXTURE, studentCopy, { recursive: true });
      await symlink(join(GRADER_ROOT, 'node_modules'), join(studentCopy, 'node_modules'), 'junction');

      const appPath = join(studentCopy, 'src', 'App.tsx');
      const originalApp = await readFile(appPath, 'utf8');
      const withoutHook = originalApp
        .replace("import { useState } from 'react';\n", '')
        .replace(/  const \[queryClient\] = useState\([\s\S]*?\n  \);\n\n/, '');
      assert.notEqual(withoutHook, originalApp, 'the fixture must replace its query client lifecycle');
      const singletonApp = withoutHook.replace(
        'export default function App() {',
        "const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });\n\nexport default function App() {",
      );
      await writeFile(appPath, singletonApp, 'utf8');
      await writeFile(
        join(graderCopy, 'published.json'),
        JSON.stringify({ schemaVersion: 1, graderVersion: 'isolation-regression', labs: ['pr02'] }),
        'utf8',
      );

      const result = await runGrader({
        graderRoot: graderCopy,
        studentRoot: studentCopy,
        summaryFile,
        resultFile,
      });
      const report = await readResult(resultFile);
      assert.equal(report.labs[0].points, 80, `stdout:\n${result.stdout}\nstderr:\n${result.stderr}`);
      assert.equal(result.code, 0);
    },
  );

  it(
    'accepts a project link whose accessible name is the project name when the card contains metadata',
    { timeout: RUN_TIMEOUT_MS },
    async () => {
      const graderCopy = join(workspace, 'grader');
      const studentCopy = join(workspace, 'student');
      await copyGraderRoot(graderCopy);
      await cp(PASS_FIXTURE, studentCopy, { recursive: true });
      await symlink(join(GRADER_ROOT, 'node_modules'), join(studentCopy, 'node_modules'), 'junction');

      const projectsPagePath = join(studentCopy, 'src', 'pages', 'ProjectsPage.tsx');
      const originalProjectsPage = await readFile(projectsPagePath, 'utf8');
      const cardLink = originalProjectsPage.replace(
        '<Link to={`/projects/${project.id}`}>{project.name}</Link>',
        '<Link to={`/projects/${project.id}`} aria-label={project.name}><span>{project.name}</span><span>{project.summary}</span></Link>',
      );
      assert.notEqual(cardLink, originalProjectsPage, 'the fixture must add visible metadata to the project link');
      await writeFile(projectsPagePath, cardLink, 'utf8');
      await writeFile(
        join(graderCopy, 'published.json'),
        JSON.stringify({ schemaVersion: 1, graderVersion: 'accessible-link-regression', labs: ['pr01'] }),
        'utf8',
      );

      const result = await runGrader({
        graderRoot: graderCopy,
        studentRoot: studentCopy,
        summaryFile,
        resultFile,
      });
      const report = await readResult(resultFile);
      assert.equal(report.labs[0].points, 80, `stdout:\n${result.stdout}\nstderr:\n${result.stderr}`);
      assert.equal(result.code, 0);
    },
  );

  it(
    'accepts the created project name in a detail heading regardless of heading level',
    { timeout: RUN_TIMEOUT_MS },
    async () => {
      const graderCopy = join(workspace, 'grader');
      const studentCopy = join(workspace, 'student');
      await copyGraderRoot(graderCopy);
      await cp(PASS_FIXTURE, studentCopy, { recursive: true });
      await symlink(join(GRADER_ROOT, 'node_modules'), join(studentCopy, 'node_modules'), 'junction');

      const detailsPagePath = join(studentCopy, 'src', 'pages', 'ProjectDetailsPage.tsx');
      const originalDetailsPage = await readFile(detailsPagePath, 'utf8');
      const alternativeDetailsMarkup = originalDetailsPage
        .replace(
          '<h1 id="project-title">{project.name}</h1>',
          '<h2 id="project-title">{project.name}</h2>',
        )
        .replace(
          '<p className="page__lead">{project.summary}</p>',
          '<p className="page__lead">The summary: {project.summary}</p>',
        )
        .replace(
          '<p>{project.description}</p>',
          '<p>{project.description}</p><p>{project.owner}</p>',
        )
        .replace('<dd>{project.owner}</dd>', '<dd>Project owner: {project.owner}</dd>');
      assert.notEqual(
        alternativeDetailsMarkup,
        originalDetailsPage,
        'the fixture must use an h2 and labelled detail values',
      );
      await writeFile(detailsPagePath, alternativeDetailsMarkup, 'utf8');
      await writeFile(
        join(graderCopy, 'published.json'),
        JSON.stringify({ schemaVersion: 1, graderVersion: 'heading-level-regression', labs: ['pr03'] }),
        'utf8',
      );

      const result = await runGrader({
        graderRoot: graderCopy,
        studentRoot: studentCopy,
        summaryFile,
        resultFile,
      });
      const report = await readResult(resultFile);
      assert.equal(report.labs[0].points, 80, `stdout:\n${result.stdout}\nstderr:\n${result.stderr}`);
      assert.equal(result.code, 0);
    },
  );

  it(
    'scores the known-bad fixture 40/80 FAIL and exits 1',
    { timeout: RUN_TIMEOUT_MS },
    async () => {
      const version = await graderVersion();
      const studentCopy = join(workspace, 'student');
      await copyStudentFixture(FAIL_FIXTURE, studentCopy);
      const result = await runGrader({ studentRoot: studentCopy, summaryFile });

      assert.equal(result.code, 1, `stderr:\n${result.stderr}`);

      const summary = await readFile(summaryFile, 'utf8');

      assert.match(summary, /40\/80/);
      assert.match(summary, /FAIL/);
      assert.ok(summary.includes(STUDENT_SHA), 'summary must contain the supplied student SHA');
      assert.ok(summary.includes(version), 'summary must contain the grader version');
      assertTemporarySuiteRemoved(studentCopy);
    },
  );

  it(
    'exits 2 when published.json in the grader root is malformed',
    { timeout: RUN_TIMEOUT_MS },
    async () => {
      const graderCopy = join(workspace, 'grader');

      await copyGraderRoot(graderCopy);
      await writeFile(
        join(graderCopy, 'published.json'),
        `{
  "schemaVersion": 1,
  "graderVersion": "2026.09.07.1",
  "labs": ["pr01"
`,
        'utf8',
      );

      const result = await runGrader({
        graderRoot: graderCopy,
        studentRoot: PASS_FIXTURE,
        summaryFile,
      });

      assert.equal(result.code, 2, `stdout:\n${result.stdout}\nstderr:\n${result.stderr}`);
      assert.match(result.stderr, /published\.json/);
      assertTemporarySuiteRemoved(PASS_FIXTURE);
    },
  );

  it(
    'exits 2 when the student root does not exist',
    { timeout: RUN_TIMEOUT_MS },
    async () => {
      const result = await runGrader({
        studentRoot: join(workspace, 'missing-student-root'),
        summaryFile,
      });

      assert.equal(result.code, 2, `stdout:\n${result.stdout}\nstderr:\n${result.stderr}`);
      assert.notEqual(result.stderr.trim(), '', 'an infrastructure failure must be explained');
    },
  );

  it(
    'exits 2 when the student SHA is not a 40-character hex commit id',
    { timeout: RUN_TIMEOUT_MS },
    async () => {
      const result = await runGrader({
        studentRoot: PASS_FIXTURE,
        sha: 'not-a-commit-sha',
        summaryFile,
      });

      assert.equal(result.code, 2, `stdout:\n${result.stdout}\nstderr:\n${result.stderr}`);
      assert.notEqual(result.stderr.trim(), '', 'an infrastructure failure must be explained');
      assertTemporarySuiteRemoved(PASS_FIXTURE);
    },
  );

  it(
    'keeps PR03 gradable when a stored session is restored asynchronously',
    { timeout: RUN_TIMEOUT_MS },
    async () => {
      const graderCopy = join(workspace, 'grader');
      const studentCopy = join(workspace, 'student');
      await copyGraderRoot(graderCopy);
      await cp(PASS_FIXTURE, studentCopy, { recursive: true });
      await symlink(join(GRADER_ROOT, 'node_modules'), join(studentCopy, 'node_modules'), 'junction');

      const providerPath = join(studentCopy, 'src', 'features', 'auth', 'SessionProvider.tsx');
      const originalProvider = await readFile(providerPath, 'utf8');
      const asyncProvider = originalProvider
        .replace("  const [initialUser] = useState(readStoredSession);\n", '')
        .replace(
          "  const [user, setUser] = useState<SessionUser | null>(initialUser);\n",
          "  const [user, setUser] = useState<SessionUser | null>(null);\n",
        )
        .replace(
          "  const [status, setStatus] = useState<SessionStatus>(\n    initialUser ? 'authenticated' : 'checking',\n  );\n",
          "  const [status, setStatus] = useState<SessionStatus>('checking');\n",
        );
      assert.notEqual(asyncProvider, originalProvider, 'the fixture must restore its session asynchronously');
      await writeFile(providerPath, asyncProvider, 'utf8');
      await writeFile(
        join(graderCopy, 'published.json'),
        JSON.stringify({ schemaVersion: 1, graderVersion: 'async-session-regression', labs: ['pr03'] }),
        'utf8',
      );

      const result = await runGrader({
        graderRoot: graderCopy,
        studentRoot: studentCopy,
        summaryFile,
        resultFile,
      });
      const report = await readResult(resultFile);
      assert.equal(report.labs[0].points, 80, `stdout:\n${result.stdout}\nstderr:\n${result.stderr}`);
      assert.equal(result.code, 0);
    },
  );

  it(
    'writes a schemaVersion 1 result file for the known-good fixture',
    { timeout: RUN_TIMEOUT_MS },
    async () => {
      const version = await graderVersion();
      const studentCopy = join(workspace, 'student');
      await copyStudentFixture(PASS_FIXTURE, studentCopy);
      const behavioursByLab = new Map(
        await Promise.all(
          ['pr01', 'pr02', 'pr03', 'pr04', 'pr05', 'pr06', 'pr07', 'pr08', 'pr09'].map(async (labId) => [labId, await rubricBehaviours(labId)]),
        ),
      );
      const result = await runGrader({ studentRoot: studentCopy, summaryFile, resultFile });
      assert.equal(result.code, 0, `stderr:\n${result.stderr}`);

      const report = await readResult(resultFile);
      assert.equal(report.schemaVersion, 1);
      assert.equal(report.graderVersion, version);
      assert.equal(report.sha, STUDENT_SHA);
      assert.ok(isIsoTimestamp(report.generatedAt));
      assert.equal(report.totalPoints, 720);
      assert.equal(report.totalMaxPoints, 720);
      assert.equal(report.labs.length, 9);

      for (const lab of report.labs) {
        const behaviours = behavioursByLab.get(lab.id);
        assert.ok(behaviours, `unexpected lab in the cumulative result: ${lab.id}`);
        assert.equal(lab.points, 80);
        assert.equal(lab.maxPoints, 80);
        assert.equal(lab.status, 'PASS');
        assert.deepStrictEqual(lab.tests.map((entry) => entry.fullName), behaviours);
        assert.deepStrictEqual(lab.tests.map((entry) => entry.status), behaviours.map(() => 'passed'));
        assert.deepStrictEqual(lab.tests.map((entry) => entry.awarded), behaviours.map(() => 10));
      }
      assertTemporarySuiteRemoved(studentCopy);
    },
  );

  it(
    'does not award PR08 panel points when the tracked filename differs only by case',
    { timeout: RUN_TIMEOUT_MS },
    async () => {
      const studentCopy = join(workspace, 'student');
      await copyStudentFixture(PASS_FIXTURE, studentCopy);
      const panelDir = join(studentCopy, 'src', 'features', 'project-workflow');
      await rename(join(panelDir, 'ProjectWorkflowPanel.tsx'), join(panelDir, 'projectWorkflowPanel.tsx'));

      await runGrader({ studentRoot: studentCopy, summaryFile, resultFile });
      const report = await readResult(resultFile);
      const panelChecks = report.labs.find((lab) => lab.id === 'pr08').tests.slice(-2);
      assert.equal(panelChecks.length, 2);
      assert.ok(panelChecks.every((check) => check.status !== 'passed'));
    },
  );

  it(
    'writes a valid partial result file for the known-bad fixture even though it exits 1',
    { timeout: RUN_TIMEOUT_MS },
    async () => {
      const version = await graderVersion();
      const behaviours = await rubricBehaviours('pr01');
      const studentCopy = join(workspace, 'student');
      await copyStudentFixture(FAIL_FIXTURE, studentCopy);
      const result = await runGrader({ studentRoot: studentCopy, summaryFile, resultFile });
      assert.equal(result.code, 1, `stderr:\n${result.stderr}`);

      const report = await readResult(resultFile);
      assert.equal(report.schemaVersion, 1);
      assert.equal(report.graderVersion, version);
      assert.equal(report.sha, STUDENT_SHA);
      assert.ok(isIsoTimestamp(report.generatedAt));
      assert.equal(report.totalPoints, 40);
      assert.equal(report.totalMaxPoints, 720);
      assert.equal(report.labs.length, 9);

      const [lab] = report.labs;
      assert.equal(lab.id, 'pr01');
      assert.equal(lab.points, 40);
      assert.equal(lab.status, 'FAIL');
      assert.deepStrictEqual(lab.tests.map((entry) => entry.fullName), behaviours);
      assert.equal(lab.tests.reduce((total, entry) => total + entry.awarded, 0), 40);
      assert.ok(lab.tests.some((entry) => entry.status !== 'passed'));
      for (const entry of lab.tests) {
        assert.ok(BEHAVIOUR_STATUSES.has(entry.status));
      }

      const pr02 = report.labs[1];
      assert.equal(pr02.id, 'pr02');
      assert.equal(pr02.points, 0);
      assert.equal(pr02.status, 'FAIL');

      const pr03 = report.labs[2];
      assert.equal(pr03.id, 'pr03');
      assert.equal(pr03.points, 0);
      assert.equal(pr03.status, 'FAIL');

      const pr04 = report.labs[3];
      assert.equal(pr04.id, 'pr04');
      assert.equal(pr04.points, 0);
      assert.equal(pr04.status, 'FAIL');

      const pr05 = report.labs[4];
      assert.equal(pr05.id, 'pr05');
      assert.equal(pr05.points, 0);
      assert.equal(pr05.status, 'FAIL');

      const pr06 = report.labs[5];
      assert.equal(pr06.id, 'pr06');
      assert.equal(pr06.points, 0);
      assert.equal(pr06.status, 'FAIL');

      const pr07 = report.labs[6];
      assert.equal(pr07.id, 'pr07');
      assert.equal(pr07.points, 0);
      assert.equal(pr07.status, 'FAIL');
      assertTemporarySuiteRemoved(studentCopy);
    },
  );
});

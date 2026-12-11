import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { loadPublished, loadRubric } from '../src/manifest.mjs';

const GRADER_ROOT = fileURLToPath(new URL('..', import.meta.url));

const PR01_BEHAVIOURS = [
  '/ renders the ProjectHub home page',
  '/projects renders the project list',
  '/projects/:projectId renders a single project page',
  'an unknown URL renders the 404 page',
  'UI navigation changes the route without a full reload',
  'direct entry to a detail route works',
  'a missing projectId is handled gracefully',
  'primary links have accessible names',
];

const PR02_BEHAVIOURS = [
  'a pending projects request shows a loading status',
  'a successful projects request renders the returned projects',
  'an empty projects response shows an empty state',
  'a failed projects request shows an accessible error',
  'the error state can retry the projects request',
  'list-to-detail navigation reuses the cached projects',
  'direct detail entry fetches and renders the matching project',
  'a background refresh keeps cached projects visible',
];

const PR03_BEHAVIOURS = [
  '/projects/new renders a labelled create-project form',
  '/projects links to the create-project form',
  'an empty submission reports every required text field',
  'trimmed values shorter than the schema limits are rejected',
  'the description character count updates with the field',
  'reset restores the form defaults and clears errors',
  'a valid submission navigates to a generated project URL',
  'the created project is available from the shared projects cache',
];

const PR04_BEHAVIOURS = [
  '/projects renders workspace controls with the documented defaults',
  'status filtering keeps only matching server projects',
  'a project can be added to and removed from favorites',
  'favorites-only view renders only saved projects',
  'favorite state is shared with the project detail route',
  'compact view becomes the active catalog presentation',
  'workspace choices are persisted in local storage',
  'reset workspace restores every preference to its default',
];

const PR05_BEHAVIOURS = [
  'a protected route waits while the session is being checked',
  'an anonymous visitor is redirected to login with the requested route preserved',
  'the login screen exposes an accessible form and the demo credentials',
  'invalid login values are rejected before authentication',
  'wrong demo credentials produce a form-level authentication error',
  'valid credentials return the user to the protected route and show their identity',
  'an authenticated session is restored after the application remounts',
  'signing out clears the session and protects the route again',
];

const PR06_BEHAVIOURS = [
  'display settings opens an accessible menu for workspace preferences',
  'display settings can switch the catalog to compact view',
  'display settings can show only favorite projects',
  'a project exposes a quick view that opens an accessible dialog',
  'quick view presents the selected project summary owner and status',
  'Escape closes quick view and restores focus to its trigger',
  'each quick view uses the data for the project that opened it',
  'quick view links to the selected project route',
];

const PR07_BEHAVIOURS = [
  'the project exposes a deterministic jsdom test command',
  'the shared test setup installs DOM matchers and resets request handlers',
  'routing tests drive ProjectHub through accessible user interactions',
  'server-state tests intercept the projects API with MSW',
  'projects tests cover loading and successful server data',
  'projects tests cover a failed request and retry recovery',
  'auth tests cover protected redirects and return navigation',
  'dialog tests cover Escape dismissal and focus restoration',
];

const PR08_BEHAVIOURS = [
  'the project installs XState and its React integration',
  'the workflow starts in draft with clean typed context',
  'editing the review note updates workflow context immutably',
  'submission is guarded until the review note is meaningful',
  'requesting changes returns the workflow to draft with feedback',
  'a revised project can be submitted again and approved',
  'the workflow panel exposes the current state and available actions accessibly',
  'the workflow panel completes the draft review approval user flow',
];

const PR09_BEHAVIOURS = [
  'the production build emits the analytics route as a separate chunk',
  'the analytics view summarizes total projects and statuses',
  'the analytics filter matches project names case insensitively',
  'the analytics filter matches project owners case insensitively',
  'the analytics view reports when no projects match',
  'the analytics route announces a pending projects request',
  'the analytics route renders server data after loading',
  'the analytics error state can retry the projects request',
];

async function writePublished(root, text) {
  await writeFile(join(root, 'published.json'), text, 'utf8');
}

async function writeRubric(root, labId, text) {
  await mkdir(join(root, 'labs', labId), { recursive: true });
  await writeFile(join(root, 'labs', labId, 'rubric.json'), text, 'utf8');
}

describe('shipped grader manifest', () => {
  it('loads the published PR09 manifest with all cumulative practicals', async () => {
    assert.deepStrictEqual(await loadPublished(GRADER_ROOT), {
      schemaVersion: 1,
      graderVersion: '2026.12.11.2',
      labs: ['pr01', 'pr02', 'pr03', 'pr04', 'pr05', 'pr06', 'pr07', 'pr08', 'pr09'],
    });
  });

  it('loads the pr01 rubric as eight ten-point behaviours totalling 80 with a 48 pass mark', async () => {
    const rubric = await loadRubric(GRADER_ROOT, 'pr01');

    assert.equal(rubric.id, 'pr01');
    assert.equal(rubric.title, 'Practical 1 — React Router');
    assert.equal(rubric.maxPoints, 80);
    assert.equal(rubric.passPoints, 48);
    assert.deepStrictEqual(
      rubric.tests.map((entry) => entry.fullName),
      PR01_BEHAVIOURS,
    );
    assert.deepStrictEqual(
      rubric.tests.map((entry) => entry.points),
      [10, 10, 10, 10, 10, 10, 10, 10],
    );
  });

  it('loads the pr02 rubric as eight ten-point behaviours totalling 80 with a 48 pass mark', async () => {
    const rubric = await loadRubric(GRADER_ROOT, 'pr02');

    assert.equal(rubric.id, 'pr02');
    assert.equal(rubric.title, 'Practical 2 — TanStack Query');
    assert.equal(rubric.maxPoints, 80);
    assert.equal(rubric.passPoints, 48);
    assert.deepStrictEqual(
      rubric.tests.map((entry) => entry.fullName),
      PR02_BEHAVIOURS,
    );
    assert.deepStrictEqual(
      rubric.tests.map((entry) => entry.points),
      [10, 10, 10, 10, 10, 10, 10, 10],
    );
  });

  it('loads the pr03 rubric as eight ten-point behaviours totalling 80 with a 48 pass mark', async () => {
    const rubric = await loadRubric(GRADER_ROOT, 'pr03');

    assert.equal(rubric.id, 'pr03');
    assert.equal(rubric.title, 'Practical 3 — Forms and Zod');
    assert.equal(rubric.maxPoints, 80);
    assert.equal(rubric.passPoints, 48);
    assert.deepStrictEqual(
      rubric.tests.map((entry) => entry.fullName),
      PR03_BEHAVIOURS,
    );
    assert.deepStrictEqual(
      rubric.tests.map((entry) => entry.points),
      [10, 10, 10, 10, 10, 10, 10, 10],
    );
  });

  it('loads the pr04 rubric as eight ten-point behaviours totalling 80 with a 48 pass mark', async () => {
    const rubric = await loadRubric(GRADER_ROOT, 'pr04');

    assert.equal(rubric.id, 'pr04');
    assert.equal(rubric.title, 'Practical 4 — Zustand workspace');
    assert.equal(rubric.maxPoints, 80);
    assert.equal(rubric.passPoints, 48);
    assert.deepStrictEqual(
      rubric.tests.map((entry) => entry.fullName),
      PR04_BEHAVIOURS,
    );
    assert.deepStrictEqual(
      rubric.tests.map((entry) => entry.points),
      [10, 10, 10, 10, 10, 10, 10, 10],
    );
  });

  it('loads the pr05 rubric as eight ten-point behaviours totalling 80 with a 48 pass mark', async () => {
    const rubric = await loadRubric(GRADER_ROOT, 'pr05');

    assert.equal(rubric.id, 'pr05');
    assert.equal(rubric.title, 'Practical 5 — Auth flow');
    assert.equal(rubric.maxPoints, 80);
    assert.equal(rubric.passPoints, 48);
    assert.deepStrictEqual(
      rubric.tests.map((entry) => entry.fullName),
      PR05_BEHAVIOURS,
    );
    assert.deepStrictEqual(
      rubric.tests.map((entry) => entry.points),
      [10, 10, 10, 10, 10, 10, 10, 10],
    );
  });

  it('loads the pr06 rubric as eight ten-point behaviours totalling 80 with a 48 pass mark', async () => {
    const rubric = await loadRubric(GRADER_ROOT, 'pr06');

    assert.equal(rubric.id, 'pr06');
    assert.equal(rubric.title, 'Practical 6 — Radix UI primitives');
    assert.equal(rubric.maxPoints, 80);
    assert.equal(rubric.passPoints, 48);
    assert.deepStrictEqual(
      rubric.tests.map((entry) => entry.fullName),
      PR06_BEHAVIOURS,
    );
    assert.deepStrictEqual(
      rubric.tests.map((entry) => entry.points),
      [10, 10, 10, 10, 10, 10, 10, 10],
    );
  });

  it('loads the pr07 rubric as eight ten-point behaviours totalling 80 with a 48 pass mark', async () => {
    const rubric = await loadRubric(GRADER_ROOT, 'pr07');

    assert.equal(rubric.id, 'pr07');
    assert.equal(rubric.title, 'Practical 7 — Testing stack');
    assert.equal(rubric.maxPoints, 80);
    assert.equal(rubric.passPoints, 48);
    assert.deepStrictEqual(rubric.tests.map((entry) => entry.fullName), PR07_BEHAVIOURS);
    assert.deepStrictEqual(rubric.tests.map((entry) => entry.points), Array(8).fill(10));
  });

  it('loads the pr08 rubric as eight ten-point behaviours totalling 80 with a 48 pass mark', async () => {
    const rubric = await loadRubric(GRADER_ROOT, 'pr08');

    assert.equal(rubric.id, 'pr08');
    assert.equal(rubric.title, 'Practical 8 — XState workflows');
    assert.equal(rubric.maxPoints, 80);
    assert.equal(rubric.passPoints, 48);
    assert.deepStrictEqual(rubric.tests.map((entry) => entry.fullName), PR08_BEHAVIOURS);
    assert.deepStrictEqual(rubric.tests.map((entry) => entry.points), Array(8).fill(10));
  });

  it('loads the pr09 rubric as eight ten-point behaviours totalling 80 with a 48 pass mark', async () => {
    const rubric = await loadRubric(GRADER_ROOT, 'pr09');

    assert.equal(rubric.id, 'pr09');
    assert.equal(rubric.title, 'Practical 9 — React performance');
    assert.equal(rubric.maxPoints, 80);
    assert.equal(rubric.passPoints, 48);
    assert.deepStrictEqual(rubric.tests.map((entry) => entry.fullName), PR09_BEHAVIOURS);
    assert.deepStrictEqual(rubric.tests.map((entry) => entry.points), Array(8).fill(10));
  });

  it('has a rubric for every published lab', async () => {
    const published = await loadPublished(GRADER_ROOT);

    for (const labId of published.labs) {
      const rubric = await loadRubric(GRADER_ROOT, labId);
      assert.equal(rubric.id, labId);
    }
  });
});

describe('manifest validation', () => {
  let workspace;

  beforeEach(async () => {
    workspace = await mkdtemp(join(tmpdir(), 'projecthub-manifest-'));
  });

  afterEach(async () => {
    await rm(workspace, { recursive: true, force: true });
  });

  it('rejects duplicate lab ids in published.json', async () => {
    await writePublished(
      workspace,
      `{
  "schemaVersion": 1,
  "graderVersion": "2026.09.07.1",
  "labs": ["pr01", "pr02", "pr01"]
}
`,
    );

    await assert.rejects(
      () => loadPublished(workspace),
      (error) => {
        assert.equal(error.code, 'ERR_MANIFEST_DUPLICATE_LAB');
        assert.match(error.message, /pr01/);
        return true;
      },
    );
  });

  it('rejects a rubric whose test weights do not total 80', async () => {
    await writeRubric(
      workspace,
      'pr01',
      `{
  "id": "pr01",
  "title": "Practical 1 — React Router",
  "maxPoints": 80,
  "passPoints": 48,
  "tests": [
    { "fullName": "first behaviour", "points": 40 },
    { "fullName": "second behaviour", "points": 30 }
  ]
}
`,
    );

    await assert.rejects(
      () => loadRubric(workspace, 'pr01'),
      (error) => {
        assert.equal(error.code, 'ERR_RUBRIC_WEIGHTS');
        assert.match(error.message, /70/);
        assert.match(error.message, /80/);
        return true;
      },
    );
  });

  it('rejects a pass threshold above 80', async () => {
    await writeRubric(
      workspace,
      'pr01',
      `{
  "id": "pr01",
  "title": "Practical 1 — React Router",
  "maxPoints": 80,
  "passPoints": 96,
  "tests": [
    { "fullName": "first behaviour", "points": 40 },
    { "fullName": "second behaviour", "points": 40 }
  ]
}
`,
    );

    await assert.rejects(
      () => loadRubric(workspace, 'pr01'),
      (error) => {
        assert.equal(error.code, 'ERR_RUBRIC_PASS_THRESHOLD');
        assert.match(error.message, /96/);
        return true;
      },
    );
  });

  it('rejects a negative pass threshold', async () => {
    await writeRubric(
      workspace,
      'pr01',
      `{
  "id": "pr01",
  "title": "Practical 1 — React Router",
  "maxPoints": 80,
  "passPoints": -1,
  "tests": [
    { "fullName": "first behaviour", "points": 40 },
    { "fullName": "second behaviour", "points": 40 }
  ]
}
`,
    );

    await assert.rejects(
      () => loadRubric(workspace, 'pr01'),
      (error) => {
        assert.equal(error.code, 'ERR_RUBRIC_PASS_THRESHOLD');
        assert.match(error.message, /-1/);
        return true;
      },
    );
  });

  it('rejects a rubric with a duplicate test fullName', async () => {
    await writeRubric(
      workspace,
      'pr01',
      `{
  "id": "pr01",
  "title": "Practical 1 — React Router",
  "maxPoints": 80,
  "passPoints": 48,
  "tests": [
    { "fullName": "duplicate name", "points": 40 },
    { "fullName": "duplicate name", "points": 40 }
  ]
}
`,
    );

    await assert.rejects(
      () => loadRubric(workspace, 'pr01'),
      (error) => {
        assert.equal(error.code, 'ERR_RUBRIC_DUPLICATE_TEST');
        assert.match(error.message, /duplicate name/);
        return true;
      },
    );
  });

  it('rejects a published lab that has no rubric file', async () => {
    await writePublished(
      workspace,
      `{
  "schemaVersion": 1,
  "graderVersion": "2026.09.07.1",
  "labs": ["pr01", "pr02"]
}
`,
    );
    await writeRubric(
      workspace,
      'pr01',
      `{
  "id": "pr01",
  "title": "Practical 1 — React Router",
  "maxPoints": 80,
  "passPoints": 48,
  "tests": [
    { "fullName": "first behaviour", "points": 40 },
    { "fullName": "second behaviour", "points": 40 }
  ]
}
`,
    );

    assert.deepStrictEqual(await loadPublished(workspace), {
      schemaVersion: 1,
      graderVersion: '2026.09.07.1',
      labs: ['pr01', 'pr02'],
    });

    await assert.rejects(
      () => loadRubric(workspace, 'pr02'),
      (error) => {
        assert.equal(error.code, 'ERR_RUBRIC_MISSING');
        assert.match(error.message, /pr02/);
        return true;
      },
    );
  });
});

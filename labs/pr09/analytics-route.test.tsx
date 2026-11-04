import '@testing-library/jest-dom/vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, test, vi } from 'vitest';

import App from '@student/App';

const PROJECTS = [
  { id: 'lunar', name: 'Lunar Library', summary: 'Archive', description: 'Moon archive', owner: 'Marta Lee', status: 'In progress' },
  { id: 'reef', name: 'Reef Monitor', summary: 'Sensors', description: 'Reef data', owner: 'Noah Kim', status: 'Planned' },
];

function response(projects = PROJECTS, status = 200) {
  return new Response(JSON.stringify(projects), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function visitAnalytics() {
  window.history.pushState({}, '', '/analytics');
  return render(<App />);
}

beforeEach(() => {
  window.history.pushState({}, '', '/');
  vi.unstubAllGlobals();
});

test('the analytics route announces a pending projects request', async () => {
  vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>(() => {})));
  visitAnalytics();

  expect(await screen.findByRole('status')).toHaveTextContent(/loading.*analytics/i);
});

test('the analytics route renders server data after loading', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => response()));
  visitAnalytics();

  expect(await screen.findByRole('heading', { name: /projects analytics/i })).toBeVisible();
  expect(screen.getByText(/total projects/i).parentElement).toHaveTextContent('2');
});

test('the analytics error state can retry the projects request', async () => {
  const user = userEvent.setup();
  let succeeds = false;
  vi.stubGlobal('fetch', vi.fn(async () => succeeds ? response() : response([], 503)));
  visitAnalytics();

  expect(await screen.findByRole('alert')).toHaveTextContent(/could not|failed|error/i);
  succeeds = true;
  await user.click(screen.getByRole('button', { name: /retry|try again/i }));

  expect(await screen.findByText('Lunar Library')).toBeVisible();
});

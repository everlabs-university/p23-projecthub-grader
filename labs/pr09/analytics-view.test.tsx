import '@testing-library/jest-dom/vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test } from 'vitest';

import { ProjectAnalyticsView } from '@student/pages/ProjectAnalyticsPage';

const PROJECTS = [
  { id: 'lunar', name: 'Lunar Library', summary: 'Archive', description: 'Moon archive', owner: 'Marta Lee', status: 'In progress' },
  { id: 'reef', name: 'Reef Monitor', summary: 'Sensors', description: 'Reef data', owner: 'Noah Kim', status: 'Planned' },
  { id: 'garden', name: 'Orbital Garden', summary: 'Plants', description: 'Plant lab', owner: 'Marta Lee', status: 'Planned' },
];

test('the analytics view summarizes total projects and statuses', () => {
  render(<ProjectAnalyticsView projects={PROJECTS} />);

  expect(screen.getByText(/total projects/i).parentElement).toHaveTextContent('3');
  expect(screen.getByText(/^planned$/i).parentElement).toHaveTextContent('2');
  expect(screen.getByText(/^in progress$/i).parentElement).toHaveTextContent('1');
});

test('the analytics filter matches project names case insensitively', async () => {
  const user = userEvent.setup();
  render(<ProjectAnalyticsView projects={PROJECTS} />);

  await user.type(screen.getByRole('searchbox', { name: /filter analytics/i }), 'LUNAR');

  expect(await screen.findByText('Lunar Library')).toBeVisible();
  expect(screen.queryByText('Reef Monitor')).not.toBeInTheDocument();
});

test('the analytics filter matches project owners case insensitively', async () => {
  const user = userEvent.setup();
  render(<ProjectAnalyticsView projects={PROJECTS} />);

  await user.type(screen.getByRole('searchbox', { name: /filter analytics/i }), 'marta lee');

  expect(await screen.findByText('Lunar Library')).toBeVisible();
  expect(screen.getByText('Orbital Garden')).toBeVisible();
  expect(screen.queryByText('Reef Monitor')).not.toBeInTheDocument();
});

test('the analytics view reports when no projects match', async () => {
  const user = userEvent.setup();
  render(<ProjectAnalyticsView projects={PROJECTS} />);

  await user.type(screen.getByRole('searchbox', { name: /filter analytics/i }), 'does not exist');

  expect(await screen.findByText(/no projects match/i)).toBeVisible();
});

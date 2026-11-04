import { useDeferredValue, useMemo, useState } from 'react';

import type { Project } from '../features/projects/model';
import { useProjects } from '../features/projects/query';

type ProjectAnalyticsViewProps = {
  projects: Project[];
};

export function ProjectAnalyticsView({ projects }: ProjectAnalyticsViewProps) {
  const [filter, setFilter] = useState('');
  const deferredFilter = useDeferredValue(filter);
  const normalizedFilter = deferredFilter.trim().toLocaleLowerCase();
  const visibleProjects = useMemo(
    () => projects.filter((project) =>
      `${project.name} ${project.owner}`.toLocaleLowerCase().includes(normalizedFilter),
    ),
    [normalizedFilter, projects],
  );
  const statusCounts = useMemo(
    () => projects.reduce<Record<Project['status'], number>>(
      (counts, project) => ({ ...counts, [project.status]: counts[project.status] + 1 }),
      { 'In progress': 0, 'On hold': 0, Planned: 0 },
    ),
    [projects],
  );

  return (
    <section className="page" aria-labelledby="analytics-heading">
      <header className="page__header">
        <h1 id="analytics-heading">Projects analytics</h1>
        <p>Measure the catalog before choosing an optimization.</p>
      </header>

      <dl className="project-meta" aria-label="Project summary">
        <div><dt>Total projects</dt><dd>{projects.length}</dd></div>
        <div><dt>Planned</dt><dd>{statusCounts.Planned}</dd></div>
        <div><dt>In progress</dt><dd>{statusCounts['In progress']}</dd></div>
        <div><dt>On hold</dt><dd>{statusCounts['On hold']}</dd></div>
      </dl>

      <label className="workspace__field">
        Filter analytics
        <input
          type="search"
          value={filter}
          onChange={(event) => setFilter(event.target.value)}
        />
      </label>
      <p role="status">{visibleProjects.length} projects shown</p>

      {visibleProjects.length === 0 ? (
        <p>No projects match this filter.</p>
      ) : (
        <ul aria-label="Analytics projects">
          {visibleProjects.map((project) => (
            <li key={project.id}>
              <strong>{project.name}</strong> — {project.owner}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default function ProjectAnalyticsPage() {
  const { data: projects = [], isError, isPending, refetch } = useProjects();

  if (isPending) return <p role="status">Loading analytics projects…</p>;
  if (isError) {
    return (
      <section role="alert">
        <h1>Could not load project analytics</h1>
        <button type="button" onClick={() => void refetch()}>Try again</button>
      </section>
    );
  }

  return <ProjectAnalyticsView projects={projects} />;
}

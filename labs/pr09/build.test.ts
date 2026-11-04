import { build, type RollupOutput, type OutputChunk } from 'vite';
import { expect, test } from 'vitest';

function outputs(result: RollupOutput | RollupOutput[]) {
  return (Array.isArray(result) ? result : [result]).flatMap((entry) => entry.output);
}

test('the production build emits the analytics route as a separate chunk', async () => {
  const result = await build({
    root: process.cwd(),
    logLevel: 'silent',
    build: { write: false, minify: false },
  });
  const chunks = outputs(result).filter((entry): entry is OutputChunk => entry.type === 'chunk');
  const entry = chunks.find((chunk) => chunk.isEntry);
  const analytics = chunks.find((chunk) =>
    Object.keys(chunk.modules).some((id) => id.endsWith('/src/pages/ProjectAnalyticsPage.tsx')),
  );

  expect(entry).toBeDefined();
  expect(analytics).toBeDefined();
  expect(analytics?.fileName).not.toBe(entry?.fileName);
  expect(entry?.dynamicImports).toContain(analytics?.fileName);
});

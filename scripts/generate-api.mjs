import { readFile, writeFile, mkdir } from 'node:fs/promises';
import openapiTS, { astToString } from 'openapi-typescript';
const input = new URL('../openapi.json', import.meta.url);
const output = new URL('../src/types/api.generated.ts', import.meta.url);
try {
  const original = await readFile(input, 'utf8');
  const spec = JSON.parse(original);
  if (typeof spec.openapi !== 'string' || !spec.openapi.startsWith('3.') || !spec.info?.version || !spec.paths) throw new Error('Expected a published OpenAPI 3.x contract with info.version and paths.');
  function checkRefs(value) {
    if (!value || typeof value !== 'object') return;
    if (typeof value.$ref === 'string' && !value.$ref.startsWith('#/')) throw new Error('External $ref is not allowed. Supply a self-contained frontend contract copy.');
    for (const child of Object.values(value)) checkRefs(child);
  }
  checkRefs(spec);
  const generated = astToString(await openapiTS(spec));
  if (process.argv.includes('--check')) {
    const existing = await readFile(output, 'utf8').catch(() => '');
    if (existing !== generated) throw new Error('Generated API types are missing or stale. Run npm run api:generate.');
    console.log('API types match the local contract version ' + spec.info.version);
  } else {
    await mkdir(new URL('../src/types/', import.meta.url), { recursive: true });
    await writeFile(output, generated);
    console.log('Generated API types from unchanged local contract version ' + spec.info.version);
  }
} catch (error) {
  console.error('API contract verification BLOCKED: ' + (error instanceof Error ? error.message : 'Unknown failure'));
  process.exitCode = 2;
}

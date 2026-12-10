// node で動かす検査 (check-content.mjs) が、src の TS をそのまま読めるようにする。型を消すだけ (TypeScript の transpileModule)。
// node の組み込みの型消しは、配り方 (Ubuntu の node など) によって入っていないので使わない。
import { readFileSync } from 'node:fs';
import { createRequire, registerHooks } from 'node:module';
import { fileURLToPath } from 'node:url';

let ts;
registerHooks({
  load(url, context, next) {
    if (!url.startsWith('file:') || !url.endsWith('.ts') || url.includes('/node_modules/')) return next(url, context);
    ts ??= createRequire(import.meta.url)('typescript');
    const { outputText } = ts.transpileModule(readFileSync(fileURLToPath(url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } });
    return { format: 'module', source: outputText, shortCircuit: true };
  },
});

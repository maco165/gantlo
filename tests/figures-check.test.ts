// @vitest-environment node
// npm run check:content (scripts/check-content.mjs) がハンドブックの図のファイルも見ること。図 1 枚の検査は tests/figures.test.ts
import { copyFileSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { describe, expect, it } from 'vitest';

describe('check:content の図', () => {
  it('npm run check:content (checkHandbook) が図のファイルを見る: 壊れた図・目録に無い項目の図は NG、figures フォルダが無くても OK', { timeout: 30_000 }, async () => {
    const REAL = join(__dirname, '../src/content/handbook');
    const { checkHandbook } = await import(pathToFileURL(join(__dirname, '../scripts/check-content.mjs')).href);
    const topic = JSON.parse(readFileSync(join(REAL, 'topics.json'), 'utf8')).topics.find((t: any) => t.id === 'dns');
    const run = (files: Record<string, unknown> | null) => {
      const dir = mkdtempSync(join(tmpdir(), 'gantlo-handbook-'));
      mkdirSync(join(dir, 'sections'));
      writeFileSync(join(dir, 'topics.json'), JSON.stringify({ topics: [topic] }));
      copyFileSync(join(REAL, 'sections/dns.json'), join(dir, 'sections/dns.json'));
      if (files) mkdirSync(join(dir, 'figures'));
      for (const [name, data] of Object.entries(files ?? {})) writeFileSync(join(dir, 'figures', name), typeof data === 'string' ? data : JSON.stringify(data));
      return checkHandbook(dir, { lessonIds: topic.lessons, termIds: [...topic.terms, ...(topic.noTermLinks ?? [])], standardIds: [topic.standard], courseIds: [] }) as { ok: boolean; lines: string[] };
    };
    const dns = JSON.parse(readFileSync(join(REAL, 'figures/dns.json'), 'utf8'));
    expect(run(null).ok).toBe(true);
    const ok = run({ 'dns.json': dns });
    expect(ok.ok, ok.lines.join('\n')).toBe(true);
    expect(ok.lines.some((l) => l.startsWith('OK') && l.includes('figures/dns.json'))).toBe(true);
    const bad = JSON.parse(JSON.stringify(dns));
    bad.figures[0].section = 99;
    expect(run({ 'dns.json': bad }).lines.join('\n')).toMatch(/NG .*figures\/dns\.json dns: figures\[0\]: section \(99\)/);
    expect(run({ 'dns.json': '{' }).lines.join('\n')).toMatch(/NG .*読めません/);
    expect(run({ 'no-such.json': dns }).lines.join('\n')).toMatch(/目録 \(topics\.json\) にない項目の図/);
    // 本物の図のファイルは、どれも目録にある項目のもの
    const ids = JSON.parse(readFileSync(join(REAL, 'topics.json'), 'utf8')).topics.map((t: any) => t.id);
    for (const f of readdirSync(join(REAL, 'figures'))) expect(ids).toContain(f.replace(/\.json$/, ''));
  });
});

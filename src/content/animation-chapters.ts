// アニメーションの章の題だけ (一覧の画面が使う)。組み立てのときに animations/<id>.ts から取り出すので、図の中身は読まない (vite.config.ts の ?chapters)
const FILES = import.meta.glob<readonly string[]>('./animations/*.ts', { query: '?chapters', import: 'default', eager: true });

export const chaptersOf = (id: string): readonly string[] => FILES[`./animations/${id}.ts`] ?? [];

// 学べる 5 つの分野の正本。ホーム・ハンドブックの一覧・アニメーションの一覧と、書き出す HTML が同じ分け方を使う。
// ハンドブックの項目を分野のどの棚に置くかは content/handbook/shelves.ts
import type { LessonMeta } from '../content/catalog';
import { isDone } from './plan';
import type { Progress } from './progress';
import { COURSES, type CourseId } from './route';

export type FieldId = 'web' | 'programming' | 'computer' | 'design' | 'process';
export type Field = { id: FieldId; name: string; courses: readonly CourseId[]; animations: readonly string[] };

export const FIELDS: readonly Field[] = [
  { id: 'web', name: 'Web の仕組み', courses: ['main', 'security'], animations: ['search-to-page'] },
  { id: 'programming', name: 'プログラミング', courses: ['spring'], animations: [] },
  { id: 'computer', name: 'コンピューターと歴史', courses: ['tech-history'], animations: ['zero-to-app'] },
  { id: 'design', name: '設計とクラウド', courses: ['architecture'], animations: ['llm-answer'] },
  { id: 'process', name: 'テストと進め方', courses: ['test-basics', 'test-techniques', 'test-practice', 'mgmt-history'], animations: [] },
];

export const courseTitle = (id: CourseId): string => COURSES.find((c) => c.id === id)?.title ?? id;
export const fieldOfAnimation = (id: string): Field | undefined => FIELDS.find((f) => f.animations.includes(id));

/** ハンドブックの一覧を、その分野を選んだ形で開く ?field= の名前 */
export const FIELD_PARAM = 'field';

/** 分野ごとの済んだ数と、帯の左端と幅 (%)。前の分野が終わったところから次の帯が始まる */
export function fieldBars(p: Progress, lessons: readonly LessonMeta[]): (Field & { done: number; total: number; left: number; width: number })[] {
  const all = Math.max(1, lessons.length);
  let at = 0;
  return FIELDS.map((f) => {
    const own = lessons.filter((l) => f.courses.includes(l.course));
    const bar = { ...f, done: own.filter((l) => isDone(p, l.id)).length, total: own.length, left: (at / all) * 100, width: (own.length / all) * 100 };
    at += own.length;
    return bar;
  });
}

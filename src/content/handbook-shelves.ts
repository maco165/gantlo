// ハンドブックの棚 (handbook/shelves.ts) を、項目の目録と結び付けて引く。一覧の画面と書き出しが使う
import type { FieldId } from '../lib/fields';
import type { HandbookTopicMeta } from '../lib/handbook';
import { findTopic } from './handbook';
import { SHELVES } from './handbook/shelves';

export const shelvesOf = (field: FieldId): { name: string; topics: HandbookTopicMeta[] }[] =>
  SHELVES[field].map((s) => ({ name: s.name, topics: s.topics.map(findTopic).filter((t) => t !== undefined) }));

export const fieldTopics = (field: FieldId): HandbookTopicMeta[] => shelvesOf(field).flatMap((s) => s.topics);

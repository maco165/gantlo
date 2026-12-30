// ハンドブックの一覧の棚。分野 (lib/fields.ts) ごとに棚を並べ、棚の中は読む順に項目の id を書く。
// 項目を足したら、どれか 1 つの棚に入れる (全項目がちょうど 1 つの棚にあることは tests/handbook-shelves.test.ts が見る)
import type { FieldId } from '../../lib/fields';

export type Shelf = { name: string; topics: readonly string[] };

export const SHELVES: Record<FieldId, readonly Shelf[]> = {
  web: [
    {
      name: 'API と HTTP',
      topics: ['http', 'uri', 'json', 'dns', 'tcp', 'tls', 'rest', 'openapi', 'oauth-jwt', 'cors', 'http-cache', 'pagination-idempotency', 'api-versioning', 'timeout-retry', 'graphql-grpc', 'realtime-webhook', 'http2-http3', 'api-credentials', 'api-troubleshooting'],
    },
    { name: 'ブラウザ', topics: ['browser-history', 'browser-rendering', 'browser-js-screen', 'browser-isolation', 'browser-storage'] },
    { name: 'セキュリティ', topics: ['crypto-basics', 'password-signature', 'web-attacks', 'auth-session'] },
  ],
  programming: [
    { name: '言語のしくみ', topics: ['lang-levels', 'lang-assembly', 'lang-execution', 'lang-types', 'lang-values-refs', 'lang-memory', 'lang-functions', 'lang-errors', 'lang-concurrency', 'lang-packages'] },
    { name: 'Java と Spring', topics: ['language-and-jvm', 'java-history', 'spring-history', 'spring-boot-startup', 'spring-request-flow', 'spring-transaction-proxy'] },
    { name: 'コードの組み立て', topics: ['oop-basics', 'oop-design', 'arch-data-structures'] },
  ],
  computer: [
    { name: 'コンピューターの中', topics: ['pc-circuits', 'pc-cpu', 'pc-memory', 'pc-boot', 'pc-os'] },
    { name: '構造の移り変わり', topics: ['arch-history-to-web', 'unix-to-containers', 'arch-history-cloud-to-ai'] },
  ],
  design: [
    { name: '構成と設計', topics: ['arch-thinking', 'arch-defacto', 'arch-scaling-cache', 'arch-reliability', 'arch-patterns-ddd', 'arch-microservices-events'] },
    { name: 'データ', topics: ['rdb-sql-orm', 'arch-index-transaction', 'arch-distributed-data', 'arch-data-platform'] },
    { name: 'クラウド (AWS)', topics: ['aws-well-architected', 'clf-cloud-concepts', 'clf-security', 'clf-services', 'clf-billing'] },
    { name: 'AI', topics: ['arch-ai-history-llm', 'arch-rag-agents', 'arch-mcp'] },
  ],
  process: [
    {
      name: 'テスト設計',
      topics: ['test-basics-overview', 'static-testing', 'test-management', 'test-tools', 'equivalence-boundary', 'decision-state-pairwise', 'choosing-techniques', 'white-box-coverage', 'experience-based-testing', 'spec-to-viewpoints', 'api-testing'],
    },
    { name: '開発の進め方', topics: ['dev-process-history', 'arch-dev-models', 'arch-agile-devops', 'arch-lifecycle-quality', 'schedule-charts', 'git-version-control', 'doc-history', 'docs-for-ai-coding'] },
  ],
};

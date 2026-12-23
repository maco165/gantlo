import { STAGE_H, STAGE_W, type Part, type Point } from '../lib/animation';

const d = (points: readonly Point[]) => points.map(([x, y], i) => `${i ? 'L' : 'M'}${x} ${y}`).join(' ');

/** 終わりの線の向きに合わせた矢じり */
function arrowHead(points: readonly Point[]): string {
  const [x, y] = points[points.length - 1];
  const [px, py] = points[points.length - 2];
  const a = Math.atan2(y - py, x - px);
  return [0, 2.6, -2.6].map((r) => (r === 0 ? `${x},${y}` : `${(x + 8 * Math.cos(a + r)).toFixed(1)},${(y + 8 * Math.sin(a + r)).toFixed(1)}`)).join(' ');
}

function PartView({ p, still }: { p: Part; still: boolean }) {
  const cls = `as as--${p.tone}`;
  if (p.k === 'line')
    return (
      <g className={cls}>
        <path className={`as-line${p.flow ? ' as-line--flow' : ''}${p.thick ? ' as-line--thick' : ''}`} d={d(p.points)} />
        {p.arrow && <polygon className="as-head" points={arrowHead(p.points)} />}
      </g>
    );
  if (p.k === 'move') {
    const [x, y] = p.points[p.points.length - 1];
    const w = Math.max(18, [...p.t].reduce((n, ch) => n + (ch.charCodeAt(0) < 256 ? 7.6 : 13), 0) + 10);
    return (
      <g className={`${cls} as-move`} transform={still ? `translate(${x} ${y})` : undefined}>
        <rect className="as-move__box" x={-w / 2} y={-11} width={w} height={22} rx={6} />
        <text className="as-text" y={1} textAnchor="middle" dominantBaseline="middle" fontSize={13}>
          {p.t}
        </text>
        {/* 読む間ずっと行き来を見せる。終わりで少し止まる */}
        {!still && <animateMotion path={d(p.points)} dur={`${p.sec}s`} repeatCount="indefinite" calcMode="linear" keyPoints="0;1;1" keyTimes="0;0.8;1" />}
      </g>
    );
  }
  const at = { transform: `translate(${p.x}px, ${p.y}px)` };
  if (p.k === 'text')
    return (
      <g className={`${cls} as-slide`} style={at}>
        <text className={`as-text${p.mono ? ' as-text--mono' : ''}`} textAnchor={p.align} dominantBaseline="middle" fontSize={p.size}>
          {p.t}
        </text>
      </g>
    );
  return (
    <g className={`${cls} as-slide`} style={at}>
      <rect className="as-box" width={p.w} height={p.h} rx={Math.min(6, p.h / 2)} />
      {p.t && (
        <text className={`as-text${p.mono ? ' as-text--mono' : ''}`} x={p.w / 2} y={p.s ? p.h / 2 - 8 : p.h / 2 + 1} textAnchor="middle" dominantBaseline="middle" fontSize={13}>
          {p.t}
        </text>
      )}
      {p.s && (
        <text className="as-text as-text--sub" x={p.w / 2} y={p.h / 2 + 10} textAnchor="middle" dominantBaseline="middle" fontSize={13}>
          {p.s}
        </text>
      )}
    </g>
  );
}

/** 段 1 つの図。scope (章) と id が同じ部品は、次の段の場所まで滑って動く。still は動きを減らす設定と、書き出す HTML */
export default function AnimationStage({ parts, scope, name, still = false, height = STAGE_H }: { parts: readonly Part[]; scope: string; name: string; still?: boolean; height?: number }) {
  return (
    <svg className={`as-svg${still ? ' as-svg--still' : ''}`} viewBox={`0 0 ${STAGE_W} ${height}`} role="img" aria-label={name}>
      {parts.map((p) => (
        // 道が変わったら動きを初めからにする
        <PartView key={`${scope}-${p.id}${p.k === 'move' ? d(p.points) : ''}`} p={p} still={still} />
      ))}
    </svg>
  );
}

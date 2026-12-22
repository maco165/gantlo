// アニメーションの全部の中身 (書き出し prerender と検査が使う)。画面の JS からは読まない
import type { Animation } from '../lib/animation';
import { ANIMATIONS, type AnimationMeta } from './animations';

const FILES = import.meta.glob<Animation>('./animations/*.ts', { eager: true, import: 'default' });
export const ANIMATION_BODIES: readonly (AnimationMeta & Animation)[] = ANIMATIONS.map((m) => ({ ...m, ...FILES[`./animations/${m.id}.ts`] }));

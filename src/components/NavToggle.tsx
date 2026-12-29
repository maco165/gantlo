import { Button } from '@astryxdesign/core/Button';
import { setNavHidden, useNavHidden } from '../lib/navHidden';

/** 左に欄のある窓の形 (heroicons に無いので描く。線の太さは outline の組と同じ) */
function PanelIcon() {
  return (
    <svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" aria-hidden="true">
      <rect x="3" y="4.5" width="18" height="15" rx="2.5" />
      <path d="M8 8.5v7" />
    </svg>
  );
}

/** 押した直後か。押すと別の場所のボタンに入れ替わるので、キーボードの手元 (focus) を新しい方へ移すのに使う */
let justToggled = false;
const takeFocus = (el: HTMLButtonElement | null) => {
  if (!el || !justToggled) return;
  justToggled = false;
  el.focus();
};

/** PC の左のメニューを隠す・出すボタン。出ている間はメニューの名前の左、隠している間は画面の左上に置く */
export default function NavToggle() {
  const hidden = useNavHidden();
  return (
    <Button
      ref={takeFocus}
      variant="ghost"
      size="md"
      isIconOnly
      label={hidden ? 'メニューを出す' : 'メニューを隠す'}
      icon={<PanelIcon />}
      onClick={() => {
        justToggled = true;
        setNavHidden(!hidden);
      }}
    />
  );
}

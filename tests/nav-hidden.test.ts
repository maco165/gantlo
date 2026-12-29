// PC の左のメニューを隠したかどうかの残し方。画面での動きは scripts/e2e-nav.mjs で見る。
import { beforeEach, describe, expect, it, vi } from 'vitest';

/** ページを開き直したのと同じように、読み込んだ値を忘れたモジュールを返す */
async function reopen() {
  vi.resetModules();
  return import('../src/lib/navHidden');
}

describe('メニューを隠したかどうか', () => {
  beforeEach(() => localStorage.clear());

  it('初めは出ている。知らない値でも出す', async () => {
    expect((await reopen()).isNavHidden()).toBe(false);
    localStorage.setItem('gantlo.nav.hidden', 'x');
    expect((await reopen()).isNavHidden()).toBe(false);
  });

  it('隠すと開き直しても隠れたまま。出すとキーごと消える', async () => {
    (await reopen()).setNavHidden(true);
    const again = await reopen();
    expect(again.isNavHidden()).toBe(true);
    again.setNavHidden(false);
    expect(localStorage.getItem(again.NAV_HIDDEN_KEY)).toBeNull();
    expect((await reopen()).isNavHidden()).toBe(false);
  });

  it('保存できないブラウザでも、開いている間は効く', async () => {
    const blocked = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    const nav = await reopen();
    nav.setNavHidden(true);
    expect(nav.isNavHidden()).toBe(true);
    blocked.mockRestore();
  });
});

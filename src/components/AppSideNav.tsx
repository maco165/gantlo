import { MobileNav } from '@astryxdesign/core/MobileNav';
import { SideNav, SideNavItem, SideNavSection } from '@astryxdesign/core/SideNav';
import { useLayoutEffect, useRef } from 'react';
import { animationHref, handbookHref, homeHref, pageHref, type Route } from '../lib/route';
import { REPO_URL, SITE_NAME } from '../lib/site';
import NavToggle from './NavToggle';
import { ExternalAnchor } from './RepoLink';

const heading = (
  <a className="nav-name display" href={homeHref}>
    {SITE_NAME}
  </a>
);

/**
 * メニューの項目。学ぶ・調べる・記録の 3 組。PC の SideNav とスマホの MobileNav で同じものを使う (下端の「このサイト」は SiteItems)。
 * コースはホームの分野の中に、3 つの模擬試験は「模擬試験」の画面の中に置く (メニューを長くしないため)
 */
function NavItems({ route }: { route: Route }) {
  const isPage = (...pages: string[]) => route.name === 'page' && pages.includes(route.page);
  return (
    <>
      <SideNavSection title="学ぶ">
        <SideNavItem label="ホーム" href={homeHref} isSelected={route.name === 'home'} />
        <SideNavItem label="復習" href={pageHref('review')} isSelected={isPage('review')} />
        <SideNavItem label="計画 (Gantt)" href={pageHref('plan')} isSelected={isPage('plan')} />
        <SideNavItem label="模擬試験" href={pageHref('exam')} isSelected={isPage('exam', 'test-exam', 'arch-exam')} />
      </SideNavSection>
      <SideNavSection title="調べる">
        <SideNavItem label="ハンドブック" href={handbookHref()} isSelected={route.name === 'handbook'} />
        <SideNavItem label="用語集" href={pageHref('glossary')} isSelected={isPage('glossary')} />
        <SideNavItem label="アニメーション" href={animationHref()} isSelected={route.name === 'animation'} />
        <SideNavItem label="試す" href={pageHref('try')} isSelected={isPage('try')} />
      </SideNavSection>
      <SideNavSection title="記録">
        <SideNavItem label="進捗" href={pageHref('progress')} isSelected={isPage('progress')} />
        <SideNavItem label="設定" href={pageHref('settings')} isSelected={isPage('settings')} />
      </SideNavSection>
    </>
  );
}

/** メニューの下端に固定する 2 つ (kcna-dojo と同じ並び) */
function SiteItems({ route }: { route: Route }) {
  return (
    <SideNavSection title="このサイト" isHeaderHidden>
      <SideNavItem label="このサイトについて" href={pageHref('about')} isSelected={route.name === 'page' && route.page === 'about'} />
      <SideNavItem label="GitHub のリポジトリ" href={REPO_URL} as={ExternalAnchor} />
    </SideNavSection>
  );
}

/** PC の左のメニュー。名前の左のボタンで隠せる (隠している間は App.tsx が描かず、戻すボタンは上の帯に出る) */
export default function AppSideNav({ route }: { route: Route }) {
  return (
    <SideNav
      header={
        <div className="nav-head">
          <NavToggle />
          {heading}
        </div>
      }
      footer={<SiteItems route={route} />}
    >
      <NavItems route={route} />
    </SideNav>
  );
}

/**
 * スマホのメニューの中身。MobileNav には footer が無いので、「このサイト」の 2 つは CSS (.mobile-nav-body__foot) で下端に留める。
 * 下端に留めた 2 つの高さを --nav-foot-h に入れ、一覧のリンクの scroll-margin-bottom に使う
 * (Tab で進んだ手元の行が、スクロールしたとき下端の 2 つの下に隠れないように)。
 * 中身が描かれたときに測るよう、MobileNav の中の部品で測る
 */
function MobileNavBody({ route }: { route: Route }) {
  const bodyRef = useRef<HTMLDivElement>(null);
  const footRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const body = bodyRef.current;
    const foot = footRef.current;
    if (!body || !foot) return;
    const sync = () => body.style.setProperty('--nav-foot-h', `${foot.offsetHeight}px`);
    sync();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(sync);
    observer.observe(foot);
    return () => observer.disconnect();
  }, []);
  return (
    <div className="mobile-nav-body" ref={bodyRef}>
      <NavItems route={route} />
      <div className="mobile-nav-body__foot" ref={footRef}>
        <SiteItems route={route} />
      </div>
    </div>
  );
}

/** スマホのメニュー。必ず左から開く (side="start") */
export function AppMobileNav({ route }: { route: Route }) {
  return (
    <MobileNav side="start" header={heading}>
      <MobileNavBody route={route} />
    </MobileNav>
  );
}

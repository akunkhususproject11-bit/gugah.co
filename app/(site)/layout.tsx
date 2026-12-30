import type { ReactNode } from 'react';
import { SvgSprite } from '@/components/site/SvgSprite';
import { SiteHeader } from '@/components/site/SiteHeader';
import { SiteNav } from '@/components/site/SiteNav';
import { Breaking } from '@/components/site/Breaking';
import { SiteFooter } from '@/components/site/SiteFooter';
import { FitScale } from '@/components/site/FitScale';
import { WaveDivider } from '@/components/site/Deco';
import { LinkHandler, PwaRegister, ToTop } from '@/components/site/DocumentClients';
import { FloatingWA } from '@/components/site/ArticleClients';
import { getBreaking, getNavCategories } from '@/lib/queries';

export const dynamic = 'force-dynamic';

export default async function SiteLayout({ children }: { children: ReactNode }) {
  const [navCats, breaking] = await Promise.all([getNavCategories(), getBreaking()]);
  return (
    <>
      <script
        dangerouslySetInnerHTML={{
          __html: "try{if(localStorage.getItem('dark'))document.body.classList.add('dark')}catch(e){}",
        }}
      />
      <SvgSprite />
      <div className="page">
        <div className="site-top">
          <SiteHeader
            categories={navCats.map((c) => ({
              id: c.id,
              name: c.name,
              slug: c.slug,
              children: c.children.map((x) => ({ id: x.id, name: x.name, slug: x.slug })),
            }))}
          />
          <SiteNav
            categories={navCats.map((c) => ({
              id: c.id,
              name: c.name,
              slug: c.slug,
              children: c.children.map((x) => ({ id: x.id, name: x.name, slug: x.slug })),
            }))}
          />
          <Breaking items={breaking.map((a) => ({ title: a.title, slug: a.slug }))} />
        </div>
        {children}
        <WaveDivider />
        <SiteFooter />
        <ToTop />
        <FloatingWA />
      </div>
      <FitScale />
      <LinkHandler />
      <PwaRegister />
    </>
  );
}

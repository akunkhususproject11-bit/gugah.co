import type { ReactNode } from 'react';
import { Icon, type IconName } from './Icon';

type Props = {
  title: string;
  subtitle: string;
  icon?: IconName;
  badge?: ReactNode;
};

/** Banner hijau di bagian atas setiap halaman CMS, mengikuti referensi UI. */
export function AdmHero({ title, subtitle, icon, badge }: Props) {
  return (
    <section className="adm-hero">
      <span className="adm-hero-photo" aria-hidden="true" />
      <div className="adm-hero-text">
        {badge && <div className="adm-hero-pill">{badge}</div>}
        <div className="adm-hero-row">
          {icon && (
            <span className="adm-hero-icon">
              <Icon name={icon} />
            </span>
          )}
          <div>
            <h1>{title}</h1>
            <p>{subtitle}</p>
          </div>
        </div>
      </div>
    </section>
  );
}

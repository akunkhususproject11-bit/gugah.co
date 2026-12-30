import { SPRITE_SVG } from './sprite';

export function SvgSprite() {
  return <div style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: SPRITE_SVG }} />;
}

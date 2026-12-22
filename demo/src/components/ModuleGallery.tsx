import { Link } from 'react-router';

import type { ModuleTile } from '../lib/site-types';

interface ModuleGalleryProps {
  tiles: ModuleTile[];
  /** Heading level of each card title. */
  as?: 'h2' | 'h3';
}

/** Live previews of each module. The whole card is one link to its page. */
function ModuleGallery({ tiles, as: Heading = 'h2' }: ModuleGalleryProps) {
  return (
    <ul className="site-gallery">
      {tiles.map((tile) => (
        <li key={tile.path} className="site-tile">
          {tile.thumbnail ? (
            <div
              className="site-tile__preview"
              // The preview is a picture of the component: not focusable, not announced.
              inert
              aria-hidden="true"
              // Markup comes from the docs data files in this repo, never from users.
              dangerouslySetInnerHTML={{ __html: tile.thumbnail }}
            />
          ) : (
            <div className="site-tile__preview site-tile__preview--empty" aria-hidden="true">
              {tile.classCount} classes
            </div>
          )}
          <div className="site-tile__body">
            <Heading className="site-tile__title">
              <Link to={tile.path} className="site-tile__link">
                {tile.name}
              </Link>
            </Heading>
            <p className="site-tile__text">{tile.summary}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}

export default ModuleGallery;

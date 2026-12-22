import { titleCase } from '../lib/format';
import { DEFAULT_THEME, THEMES, useTheme } from '../lib/theme';

/** The framework's accent themes as one row of swatches. Picking one retunes the whole site. */
function AccentPicker() {
  const [theme, setTheme] = useTheme();
  // `cyan` restores the default inside another theme. Here it would be the default twice.
  const themes = THEMES.filter((name) => name !== 'cyan');
  const chosen = theme === 'cyan' ? DEFAULT_THEME : theme;

  return (
    <div className="site-accents" role="radiogroup" aria-label="Accent theme">
      {themes.map((name) => (
        <label key={name} className="site-accents__option" title={titleCase(name)}>
          <input
            type="radio"
            name="site-accent"
            value={name}
            aria-label={titleCase(name)}
            checked={chosen === name}
            onChange={() => setTheme(name)}
          />
          <span
            className="site-accents__chip"
            // Scoped, so each swatch shows its own theme whatever the page uses.
            data-theme={name === DEFAULT_THEME ? 'cyan' : name}
          />
        </label>
      ))}
    </div>
  );
}

export default AccentPicker;

import Icon from './Icon.jsx';
import { BRAND } from '../../config/brand.js';

// The school's logo: a graduation-cap mark + the name.
export default function BrandMark({ showTagline = true }) {
  return (
    <span className="brand">
      <span className="brand__mark"><Icon name="cap" /></span>
      <span className="brand__name">
        {BRAND.name}
        {showTagline && <span className="brand__sub">{BRAND.tagline}</span>}
      </span>
    </span>
  );
}

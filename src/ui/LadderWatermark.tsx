/**
 * A watermark in the margins beside the vertical Ladder, as a manuscript's margins carry a vine: on each side a
 * stem that winds the Ladder's whole height, a tendril curling out of every bend and a leaf below it, a scrolled
 * end above and below, and a small rosette in a ring at the middle. It lives only in the gutters, which no key
 * reaches in any Mode, and it is faint, so it is felt rather than read. It takes no touches.
 */

/**
 * One bend of the vine, 40 by 72: the stem swings out and back, a tendril curls out of the bend and a leaf hangs
 * under it; the other half is the same turned about the tile's centre. Repeated down the margin as a mask.
 */
const BEND = `
  <path d="M20 0C24 6 26.5 12 26.5 18S24 30 20 36" fill="none" stroke-width="1.5"/>
  <path d="M25.8 21C30.5 20 35 16 34.6 11 34.2 6.6 29.4 5.4 27.4 8.4 26 10.6 27.6 13.2 30 12.4" fill="none" stroke-width="1.1"/>
  <path d="M25.2 27C30 26.4 33.8 29.6 35 35.4 30.2 35 26.4 32 25.2 27Z" stroke="none"/>
  <circle cx="31.6" cy="24.2" r="0.95" stroke="none"/>
`;
const TILE = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 72" fill="black" stroke="black" stroke-linecap="round">${BEND}<g transform="rotate(180 20 36)">${BEND}</g></svg>`;
const TILE_URL = `url("data:image/svg+xml,${encodeURIComponent(TILE)}")`;

/** The vine's end: the stem rises, sends a leaf inward and a tendril outward, and rolls into a scroll at the top. */
function End({ place }: { place: "top" | "bottom" }) {
  return (
    <svg className={`watermark__end watermark__end--${place}`} viewBox="0 0 40 72" fill="currentColor" stroke="currentColor" strokeLinecap="round">
      <path
        d="M20 72C20.6 58 25 48 26.2 37 27.4 25 25.4 13.4 17.6 9.6 10.4 6.2 3.8 11.2 5.6 18 7 23 13.6 24.4 15.6 20.4 17 17.4 14.8 14.4 12 15.4"
        fill="none"
        strokeWidth="1.5"
      />
      <path d="M25.6 46C31.4 42.4 35.6 35.4 34.6 27.2 30.2 30.6 26.6 37 25.6 46Z" stroke="none" />
      <path d="M21.6 58C15.6 56.6 11.2 52 11.8 46.6 12.2 43.2 16 43 16.4 45.8" fill="none" strokeWidth="1.1" />
      <circle cx="31.2" cy="11.6" r="1.1" stroke="none" />
      <circle cx="34.4" cy="15.6" r="0.9" stroke="none" />
      <circle cx="35.6" cy="20.4" r="0.7" stroke="none" />
    </svg>
  );
}

/** Four petals and four pearls in a ring, where the two runs of the vine meet. */
function Rosette() {
  const petal = "M20 7.4C22.8 11.4 23.6 14.6 22 17.4 21.4 18.4 20.6 19 20 19.6 19.4 19 18.6 18.4 18 17.4 16.4 14.6 17.2 11.4 20 7.4Z";
  return (
    <svg className="watermark__rosette" viewBox="0 0 40 40" fill="currentColor">
      <circle cx="20" cy="20" r="15.5" fill="none" stroke="currentColor" strokeWidth="1.1" />
      <circle cx="20" cy="20" r="13" fill="none" stroke="currentColor" strokeWidth="0.5" />
      {[0, 90, 180, 270].map((turn) => (
        <path key={turn} d={petal} transform={`rotate(${turn} 20 20)`} />
      ))}
      {[45, 135, 225, 315].map((turn) => (
        <circle key={turn} cx="20" cy="10.2" r="1.1" transform={`rotate(${turn} 20 20)`} />
      ))}
      <circle cx="20" cy="20" r="1.6" />
      {/* The vine runs on above and below the ring. */}
      <path d="M20 0V4.5M20 35.5V40" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

function Margin({ side }: { side: "left" | "right" }) {
  return (
    <div className={`watermark__margin watermark__margin--${side}`}>
      <End place="top" />
      <span className="watermark__vine" style={{ maskImage: TILE_URL, WebkitMaskImage: TILE_URL }} />
      <Rosette />
      <span className="watermark__vine watermark__vine--lower" style={{ maskImage: TILE_URL, WebkitMaskImage: TILE_URL }} />
      <End place="bottom" />
    </div>
  );
}

export function LadderWatermark() {
  return (
    <div className="watermark" aria-hidden="true">
      <Margin side="left" />
      <Margin side="right" />
    </div>
  );
}

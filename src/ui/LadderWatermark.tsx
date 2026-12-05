/**
 * A watermark around the vertical Ladder: acanthus scrolls in the corners, a rosette on each side, a ringed
 * medallion behind the middle (no cross in it), and a hairline with scrolled ends above and below. Faint, so it is
 * felt rather than read; it sits under the keys and takes no touches. The corner scrolls and rosettes were first
 * drawn for the design experiment.
 */

function CornerScroll({ corner }: { corner: "tl" | "tr" | "bl" | "br" }) {
  return (
    <svg className={`watermark__corner watermark__corner--${corner}`} viewBox="0 0 100 116" fill="currentColor">
      <path d="M8.5 113C11.5 104 12 92 14.5 79 17.5 63 23.5 48 33 34 44 18 60 10 81 8.5 88 8 94 9.5 98 6.5 93.5 12 87 12.5 80.5 12.2 62 13.5 46 21.5 35.5 36.5 26 50 20.2 64.5 17 80 14.2 93 13.5 105 8.5 113Z" />
      <path d="M35.5 35.5C34 21.5 26.8 10.5 16.5 9.5 9.5 8.8 5.2 14.5 6.4 21.2 7.6 27.2 13.4 29.6 18 27.4 21.4 25.8 22 21.6 19.4 19.2 17.6 17.6 14.8 18.4 14.4 20.4 16 20.2 17 21.8 16 23.2 14.4 24.8 10.6 23.2 10.4 19.6 10.2 15 13.8 12.4 17.8 13.2 24.8 14.6 30.2 24 32.8 38.5Z" />
      <path d="M27.5 44.5C26.2 36.2 22.8 31.2 18.2 31 15.6 30.9 14.2 33 15.4 35 16.4 36.6 18.6 36.2 19.2 34.4 21.6 34.8 23.6 38.6 25.4 47.5Z" />
      <path d="M41.5 27.5C44 17.5 41.5 8.2 35.5 6 31.8 4.6 28.4 7.4 29.5 10.8 30.2 13 32.6 13.4 34 11.8 33.2 9.8 34.8 8.8 36.6 10.4 39 12.8 39.2 20.2 38 30.5Z" />
      <path d="M49 20.5C52.4 13.8 53 8.4 50.4 5.4 48.2 8.8 47 14.4 45.8 22.8Z" />
      <path d="M21.8 59.5C17.2 52.8 11.4 47.6 9.8 41.4 9 38 11.4 35.8 14 36.8 15.8 37.6 16.2 39.8 14.6 41.2 13.6 39.8 12.2 40.8 12.8 43 14.2 47.4 18.8 52.2 23.6 56.5Z" />
      <path d="M16.8 74.5C12.6 67.6 8.8 60.4 9.6 53.6 10.2 50.8 12.8 51 13.4 53.8 13.8 58.8 15.8 65.8 18.6 70.8Z" />
      <path d="M12.8 92.5C10 85.4 8.6 78.4 9.8 71.8 11.4 76.8 12.6 83.8 14.4 89.2Z" />
      <path d="M13.6 95C17 89.4 21.8 86.4 26.2 87.4 23.8 90.6 19.2 91.8 14.4 98.2Z" />
      <path d="M60 14.5C71.2 11.2 82 12.2 86.2 17.2 89.2 20.8 87.2 25.8 83 26.6 79.8 27.2 77.6 24.6 78.8 22 80.8 22.8 82.8 21.4 82 18.8 79.8 15.4 71.2 15.4 57.5 18.2Z" />
      <path d="M48.5 23.2C57.6 19.4 66.8 20.2 70.6 24.4 65.8 26.4 58.2 24.4 46.2 26.8Z" />
      <path d="M34.5 39.5C46.8 31.2 60.5 29.8 66.8 36 71 40.2 69.6 46.4 64.4 48.4 60.4 49.8 57.4 46.6 59.4 43.6 61.6 44.6 63.8 43.2 63.6 40.2 61.4 35.6 50.2 35.8 32.5 43.5Z" />
      <path d="M29.8 49.2C39.6 44.4 49.4 45 53.6 50.2 55.8 53.2 53.8 57.2 49.8 57.2 49.8 54.4 48.6 52.2 45.6 51.2 40.4 49.4 33.8 50.4 27.6 53.4Z" />
      <path d="M21.8 65.5C32.6 57.8 43.2 58.6 46.6 65 49 70 45.8 76.2 40.4 77 36.4 77.4 34 74.2 35.4 71.2 37.4 72.2 40.4 71.8 41.6 68.8 42.6 64.6 35.2 62.6 20.2 69.6Z" />
      <path d="M17.6 79.5C24.2 75.8 30.2 77.4 32.4 81.6 28 82.6 22.8 80.6 16.4 83Z" />
    </svg>
  );
}

/** Four pointed petals around a small lozenge. */
function Rosette({ className }: { className: string }) {
  const petal = "M20 2.5C23.8 8.5 26.2 12 24.6 16.6 23.6 18.6 21.8 19.5 20 20 18.2 19.5 16.4 18.6 15.4 16.6 13.8 12 16.2 8.5 20 2.5Z";
  return (
    <svg className={className} viewBox="0 0 40 40" fill="currentColor" fillOpacity="0.3" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round">
      {[0, 90, 180, 270].map((turn) => (
        <path key={turn} d={petal} transform={`rotate(${turn} 20 20)`} />
      ))}
      <path d="M20 16.8 23.2 20 20 23.2 16.8 20Z" fillOpacity="0" />
    </svg>
  );
}

/** Two rings with a band of pearls between them, and a small lozenge at each quarter. */
function Medallion() {
  const pearls = Array.from({ length: 60 }, (_, i) => {
    const a = (i / 60) * 2 * Math.PI;
    return <circle key={i} cx={100 + 89 * Math.cos(a)} cy={100 + 89 * Math.sin(a)} r="1.25" />;
  });
  return (
    <svg className="watermark__medallion" viewBox="0 0 200 200" fill="currentColor">
      <g fill="none" stroke="currentColor">
        <circle cx="100" cy="100" r="96" strokeWidth="0.8" />
        <circle cx="100" cy="100" r="93.2" strokeWidth="0.35" />
        <circle cx="100" cy="100" r="84.8" strokeWidth="0.35" />
        <circle cx="100" cy="100" r="82" strokeWidth="0.8" />
      </g>
      {pearls}
      {[0, 90, 180, 270].map((turn) => (
        <path key={turn} d="M100 0 103.4 4 100 8 96.6 4Z" transform={`rotate(${turn} 100 100)`} />
      ))}
    </svg>
  );
}

/** A hairline with a scroll at each end and a rosette in the middle. */
function Rule({ place }: { place: "top" | "bottom" }) {
  return (
    <div className={`watermark__rule watermark__rule--${place}`}>
      <svg className="watermark__scroll" viewBox="0 0 18 12" fill="none" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round">
        <path d="M18 5.8C13.6 5.8 12 2 7.5 2 3.6 2 1.4 4.7 2.3 7.7 3.1 10.2 6.2 10.6 7.8 9 9 7.8 8.6 6.1 7 5.8 5.8 5.6 5.2 6.8 6 7.4" />
      </svg>
      <span className="watermark__line" />
      <Rosette className="watermark__knot" />
      <span className="watermark__line" />
      <svg className="watermark__scroll watermark__scroll--end" viewBox="0 0 18 12" fill="none" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round">
        <path d="M18 5.8C13.6 5.8 12 2 7.5 2 3.6 2 1.4 4.7 2.3 7.7 3.1 10.2 6.2 10.6 7.8 9 9 7.8 8.6 6.1 7 5.8 5.8 5.6 5.2 6.8 6 7.4" />
      </svg>
    </div>
  );
}

export function LadderWatermark() {
  return (
    <div className="watermark" aria-hidden="true">
      <Medallion />
      <CornerScroll corner="tl" />
      <CornerScroll corner="tr" />
      <CornerScroll corner="bl" />
      <CornerScroll corner="br" />
      <Rosette className="watermark__side watermark__side--left" />
      <Rosette className="watermark__side watermark__side--right" />
      <Rule place="top" />
      <Rule place="bottom" />
    </div>
  );
}

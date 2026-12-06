/**
 * A watermark around the vertical Ladder: an acanthus scroll in each corner and a rosette in a ring on each side.
 * The scrolls were first drawn for the design experiment. They stand in the gutters between the screen's edge and
 * the keys, as large as the gutters allow, and only the thin top arm of each reaches out over the space above the
 * first key and below the last. Faint, so it is felt rather than read; it takes no touches.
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

/** Four petals and four pearls in a ring, at the middle of each side. */
function Rosette({ side }: { side: "left" | "right" }) {
  const petal = "M20 7.4C22.8 11.4 23.6 14.6 22 17.4 21.4 18.4 20.6 19 20 19.6 19.4 19 18.6 18.4 18 17.4 16.4 14.6 17.2 11.4 20 7.4Z";
  return (
    <svg className={`watermark__rosette watermark__rosette--${side}`} viewBox="0 0 40 40" fill="currentColor">
      <circle cx="20" cy="20" r="15.5" fill="none" stroke="currentColor" strokeWidth="1.1" />
      <circle cx="20" cy="20" r="13" fill="none" stroke="currentColor" strokeWidth="0.5" />
      {[0, 90, 180, 270].map((turn) => (
        <path key={turn} d={petal} transform={`rotate(${turn} 20 20)`} />
      ))}
      {[45, 135, 225, 315].map((turn) => (
        <circle key={turn} cx="20" cy="10.2" r="1.1" transform={`rotate(${turn} 20 20)`} />
      ))}
      <circle cx="20" cy="20" r="1.6" />
    </svg>
  );
}

export function LadderWatermark() {
  return (
    <div className="watermark" aria-hidden="true">
      <CornerScroll corner="tl" />
      <CornerScroll corner="tr" />
      <CornerScroll corner="bl" />
      <CornerScroll corner="br" />
      <Rosette side="left" />
      <Rosette side="right" />
    </div>
  );
}

export type Place = 'town' | 'suburb' | 'country';

const windows = (x: number, y: number, columns: number, rows: number) =>
  Array.from({ length: columns * rows }, (_, i) => {
    const column = i % columns;
    return `M${x + column * 9} ${y + Math.floor(i / columns) * 11}h5v6h-5Z`;
  }).join('');

const tree = (x: number, size: number) =>
  `M${x - 1.5} 100V${100 - size}h3V100ZM${x} ${100 - size * 2.6}a${size * 0.8} ${size} 0 1 1-.1 0Z`;

const home = (x: number, width: number, height: number) =>
  `M${x - 4} ${100 - height}L${x + width / 2} ${100 - height - width * 0.45}L${x + width + 4} ${100 - height}H${x + width}V100H${x}V${100 - height}Z`;

/** Dvě vrstvy krajiny: vzdálená je světlejší, blízká má i detaily. */
const PLACES: Readonly<Record<Place, { far: string; near: string; lights: string }>> = {
  town: {
    far: 'M0 100V62h26V44h22v18h20V30h24v32h18V48h26v52ZM160 100V40h26v18h20V22h22v36h24V46h28v54Z',
    near: `M18 100V58h34v42ZM60 100V36h36v64ZM104 100V66h40v34ZM176 100V52h36v48ZM220 100V30h32v70ZM260 100V62h40v38Z${tree(156, 11)}`,
    lights: `${windows(23, 64, 3, 3)}${windows(65, 43, 3, 5)}${windows(109, 72, 4, 2)}${windows(181, 59, 3, 3)}${windows(225, 37, 3, 5)}${windows(265, 69, 3, 2)}`,
  },
  suburb: {
    far: 'M0 100V78q40-26 90-8t100-10 110 6v34Z',
    near: `${home(24, 44, 26)}${home(112, 52, 30)}${home(214, 46, 27)}${tree(92, 12)}${tree(188, 14)}${tree(280, 11)}`,
    lights: `${windows(32, 82, 1, 1)}${windows(51, 82, 1, 1)}${windows(122, 80, 1, 1)}${windows(147, 80, 1, 1)}${windows(223, 82, 1, 1)}${windows(243, 82, 1, 1)}`,
  },
  country: {
    far: 'M0 100V70q60-34 130-4t170-14v48Z',
    near: `M0 100V88q70-16 150-4t150-4v20Z${tree(40, 14)}${tree(66, 10)}${home(196, 38, 26)}${tree(256, 13)}`,
    lights: `${windows(204, 82, 1, 1)}${windows(221, 82, 1, 1)}`,
  },
};

/** Silueta krajiny; barvu dostává z `currentColor`, takže ladí s kartou, na které leží. */
export function Skyline({ place, className = '' }: { place: Place; className?: string }) {
  const { far, near, lights } = PLACES[place];
  return (
    <svg
      viewBox="0 0 300 100"
      preserveAspectRatio="xMaxYMax meet"
      aria-hidden="true"
      className={`pointer-events-none ${className}`}
    >
      <path d={far} fill="currentColor" opacity="0.35" />
      <path d={near} fill="currentColor" opacity="0.7" />
      <path d={lights} fill="var(--color-paper)" opacity="0.16" />
    </svg>
  );
}

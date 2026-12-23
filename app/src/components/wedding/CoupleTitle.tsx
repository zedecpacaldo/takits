/**
 * The couple's names laid out like the invitation: "Alex" top-left, a small
 * "&" tucked under it, and "Jamie" dropped to the lower right.
 *
 * Every offset is in `em` (measured from the invitation artwork, where the
 * letters are ~102px), so the whole arrangement scales with the font size.
 * Render it inside an element using the `font-couple` family.
 * Names that don't split into exactly two parts are shown on one line.
 */
export function CoupleTitle({ names }: { names: string }) {
  const parts = names
    .split(/\s*&\s*|\s+and\s+/i)
    .map((part) => part.trim())
    .filter(Boolean);

  if (parts.length !== 2) return <>{names}</>;

  const [first, second] = parts;

  return (
    <>
      <span className="sr-only">{names}</span>
      <span
        aria-hidden
        className="relative mx-auto block w-fit whitespace-nowrap text-left leading-none"
      >
        <span className="block">{first}</span>
        {/* offsets are in the "&"'s own em (0.6 of the names), hence the /0.6 */}
        <span className="absolute left-[3.28em] top-[1.32em] text-[0.6em]">&amp;</span>
        <span className="ml-[1.79em] mt-[0.38em] block">{second}</span>
      </span>
    </>
  );
}

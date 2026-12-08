import { computeScene, EXPRESSIONS, type PersonaExpression, restInput } from 'persona-avatar/web';
import { useLayoutEffect, useMemo, useRef, useState } from 'react';

/**
 * An expression's two eyes, drawn by the library itself. The box is measured from the drawn path
 * (its arcs included), then squared up round the eyes' centre, so wide, tall and fallen eyes all
 * fit whole and sit in the same place.
 */
export function Eyes({ name, size = 30 }: { name: PersonaExpression; size?: number }) {
  const d = useMemo(() => computeScene({ ...restInput(), face: EXPRESSIONS[name] }).eyes, [name]);
  const path = useRef<SVGPathElement>(null);
  const [box, setBox] = useState<string | null>(null);

  useLayoutEffect(() => {
    const b = path.current?.getBBox();
    if (!b?.width) return;
    const side = Math.max(b.width * 1.12, b.height * 2);
    const cx = b.x + b.width / 2;
    const cy = b.y + b.height / 2;
    setBox(`${cx - side / 2} ${cy - side / 2} ${side} ${side}`);
  }, []);

  return (
    <svg
      className="eyes"
      viewBox={box ?? '0 0 1 1'}
      width={size}
      height={size}
      aria-hidden
      style={{ visibility: box ? 'visible' : 'hidden' }}
    >
      <path ref={path} d={d} fill="currentColor" />
    </svg>
  );
}

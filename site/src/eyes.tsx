import { computeScene, EXPRESSIONS, type PersonaExpression, restInput } from 'persona-avatar/web';
import { useMemo } from 'react';

/** The box round both eyes at rest, with room for the widest expression. */
const VIEWBOX = (() => {
  const n = (computeScene(restInput()).eyes.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);
  const xs = n.filter((_, i) => i % 2 === 0);
  const ys = n.filter((_, i) => i % 2 === 1);
  const x0 = Math.min(...xs);
  const y0 = Math.min(...ys);
  const w = Math.max(...xs) - x0;
  const h = Math.max(...ys) - y0;
  const pad = h * 0.3;
  return { x: x0 - pad, y: y0 - pad, w: w + pad * 2, h: h + pad * 2 };
})();

/** An expression's two eyes, drawn by the library itself and cropped tight. */
export function Eyes({ name, size = 30 }: { name: PersonaExpression; size?: number }) {
  const d = useMemo(() => computeScene({ ...restInput(), face: EXPRESSIONS[name] }).eyes, [name]);
  return (
    <svg
      className="eyes"
      viewBox={`${VIEWBOX.x} ${VIEWBOX.y} ${VIEWBOX.w} ${VIEWBOX.h}`}
      width={size}
      height={(size * VIEWBOX.h) / VIEWBOX.w}
      aria-hidden
    >
      <path d={d} fill="currentColor" />
    </svg>
  );
}

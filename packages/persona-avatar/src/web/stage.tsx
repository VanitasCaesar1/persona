import { useMotionValue } from 'motion/react';
import type { CSSProperties } from 'react';
import type { PersonaPalette } from '../core/theme';
import { PersonaJoystick } from './joystick';
import { Persona } from './persona';
import { usePalette } from './theme';

export interface PersonaStageProps {
  /** Width of the persona in CSS pixels. Default 300. */
  size?: number;
  idle?: boolean;
  palette?: Partial<PersonaPalette>;
  className?: string;
  style?: CSSProperties;
}

/** The persona with its joystick underneath, each with its own values. */
export function PersonaStage({
  size = 300,
  idle,
  palette: override,
  className,
  style,
}: PersonaStageProps) {
  const palette = usePalette(override);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  return (
    <div
      className={className}
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 8,
        padding: '20px 0 28px',
        borderRadius: 32,
        background: palette.stage,
        overflow: 'hidden',
        ...style,
      }}
    >
      <Persona x={x} y={y} size={size} idle={idle} palette={override} />
      <PersonaJoystick x={x} y={y} palette={override} />
    </div>
  );
}

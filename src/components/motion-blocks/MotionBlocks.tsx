import {
  useEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type MouseEvent,
  type ReactNode,
} from 'react';
import { motion, useMotionValue, useSpring } from 'motion/react';

const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#$%&*+';

interface DecryptedTextProps {
  text: string;
  className?: string;
  speedMs?: number;
}

/**
 * ReactBits-inspired character-scramble reveal block.
 */
export function DecryptedText({
  text,
  className = '',
  speedMs = 22,
}: DecryptedTextProps) {
  const [rendered, setRendered] = useState(text);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setRendered(text);
      return;
    }

    let frame = 0;
    const totalFrames = Math.min(18, Math.max(8, text.length));
    const timer = window.setInterval(() => {
      frame += 1;
      const revealRatio = frame / totalFrames;
      const revealedCount = Math.floor(revealRatio * text.length);

      let out = '';
      for (let i = 0; i < text.length; i++) {
        const ch = text[i];
        if (ch === ' ' || i < revealedCount) {
          out += ch;
        } else {
          out += GLYPHS[(i * 7 + frame * 3) % GLYPHS.length];
        }
      }
      setRendered(out);

      if (frame >= totalFrames) {
        window.clearInterval(timer);
        setRendered(text);
      }
    }, speedMs);

    return () => window.clearInterval(timer);
  }, [text, speedMs]);

  return <span className={className}>{rendered}</span>;
}

interface SpotlightSurfaceProps {
  children: ReactNode;
  accentHex: string;
  className?: string;
}

/**
 * ReactBits-inspired pointer-tracked radial specular surface (no backdrop-filter over WebGL).
 */
export function SpotlightSurface({
  children,
  accentHex,
  className = '',
}: SpotlightSurfaceProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [spot, setSpot] = useState({ x: 50, y: 50, active: false });

  const handleMouseMove = (e: MouseEvent<HTMLDivElement>) => {
    const rect = ref.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return;
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    setSpot({ x, y, active: true });
  };

  return (
    <div
      ref={ref}
      onMouseMove={handleMouseMove}
      onMouseLeave={() => setSpot((s) => ({ ...s, active: false }))}
      style={{
        backgroundImage: spot.active
          ? `radial-gradient(280px circle at ${spot.x}% ${spot.y}%, ${accentHex}20, transparent 70%)`
          : undefined,
      }}
      className={`relative border border-white/12 bg-[#070b14]/92 shadow-2xl transition-colors duration-200 ${className}`}
    >
      {children}
    </div>
  );
}

interface MagneticButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
  strength?: number;
}

/**
 * ReactBits-inspired spring-physics magnetic micro-displacement button.
 */
export function MagneticButton({
  children,
  className = '',
  strength = 0.22,
  onClick,
  ...rest
}: MagneticButtonProps) {
  const ref = useRef<HTMLButtonElement | null>(null);
  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const springX = useSpring(rawX, { stiffness: 320, damping: 24, mass: 0.5 });
  const springY = useSpring(rawY, { stiffness: 320, damping: 24, mass: 0.5 });

  const handleMove = (e: MouseEvent<HTMLButtonElement>) => {
    const rect = ref.current?.getBoundingClientRect();
    if (!rect) return;
    const dx = e.clientX - (rect.left + rect.width / 2);
    const dy = e.clientY - (rect.top + rect.height / 2);
    rawX.set(dx * strength);
    rawY.set(dy * strength);
  };

  const handleLeave = () => {
    rawX.set(0);
    rawY.set(0);
  };

  return (
    <motion.button
      ref={ref}
      style={{ x: springX, y: springY }}
      whileTap={{ scale: 0.96 }}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      onClick={onClick}
      className={className}
      {...(rest as Record<string, unknown>)}
    >
      {children}
    </motion.button>
  );
}

interface SparkBurstOverlayProps {
  burstNonce: number;
  accentHex: string;
}

/**
 * ReactBits-inspired ClickSpark radial burst feedback on major weapon/core triggers.
 */
export function SparkBurstOverlay({
  burstNonce,
  accentHex,
}: SparkBurstOverlayProps) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (burstNonce === 0) return;
    setVisible(true);
    const t = window.setTimeout(() => setVisible(false), 520);
    return () => window.clearTimeout(t);
  }, [burstNonce]);

  if (!visible) return null;

  const rays = [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330];

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-20 flex items-center justify-center overflow-hidden"
    >
      <motion.svg
        key={burstNonce}
        viewBox="0 0 240 240"
        className="h-72 w-72"
        initial={{ opacity: 0.95, scale: 0.45 }}
        animate={{ opacity: 0, scale: 1.55 }}
        transition={{ duration: 0.48, ease: [0.16, 1, 0.3, 1] }}
      >
        {rays.map((deg) => {
          const rad = (deg * Math.PI) / 180;
          const x1 = 120 + Math.cos(rad) * 44;
          const y1 = 120 + Math.sin(rad) * 44;
          const x2 = 120 + Math.cos(rad) * 108;
          const y2 = 120 + Math.sin(rad) * 108;
          return (
            <line
              key={deg}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke={accentHex}
              strokeWidth="2.5"
              strokeLinecap="round"
            />
          );
        })}
      </motion.svg>
    </div>
  );
}

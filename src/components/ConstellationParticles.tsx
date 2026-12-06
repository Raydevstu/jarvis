import { useEffect, useRef } from 'react';
import { PALETTES, type SuitState } from '../logic/jarvisCommands';
import {
  stepConstellationParticles,
  type ConstellationNode,
} from '../logic/suitKinematics';

interface ConstellationParticlesProps {
  suitState: SuitState;
}

const NODE_COUNT = 82;
const LINK_DISTANCE = 155;

export function ConstellationParticles({ suitState }: ConstellationParticlesProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef<SuitState>(suitState);

  useEffect(() => {
    stateRef.current = suitState;
  }, [suitState]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const isReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let width = window.innerWidth;
    let height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const nodes: ConstellationNode[] = Array.from({ length: NODE_COUNT }, (_, i) => {
      const golden = (i * 0.6180339887) % 1;
      const bandY = ((i * 37) % 100) / 100;
      return {
        x: golden * width,
        y: bandY * height,
        vx: (((i * 13) % 11) - 5) * 3,
        vy: (((i * 17) % 11) - 5) * 3,
        radius: 1.5 + (i % 3) * 0.75,
        phase: (i * 0.371) % 1,
        tone: i % 2 === 0 ? 'accent' : 'primary',
      };
    });

    let pointerX = width * 0.5;
    let pointerY = height * 0.5;
    let lastBurstNonce = stateRef.current.burstNonce;
    let burstImpulse = 0;

    const onPointerMove = (e: PointerEvent) => {
      pointerX = e.clientX;
      pointerY = e.clientY;
    };

    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    let lastMs = performance.now();
    let elapsed = 0;
    let rafId = 0;
    let timerId = 0;
    let disposed = false;

    const drawFrame = () => {
      if (disposed) return;
      const nowMs = performance.now();
      const dt = Math.min(Math.max((nowMs - lastMs) / 1000, 0.001), 0.05);
      lastMs = nowMs;
      elapsed += dt;

      const st = stateRef.current;
      const palette = PALETTES[st.palette];

      if (st.burstNonce !== lastBurstNonce) {
        lastBurstNonce = st.burstNonce;
        burstImpulse = st.activeBurst === 'unibeam' ? 1.4 : 0.9;
      }
      burstImpulse = Math.max(0, burstImpulse - dt * 1.8);

      if (!isReducedMotion) {
        stepConstellationParticles({
          nodes,
          width,
          height,
          mode: st.particles,
          dt,
          elapsed,
          pointerX,
          pointerY,
          burstImpulse,
        });
      }

      ctx.clearRect(0, 0, width, height);

      // Draw faint constellation links between neighboring nodes
      ctx.lineWidth = 0.7;
      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i];
        for (let j = i + 1; j < nodes.length; j++) {
          const b = nodes[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const dist = Math.hypot(dx, dy);
          if (dist < LINK_DISTANCE) {
            const alpha = (1 - dist / LINK_DISTANCE) * 0.16;
            ctx.strokeStyle =
              a.tone === 'accent'
                ? `rgba(148, 235, 210, ${alpha.toFixed(3)})`
                : `rgba(255, 86, 98, ${(alpha * 0.85).toFixed(3)})`;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }
      }

      // Draw glowing nodes
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        const color = n.tone === 'accent' ? palette.uiAccent : palette.uiPrimary;

        // Soft outer halo
        ctx.globalAlpha = 0.16;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.radius * 3.4, 0, Math.PI * 2);
        ctx.fill();

        // Crisp core dot
        ctx.globalAlpha = 0.82;
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      if (!isReducedMotion) {
        timerId = window.setTimeout(() => {
          rafId = requestAnimationFrame(drawFrame);
        }, 28);
      }
    };

    drawFrame();

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      clearTimeout(timerId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-10 h-full w-full"
    />
  );
}

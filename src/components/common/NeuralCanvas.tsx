import React, { useEffect, useRef } from 'react';
import { useShadowStore } from '../../stores/useShadowStore';

interface Particle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
}

export const NeuralCanvas: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const enabled = useShadowStore((s) => s.settings.neuralBackground);
  const theme = useShadowStore((s) => s.settings.themeVariant);
  const isAgitated = useShadowStore((s) => s.isNeuralAgitated || s.isStreaming);
  const mouseRef = useRef({ x: -1000, y: -1000, radius: 200 });

  useEffect(() => {
    if (!enabled) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId: number;
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const handleResize = () => {
      if (!canvas) return;
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    window.addEventListener('resize', handleResize);

    const handleMouseMove = (e: MouseEvent) => {
      mouseRef.current.x = e.clientX;
      mouseRef.current.y = e.clientY;
    };
    window.addEventListener('mousemove', handleMouseMove);

    const primaryAccent = theme === 'neon-magenta' ? '#D946EF' : theme === 'quantum-green' ? '#10B981' : '#00F5FF';
    const secondaryAccent = theme === 'neon-magenta' ? '#00F5FF' : theme === 'quantum-green' ? '#00F5FF' : '#D946EF';

    const count = Math.min(Math.floor((width * height) / 13000), 90);
    const particles: Particle[] = [];

    for (let i = 0; i < count; i++) {
      particles.push({
        x: Math.random() * width,
        y: Math.random() * height,
        z: Math.random() * 2 + 1,
        vx: (Math.random() - 0.5) * 0.45,
        vy: (Math.random() - 0.5) * 0.45,
        size: Math.random() * 2.2 + 1,
        color: Math.random() > 0.65 ? secondaryAccent : primaryAccent,
        alpha: Math.random() * 0.6 + 0.25
      });
    }

    const render = () => {
      ctx.clearRect(0, 0, width, height);

      // Speed multiplier & agitation bloom when model thinking/streaming
      const speedMult = isAgitated ? 2.8 : 1.0;
      const maxConnDist = isAgitated ? 155 : 125;

      // Draw subtle radial caustics around cursor
      if (mouseRef.current.x > 0) {
        const radGrad = ctx.createRadialGradient(
          mouseRef.current.x,
          mouseRef.current.y,
          0,
          mouseRef.current.x,
          mouseRef.current.y,
          isAgitated ? 380 : 300
        );
        radGrad.addColorStop(0, isAgitated ? 'rgba(0, 245, 255, 0.08)' : theme === 'neon-magenta' ? 'rgba(217, 70, 239, 0.04)' : 'rgba(0, 245, 255, 0.04)');
        radGrad.addColorStop(1, 'rgba(10, 10, 10, 0)');
        ctx.fillStyle = radGrad;
        ctx.fillRect(0, 0, width, height);
      }

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.x += p.vx * (3 / p.z) * speedMult;
        p.y += p.vy * (3 / p.z) * speedMult;

        if (p.x < 0) p.x = width;
        if (p.x > width) p.x = 0;
        if (p.y < 0) p.y = height;
        if (p.y > height) p.y = 0;

        // Mouse reaction
        const dx = mouseRef.current.x - p.x;
        const dy = mouseRef.current.y - p.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < mouseRef.current.radius) {
          const force = (mouseRef.current.radius - dist) / mouseRef.current.radius;
          p.x -= dx * force * (isAgitated ? 0.04 : 0.02);
          p.y -= dy * force * (isAgitated ? 0.04 : 0.02);
        }

        ctx.beginPath();
        ctx.arc(p.x, p.y, (p.size / p.z) * (isAgitated ? 1.3 : 1), 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.globalAlpha = isAgitated ? Math.min(p.alpha * 1.5, 0.95) : p.alpha;
        ctx.shadowBlur = isAgitated ? 14 : 8;
        ctx.shadowColor = p.color;
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.globalAlpha = 1;

        // Synapse connecting lines
        for (let j = i + 1; j < particles.length; j++) {
          const p2 = particles[j];
          const dist2 = Math.sqrt((p.x - p2.x) ** 2 + (p.y - p2.y) ** 2);

          if (dist2 < maxConnDist) {
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(p2.x, p2.y);
            const lineAlpha = (1 - dist2 / maxConnDist) * (isAgitated ? 0.35 : 0.2);
            ctx.strokeStyle = primaryAccent;
            ctx.globalAlpha = lineAlpha;
            ctx.lineWidth = isAgitated ? 1.2 : 1;
            ctx.stroke();
            ctx.globalAlpha = 1;
          }
        }
      }

      animationFrameId = requestAnimationFrame(render);
    };

    render();

    return () => {
      cancelAnimationFrame(animationFrameId);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('mousemove', handleMouseMove);
    };
  }, [enabled, theme, isAgitated]);

  if (!enabled) return null;

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 pointer-events-none z-0 opacity-85 transition-opacity duration-500"
    />
  );
};

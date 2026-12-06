import { useEffect, useRef } from 'react';
import { RUNNER_CHARACTERS } from '../data/themes';
import type { RunnerId } from '../types/app';

export function drawRunnerCharacter(
  ctx: CanvasRenderingContext2D,
  runnerId: RunnerId,
  x: number,
  topY: number,
  width: number,
  height: number,
  sliding: boolean,
  runPhase: number,
): void {
  const char = RUNNER_CHARACTERS.find((c) => c.id === runnerId) || RUNNER_CHARACTERS[0];

  // Motion speed trail
  ctx.fillStyle = char.trailColor;
  for (let i = 1; i <= 3; i++) {
    const trailW = Math.max(8, width * 0.55 - i * 4);
    const trailH = Math.max(10, height * 0.65 - i * 4);
    ctx.beginPath();
    ctx.roundRect(x - i * 11, topY + (height - trailH) / 2, trailW, trailH, 6);
    ctx.fill();
  }

  // Phoenix / wings behind torso
  if (char.accessory === 'wings') {
    const flap = Math.sin(runPhase * 2.4) * 5;
    ctx.fillStyle = char.trimColor;
    ctx.beginPath();
    ctx.moveTo(x + 2, topY + height * 0.38);
    ctx.lineTo(x - 16, topY + 4 + flap);
    ctx.lineTo(x - 8, topY + height * 0.68);
    ctx.closePath();
    ctx.fill();
  }

  // Main character body
  ctx.fillStyle = char.bodyColor;
  ctx.beginPath();
  ctx.roundRect(x, topY, width, height, 8);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  // Trim stripe
  ctx.fillStyle = char.trimColor;
  ctx.fillRect(x + 3, topY + Math.floor(height * 0.58), width - 6, 4);

  // Accessory headgear
  if (!sliding) {
    ctx.fillStyle = char.trimColor;
    if (char.accessory === 'headband') {
      ctx.fillRect(x - 1, topY + 5, width + 2, 4);
      ctx.fillRect(x - 7, topY + 6, 7, 3);
    } else if (char.accessory === 'crown') {
      ctx.beginPath();
      ctx.moveTo(x + 4, topY);
      ctx.lineTo(x + 8, topY - 7);
      ctx.lineTo(x + 15, topY - 1);
      ctx.lineTo(x + 22, topY - 7);
      ctx.lineTo(x + width - 4, topY);
      ctx.closePath();
      ctx.fill();
    } else if (char.accessory === 'pumpkin') {
      ctx.fillStyle = '#15803d';
      ctx.fillRect(x + width / 2 - 2, topY - 6, 5, 7);
    } else if (char.accessory === 'santa') {
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.moveTo(x + 2, topY);
      ctx.lineTo(x + width / 2 - 2, topY - 10);
      ctx.lineTo(x + width - 3, topY);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(x + width / 2 - 2, topY - 10, 3.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (char.accessory === 'ears') {
      ctx.beginPath();
      ctx.moveTo(x + 4, topY + 1);
      ctx.lineTo(x + 8, topY - 9);
      ctx.lineTo(x + 13, topY + 1);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(x + width - 13, topY + 1);
      ctx.lineTo(x + width - 8, topY - 9);
      ctx.lineTo(x + width - 4, topY + 1);
      ctx.closePath();
      ctx.fill();
    } else if (char.accessory === 'samurai') {
      ctx.beginPath();
      ctx.moveTo(x + width / 2, topY - 2);
      ctx.lineTo(x + 2, topY - 10);
      ctx.lineTo(x + 7, topY);
      ctx.moveTo(x + width / 2, topY - 2);
      ctx.lineTo(x + width - 2, topY - 10);
      ctx.lineTo(x + width - 7, topY);
      ctx.fill();
    } else if (char.accessory === 'helmet') {
      ctx.strokeStyle = char.trimColor;
      ctx.lineWidth = 2.5;
      ctx.strokeRect(x + 1, topY + 1, width - 2, height * 0.45);
    } else if (char.accessory === 'ninja') {
      ctx.fillRect(x - 1, topY + 4, width + 2, 5);
      ctx.fillRect(x - 9, topY + 5, 9, 3);
    } else if (char.accessory === 'goggles') {
      ctx.fillRect(x + width - 14, topY + 6, 12, 8);
    }
  }

  // Visor / eyes
  ctx.fillStyle = char.visorColor;
  ctx.beginPath();
  ctx.roundRect(x + width - 12, topY + (sliding ? 6 : 10), 8, 5, 2);
  ctx.fill();

  // Animated running feet
  const stride = sliding ? 0 : Math.sin(runPhase) * 4;
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(x + 5 + stride, topY + height - 2, 6, 4);
  ctx.fillRect(x + width - 11 - stride, topY + height - 2, 6, 4);
}

export function RunnerCharacterPreview({
  runnerId,
  width = 112,
  height = 84,
}: {
  runnerId: RunnerId;
  width?: number;
  height?: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, width, height);
    const char = RUNNER_CHARACTERS.find((c) => c.id === runnerId) || RUNNER_CHARACTERS[0];

    // Ground platform subtle glow
    const grad = ctx.createRadialGradient(width / 2, height - 12, 4, width / 2, height - 12, 38);
    grad.addColorStop(0, char.trailColor);
    grad.addColorStop(1, 'transparent');
    ctx.fillStyle = grad;
    ctx.fillRect(0, height - 26, width, 26);

    drawRunnerCharacter(ctx, runnerId, Math.round(width / 2 - 14), Math.round(height / 2 - 22), 30, 48, false, 0.8);
  }, [height, runnerId, width]);

  return (
    <canvas
      ref={canvasRef}
      width={width}
      height={height}
      aria-hidden="true"
      className="block mx-auto"
    />
  );
}

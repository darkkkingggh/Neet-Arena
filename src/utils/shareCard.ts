import { QuizSessionSummary } from '../types';

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/**
 * Generates an on-device downloadable Aurora Liquid Glass PNG scoreboard card
 * using HTML5 Canvas so it works 100% offline with zero network calls.
 */
export function downloadScoreboardCardPng(
  session: QuizSessionSummary,
  accuracyPct: number,
  avgTimeSec: number,
  rankTier: string
): void {
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Deep Midnight Borealis Aurora backdrop
  const bg = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
  bg.addColorStop(0, '#071326');
  bg.addColorStop(0.5, '#081020');
  bg.addColorStop(1, '#120C28');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Soft aurora orbs
  const orb1 = ctx.createRadialGradient(220, 220, 20, 220, 220, 440);
  orb1.addColorStop(0, 'rgba(56, 189, 248, 0.34)');
  orb1.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = orb1;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const orb2 = ctx.createRadialGradient(900, 320, 20, 900, 320, 420);
  orb2.addColorStop(0, 'rgba(139, 92, 246, 0.32)');
  orb2.addColorStop(1, 'rgba(139, 92, 246, 0)');
  ctx.fillStyle = orb2;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const orb3 = ctx.createRadialGradient(480, 1140, 20, 480, 1140, 460);
  orb3.addColorStop(0, 'rgba(16, 185, 129, 0.24)');
  orb3.addColorStop(1, 'rgba(16, 185, 129, 0)');
  ctx.fillStyle = orb3;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Brand emblem
  const brandGrad = ctx.createLinearGradient(84, 78, 140, 134);
  brandGrad.addColorStop(0, '#0EA5E9');
  brandGrad.addColorStop(1, '#6366F1');
  drawRoundedRect(ctx, 84, 78, 56, 56, 16);
  ctx.fillStyle = brandGrad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 32px "Outfit", "Plus Jakarta Sans", sans-serif';
  ctx.fillText('N', 101, 118);

  ctx.fillStyle = '#F8FAFC';
  ctx.font = '800 32px "Outfit", "Plus Jakarta Sans", sans-serif';
  ctx.fillText('NEET PYQ Arena', 158, 110);

  ctx.fillStyle = '#94A3B8';
  ctx.font = '600 22px "IBM Plex Mono", monospace';
  ctx.fillText(`${rankTier}  ·  ${new Date(session.completed_at).toLocaleDateString()}`, 158, 142);

  // Session title
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 44px "Outfit", "Plus Jakarta Sans", sans-serif';
  ctx.fillText(session.title.slice(0, 36), 84, 236);

  // Liquid Glass Hero Score Chamber
  drawRoundedRect(ctx, 84, 280, 912, 310, 32);
  const heroGrad = ctx.createLinearGradient(84, 280, 996, 590);
  heroGrad.addColorStop(0, 'rgba(255, 255, 255, 0.14)');
  heroGrad.addColorStop(1, 'rgba(56, 189, 248, 0.12)');
  ctx.fillStyle = heroGrad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#7DD3FC';
  ctx.font = '600 22px "IBM Plex Mono", monospace';
  ctx.fillText('Final Score (+4 / -1)', 132, 354);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 136px "Outfit", "Plus Jakarta Sans", sans-serif';
  ctx.fillText(`${session.score}`, 132, 510);

  const scoreWidth = ctx.measureText(`${session.score}`).width;
  ctx.fillStyle = '#94A3B8';
  ctx.font = '700 54px "IBM Plex Mono", monospace';
  ctx.fillText(` / ${session.max_score}`, 132 + scoreWidth + 10, 510);

  // Frosted Glass Metrics Grid
  const stats = [
    { label: 'Correct', val: `${session.correct_count}`, color: '#34D399' },
    { label: 'Wrong', val: `${session.wrong_count}`, color: '#FB7185' },
    { label: 'Skipped', val: `${session.skipped_count}`, color: '#94A3B8' },
    { label: 'Accuracy', val: `${accuracyPct}%`, color: '#38BDF8' },
    { label: 'Avg Pace', val: `${avgTimeSec}s / Q`, color: '#F8FAFC' },
    {
      label: 'Total Time',
      val: `${Math.floor(session.total_time_sec / 60)}m ${session.total_time_sec % 60}s`,
      color: '#F8FAFC',
    },
  ];

  stats.forEach((item, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const x = 84 + col * 468;
    const y = 646 + row * 184;

    drawRoundedRect(ctx, x, y, 444, 154, 24);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#94A3B8';
    ctx.font = '600 20px "IBM Plex Mono", monospace';
    ctx.fillText(item.label, x + 32, y + 50);

    ctx.fillStyle = item.color;
    ctx.font = '800 52px "Outfit", "Plus Jakarta Sans", sans-serif';
    ctx.fillText(item.val, x + 32, y + 118);
  });

  ctx.fillStyle = '#94A3B8';
  ctx.font = '500 21px "IBM Plex Mono", monospace';
  ctx.fillText('Generated offline on device · NEET PYQ Arena', 84, 1268);

  const link = document.createElement('a');
  link.download = `neet-arena-${session.session_id.slice(0, 8)}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}

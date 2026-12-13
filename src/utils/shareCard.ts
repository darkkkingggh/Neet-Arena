import { QuizSessionSummary } from '../types';

/**
 * Generates an on-device downloadable PNG scoreboard card image (Section 9)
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

  // Deep arena dark background
  ctx.fillStyle = '#090D16';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Outer crisp frame
  ctx.strokeStyle = '#243047';
  ctx.lineWidth = 4;
  ctx.strokeRect(48, 48, 984, 1254);

  // Top brand line
  ctx.fillStyle = '#7C5CFF';
  ctx.font = '700 32px sans-serif';
  ctx.fillText('NEET PYQ ARENA', 96, 132);

  ctx.fillStyle = '#94A3B8';
  ctx.font = '500 26px sans-serif';
  ctx.fillText(`${rankTier}  ·  ${new Date(session.completed_at).toLocaleDateString()}`, 96, 178);

  // Session title
  ctx.fillStyle = '#F8FAFC';
  ctx.font = '700 44px sans-serif';
  ctx.fillText(session.title.slice(0, 38), 96, 270);

  // Score hero block
  ctx.fillStyle = '#111827';
  ctx.fillRect(96, 330, 888, 300);
  ctx.strokeStyle = '#7C5CFF';
  ctx.lineWidth = 3;
  ctx.strokeRect(96, 330, 888, 300);

  ctx.fillStyle = '#94A3B8';
  ctx.font = '600 26px sans-serif';
  ctx.fillText('FINAL SCORE', 140, 400);

  ctx.fillStyle = '#F8FAFC';
  ctx.font = '700 132px sans-serif';
  ctx.fillText(`${session.score}`, 140, 545);

  const scoreWidth = ctx.measureText(`${session.score}`).width;
  ctx.fillStyle = '#64748B';
  ctx.font = '600 58px sans-serif';
  ctx.fillText(` / ${session.max_score}`, 140 + scoreWidth + 10, 545);

  // Metrics grid
  const stats = [
    { label: 'CORRECT', val: `${session.correct_count}`, color: '#10B981' },
    { label: 'WRONG', val: `${session.wrong_count}`, color: '#F43F5E' },
    { label: 'SKIPPED', val: `${session.skipped_count}`, color: '#94A3B8' },
    { label: 'ACCURACY', val: `${accuracyPct}%`, color: '#7C5CFF' },
    { label: 'AVG PACE', val: `${avgTimeSec}s / Q`, color: '#38BDF8' },
    {
      label: 'TOTAL TIME',
      val: `${Math.floor(session.total_time_sec / 60)}m ${session.total_time_sec % 60}s`,
      color: '#F8FAFC',
    },
  ];

  stats.forEach((item, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const x = 96 + col * 460;
    const y = 690 + row * 175;
    ctx.fillStyle = '#111827';
    ctx.fillRect(x, y, 428, 145);
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, 428, 145);

    ctx.fillStyle = '#94A3B8';
    ctx.font = '600 22px sans-serif';
    ctx.fillText(item.label, x + 32, y + 48);

    ctx.fillStyle = item.color;
    ctx.font = '700 54px sans-serif';
    ctx.fillText(item.val, x + 32, y + 114);
  });

  ctx.fillStyle = '#64748B';
  ctx.font = '500 22px sans-serif';
  ctx.fillText('Generated offline on device · NEET PYQ Arena', 96, 1255);

  const link = document.createElement('a');
  link.download = `neet-arena-${session.session_id.slice(0, 8)}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}

import { formatScore, getPreferredTitle } from './rating';

function roundRect(ctx, x, y, w, h, r) {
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

function loadImageSafe(url) {
  return new Promise((resolve) => {
    if (!url) return resolve(null);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const timer = setTimeout(() => resolve(null), 4000);
    img.onload = () => {
      clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      clearTimeout(timer);
      resolve(null);
    };
    img.src = url;
  });
}

function truncateText(ctx, text, maxWidth) {
  if (!text) return '';
  if (ctx.measureText(text).width <= maxWidth) return text;
  let clipped = text;
  while (clipped.length > 0 && ctx.measureText(`${clipped}…`).width > maxWidth) {
    clipped = clipped.slice(0, -1);
  }
  return `${clipped}…`;
}

/**
 * Generates a crisp 1080x1920 (9:16 Story) PNG data URL for the Wrapped summary card.
 */
export async function generateWrappedStoryImage(stats, userName = 'Otaku') {
  const W = 1080;
  const H = 1920;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // Deep midnight gradient background
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#120D31');
  bg.addColorStop(0.45, '#070917');
  bg.addColorStop(1, '#051E32');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Ambient neon glow orbs
  const orb1 = ctx.createRadialGradient(200, 320, 40, 200, 320, 560);
  orb1.addColorStop(0, 'rgba(139, 92, 246, 0.38)');
  orb1.addColorStop(1, 'rgba(139, 92, 246, 0)');
  ctx.fillStyle = orb1;
  ctx.fillRect(0, 0, W, H);

  const orb2 = ctx.createRadialGradient(890, 1460, 40, 890, 1460, 620);
  orb2.addColorStop(0, 'rgba(6, 182, 212, 0.32)');
  orb2.addColorStop(1, 'rgba(6, 182, 212, 0)');
  ctx.fillStyle = orb2;
  ctx.fillRect(0, 0, W, H);

  // Subtle decorative grid lines
  ctx.strokeStyle = 'rgba(255,255,255,0.03)';
  ctx.lineWidth = 1;
  for (let i = 0; i < W; i += 90) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, H);
    ctx.stroke();
  }

  // Header brand
  ctx.fillStyle = '#A78BFA';
  ctx.font = '700 32px "Space Grotesk", sans-serif';
  ctx.fillText('KUROLIST', 80, 118);

  const year = new Date().getFullYear();
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.font = '600 28px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`ANIME WRAPPED ${year}`, W - 80, 118);
  ctx.textAlign = 'left';

  // Main title
  const titleGrad = ctx.createLinearGradient(80, 180, 920, 290);
  titleGrad.addColorStop(0, '#E9D5FF');
  titleGrad.addColorStop(0.5, '#A78BFA');
  titleGrad.addColorStop(1, '#22D3EE');
  ctx.fillStyle = titleGrad;
  ctx.font = '800 72px "Space Grotesk", sans-serif';
  ctx.fillText(truncateText(ctx, `Mon bilan, ${userName}`, 920), 80, 232);

  ctx.fillStyle = 'rgba(226,232,240,0.72)';
  ctx.font = '500 30px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Voici l’empreinte de ta passion pour l’animation japonaise.', 80, 286);

  // Big KPI Grid (2x2 glass cards)
  const kpis = [
    { label: 'ÉPISODES VUS', value: `${stats.totalEpisodes}`, accent: '#C084FC' },
    { label: 'HEURES ESTIMÉES', value: `${stats.totalHours}h`, accent: '#22D3EE' },
    { label: 'ANIMÉS SUIVIS', value: `${stats.totalAnime}`, accent: '#34D399' },
    { label: 'NOTE MOYENNE', value: stats.overallAvg ? `${formatScore(stats.overallAvg)}/5` : '—', accent: '#FBBF24' },
  ];

  const cardW = 440;
  const cardH = 175;
  kpis.forEach((kpi, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const x = 80 + col * (cardW + 40);
    const y = 348 + row * (cardH + 30);

    roundRect(ctx, x, y, cardW, cardH, 32);
    ctx.fillStyle = 'rgba(255,255,255,0.055)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = 'rgba(203,213,225,0.68)';
    ctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(kpi.label, x + 36, y + 58);

    ctx.fillStyle = kpi.accent;
    ctx.font = '800 66px "Space Grotesk", sans-serif';
    ctx.fillText(kpi.value, x + 36, y + 134);
  });

  // Top 3 Section
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 38px "Space Grotesk", sans-serif';
  ctx.fillText('Mon Top 3 Personnel', 80, 815);

  const top3 = (stats.top5 || []).slice(0, 3);
  const posterImages = await Promise.all(
    top3.map((item) => loadImageSafe(item.coverImage?.large || item.coverImage?.medium))
  );

  if (top3.length === 0) {
    roundRect(ctx, 80, 845, 920, 190, 28);
    ctx.fillStyle = 'rgba(255,255,255,0.04)';
    ctx.fill();
    ctx.fillStyle = 'rgba(203,213,225,0.65)';
    ctx.font = '500 28px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('Note des animés pour afficher ton podium ici.', 120, 950);
  } else {
    top3.forEach((anime, idx) => {
      const y = 850 + idx * 165;
      roundRect(ctx, 80, y, 920, 140, 26);
      ctx.fillStyle = 'rgba(255,255,255,0.05)';
      ctx.fill();
      ctx.strokeStyle = idx === 0 ? 'rgba(251,191,36,0.45)' : 'rgba(255,255,255,0.1)';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Rank badge
      const rankColors = ['#FBBF24', '#CBD5E1', '#F59E0B'];
      ctx.fillStyle = rankColors[idx] || '#A78BFA';
      ctx.font = '800 48px "Space Grotesk", sans-serif';
      ctx.fillText(`#${idx + 1}`, 112, y + 86);

      // Poster thumbnail
      const px = 210;
      const py = y + 16;
      const pw = 76;
      const ph = 108;
      ctx.save();
      roundRect(ctx, px, py, pw, ph, 14);
      ctx.clip();
      const img = posterImages[idx];
      if (img) {
        ctx.drawImage(img, px, py, pw, ph);
      } else {
        const pGrad = ctx.createLinearGradient(px, py, px + pw, py + ph);
        pGrad.addColorStop(0, '#4C1D95');
        pGrad.addColorStop(1, '#0E7490');
        ctx.fillStyle = pGrad;
        ctx.fillRect(px, py, pw, ph);
      }
      ctx.restore();

      // Title
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 32px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(truncateText(ctx, getPreferredTitle(anime.title), 520), 316, y + 66);

      ctx.fillStyle = 'rgba(148,163,184,0.9)';
      ctx.font = '500 24px "Plus Jakarta Sans", sans-serif';
      const epsCount = anime.watchedEpisodes ?? anime.currentEpisode ?? anime.episodes ?? 0;
      const seasonsCount = anime.releasedSeasonsTotal > 1 ? `${anime.releasedSeasonsTotal} sais. • ` : '';
      ctx.fillText(`${anime.language || 'VOSTFR'} • ${seasonsCount}${epsCount} ép.`, 316, y + 104);

      // Score
      ctx.textAlign = 'right';
      ctx.fillStyle = '#FBBF24';
      ctx.font = '800 38px "Space Grotesk", sans-serif';
      ctx.fillText(`${formatScore(anime.globalScore)}/5`, 965, y + 84);
      ctx.textAlign = 'left';
    });
  }

  // Genres & Language profile card
  const genresY = 1385;
  roundRect(ctx, 80, genresY, 920, 320, 32);
  ctx.fillStyle = 'rgba(255,255,255,0.045)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.1)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 34px "Space Grotesk", sans-serif';
  ctx.fillText('Genres Dominants', 124, genresY + 64);

  const genreColors = ['#A855F7', '#06B6D4', '#EC4899'];
  (stats.topGenres || []).slice(0, 3).forEach((g, idx) => {
    const gx = 124 + idx * 282;
    const gy = genresY + 95;
    roundRect(ctx, gx, gy, 256, 74, 20);
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.fill();
    ctx.strokeStyle = genreColors[idx];
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#F8FAFC';
    ctx.font = '700 24px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(truncateText(ctx, `${g.name} (${g.count})`, 228), gx + 128, gy + 46);
    ctx.textAlign = 'left';
  });

  // Language bar
  ctx.fillStyle = 'rgba(203,213,225,0.85)';
  ctx.font = '600 26px "Plus Jakarta Sans", sans-serif';
  const lang = stats.languageStats || { vfPercent: 0, vostfrPercent: 0 };
  ctx.fillText(`Profil langue : ${lang.pureVfPercent}% VF · ${lang.pureVostfrPercent}% VOSTFR`, 124, genresY + 230);

  if (stats.favoriteCriterion) {
    ctx.fillStyle = '#A78BFA';
    ctx.font = '600 26px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(
      `Critère favori : ${stats.favoriteCriterion.label} (${formatScore(stats.favoriteCriterion.average)}/5)`,
      124,
      genresY + 276
    );
  }

  // Footer
  ctx.fillStyle = 'rgba(148,163,184,0.65)';
  ctx.font = '500 24px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Généré avec KuroList • Ton compagnon animé PWA', W / 2, 1825);
  ctx.textAlign = 'left';

  return canvas.toDataURL('image/png');
}

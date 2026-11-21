export function parseWebVtt(text = '') {
  const blocks = String(text).replace(/^\uFEFF/, '').split(/\r?\n\s*\r?\n/);
  const cues = [];
  for (const block of blocks) {
    const lines = block.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
    const timingIndex = lines.findIndex(line => line.includes('-->'));
    if (timingIndex < 0) continue;
    const [startText, endText] = lines[timingIndex].split('-->').map(value => value.trim().split(/\s+/)[0]);
    const parseTime = value => {
      const parts = value.replace(',', '.').split(':').map(Number);
      if (parts.some(number => !Number.isFinite(number))) return NaN;
      return parts.length === 3 ? parts[0] * 3600 + parts[1] * 60 + parts[2] : parts[0] * 60 + parts[1];
    };
    const start = parseTime(startText), end = parseTime(endText), caption = lines.slice(timingIndex + 1).join(' ').replace(/<[^>]*>/g, '').trim();
    if (Number.isFinite(start) && Number.isFinite(end) && end > start && caption) cues.push({ start, end, text: caption });
  }
  return cues.sort((a, b) => a.start - b.start);
}

export function captionAt(cues, time) {
  const cue = cues.find(item => time >= item.start && time < item.end);
  return cue?.text || '';
}

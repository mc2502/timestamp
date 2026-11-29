const ORDER = ['breakfast', 'lunch', 'dinner'];
const NAMES = ['아침', '점심', '저녁'];

// Compare the minute shown in the app, not invisible EXIF seconds.
// Replacements ignore the old photograph; snacks and other days are independent.
export function mealOrderIssue(candidate, records, excludeIds = []) {
  const rank = ORDER.indexOf(candidate?.meal);
  if (rank < 0 || !Number.isFinite(candidate.takenAt)) return null;
  const minute = Math.floor(candidate.takenAt / 60000);
  for (const other of records) {
    const otherRank = ORDER.indexOf(other?.meal);
    if (otherRank < 0 || rank === otherRank || other.day !== candidate.day ||
        (candidate.id && other.id === candidate.id) || (other.id && excludeIds.includes(other.id)) || !Number.isFinite(other.takenAt)) continue;
    const otherMinute = Math.floor(other.takenAt / 60000);
    const earlier = rank > otherRank && minute < otherMinute;
    const later = rank < otherRank && minute > otherMinute;
    if (earlier || later) return {
      message: `${NAMES[rank]} 시간이 ${NAMES[otherRank]}보다 ${earlier ? '빨라요' : '늦어요'}`,
      detail: '촬영 시각이나 끼니를 확인해 주세요',
    };
  }
  return null;
}

export function mealBatchIssue(photos) {
  const present = photos.filter(Boolean);
  return present.map(photo => mealOrderIssue(photo, present)).find(Boolean) || null;
}

/**
 * CSCI 2720 / ESTR 2106 Course Project
 * Group Members (Group 32):
 *   32 LAU Yiu Yeung Jamie 1155233901
 *   32 RIDWAN Arib 1155229420
 *   32 WICKLINE Gabriel John Niswonger 1155284084
 *
 * Formatting helpers for dates, fees, age eligibility, and distances.
 */

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return 'Not available';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Not available';
  return d.toLocaleString('en-HK', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
}

export function formatFee(fee: number | null | undefined): string {
  if (fee === null || fee === undefined || Number.isNaN(fee)) {
    return 'Not specified';
  }
  if (fee === 0) return 'Free';
  return `HK$${Number(fee.toFixed(2))}`;
}

export function formatAgeEligibility(
  minAge: number | null | undefined,
  maxAge: number | null | undefined
): string {
  const hasMin = typeof minAge === 'number' && Number.isFinite(minAge);
  const hasMax = typeof maxAge === 'number' && Number.isFinite(maxAge);
  if (hasMin && hasMax) {
    if (maxAge >= 150) {
      return minAge === 0 ? 'All ages' : `${minAge}+`;
    }
    if (minAge === maxAge) return `Age ${minAge}`;
    return `${minAge}–${maxAge}`;
  }
  if (hasMin) return `${minAge}+`;
  if (hasMax && maxAge < 150) return `Up to ${maxAge}`;
  return 'Not specified';
}

export function formatDistance(distanceKm: number | null | undefined): string {
  if (distanceKm === null || distanceKm === undefined || !Number.isFinite(distanceKm)) {
    return '—';
  }
  return `${distanceKm.toFixed(2)} km`;
}

/**
 * CSCI 2720 / ESTR 2106 Course Project
 * Group Members (Group 32):
 *   32 LAU Yiu Yeung Jamie 1155233901
 *   32 RIDWAN Arib 1155229420
 *   32 WICKLINE Gabriel John Niswonger 1155284084
 *
 * Deterministic Event Recommendation Engine
 * Uses ONLY real stored LCSD dataset fields:
 *   - activityType (EN_ACT_TYPE_NAME)
 *   - district (DistrictEN)
 *   - minAge / maxAge (MIN_AGE / MAX_AGE)
 *   - fee (FEE)
 *   - dayOfWeek (EN_DAY)
 *
 * Every recommendation returns transparent per-criterion explanations.
 * Does NOT claim to use machine learning.
 */

const WEEKEND_REGEX = /\b(sat|sun)\b/i;
const WEEKDAY_REGEX = /\b(mon|tue|wed|thu|fri)\b/i;

function evaluateAgeMatch(event, userAge) {
  if (typeof userAge !== 'number' || !Number.isFinite(userAge)) {
    return { applicable: false, matched: false, ineligible: false, reason: null };
  }
  const hasMin = typeof event.minAge === 'number' && Number.isFinite(event.minAge);
  const hasMax = typeof event.maxAge === 'number' && Number.isFinite(event.maxAge);
  if (!hasMin && !hasMax) {
    return { applicable: false, matched: false, ineligible: false, reason: null };
  }

  const effectiveMin = hasMin ? event.minAge : 0;
  const effectiveMax = hasMax && event.maxAge < 150 ? event.maxAge : Infinity;

  if (userAge >= effectiveMin && userAge <= effectiveMax) {
    const label =
      effectiveMax === Infinity
        ? `ages ${effectiveMin}+`
        : `ages ${effectiveMin}-${effectiveMax}`;
    return {
      applicable: true,
      matched: true,
      ineligible: false,
      reason: `Eligible for your age (${userAge} within ${label})`,
    };
  }

  return {
    applicable: true,
    matched: false,
    ineligible: true,
    reason: null,
  };
}

function evaluateFeeMatch(event, feePreference) {
  if (!feePreference || feePreference === 'any') {
    return { applicable: false, matched: false, reason: null };
  }
  if (typeof event.fee !== 'number' || !Number.isFinite(event.fee)) {
    return { applicable: false, matched: false, reason: null };
  }

  if (feePreference === 'free' && event.fee === 0) {
    return { applicable: true, matched: true, reason: 'Free admission (HK$0)' };
  }
  if (feePreference === 'under50' && event.fee <= 50) {
    return {
      applicable: true,
      matched: true,
      reason:
        event.fee === 0
          ? 'Within budget (Free)'
          : `Within budget (HK$${event.fee} <= HK$50)`,
    };
  }
  if (feePreference === 'under100' && event.fee <= 100) {
    return {
      applicable: true,
      matched: true,
      reason:
        event.fee === 0
          ? 'Within budget (Free)'
          : `Within budget (HK$${event.fee} <= HK$100)`,
    };
  }

  return { applicable: true, matched: false, reason: null };
}

function evaluateScheduleMatch(event, preferredDays) {
  if (!preferredDays || preferredDays === 'any') {
    return { applicable: false, matched: false, reason: null };
  }
  const dayText = String(event.dayOfWeek || '');
  if (!dayText) {
    return { applicable: false, matched: false, reason: null };
  }

  if (preferredDays === 'weekend' && WEEKEND_REGEX.test(dayText)) {
    return {
      applicable: true,
      matched: true,
      reason: `Matches weekend schedule (${dayText})`,
    };
  }
  if (preferredDays === 'weekday' && WEEKDAY_REGEX.test(dayText)) {
    return {
      applicable: true,
      matched: true,
      reason: `Matches weekday schedule (${dayText})`,
    };
  }

  return { applicable: true, matched: false, reason: null };
}

/**
 * Scores and ranks events deterministically based on user preferences.
 */
function scoreAndRecommendEvents(events, preferences = {}, limit = 12) {
  const activityTypes = Array.isArray(preferences.activityTypes)
    ? preferences.activityTypes
        .map((s) => String(s).trim().toLowerCase())
        .filter(Boolean)
    : [];
  const districts = Array.isArray(preferences.districts)
    ? preferences.districts
        .map((s) => String(s).trim().toLowerCase())
        .filter(Boolean)
    : [];
  const age =
    preferences.age !== undefined &&
    preferences.age !== null &&
    preferences.age !== ''
      ? Number(preferences.age)
      : null;
  const feePreference = preferences.feePreference || 'any';
  const preferredDays = preferences.preferredDays || 'any';

  const hasActivityPref = activityTypes.length > 0;
  const hasDistrictPref = districts.length > 0;
  const hasAgePref = typeof age === 'number' && Number.isFinite(age) && age >= 0;
  const hasFeePref = feePreference !== 'any';
  const hasDayPref = preferredDays !== 'any';

  const activeCriteriaCount = [
    hasActivityPref,
    hasDistrictPref,
    hasAgePref,
    hasFeePref,
    hasDayPref,
  ].filter(Boolean).length;

  const maxPossibleScore =
    (hasActivityPref ? 35 : 0) +
    (hasDistrictPref ? 25 : 0) +
    (hasAgePref ? 20 : 0) +
    (hasFeePref ? 15 : 0) +
    (hasDayPref ? 15 : 0);

  const scored = [];

  for (const ev of events) {
    let score = 0;
    const reasons = [];

    if (hasActivityPref) {
      const evType = String(ev.activityType || '').trim().toLowerCase();
      if (evType && activityTypes.includes(evType)) {
        score += 35;
        reasons.push(`Matches your activity interest: ${ev.activityType}`);
      }
    }

    if (hasDistrictPref) {
      const evDistrict = String(ev.district || '').trim().toLowerCase();
      if (evDistrict && districts.includes(evDistrict)) {
        score += 25;
        reasons.push(`Located in your preferred district: ${ev.district}`);
      }
    }

    if (hasAgePref) {
      const ageRes = evaluateAgeMatch(ev, age);
      if (ageRes.matched) {
        score += 20;
        reasons.push(ageRes.reason);
      } else if (ageRes.ineligible) {
        // Skip clearly age-ineligible programmes when user specifies an age
        continue;
      }
    }

    if (hasFeePref) {
      const feeRes = evaluateFeeMatch(ev, feePreference);
      if (feeRes.matched) {
        score += 15;
        reasons.push(feeRes.reason);
      }
    }

    if (hasDayPref) {
      const dayRes = evaluateScheduleMatch(ev, preferredDays);
      if (dayRes.matched) {
        score += 15;
        reasons.push(dayRes.reason);
      }
    }

    // Bonus tie-breaker for available places (small deterministic nudge, <= 2 pts)
    const hasOpenPlaces = typeof ev.placesLeft === 'number' && ev.placesLeft > 0;
    if (hasOpenPlaces) {
      reasons.push(`Currently shows ${ev.placesLeft} places left in stored dataset`);
    }

    if (activeCriteriaCount === 0) {
      // No preferences provided: recommend upcoming programmes with clear explanation
      reasons.push('General highlight (no specific filters selected)');
      scored.push({
        event: ev,
        score: hasOpenPlaces ? 1 : 0,
        maxPossibleScore: 0,
        matchPercentage: 100,
        reasons,
      });
    } else if (score > 0) {
      const matchPercentage =
        maxPossibleScore > 0
          ? Math.min(100, Math.round((score / maxPossibleScore) * 100))
          : 0;
      scored.push({
        event: ev,
        score,
        maxPossibleScore,
        matchPercentage,
        reasons,
      });
    }
  }

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    const aPlaces = typeof a.event.placesLeft === 'number' ? a.event.placesLeft : -1;
    const bPlaces = typeof b.event.placesLeft === 'number' ? b.event.placesLeft : -1;
    if (bPlaces !== aPlaces) return bPlaces - aPlaces;
    const aTime = a.event.startDateTime
      ? new Date(a.event.startDateTime).getTime()
      : Number.MAX_SAFE_INTEGER;
    const bTime = b.event.startDateTime
      ? new Date(b.event.startDateTime).getTime()
      : Number.MAX_SAFE_INTEGER;
    if (aTime !== bTime) return aTime - bTime;
    return String(a.event.title || '').localeCompare(String(b.event.title || ''));
  });

  return {
    criteriaUsed: activeCriteriaCount,
    totalCandidatesEvaluated: events.length,
    totalMatches: scored.length,
    recommendations: scored.slice(0, limit),
  };
}

module.exports = {
  scoreAndRecommendEvents,
  evaluateAgeMatch,
  evaluateFeeMatch,
  evaluateScheduleMatch,
};

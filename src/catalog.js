const DIGIT_MAP = {
  '۰': '0', '۱': '1', '۲': '2', '۳': '3', '۴': '4',
  '۵': '5', '۶': '6', '۷': '7', '۸': '8', '۹': '9',
  '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4',
  '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9',
};

const LETTER_MAP = {
  'ي': 'ی', 'ى': 'ی', 'ئ': 'ی',
  'ك': 'ک',
  'أ': 'ا', 'إ': 'ا', 'آ': 'ا',
  'ؤ': 'و',
};

const PRESENT_MARKERS = /(?:present|current|ongoing|در\s*حال\s*پخش|اکنون|تا\s*اکنون|حال\s*حاضر)/i;

function normalizeDigits(value) {
  return String(value ?? '').replace(/[۰-۹٠-٩]/g, (digit) => DIGIT_MAP[digit] ?? digit);
}

/** Normalize Persian/Arabic text and digits for forgiving catalog search. */
export function normalizeSearch(value) {
  return normalizeDigits(value)
    .normalize('NFKC')
    .replace(/[يىئكأإآؤ]/g, (letter) => LETTER_MAP[letter] ?? letter)
    .replace(/ۀ|ة/g, 'ه')
    .replace(/[ـ\u064B-\u065F\u0670]/g, '')
    .replace(/[\u200c\u200d\u200e\u200f\u202a-\u202e]/g, '')
    .toLocaleLowerCase('fa')
    .replace(/[\s\p{P}\p{S}]+/gu, '');
}

/** Parse a year or year span, including open-ended series runs. */
export function getYearRange(value) {
  const normalized = normalizeDigits(value).trim();
  const years = normalized.match(/(?:18|19|20|21)\d{2}/g)?.map(Number) ?? [];
  if (years.length === 0) return null;

  const start = Math.min(...years);
  const isOpenEnded = PRESENT_MARKERS.test(normalized) || /[–—-]\s*$/.test(normalized);
  const end = isOpenEnded
    ? Number.POSITIVE_INFINITY
    : years.length > 1 ? Math.max(...years) : start;

  return { start, end };
}

export function getStartYear(value) {
  return getYearRange(value)?.start ?? Number.NaN;
}

function matchesYear(itemYear, filterYear) {
  if (!filterYear || filterYear === 'all') return true;
  const itemRange = getYearRange(itemYear);
  if (!itemRange) return false;

  if (filterYear === 'before-2000') return itemRange.start < 2000;

  const rangeMatch = String(filterYear).match(/^(\d{4})-(\d{4})$/);
  if (rangeMatch) {
    const start = Math.min(Number(rangeMatch[1]), Number(rangeMatch[2]));
    const end = Math.max(Number(rangeMatch[1]), Number(rangeMatch[2]));
    return itemRange.start <= end && itemRange.end >= start;
  }

  const selectedYear = Number(normalizeDigits(filterYear));
  return Number.isInteger(selectedYear)
    && itemRange.start <= selectedYear
    && itemRange.end >= selectedYear;
}

/** Evenly distribute a demo series' total episode count across its seasons. */
export function getSeasonEpisodeCount(item, seasonNumber) {
  const requestedSeason = Math.floor(Number(seasonNumber));
  const seasonCount = Math.max(1, Math.floor(Number(item?.seasons) || 1));
  if (!Number.isInteger(requestedSeason) || requestedSeason < 1 || requestedSeason > seasonCount) return 0;

  const explicitValue = item?.episodesPerSeason?.[requestedSeason - 1];
  const explicitCount = Number(explicitValue);
  if (explicitValue != null && explicitValue !== '' && Number.isInteger(explicitCount) && explicitCount >= 0) {
    return explicitCount;
  }

  const totalEpisodes = Math.max(0, Math.floor(Number(item?.episodes) || 0));
  const baseCount = Math.floor(totalEpisodes / seasonCount);
  const remainder = totalEpisodes % seasonCount;
  return baseCount + (requestedSeason <= remainder ? 1 : 0);
}

function searchableValue(value) {
  if (value == null) return '';
  if (typeof value === 'string' || typeof value === 'number') return String(value);
  if (typeof value === 'object') return [value.name, value.fa, value.en].filter(Boolean).join(' ');
  return '';
}

export function filterItems(items, query = '', filters = {}) {
  const safeFilters = filters && typeof filters === 'object' ? filters : {};
  const normalizedQuery = normalizeSearch(query);
  const normalizedGenre = normalizeSearch(safeFilters.genre);
  const rawRating = safeFilters.rating;
  const parsedRating = rawRating == null || rawRating === '' ? 0 : Number(rawRating);
  const minimumRating = Number.isFinite(parsedRating) ? parsedRating : 0;

  let result = (Array.isArray(items) ? items : []).filter((item) => {
    if (!item || typeof item !== 'object') return false;

    const relatedPeople = Array.isArray(item.people) ? item.people.map(searchableValue) : [];
    const alternateTitles = Array.isArray(item.alternateTitles) ? item.alternateTitles.map(searchableValue) : [];
    const itemGenres = Array.isArray(item.genres) ? item.genres : [];
    const searchableText = [item.title, item.fa, ...alternateTitles, ...itemGenres, ...relatedPeople]
      .map(normalizeSearch)
      .join(' ');
    const matchesQuery = !normalizedQuery || normalizeSearch(searchableText).includes(normalizedQuery);
    const matchesGenre = !normalizedGenre || normalizedGenre === 'all'
      || itemGenres.some((genre) => normalizeSearch(genre) === normalizedGenre);
    const rating = Number(item.rating);
    const matchesRating = minimumRating <= 0 || (Number.isFinite(rating) && rating >= minimumRating);
    return matchesQuery && matchesGenre && matchesYear(item.year, safeFilters.year) && matchesRating;
  });

  if (safeFilters.sort === 'rating') {
    result = [...result].sort((a, b) => {
      const aRating = a.rating == null || a.rating === '' ? Number.NaN : Number(a.rating);
      const bRating = b.rating == null || b.rating === '' ? Number.NaN : Number(b.rating);
      const safeA = Number.isFinite(aRating) ? aRating : Number.NEGATIVE_INFINITY;
      const safeB = Number.isFinite(bRating) ? bRating : Number.NEGATIVE_INFINITY;
      return safeB - safeA;
    });
  } else if (safeFilters.sort === 'old') {
    result = [...result].sort((a, b) => (getStartYear(a.year) || Number.POSITIVE_INFINITY) - (getStartYear(b.year) || Number.POSITIVE_INFINITY));
  } else if (safeFilters.sort === 'new') {
    result = [...result].sort((a, b) => (getStartYear(b.year) || Number.NEGATIVE_INFINITY) - (getStartYear(a.year) || Number.NEGATIVE_INFINITY));
  }

  return result;
}

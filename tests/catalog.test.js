import test from 'node:test';
import assert from 'node:assert/strict';
import { filterItems, getSeasonEpisodeCount, getStartYear, getYearRange, normalizeSearch } from '../src/catalog.js';
import { movies, series } from '../src/data.js';

const sampleSeries = series.map((item) => ({ ...item, kind: 'سریال' }));

test('normalizes Arabic/Persian characters and numerals', () => {
  assert.equal(normalizeSearch('كیفیت ۲۰۲۵'), normalizeSearch('کیفیت 2025'));
  assert.equal(normalizeSearch('هیجان‌انگیز'), normalizeSearch('هیجان انگیز'));
});

test('search matches Persian and English catalog titles', () => {
  assert.equal(filterItems(movies, 'سیاره خاموش', {}).length, 1);
  assert.equal(filterItems(movies, 'silent planet', {}).length, 1);
});

test('genre matching tolerates Arabic/Persian spelling variants', () => {
  const results = filterItems(movies, '', { genre: 'علمی تخیلی' });
  assert.equal(results.length, 1);
  assert.equal(results[0].id, 'm1');
});

test('year filters work with Persian digits and series year ranges', () => {
  assert.equal(getStartYear('۲۰۲۴–۲۰۲۶'), 2024);
  assert.equal(filterItems(sampleSeries, '', { year: '2024' }).some((item) => item.id === 's1'), true);
  assert.equal(filterItems(movies, '', { year: '2020-2023' }).length, 4);
  assert.equal(filterItems(movies, '', { year: 'before-2000' }).length, 0);
});

test('sorting handles year ranges without NaN ordering', () => {
  const results = filterItems(sampleSeries, '', { sort: 'new' });
  assert.deepEqual(results.map((item) => item.id), ['s3', 's1', 's2', 's4']);
});

test('rating filter and empty result are predictable', () => {
  assert.equal(filterItems(movies, '', { rating: '8.5' }).length, 0);
  assert.deepEqual(filterItems(movies, 'no-such-title', {}), []);
});


test('year filters include a series when the selected year falls inside its run', () => {
  const runningSeries = [{ id: 'ongoing', title: 'Ongoing', fa: 'در حال پخش', year: '۲۰۲۴–', rating: 8, genres: [] }];
  assert.deepEqual(getYearRange('۲۰۲۴–'), { start: 2024, end: Number.POSITIVE_INFINITY });
  assert.deepEqual(getYearRange('2025-2023'), { start: 2023, end: 2025 });
  assert.equal(filterItems(runningSeries, '', { year: '2026' }).length, 1);
  assert.equal(filterItems(runningSeries, '', { year: '2020-2023' }).length, 0);
  assert.equal(filterItems([{ id: 'run', title: 'Run', year: '2023–2025' }], '', { year: '2025' }).length, 1);
});

test('season episode counts match explicit demo data and distribute totals safely', () => {
  assert.equal(getSeasonEpisodeCount(series[3], 1), 9);
  assert.equal(getSeasonEpisodeCount(series[3], 2), 9);
  assert.equal(getSeasonEpisodeCount({ seasons: 3, episodes: 20 }, 1), 7);
  assert.equal(getSeasonEpisodeCount({ seasons: 3, episodes: 20 }, 2), 7);
  assert.equal(getSeasonEpisodeCount({ seasons: 3, episodes: 20 }, 3), 6);
  assert.equal(getSeasonEpisodeCount({ seasons: 2, episodes: 12, episodesPerSeason: [null, 6] }, 1), 6);
});

test('missing ratings remain visible when no minimum rating is selected', () => {
  const unrated = [{ id: 'unrated', title: 'Unrated', year: 2024, genres: [] }];
  assert.equal(filterItems(unrated, '', {}).length, 1);
  assert.equal(filterItems(unrated, '', { rating: '7' }).length, 0);
  assert.equal(filterItems(unrated, '', { rating: 'not-a-number' }).length, 1);
});

test('year parser recognizes open-ended series labels in Persian and English', () => {
  assert.deepEqual(getYearRange('2024–present'), { start: 2024, end: Number.POSITIVE_INFINITY });
  assert.deepEqual(getYearRange('۲۰۲۲ تا اکنون'), { start: 2022, end: Number.POSITIVE_INFINITY });
  assert.equal(filterItems([{ id: 'ongoing', title: 'Ongoing', year: '2024–present' }], '', { year: '2026' }).length, 1);
});

test('search includes alternate titles and structured people entries', () => {
  const item = [{
    id: 'alt', title: 'Original Title', fa: 'عنوان اصلی', year: 2024, genres: [],
    alternateTitles: ['International Title'], people: [{ name: 'Jane Example', fa: 'جین نمونه' }],
  }];
  assert.equal(filterItems(item, 'international title', {}).length, 1);
  assert.equal(filterItems(item, 'جین نمونه', {}).length, 1);
});

test('filtering tolerates incomplete records and invalid filter objects', () => {
  const incomplete = [null, {}, { id: 'minimal', title: 'Minimal', year: 2024 }];
  assert.equal(filterItems(incomplete, '', null).length, 2);
  assert.equal(filterItems(incomplete, 'minimal', {}).length, 1);
});

test('season episode counts return zero for invalid season numbers', () => {
  assert.equal(getSeasonEpisodeCount({ seasons: 2, episodes: 12 }, 0), 0);
  assert.equal(getSeasonEpisodeCount({ seasons: 2, episodes: 12 }, 3), 0);
});

test('rating sort keeps missing and invalid ratings at the end', () => {
  const values = [
    { id: 'missing', title: 'Missing', year: 2024 },
    { id: 'high', title: 'High', year: 2024, rating: 9 },
    { id: 'invalid', title: 'Invalid', year: 2024, rating: 'unknown' },
    { id: 'low', title: 'Low', year: 2024, rating: 5 },
  ];
  assert.deepEqual(filterItems(values, '', { sort: 'rating' }).map((item) => item.id), ['high', 'low', 'missing', 'invalid']);
});

test('invalid explicit season indexes are rejected before reading episode metadata', () => {
  assert.equal(getSeasonEpisodeCount({ seasons: 2, episodesPerSeason: [8, 8, 12] }, 3), 0);
});

test('null ratings sort with other missing ratings rather than as zero', () => {
  const values = [
    { id: 'null', title: 'Null', year: 2024, rating: null },
    { id: 'rated', title: 'Rated', year: 2024, rating: 6 },
  ];
  assert.deepEqual(filterItems(values, '', { sort: 'rating' }).map((item) => item.id), ['rated', 'null']);
});

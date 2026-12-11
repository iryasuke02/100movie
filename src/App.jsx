import { useEffect, useMemo, useState } from 'react';
import { movies, series, genres } from './data.js';
import { filterItems, getSeasonEpisodeCount } from './catalog.js';

const FAVORITES_STORAGE_KEY = '100movie:favorites:v1';
const LEGACY_FAVORITES_STORAGE_KEY = 'cinema-archive:favorites:v1';

function readFavorites() {
  try {
    const current = window.localStorage.getItem(FAVORITES_STORAGE_KEY);
    const legacy = current === null ? window.localStorage.getItem(LEGACY_FAVORITES_STORAGE_KEY) : null;
    const stored = JSON.parse(current ?? legacy ?? '[]');
    if (current === null && legacy !== null) {
      window.localStorage.setItem(FAVORITES_STORAGE_KEY, legacy);
    }
    return Array.isArray(stored) ? stored.filter((id) => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

const navItems = [
  ['home', 'خانه', '⌂'], ['movies', 'فیلم‌ها', '▣'], ['series', 'سریال‌ها', '▤'],
  ['filter', 'سوپر فیلتر', '☷'], ['people', 'بازیگران', '♙'], ['genres', 'ژانرها', '◇'],
  ['admin', 'مدیریت', '⚙'],
];

function Poster({ item, large = false, onClick }) {
  return (
    <button type="button" className={`poster ${item.palette || 'poster-blue'} ${large ? 'poster-large' : ''}`} onClick={onClick} aria-label={`مشاهده ${item.fa || item.title}`}>
      <span className="poster-glow" />
      <span className="poster-mark">100MOVIE</span>
      <span className="poster-title-en">{item.title || 'Untitled'}</span>
      <span className="poster-title-fa">{item.fa || 'عنوان ثبت نشده'}</span>
      <span className="poster-year">{item.year || '—'}</span>
    </button>
  );
}

function Rating({ value }) {
  if (value == null || value === '') return <span className="rating" aria-label="امتیاز ثبت نشده">—</span>;
  const rating = Number(value);
  if (!Number.isFinite(rating) || rating < 0 || rating > 10) {
    return <span className="rating" aria-label="امتیاز ثبت نشده">—</span>;
  }
  return <span className="rating"><span aria-hidden="true">★</span> {rating.toFixed(1)}</span>;
}

function Header({ page, setPage, query, setQuery }) {
  return (
    <header className="site-header">
      <div className="header-top">
        <button type="button" className="brand" onClick={() => setPage('home')} aria-label="صفحه اصلی">
          <span className="brand-symbol">100</span>
          <span><b>100Movie</b><small>100MOVIE</small></span>
        </button>
        <div className="header-tools">
          <span className="language-switch" aria-label="زبان رابط کاربری: فارسی">FA</span>
          <button type="button" className="user-chip" onClick={() => setPage('favorites')}>♡ <span>علاقه‌مندی‌ها</span></button>
        </div>
      </div>
      <nav className="main-nav" aria-label="منوی اصلی">
        {navItems.map(([id, label, icon]) => (
          <button type="button" key={id} className={page === id ? 'nav-item active' : 'nav-item'} aria-current={page === id ? 'page' : undefined} onClick={() => setPage(id)}>
            <span className="nav-icon">{icon}</span>{label}
          </button>
        ))}
      </nav>
      <div className="search-line">
        <span className="search-icon">⌕</span>
        <input type="search" dir="auto" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="جست‌وجوی فیلم، سریال، بازیگر..." aria-label="جست‌وجوی فیلم، سریال یا بازیگر" autoComplete="off" />
        <kbd>جست‌وجو</kbd>
      </div>
    </header>
  );
}

function SectionTitle({ title, subtitle, action, onAction }) {
  return <div className="section-title"><div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>{action && <button type="button" className="text-action" onClick={onAction}>{action} ←</button>}</div>;
}

function MediaCard({ item, onOpen, favorite, onFavorite }) {
  return (
    <article className="media-card">
      <div className="card-poster-wrap">
        <Poster item={item} onClick={onOpen} />
        <button type="button" className={`favorite-btn ${favorite ? 'saved' : ''}`} onClick={() => onFavorite(item.id)} aria-label={favorite ? 'حذف از علاقه‌مندی‌ها' : 'افزودن به علاقه‌مندی‌ها'} aria-pressed={favorite}>{favorite ? '♥' : '♡'}</button>
        <span className="kind-label">{item.kind || (Object.hasOwn(item, 'seasons') ? 'سریال' : 'فیلم')}</span>
      </div>
      <button type="button" className="card-title" onClick={onOpen}>{item.fa}</button>
      <div className="card-meta"><span>{item.year}</span><Rating value={item.rating} /></div>
      <div className="card-genres">{(Array.isArray(item.genres) ? item.genres : []).slice(0, 2).join('، ')}</div>
    </article>
  );
}

function FilterBar({ filters, setFilters, onClear }) {
  return (
    <div className="filter-bar">
      <label>ژانر<select value={filters.genre} onChange={(e) => setFilters({ ...filters, genre: e.target.value })}><option value="all">همه ژانرها</option>{genres.map((g) => <option key={g} value={g}>{g}</option>)}</select></label>
      <label>سال تولید<select value={filters.year} onChange={(e) => setFilters({ ...filters, year: e.target.value })}><option value="all">تمام سال‌ها</option>{['2026','2025','2024','2023','2022','2021','2020','2020-2023','before-2000'].map((y) => <option key={y} value={y}>{y === 'before-2000' ? 'قبل از ۲۰۰۰' : y === '2020-2023' ? '۲۰۲۰ تا ۲۰۲۳' : y}</option>)}</select></label>
      <label>حداقل IMDb<select value={filters.rating} onChange={(e) => setFilters({ ...filters, rating: e.target.value })}><option value="0">بدون محدودیت</option><option value="7">۷ به بالا</option><option value="8">۸ به بالا</option><option value="8.5">۸٫۵ به بالا</option></select></label>
      <label>مرتب‌سازی<select value={filters.sort} onChange={(e) => setFilters({ ...filters, sort: e.target.value })}><option value="new">جدیدترین</option><option value="rating">بالاترین امتیاز</option><option value="old">قدیمی‌ترین</option></select></label>
      <button type="button" className="clear-btn" onClick={onClear}>پاک کردن فیلترها</button>
    </div>
  );
}

function HomePage({ setPage, openItem, favorites, toggleFavorite, query, filters, setFilters, clearFilters }) {
  const filteredMovies = useMemo(() => filterItems(movies, query, filters), [query, filters]);
  const filteredSeries = useMemo(() => filterItems(series, query, filters), [query, filters]);
  const featured = movies[0];
  return (
    <>
      <section className="hero-panel">
        <div className="hero-copy">
          <span className="eyebrow">پیشنهاد ویژه این هفته</span>
          <h1>{featured.fa || 'عنوان ثبت نشده'}<br /><em>{featured.title || ''}</em></h1>
          <div className="hero-meta"><Rating value={featured.rating} /><span>{featured.year}</span><span>{featured.genres.join(' · ')}</span></div>
          <p>{featured.description}</p>
          <div className="hero-actions"><button type="button" className="primary-btn" onClick={() => openItem(featured)}>مشاهده اطلاعات <span>←</span></button><button type="button" className="secondary-btn" onClick={() => toggleFavorite(featured.id)}>♡ افزودن به علاقه‌مندی</button></div>
        </div>
        <div className="hero-art"><div className="hero-orbit orbit-one"/><div className="hero-orbit orbit-two"/><div className="hero-art-core"><span>100</span><small>FEATURED</small></div></div>
        <div className="hero-dots"><b /><i /><i /><i /></div>
      </section>

      <section className="content-section">
        <SectionTitle title="برترین‌های آرشیو" subtitle="منتخب‌های پیشنهادی برای تماشا" action="مشاهده همه" onAction={() => setPage('movies')} />
        <div className="rank-strip">{[...movies].sort((a,b) => b.rating-a.rating).slice(0, 5).map((item, i) => <div className="rank-item" key={item.id}><strong>{String(i+1).padStart(2,'0')}</strong><Poster item={item} onClick={() => openItem(item)}/><button type="button" className="rank-label" onClick={() => openItem(item)}><b>{item.fa}</b><small><Rating value={item.rating}/></small></button></div>)}</div>
      </section>

      <section className="content-section">
        <SectionTitle title="جدیدترین فیلم‌ها" subtitle="آخرین عنوان‌های اضافه‌شده به آرشیو" action="همه فیلم‌ها" onAction={() => setPage('movies')} />
        <FilterBar filters={filters} setFilters={setFilters} onClear={clearFilters}/>
        <div className="media-grid">{filteredMovies.slice(0, 8).map((item) => <MediaCard key={item.id} item={item} onOpen={() => openItem(item)} favorite={favorites.includes(item.id)} onFavorite={toggleFavorite}/>)}</div>
        {filteredMovies.length === 0 && <div className="empty-state">نتیجه‌ای با این مشخصات پیدا نشد.</div>}
      </section>

      <section className="content-section series-highlight">
        <SectionTitle title="تازه‌های سریال" subtitle="فصل‌ها و قسمت‌های موجود در آرشیو" action="همه سریال‌ها" onAction={() => setPage('series')} />
        <div className="media-grid">{filteredSeries.map((item) => <MediaCard key={item.id} item={{...item, kind:'سریال'}} onOpen={() => openItem(item)} favorite={favorites.includes(item.id)} onFavorite={toggleFavorite}/>)}</div>
        {filteredSeries.length === 0 && <div className="empty-state">برای این جست‌وجو سریالی پیدا نشد.</div>}
      </section>

      <section className="top250-panel">
        <div><span className="eyebrow">COLLECTION</span><h2>۲۵۰ فیلم برتر</h2><p>مجموعه‌ای برای مرور آثار ماندگار سینما</p></div>
        <div className="top250-stats"><b>نمونه</b><span>فهرست آزمایشی</span></div>
        <button type="button" className="primary-btn" onClick={() => setPage('top250')}>مشاهده مجموعه ←</button>
      </section>
    </>
  );
}

function ListingPage({ type, query, filters, setFilters, clearFilters, openItem, favorites, toggleFavorite }) {
  const items = type === 'movies' ? movies : series.map((item) => ({...item, kind:'سریال'}));
  const results = filterItems(items, query, filters);
  return <section className="page-section"><div className="page-heading"><span className="eyebrow">CATALOG</span><h1>{type === 'movies' ? 'آرشیو فیلم‌ها' : 'آرشیو سریال‌ها'}</h1><p>{results.length} عنوان در فهرست نمونه</p></div><div className="genre-chips">{genres.slice(0, 8).map((g) => <button type="button" key={g} className={filters.genre === g ? 'active' : ''} aria-pressed={filters.genre === g} onClick={() => setFilters({...filters, genre:g})}>{g}</button>)}</div><FilterBar filters={filters} setFilters={setFilters} onClear={clearFilters}/><div className="media-grid">{results.map((item) => <MediaCard key={item.id} item={item} onOpen={() => openItem(item)} favorite={favorites.includes(item.id)} onFavorite={toggleFavorite}/>)}</div>{results.length === 0 && <div className="empty-state">موردی پیدا نشد.</div>}</section>;
}

function DetailPage({ item, goBack, onFavorite, favorite }) {
  const [tab, setTab] = useState('story');
  const [season, setSeason] = useState(1);
  const [notice, setNotice] = useState('');
  const isSeries = item.kind === 'سریال' || Object.hasOwn(item, 'seasons');
  const itemGenres = Array.isArray(item.genres) ? item.genres : [];
  const tabs = isSeries
    ? [['story', 'داستان'], ['cast', 'عوامل'], ['episodes', 'فصل‌ها و قسمت‌ها'], ['download', 'دریافت']]
    : [['story', 'داستان'], ['cast', 'عوامل'], ['posters', 'پوسترها'], ['trailer', 'تریلر'], ['download', 'دریافت'], ['reviews', 'نظرات']];

  const renderTabContent = () => {
    if (tab === 'story') {
      const numericRating = item.rating == null || item.rating === '' ? Number.NaN : Number(item.rating);
      const ratingText = Number.isFinite(numericRating) && numericRating >= 0 && numericRating <= 10
        ? `${numericRating.toFixed(1)}/10`
        : 'ثبت نشده';
      return (
        <>
          <h3>خلاصه داستان</h3>
          <p>{item.description || 'خلاصه داستان برای این اثر ثبت نشده است.'}</p>
          <div className="info-grid">
            <span>سال تولید <b>{item.year || 'نامشخص'}</b></span>
            <span>ژانر <b>{itemGenres.length ? itemGenres.join('، ') : 'ثبت نشده'}</b></span>
            <span>امتیاز نمونه <b>{ratingText}</b></span>
            {item.duration && <span>مدت زمان <b>{item.duration}</b></span>}
          </div>
        </>
      );
    }

    if (tab === 'cast') {
      return <div className="empty-state">اطلاعات عوامل پس از اتصال دیتابیس نمایش داده می‌شود.</div>;
    }
    if (tab === 'posters') {
      return <div className="empty-state">گالری پوسترها در مرحله اتصال اطلاعات محتوا فعال می‌شود.</div>;
    }
    if (tab === 'trailer') {
      return <div className="empty-state">برای این عنوان تریلری ثبت نشده است.</div>;
    }
    if (tab === 'download') {
      return (
        <div className="download-panel">
          <h3>نسخه‌های موجود</h3>
          <p>اتصال به پیام‌های کانال تلگرام در مرحله بک‌اند انجام خواهد شد.</p>
          <button type="button" className="primary-btn" onClick={() => setNotice('قابلیت ارسال فایل پس از اتصال ربات فعال می‌شود.')}>
            درخواست دریافت از ربات
          </button>
          {notice && <small className="notice" role="status">{notice}</small>}
        </div>
      );
    }
    if (tab === 'episodes') {
      const episodeCount = getSeasonEpisodeCount(item, season);
      return (
        <>
          <div className="season-switch" aria-label="انتخاب فصل">
            {Array.from({ length: Math.max(1, Number(item.seasons) || 1) }, (_, index) => index + 1).map((number) => (
              <button
                type="button"
                key={number}
                className={season === number ? 'active' : ''}
                aria-pressed={season === number}
                onClick={() => setSeason(number)}
              >
                فصل {number}
              </button>
            ))}
          </div>
          {episodeCount > 0 ? (
            <div className="episode-list">
              {Array.from({ length: episodeCount }, (_, index) => index + 1).map((number) => (
                <div className="episode-row" key={number}>
                  <span>قسمت {number}</span>
                  <span className="muted">فایل در نسخه نمایشی ثبت نشده است</span>
                </div>
              ))}
            </div>
          ) : (
            <div className="empty-state">هنوز قسمتی برای این فصل ثبت نشده است.</div>
          )}
        </>
      );
    }
    return <div className="empty-state">این بخش هنوز آماده نشده است.</div>;
  };

  return (
    <section className="detail-page">
      <button type="button" className="back-link" onClick={goBack}>→ بازگشت به فهرست</button>
      <div className="detail-hero">
        <Poster item={item} large />
        <div className="detail-info">
          <span className="eyebrow">{isSeries ? 'TV SERIES' : 'MOVIE'}</span>
          <h1>{item.fa || item.title || 'عنوان ثبت نشده'}</h1>
          <h2>{item.title || ''}</h2>
          <div className="detail-meta">
            <span>{item.year || 'سال نامشخص'}</span>
            <Rating value={item.rating} />
            {itemGenres.length > 0 && <span>{itemGenres.join(' · ')}</span>}
            {item.duration && <span>{item.duration}</span>}
          </div>
          <p>{item.description || 'خلاصه داستان برای این اثر ثبت نشده است.'}</p>
          <div className="hero-actions">
            <button
              type="button"
              className="primary-btn"
              onClick={() => {
                setTab(isSeries ? 'episodes' : 'download');
                setNotice('برای دریافت فایل، ابتدا اتصال ربات و فایل آرشیو باید پیکربندی شود.');
              }}
            >
              دریافت از تلگرام
            </button>
            <button type="button" className="secondary-btn" onClick={() => onFavorite(item.id)} aria-pressed={favorite}>
              {favorite ? '♥ ذخیره شده' : '♡ علاقه‌مندی'}
            </button>
          </div>
          {notice && <small className="notice" role="status">{notice}</small>}
        </div>
      </div>

      <div className="detail-tabs" role="tablist" aria-label="بخش‌های اطلاعات اثر">
        {tabs.map(([id, label]) => (
          <button
            type="button"
            role="tab"
            key={id}
            id={`detail-tab-${id}`}
            aria-selected={tab === id}
            aria-controls="detail-tab-panel"
            tabIndex={tab === id ? 0 : -1}
            className={tab === id ? 'active' : ''}
            onClick={() => setTab(id)}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="detail-tab-body" id="detail-tab-panel" role="tabpanel" aria-labelledby={`detail-tab-${tab}`}>
        {renderTabContent()}
      </div>
    </section>
  );
}

function SuperFilterPage({ query, filters, setFilters, clearFilters, openItem, favorites, toggleFavorite }) {
  const [kind, setKind] = useState('all');
  const allItems = [...movies, ...series.map((item) => ({ ...item, kind: 'سریال' }))];
  const sourceItems = kind === 'movie' ? movies : kind === 'series' ? allItems.filter((item) => item.kind === 'سریال') : allItems;
  const results = filterItems(sourceItems, query, filters);
  return (
    <section className="page-section">
      <div className="page-heading"><span className="eyebrow">ADVANCED SEARCH</span><h1>سوپر فیلتر</h1><p>جست‌وجوی ترکیبی در تمام فیلم‌ها و سریال‌های آرشیو</p></div>
      <div className="super-filter-kind">
        <label>نوع محتوا
          <select value={kind} onChange={(event) => setKind(event.target.value)}>
            <option value="all">همه آثار</option><option value="movie">فیلم‌ها</option><option value="series">سریال‌ها</option>
          </select>
        </label>
      </div>
      <FilterBar filters={filters} setFilters={setFilters} onClear={clearFilters}/>
      <div className="result-count" aria-live="polite">{results.length} نتیجه در آرشیو نمونه</div>
      <div className="media-grid">{results.map((item) => <MediaCard key={item.id} item={item} onOpen={() => openItem(item)} favorite={favorites.includes(item.id)} onFavorite={toggleFavorite}/>)}</div>
      {results.length === 0 && <div className="empty-state">با فیلترهای انتخاب‌شده نتیجه‌ای پیدا نشد.</div>}
    </section>
  );
}

function FavoritesPage({ favorites, openItem, toggleFavorite }) {
  const allItems = [...movies, ...series.map((item) => ({ ...item, kind: 'سریال' }))];
  const saved = allItems.filter((item) => favorites.includes(item.id));
  return <section className="page-section"><div className="page-heading"><span className="eyebrow">YOUR LIST</span><h1>علاقه‌مندی‌ها</h1><p>{saved.length} عنوان ذخیره‌شده</p></div>{saved.length ? <div className="media-grid">{saved.map((item) => <MediaCard key={item.id} item={item} onOpen={() => openItem(item)} favorite onFavorite={toggleFavorite}/>)}</div> : <div className="empty-state">هنوز اثری به علاقه‌مندی‌ها اضافه نکرده‌ای.</div>}</section>;
}

function SimplePage({ page, setPage, filters, setFilters }) {
  const titles = { filter:'سوپر فیلتر', people:'بازیگران و آثار آنان', genres:'ژانرها', favorites:'علاقه‌مندی‌ها', admin:'مدیریت آرشیو' };
  if (page === 'genres') return <section className="page-section"><div className="page-heading"><span className="eyebrow">EXPLORE</span><h1>ژانرها</h1><p>دسته‌بندی آثار آرشیو</p></div><div className="genre-tile-grid">{genres.map((g,i)=><button type="button" className="genre-tile" key={g} onClick={()=>{setFilters({...filters,genre:g});setPage('movies')}}><span>0{i+1}</span><b>{g}</b><small>مشاهده آثار ←</small></button>)}</div></section>;
  return <section className="page-section"><div className="page-heading"><span className="eyebrow">100MOVIE</span><h1>{titles[page] || 'بخش آرشیو'}</h1></div>{page==='admin'?<div className="admin-warning">این بخش در این نسخه فقط پیش‌نمایش است. هیچ عملیات مدیریتی فعال نیست و دسترسی واقعی باید در بک‌اند احراز شود.</div>:<div className="empty-state">اطلاعات این بخش پس از اتصال دیتابیس و تکمیل نسخه بعدی نمایش داده می‌شود.</div>}</section>;
}

function Top250Page({ openItem, favorites, toggleFavorite }) {
  const sampleRanking = [...movies].sort((a, b) => b.rating - a.rating);
  return (
    <section className="page-section">
      <div className="page-heading"><span className="eyebrow">COLLECTION</span><h1>مجموعه ۲۵۰ فیلم برتر</h1><p>پیش‌نمایش مجموعه؛ فقط آثار نمونه موجود در این نسخه نمایش داده می‌شوند.</p></div>
      <div className="empty-state collection-notice">فهرست کامل ۲۵۰ عنوان پس از اتصال دیتابیس و ورود اطلاعات واقعی تکمیل می‌شود.</div>
      <div className="media-grid">{sampleRanking.map((item) => <MediaCard key={item.id} item={item} onOpen={() => openItem(item)} favorite={favorites.includes(item.id)} onFavorite={toggleFavorite}/>)}</div>
    </section>
  );
}

export default function App() {
  const [page, setPage] = useState('home');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(null);
  const [favorites, setFavorites] = useState(readFavorites);
  useEffect(() => {
    try {
      window.localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(favorites));
    } catch {
      // The preview remains usable when browser storage is unavailable.
    }
  }, [favorites]);
  const [filters, setFilters] = useState({genre:'all', year:'all', rating:'0', sort:'new'});
  useEffect(() => {
    const telegram = window.Telegram?.WebApp;
    telegram?.ready?.();
    telegram?.expand?.();
    telegram?.setHeaderColor?.('#101216');
  }, []);
  useEffect(() => {
    const backButton = window.Telegram?.WebApp?.BackButton;
    if (!backButton) return undefined;

    const shouldShow = Boolean(selected) || page !== 'home';
    const handleBack = () => {
      if (selected) {
        setSelected(null);
      } else if (page !== 'home') {
        setSelected(null);
        setPage('home');
      }
    };

    if (shouldShow) {
      backButton.show?.();
      backButton.onClick?.(handleBack);
    } else {
      backButton.hide?.();
    }

    return () => backButton.offClick?.(handleBack);
  }, [page, selected]);
  useEffect(() => {
    window.scrollTo?.(0, 0);
  }, [page, selected]);
  const clearFilters = () => setFilters({genre:'all', year:'all', rating:'0', sort:'new'});
  const toggleFavorite = (id) => setFavorites((current) => current.includes(id) ? current.filter((x)=>x!==id) : [...current,id]);
  const openItem = (item) => setSelected(item);
  const updateQuery = (value) => {
    setQuery(value);
    if (value.trim() && (selected || !['home', 'movies', 'series', 'filter'].includes(page))) {
      changePage('filter');
    }
  };
  const changePage = (next) => { setSelected(null); setPage(next); };
  return <div className="app-shell"><a className="skip-link" href="#main-content">رفتن به محتوای اصلی</a><Header page={page} setPage={changePage} query={query} setQuery={updateQuery}/><main className="main-content" id="main-content">{selected ? <DetailPage item={selected} goBack={()=>setSelected(null)} onFavorite={toggleFavorite} favorite={favorites.includes(selected.id)}/> : page==='home' ? <HomePage setPage={changePage} openItem={openItem} favorites={favorites} toggleFavorite={toggleFavorite} query={query} filters={filters} setFilters={setFilters} clearFilters={clearFilters}/> : page==='filter' ? <SuperFilterPage query={query} filters={filters} setFilters={setFilters} clearFilters={clearFilters} openItem={openItem} favorites={favorites} toggleFavorite={toggleFavorite}/> : page==='favorites' ? <FavoritesPage favorites={favorites} openItem={openItem} toggleFavorite={toggleFavorite}/> : page==='movies' || page==='series' ? <ListingPage type={page} query={query} filters={filters} setFilters={setFilters} clearFilters={clearFilters} openItem={openItem} favorites={favorites} toggleFavorite={toggleFavorite}/> : page === 'top250' ? <Top250Page openItem={openItem} favorites={favorites} toggleFavorite={toggleFavorite}/> : <SimplePage page={page} setPage={changePage} filters={filters} setFilters={setFilters}/>}</main><footer className="site-footer"><div className="footer-brand">100Movie <small>100MOVIE</small></div><p>مینی‌اپ آرشیو فیلم و سریال 100Movie</p><span>نسخه آزمایشی · داده‌های نمونه</span></footer><nav className="mobile-dock" aria-label="ناوبری موبایل">{[['home','خانه','⌂'],['movies','فیلم‌ها','▣'],['series','سریال‌ها','▤'],['filter','فیلتر','☷'],['favorites','علاقه‌مندی','♡']].map(([id,label,icon])=><button type="button" key={id} className={page===id?'active':''} aria-current={page===id?'page':undefined} onClick={()=>changePage(id)}><b>{icon}</b><span>{label}</span></button>)}</nav></div>;
}

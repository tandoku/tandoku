import React, { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import "./app.css";

const EMPTY_FILTERS = {
  media: "all",
  format: "all",
  minRating: 0,
  levelActive: false,
  lists: [],
};

async function invokeNative(method, parameters) {
  if (!window.HybridWebView?.InvokeDotNet) {
    throw new Error("The native app bridge is unavailable. Run this page inside the Tandoku app.");
  }

  return window.HybridWebView.InvokeDotNet(method, parameters);
}

function displayTitle(film) {
  return film.title?.en
    || film.title?.ja
    || Object.values(film.title || {}).find(Boolean)
    || film.imdb?.title
    || film.availability?.netflix?.title
    || "Untitled";
}

function mediaType(film) {
  const kind = film.tmdb?.kind || film.availability?.netflix?.type || film.imdb?.type || "";
  return /series|episode|tv(short|special)?$/i.test(kind) ? "tv" : "movie";
}

function isAnimated(film) {
  const types = film.type || [];
  const genres = film.imdb?.genres || [];
  const netflixGenres = (film.availability?.netflix?.genres || []).map((item) => item.genre);
  return [...types, ...genres, ...netflixGenres].some((value) => /anim/i.test(value || ""));
}

function poster(film, size = "small") {
  return film.tmdb?.images?.[size]
    || film.availability?.netflix?.images?.[size]
    || film.tmdb?.images?.small
    || film.availability?.netflix?.images?.small;
}

function sourceLinks(film) {
  return [
    film.natively?.url && ["Natively", film.natively.url],
    film.imdb?.id && ["IMDb", `https://www.imdb.com/title/${film.imdb.id}/`],
    film.tmdb?.id && [
      "TMDB",
      `https://www.themoviedb.org/${film.tmdb.kind === "tv-series" ? "tv" : "movie"}/${film.tmdb.id}`,
    ],
    film.myAnimeList?.id && ["MyAnimeList", `https://myanimelist.net/anime/${film.myAnimeList.id}`],
    film.availability?.netflix?.id && [
      "Netflix",
      `https://www.netflix.com/title/${film.availability.netflix.id}`,
    ],
    film.wikidata && ["Wikidata", `https://www.wikidata.org/wiki/${film.wikidata}`],
  ].filter(Boolean);
}

function formatNumber(value) {
  return typeof value === "number" ? new Intl.NumberFormat().format(value) : "—";
}

function FilterPanel({ films, filters, levelBounds, setFilters }) {
  const listNames = useMemo(
    () => [...new Set(films.flatMap((film) => Object.keys(film.imdb?.lists || {})))].sort(),
    [films],
  );

  const set = (name, value) => setFilters((current) => ({ ...current, [name]: value }));
  const setLevel = (name, value) => setFilters((current) => ({
    ...current,
    [name]: value,
    levelActive: true,
  }));
  const toggleList = (name) => set(
    "lists",
    filters.lists.includes(name)
      ? filters.lists.filter((item) => item !== name)
      : [...filters.lists, name],
  );

  return (
    <aside className="filters" aria-label="Film filters">
      <div className="filter-heading">
        <div>
          <p className="eyebrow">Refine</p>
          <h2>Filters</h2>
        </div>
        <button
          className="text-button"
          onClick={() => setFilters({
            ...EMPTY_FILTERS,
            minLevel: levelBounds.min,
            maxLevel: levelBounds.max,
          })}
        >
          Reset
        </button>
      </div>

      <fieldset>
        <legend>Natively level</legend>
        <div className="range-values">
          <label>
            From
            <input
              type="number"
              min={levelBounds.min}
              max={filters.maxLevel}
              value={filters.minLevel}
              onChange={(event) => setLevel("minLevel", Math.min(Number(event.target.value), filters.maxLevel))}
            />
          </label>
          <span>to</span>
          <label>
            Through
            <input
              type="number"
              min={filters.minLevel}
              max={levelBounds.max}
              value={filters.maxLevel}
              onChange={(event) => setLevel("maxLevel", Math.max(Number(event.target.value), filters.minLevel))}
            />
          </label>
        </div>
        <input
          className="range"
          type="range"
          min={levelBounds.min}
          max={levelBounds.max}
          value={filters.minLevel}
          onChange={(event) => setLevel("minLevel", Math.min(Number(event.target.value), filters.maxLevel))}
          aria-label="Minimum Natively level"
        />
        <input
          className="range"
          type="range"
          min={levelBounds.min}
          max={levelBounds.max}
          value={filters.maxLevel}
          onChange={(event) => setLevel("maxLevel", Math.max(Number(event.target.value), filters.minLevel))}
          aria-label="Maximum Natively level"
        />
      </fieldset>

      <fieldset>
        <legend>Minimum IMDb rating</legend>
        <div className="rating-control">
          <input
            className="range"
            type="range"
            min="0"
            max="10"
            step="0.1"
            value={filters.minRating}
            onChange={(event) => set("minRating", Number(event.target.value))}
          />
          <strong>{filters.minRating.toFixed(1)}</strong>
        </div>
      </fieldset>

      <SegmentedFilter
        label="Media type"
        value={filters.media}
        options={[["all", "All"], ["movie", "Movies"], ["tv", "TV"]]}
        onChange={(value) => set("media", value)}
      />
      <SegmentedFilter
        label="Format"
        value={filters.format}
        options={[["all", "All"], ["animated", "Animated"], ["live", "Live action"]]}
        onChange={(value) => set("format", value)}
      />

      {listNames.length > 0 && (
        <fieldset>
          <legend>IMDb lists <span className="legend-note">match any</span></legend>
          <div className="check-list">
            {listNames.map((name) => (
              <label key={name} className={filters.lists.includes(name) ? "checked" : ""}>
                <input
                  type="checkbox"
                  checked={filters.lists.includes(name)}
                  onChange={() => toggleList(name)}
                />
                <span>{name.replaceAll("-", " ")}</span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
    </aside>
  );
}

function SegmentedFilter({ label, value, options, onChange }) {
  return (
    <fieldset>
      <legend>{label}</legend>
      <div className="segmented">
        {options.map(([optionValue, text]) => (
          <button
            key={optionValue}
            className={value === optionValue ? "active" : ""}
            onClick={() => onChange(optionValue)}
            aria-pressed={value === optionValue}
          >
            {text}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

function FilmCard({ film, onSelect }) {
  const image = poster(film);
  const type = mediaType(film);
  return (
    <button className="film-card" onClick={() => onSelect(film)}>
      <div className="poster">
        {image
          ? <img src={image} alt="" loading="lazy" />
          : <div className="poster-placeholder"><span>{displayTitle(film).slice(0, 1)}</span></div>}
        <span className={`badge media ${type}`}>{type === "tv" ? "TV" : "Movie"}</span>
        {typeof film.imdb?.rating === "number" && (
          <span className="badge rating"><span aria-hidden="true">★</span> {film.imdb.rating.toFixed(1)}</span>
        )}
      </div>
      <div className="card-copy">
        <h3>{displayTitle(film)}</h3>
        <div className="metadata">
          <span>{film.year || film.imdb?.year || "Year unknown"}</span>
          <span className="dot" />
          <span className="level">
            {film.natively?.level ? `Level ${film.natively.level}` : "No level"}
            {film.natively?.temporaryLevel && <sup title="Temporary level">~</sup>}
          </span>
        </div>
      </div>
    </button>
  );
}

function DetailOverlay({ film, onClose, onOpenUrl }) {
  useEffect(() => {
    const onKeyDown = (event) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", onKeyDown);
    document.body.classList.add("modal-open");
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.body.classList.remove("modal-open");
    };
  }, [onClose]);

  const titles = Object.entries(film.title || {});
  const imdb = film.imdb || {};
  const netflix = film.availability?.netflix;
  const availability = netflix?.countryDetails ? Object.entries(netflix.countryDetails) : [];

  return (
    <div className="overlay" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <article className="detail" role="dialog" aria-modal="true" aria-labelledby="detail-title">
        <button className="close" onClick={onClose} aria-label="Close details">×</button>
        <div className="detail-poster">
          {poster(film, "large")
            ? <img src={poster(film, "large")} alt={`Poster for ${displayTitle(film)}`} />
            : <div className="poster-placeholder"><span>{displayTitle(film).slice(0, 1)}</span></div>}
        </div>
        <div className="detail-copy">
          <div className="detail-badges">
            <span className={`badge media ${mediaType(film)}`}>
              {mediaType(film) === "tv" ? "TV series" : "Movie"}
            </span>
            <span className="badge format">{isAnimated(film) ? "Animated" : "Live action"}</span>
          </div>
          <h2 id="detail-title">{displayTitle(film)}</h2>
          {titles.length > 1 && (
            <div className="localized-titles">
              {titles.filter(([, title]) => title !== displayTitle(film)).map(([language, title]) => (
                <p key={language}><span>{language.toUpperCase()}</span>{title}</p>
              ))}
            </div>
          )}

          <dl className="facts">
            <Fact label="Year" value={film.year || imdb.year} />
            <Fact label="IMDb rating" value={imdb.rating && `${imdb.rating.toFixed(1)} / 10`} />
            <Fact label="Natively level" value={film.natively?.level && `${film.natively.level}${film.natively.temporaryLevel ? " (temporary)" : ""}`} />
            <Fact label="Runtime" value={imdb.runtime && `${imdb.runtime} min`} />
            <Fact label="Votes" value={imdb.votes && formatNumber(imdb.votes)} />
            <Fact label="Genres" value={imdb.genres?.join(", ")} />
            <Fact label="Series" value={imdb.seasons && `${imdb.seasons} season${imdb.seasons === 1 ? "" : "s"} · ${formatNumber(imdb.episodes)} episodes`} />
            <Fact label="Run" value={imdb.endYear && `${imdb.year || film.year || "?"}–${imdb.endYear}`} />
            <Fact label="Countries" value={film.country?.join(", ")} />
            <Fact label="Languages" value={film.language?.map((item) => item.toUpperCase()).join(", ")} />
            <Fact label="IMDb lists" value={Object.entries(imdb.lists || {}).map(([name, rank]) => `${name.replaceAll("-", " ")} (#${rank})`).join(", ")} />
          </dl>

          {netflix && (
            <section className="availability">
              <h3>Availability</h3>
              <p>
                <strong>Netflix</strong>
                {netflix.watchlist ? <span className="watchlist">In My List</span> : null}
                {netflix.matlabel ? <span>{netflix.matlabel}</span> : null}
              </p>
              {availability.map(([country, details]) => (
                <div className="country-detail" key={country}>
                  <strong>{country}</strong>
                  {details.seasonDetails && <span>{details.seasonDetails}</span>}
                  {details.audio?.length > 0 && <span>Audio: {details.audio.map((item) => item.toUpperCase()).join(", ")}</span>}
                  {details.subtitle?.length > 0 && <span>Subtitles: {details.subtitle.map((item) => item.toUpperCase()).join(", ")}</span>}
                </div>
              ))}
            </section>
          )}

          <nav className="source-links" aria-label="Film sources">
            {sourceLinks(film).map(([name, url]) => (
              <a
                key={name}
                href={url}
                onClick={(event) => {
                  event.preventDefault();
                  onOpenUrl(url);
                }}
              >
                {name}<span aria-hidden="true">↗</span>
              </a>
            ))}
          </nav>
        </div>
      </article>
    </div>
  );
}

function Fact({ label, value }) {
  if (value === undefined || value === null || value === "") {
    return null;
  }
  return <div><dt>{label}</dt><dd>{value}</dd></div>;
}

function App() {
  const [films, setFilms] = useState([]);
  const [fileName, setFileName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState(null);
  const [filters, setFilters] = useState({ ...EMPTY_FILTERS, minLevel: 0, maxLevel: 60 });

  const pickDatabase = async () => {
    setError("");
    setLoading(true);
    try {
      const result = JSON.parse(await invokeNative("PickDatabase"));
      if (result.cancelled) {
        setLoading(false);
        return;
      }

      const levels = result.films.map((film) => film.natively?.level).filter(Number.isFinite);
      const minLevel = levels.length ? Math.min(...levels) : 0;
      const maxLevel = levels.length ? Math.max(...levels) : 60;
      setFilms(result.films);
      setFileName(result.fileName);
      setFilters({ ...EMPTY_FILTERS, minLevel, maxLevel });
      setLoading(false);
    } catch (exception) {
      setLoading(false);
      setError(`Could not load the database: ${exception.message}`);
    }
  };

  const openUrl = async (url) => {
    try {
      await invokeNative("OpenUrl", [url]);
    } catch (exception) {
      setError(`Could not open the link: ${exception.message}`);
    }
  };

  const levelBounds = useMemo(() => {
    const levels = films.map((film) => film.natively?.level).filter(Number.isFinite);
    return {
      min: levels.length ? Math.min(...levels) : 0,
      max: levels.length ? Math.max(...levels) : 60,
    };
  }, [films]);

  const results = useMemo(() => films
    .filter((film) => {
      const level = film.natively?.level;
      const rating = film.imdb?.rating;
      const listNames = Object.keys(film.imdb?.lists || {});
      return (!filters.levelActive || (level !== undefined && level >= filters.minLevel && level <= filters.maxLevel))
        && (filters.minRating === 0 || (rating !== undefined && rating >= filters.minRating))
        && (filters.media === "all" || mediaType(film) === filters.media)
        && (filters.format === "all" || (isAnimated(film) ? "animated" : "live") === filters.format)
        && (filters.lists.length === 0 || filters.lists.some((name) => listNames.includes(name)));
    })
    .sort((left, right) => {
      const leftLevel = left.natively?.level ?? Number.POSITIVE_INFINITY;
      const rightLevel = right.natively?.level ?? Number.POSITIVE_INFINITY;
      return (leftLevel - rightLevel)
        || ((right.imdb?.rating ?? -1) - (left.imdb?.rating ?? -1))
        || displayTitle(left).localeCompare(displayTitle(right));
    }), [films, filters]);

  if (films.length === 0) {
    return (
      <main className="welcome">
        <div className="welcome-card">
          <div className="mark" aria-hidden="true">単</div>
          <p className="eyebrow">Tandoku film browser</p>
          <h1>Find your next Japanese watch.</h1>
          <p>Choose the <code>films.yaml</code> database generated by <code>scripts/discover/films</code> to browse your collection.</p>
          <button className="primary" disabled={loading} onClick={pickDatabase}>
            {loading ? "Loading database…" : "Choose films.yaml"}
          </button>
          {error && <p className="error" role="alert">{error}</p>}
        </div>
      </main>
    );
  }

  return (
    <div className="app-shell">
      <header>
        <div className="brand">
          <div className="mark small" aria-hidden="true">単</div>
          <div>
            <p className="eyebrow">Tandoku</p>
            <h1>Film browser</h1>
          </div>
        </div>
        <div className="database">
          <span title={fileName}>{fileName}</span>
          <button className="secondary" disabled={loading} onClick={pickDatabase}>
            {loading ? "Loading…" : "Change database"}
          </button>
        </div>
      </header>
      {error && <div className="error banner" role="alert">{error}</div>}
      <div className="workspace">
        <FilterPanel
          films={films}
          filters={filters}
          levelBounds={levelBounds}
          setFilters={setFilters}
        />
        <main className="results">
          <div className="results-heading">
            <div>
              <p className="eyebrow">Collection</p>
              <h2>{results.length} {results.length === 1 ? "film" : "films"}</h2>
            </div>
            <p>Level ↑ <span>then</span> IMDb rating ↓</p>
          </div>
          {results.length > 0
            ? <div className="gallery">{results.map((film, index) => <FilmCard key={film.wikidata || film.imdb?.id || film.tmdb?.id || index} film={film} onSelect={setSelected} />)}</div>
            : <div className="empty"><h3>No matches</h3><p>Try widening one or more filters.</p></div>}
        </main>
      </div>
      {selected && (
        <DetailOverlay
          film={selected}
          onClose={() => setSelected(null)}
          onOpenUrl={openUrl}
        />
      )}
    </div>
  );
}

createRoot(document.getElementById("root")).render(<App />);

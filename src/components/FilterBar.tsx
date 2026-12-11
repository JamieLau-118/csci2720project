/**
 * CSCI 2720 / ESTR 2106 Course Project
 * Group Members (Group 32):
 *   32 LAU Yiu Yeung Jamie 1155233901
 *   32 RIDWAN Arib 1155229420
 *   32 WICKLINE Gabriel John Niswonger 1155284084
 *
 * Shared Dynamic Location Filter Bar (Keywords, District/Area, Distance via Haversine).
 * Used by both LocationsPage and MapPage to keep list & map filters synchronized.
 */
import { useLocationFilters } from '../context/FilterContext';

interface FilterBarProps {
  districts: string[];
  resultCount: number;
}

export function FilterBar({ districts, resultCount }: FilterBarProps) {
  const {
    keyword,
    setKeyword,
    district,
    setDistrict,
    maxDistance,
    setMaxDistance,
    userCoords,
    geoStatus,
    geoError,
    requestGeolocation,
    clearGeolocation,
    resetFilters,
  } = useLocationFilters();

  const hasActiveFilters = Boolean(keyword || district || maxDistance);

  return (
    <section
      className="app-card p-3 p-md-4 mb-4"
      aria-label="Filter sports centres"
    >
      <div className="row g-3 align-items-end">
        <div className="col-12 col-md-4">
          <label htmlFor="filter-keyword" className="form-label fw-semibold mb-1">
            Keyword Search
          </label>
          <input
            id="filter-keyword"
            type="search"
            className="form-control"
            placeholder="Venue name, district, facility, or activity…"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
          />
        </div>

        <div className="col-12 col-sm-6 col-md-3">
          <label htmlFor="filter-district" className="form-label fw-semibold mb-1">
            Area / District
          </label>
          <select
            id="filter-district"
            className="form-select"
            value={district}
            onChange={(e) => setDistrict(e.target.value)}
          >
            <option value="">All Districts ({districts.length})</option>
            {districts.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>

        <div className="col-12 col-sm-6 col-md-3">
          <label htmlFor="filter-distance" className="form-label fw-semibold mb-1">
            Max Distance (km){' '}
            {maxDistance ? (
              <span className="badge text-bg-info ms-1">&le; {maxDistance} km</span>
            ) : (
              <span className="text-muted-custom fw-normal">(Any)</span>
            )}
          </label>
          <input
            id="filter-distance"
            type="range"
            className="form-range"
            min={1}
            max={40}
            step={1}
            disabled={!userCoords}
            value={maxDistance || 40}
            onChange={(e) => setMaxDistance(e.target.value)}
            aria-describedby="distance-help"
          />
          <div id="distance-help" className="form-text mt-0">
            {userCoords
              ? `Using your location (${userCoords.lat.toFixed(4)}, ${userCoords.lng.toFixed(4)})`
              : 'Enable geolocation to filter or sort by distance'}
          </div>
        </div>

        <div className="col-12 col-md-2 d-flex flex-wrap gap-2 justify-content-md-end">
          {!userCoords ? (
            <button
              type="button"
              className="btn btn-outline-teal btn-sm flex-grow-1"
              onClick={requestGeolocation}
              disabled={geoStatus === 'requesting'}
            >
              {geoStatus === 'requesting' ? 'Locating…' : 'Use My Location'}
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-outline-secondary btn-sm flex-grow-1"
              onClick={clearGeolocation}
            >
              Clear Location
            </button>
          )}
          <button
            type="button"
            className="btn btn-outline-secondary btn-sm"
            onClick={resetFilters}
            disabled={!hasActiveFilters}
          >
            Reset
          </button>
        </div>
      </div>

      {geoError && (
        <div className="alert alert-warning py-2 px-3 mt-3 mb-0 small" role="alert">
          <strong>Geolocation Notice:</strong> {geoError}
        </div>
      )}

      <div className="d-flex justify-content-between align-items-center mt-3 pt-2 border-top small text-muted-custom">
        <span>
          Showing <strong>{resultCount}</strong> venue{resultCount === 1 ? '' : 's'}
          {hasActiveFilters ? ' matching current filters' : ''}
        </span>
        {maxDistance && (
          <button
            type="button"
            className="btn btn-link btn-sm p-0"
            onClick={() => setMaxDistance('')}
          >
            Remove distance cap
          </button>
        )}
      </div>
    </section>
  );
}

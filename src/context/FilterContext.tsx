/**
 * CSCI 2720 / ESTR 2106 Course Project
 * Group Members (Group 32):
 *   32 LAU Yiu Yeung Jamie 1155233901
 *   32 RIDWAN Arib 1155229420
 *   32 WICKLINE Gabriel John Niswonger 1155284084
 *
 * Shared Location Filter & Geolocation Context
 * Preserves filter state (keyword, district, maxDistance, userCoords, sort)
 * across navigation between Locations list and full Map views.
 * Never assumes a default user location when geolocation permission is denied.
 */
import React, { createContext, useCallback, useContext, useState } from 'react';
import type { Coordinates } from '../types';

export type GeoStatus = 'idle' | 'requesting' | 'granted' | 'denied' | 'unsupported' | 'error';
export type SortField = 'name' | 'distance' | 'eventCount';
export type SortOrder = 'asc' | 'desc';

interface FilterContextValue {
  keyword: string;
  setKeyword: (v: string) => void;
  district: string;
  setDistrict: (v: string) => void;
  maxDistance: string;
  setMaxDistance: (v: string) => void;
  sortBy: SortField;
  sortOrder: SortOrder;
  toggleSort: (field: SortField) => void;
  userCoords: Coordinates | null;
  geoStatus: GeoStatus;
  geoError: string | null;
  requestGeolocation: () => void;
  clearGeolocation: () => void;
  resetFilters: () => void;
}

const FilterContext = createContext<FilterContextValue | undefined>(undefined);

export function FilterProvider({ children }: { children: React.ReactNode }) {
  const [keyword, setKeyword] = useState('');
  const [district, setDistrict] = useState('');
  const [maxDistance, setMaxDistance] = useState('');
  const [sortBy, setSortBy] = useState<SortField>('name');
  const [sortOrder, setSortOrder] = useState<SortOrder>('asc');
  const [userCoords, setUserCoords] = useState<Coordinates | null>(null);
  const [geoStatus, setGeoStatus] = useState<GeoStatus>('idle');
  const [geoError, setGeoError] = useState<string | null>(null);

  const toggleSort = useCallback((field: SortField) => {
    setSortBy((prevField) => {
      if (prevField === field) {
        setSortOrder((prevOrder) => (prevOrder === 'asc' ? 'desc' : 'asc'));
        return prevField;
      }
      setSortOrder('asc');
      return field;
    });
  }, []);

  const requestGeolocation = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGeoStatus('unsupported');
      setGeoError('Browser geolocation is not supported on this device.');
      setUserCoords(null);
      return;
    }

    setGeoStatus('requesting');
    setGeoError(null);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setUserCoords({
          lat: Number(position.coords.latitude.toFixed(6)),
          lng: Number(position.coords.longitude.toFixed(6)),
        });
        setGeoStatus('granted');
        setGeoError(null);
      },
      (err) => {
        // Security & accuracy rule: NEVER assume a fallback location on denial
        setUserCoords(null);
        setMaxDistance('');
        if (err.code === err.PERMISSION_DENIED) {
          setGeoStatus('denied');
          setGeoError(
            'Location permission was denied. Distance sorting and distance filtering require location permission; no location has been assumed.'
          );
        } else {
          setGeoStatus('error');
          setGeoError(
            'Unable to determine your location right now. Please try again.'
          );
        }
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 }
    );
  }, []);

  const clearGeolocation = useCallback(() => {
    setUserCoords(null);
    setGeoStatus('idle');
    setGeoError(null);
    setMaxDistance('');
    if (sortBy === 'distance') {
      setSortBy('name');
      setSortOrder('asc');
    }
  }, [sortBy]);

  const resetFilters = useCallback(() => {
    setKeyword('');
    setDistrict('');
    setMaxDistance('');
    setSortBy('name');
    setSortOrder('asc');
  }, []);

  return (
    <FilterContext.Provider
      value={{
        keyword,
        setKeyword,
        district,
        setDistrict,
        maxDistance,
        setMaxDistance,
        sortBy,
        sortOrder,
        toggleSort,
        userCoords,
        geoStatus,
        geoError,
        requestGeolocation,
        clearGeolocation,
        resetFilters,
      }}
    >
      {children}
    </FilterContext.Provider>
  );
}

export function useLocationFilters(): FilterContextValue {
  const ctx = useContext(FilterContext);
  if (!ctx) {
    throw new Error('useLocationFilters must be used within FilterProvider');
  }
  return ctx;
}

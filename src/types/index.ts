/**
 * CSCI 2720 / ESTR 2106 Course Project
 * Group Members (Group 32):
 *   32 LAU Yiu Yeung Jamie 1155233901
 *   32 RIDWAN Arib 1155229420
 *   32 WICKLINE Gabriel John Niswonger 1155284084
 *
 * Shared TypeScript domain interfaces for the SPA frontend.
 */

export type UserRole = 'user' | 'admin';

export interface AuthUser {
  id: string;
  username: string;
  email: string | null;
  role: UserRole;
  emailVerified: boolean;
  favourites: string[];
}

export interface DatasetMeta {
  lastUpdatedAt: string | null;
  lastUpdatedReason?: string;
  lastImportedAt?: string | null;
  datasetRetrievedAt?: string | null;
  locationCount?: number;
  eventCount?: number;
  attribution?: string;
}

export interface LocationItem {
  _id: string;
  name: string;
  normalizedName?: string;
  district: string;
  address: string | null;
  latitude: number;
  longitude: number;
  facilityTypes: string[];
  openingHours: string | null;
  telephone: string | null;
  website: string | null;
  eventCount: number;
  activityTypes?: string[];
  distanceKm: number | null;
  isFavourite: boolean;
}

export interface EventLocationSummary {
  _id: string;
  name: string;
  district: string;
  latitude?: number;
  longitude?: number;
  address?: string | null;
}

export interface EventItem {
  _id: string;
  sourceActivityNo?: string | null;
  title: string;
  location: string | EventLocationSummary;
  venueName: string;
  district?: string;
  activityType: string | null;
  targetGroup: string | null;
  minAge: number | null;
  maxAge: number | null;
  fee: number | null;
  quota: number | null;
  placesLeft: number | null;
  enrolMethod?: string | null;
  startDate: string | null;
  endDate: string | null;
  dayOfWeek: string | null;
  startTime: string | null;
  endTime: string | null;
  startDateTime: string | null;
  endDateTime: string | null;
  scheduleDisplay: string;
  description: string;
  descriptionSource?: 'EN_NOTES' | 'constructed' | 'manual';
  presenter: string;
  sourceUrl?: string | null;
  likeCount?: number;
  likedByMe?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface CommentItem {
  _id: string;
  content: string;
  createdAt: string;
  updatedAt: string;
  author: {
    id: string | null;
    username: string;
    role: UserRole;
  };
}

export interface RecommendationResultItem {
  event: EventItem;
  score: number;
  maxPossibleScore: number;
  matchPercentage: number;
  reasons: string[];
}

export interface AdminUserItem {
  _id: string;
  username: string;
  email: string | null;
  role: UserRole;
  emailVerified: boolean;
  favouritesCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface PaginationInfo {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface Coordinates {
  lat: number;
  lng: number;
}

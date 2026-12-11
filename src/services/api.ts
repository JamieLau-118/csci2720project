/**
 * CSCI 2720 / ESTR 2106 Course Project
 * Group Members (Group 32):
 *   32 LAU Yiu Yeung Jamie 1155233901
 *   32 RIDWAN Arib 1155229420
 *   32 WICKLINE Gabriel John Niswonger 1155284084
 *
 * Centralized Fetch API Client with cookie credentials and structured errors.
 */
import type {
  AdminUserItem,
  AuthUser,
  CommentItem,
  DatasetMeta,
  EventItem,
  LocationItem,
  PaginationInfo,
  RecommendationResultItem,
} from '../types';

export class ApiError extends Error {
  status: number;
  code?: string;
  data?: Record<string, unknown>;

  constructor(
    message: string,
    status: number,
    code?: string,
    data?: Record<string, unknown>
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.data = data;
  }
}

async function request<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const response = await fetch(`/api${path}`, {
    ...options,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });

  const text = await response.text();
  let json: Record<string, unknown> = {};
  if (text) {
    try {
      json = JSON.parse(text) as Record<string, unknown>;
    } catch {
      json = { error: text };
    }
  }

  if (!response.ok) {
    const message =
      typeof json.error === 'string'
        ? json.error
        : `Request failed with status ${response.status}`;
    const code = typeof json.code === 'string' ? json.code : undefined;
    throw new ApiError(message, response.status, code, json);
  }

  return json as T;
}

export const api = {
  // Auth
  me: () => request<{ user: AuthUser }>('/auth/me'),
  login: (payload: { username: string; password: string }) =>
    request<{ message: string; user: AuthUser }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  signup: (payload: {
    username: string;
    email: string;
    password: string;
    confirmPassword: string;
  }) =>
    request<{
      message: string;
      verificationRequired: boolean;
      email: string;
      username: string;
      expiresInMinutes: number;
      resendCooldownSeconds: number;
    }>('/auth/signup', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  verifyEmail: (payload: { email: string; code: string }) =>
    request<{ message: string; user?: AuthUser; alreadyVerified?: boolean }>(
      '/auth/verify-email',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),
  resendCode: (payload: { email: string }) =>
    request<{
      message: string;
      expiresInMinutes?: number;
      resendCooldownSeconds?: number;
    }>('/auth/resend-code', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  restartSignup: (payload: { email: string; password: string }) =>
    request<{ message: string }>('/auth/restart-signup', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  logout: () =>
    request<{ message: string }>('/auth/logout', { method: 'POST' }),

  // Metadata
  getMeta: () => request<{ meta: DatasetMeta }>('/meta'),

  // Locations
  getLocations: (params?: {
    keyword?: string;
    district?: string;
    lat?: number;
    lng?: number;
    maxDistance?: number;
    sortBy?: string;
    sortOrder?: string;
  }) => {
    const sp = new URLSearchParams();
    if (params) {
      Object.entries(params).forEach(([k, v]) => {
        if (v !== undefined && v !== null && v !== '') {
          sp.set(k, String(v));
        }
      });
    }
    const qs = sp.toString() ? `?${sp.toString()}` : '';
    return request<{
      locations: LocationItem[];
      total: number;
      districts: string[];
      meta: DatasetMeta;
    }>(`/locations${qs}`);
  },
  getLocationById: (id: string) =>
    request<{
      location: LocationItem;
      events: EventItem[];
      comments: CommentItem[];
      meta: DatasetMeta;
    }>(`/locations/${id}`),
  addComment: (locationId: string, content: string) =>
    request<{ message: string; comment: CommentItem }>(
      `/locations/${locationId}/comments`,
      {
        method: 'POST',
        body: JSON.stringify({ content }),
      }
    ),

  // Favourites
  getFavourites: (coords?: { lat: number; lng: number } | null) => {
    const qs = coords ? `?lat=${coords.lat}&lng=${coords.lng}` : '';
    return request<{ favourites: LocationItem[] }>(`/favourites${qs}`);
  },
  addFavourite: (locationId: string) =>
    request<{ message: string; favourites: string[] }>(
      `/favourites/${locationId}`,
      { method: 'POST' }
    ),
  removeFavourite: (locationId: string) =>
    request<{ message: string; favourites: string[] }>(
      `/favourites/${locationId}`,
      { method: 'DELETE' }
    ),

  // Events
  getEvents: (params?: {
    keyword?: string;
    district?: string;
    activityType?: string;
    feePreference?: string;
    sortBy?: string;
    sortOrder?: string;
    page?: number;
    limit?: number;
  }) => {
    const sp = new URLSearchParams();
    if (params) {
      Object.entries(params).forEach(([k, v]) => {
        if (v !== undefined && v !== null && v !== '') {
          sp.set(k, String(v));
        }
      });
    }
    const qs = sp.toString() ? `?${sp.toString()}` : '';
    return request<{
      events: EventItem[];
      pagination: PaginationInfo;
      facets: { districts: string[]; activityTypes: string[] };
      meta: DatasetMeta;
    }>(`/events${qs}`);
  },
  toggleEventLike: (eventId: string) =>
    request<{ eventId: string; liked: boolean; likeCount: number }>(
      `/events/${eventId}/like`,
      { method: 'POST' }
    ),
  getRandomEvent: (excludeId?: string) => {
    const qs = excludeId ? `?excludeId=${encodeURIComponent(excludeId)}` : '';
    return request<{ event: EventItem }>(`/events/random${qs}`);
  },
  getRecommendationOptions: () =>
    request<{ districts: string[]; activityTypes: string[] }>(
      '/events/recommendations/options'
    ),
  getRecommendations: (payload: {
    activityTypes: string[];
    districts: string[];
    age: number | null;
    feePreference: 'any' | 'free' | 'under50' | 'under100';
    preferredDays: 'any' | 'weekday' | 'weekend';
  }) =>
    request<{
      criteriaUsed: number;
      totalCandidatesEvaluated: number;
      totalMatches: number;
      recommendations: RecommendationResultItem[];
    }>('/events/recommendations', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Admin Events
  adminListEvents: (params?: { search?: string; locationId?: string; page?: number; limit?: number }) => {
    const sp = new URLSearchParams();
    if (params) {
      Object.entries(params).forEach(([k, v]) => {
        if (v !== undefined && v !== null && v !== '') sp.set(k, String(v));
      });
    }
    const qs = sp.toString() ? `?${sp.toString()}` : '';
    return request<{
      events: EventItem[];
      locations: Array<{ _id: string; name: string; district: string }>;
      pagination: PaginationInfo;
      meta: DatasetMeta;
    }>(`/admin/events${qs}`);
  },
  adminCreateEvent: (payload: Record<string, unknown>) =>
    request<{ message: string; event: EventItem; meta: DatasetMeta }>(
      '/admin/events',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),
  adminUpdateEvent: (id: string, payload: Record<string, unknown>) =>
    request<{ message: string; event: EventItem; meta: DatasetMeta }>(
      `/admin/events/${id}`,
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      }
    ),
  adminDeleteEvent: (id: string) =>
    request<{ message: string; meta: DatasetMeta }>(`/admin/events/${id}`, {
      method: 'DELETE',
    }),

  // Admin Users
  adminListUsers: (params?: { search?: string; page?: number; limit?: number }) => {
    const sp = new URLSearchParams();
    if (params) {
      Object.entries(params).forEach(([k, v]) => {
        if (v !== undefined && v !== null && v !== '') sp.set(k, String(v));
      });
    }
    const qs = sp.toString() ? `?${sp.toString()}` : '';
    return request<{
      users: AdminUserItem[];
      pagination: PaginationInfo;
    }>(`/admin/users${qs}`);
  },
  adminCreateUser: (payload: {
    username: string;
    password: string;
    email?: string;
    emailVerified?: boolean;
  }) =>
    request<{ message: string; user: AdminUserItem }>('/admin/users', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  adminUpdateUser: (
    id: string,
    payload: {
      username?: string;
      password?: string;
      email?: string;
      emailVerified?: boolean;
    }
  ) =>
    request<{ message: string; user: AdminUserItem }>(`/admin/users/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  adminDeleteUser: (id: string) =>
    request<{ message: string }>(`/admin/users/${id}`, {
      method: 'DELETE',
    }),
};

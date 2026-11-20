import { baseApi } from "./baseApi";
import type { AttendanceReport, MyWorkDay, SalesRating, WorkSchedule } from "@/types/api";

export type AttendanceArgs = { from?: string; to?: string; userId?: string; branchId?: string };

// Money arrives as strings from the API (decimal); the leaderboard does arithmetic on it.
const normalizeRating = (r: SalesRating): SalesRating => ({
  ...r,
  rows: r.rows.map((row) => ({ ...row, wonValue: Number(row.wonValue), averageDeal: Number(row.averageDeal) })),
});

export const attendanceApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getMyWorkDay: builder.query<MyWorkDay, void>({
      query: () => "/attendance/me",
      providesTags: [{ type: "Attendance", id: "ME" }],
    }),
    startWorkDay: builder.mutation<MyWorkDay, { latitude?: number; longitude?: number; accuracy?: number }>({
      query: (body) => ({ url: "/attendance/start", method: "POST", body }),
      invalidatesTags: ["Attendance"],
    }),
    pauseWorkDay: builder.mutation<MyWorkDay, void>({
      query: () => ({ url: "/attendance/pause", method: "POST" }),
      invalidatesTags: ["Attendance"],
    }),
    resumeWorkDay: builder.mutation<MyWorkDay, void>({
      query: () => ({ url: "/attendance/resume", method: "POST" }),
      invalidatesTags: ["Attendance"],
    }),
    endWorkDay: builder.mutation<MyWorkDay, { report?: string; latitude?: number; longitude?: number }>({
      query: (body) => ({ url: "/attendance/end", method: "POST", body }),
      invalidatesTags: ["Attendance"],
    }),
    getAttendance: builder.query<AttendanceReport, AttendanceArgs>({
      query: (params) => ({ url: "/attendance", params }),
      providesTags: [{ type: "Attendance", id: "REPORT" }],
    }),
    getWorkSchedule: builder.query<WorkSchedule, void>({
      query: () => "/attendance/schedule",
      providesTags: [{ type: "Attendance", id: "SCHEDULE" }],
    }),
    updateWorkSchedule: builder.mutation<WorkSchedule, Omit<WorkSchedule, "timezone">>({
      query: (body) => ({ url: "/attendance/schedule", method: "PUT", body }),
      invalidatesTags: ["Attendance"],
    }),
    getSalesRating: builder.query<SalesRating, { from?: string; to?: string }>({
      query: (params) => ({ url: "/attendance/rating", params }),
      transformResponse: normalizeRating,
      providesTags: [{ type: "Attendance", id: "RATING" }],
    }),
  }),
});

export const {
  useGetMyWorkDayQuery,
  useStartWorkDayMutation,
  usePauseWorkDayMutation,
  useResumeWorkDayMutation,
  useEndWorkDayMutation,
  useGetAttendanceQuery,
  useGetWorkScheduleQuery,
  useUpdateWorkScheduleMutation,
  useGetSalesRatingQuery,
} = attendanceApi;

/** Asks the browser for the position once; resolves to nothing when refused, unavailable or slow. */
export function currentPosition(timeoutMs = 5000): Promise<{ latitude: number; longitude: number; accuracy: number } | null> {
  if (typeof navigator === "undefined" || !navigator.geolocation) return Promise.resolve(null);
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(null), timeoutMs + 500);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        clearTimeout(timer);
        resolve({ latitude: p.coords.latitude, longitude: p.coords.longitude, accuracy: Math.round(p.coords.accuracy) });
      },
      () => {
        clearTimeout(timer);
        resolve(null);
      },
      { enableHighAccuracy: false, timeout: timeoutMs, maximumAge: 60000 }
    );
  });
}

/** 125 -> "2:05" */
export const hoursMinutes = (minutes: number) => `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")}`;

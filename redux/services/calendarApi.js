/**
 * Calendar view and connected calendars.
 * Backend: GET /api/appointments/calendar and /api/calendar/connections — docs/CALENDAR.md.
 */
import { api } from "./api";

const CONNECTIONS = [{ type: "CalendarConnection", id: "LIST" }];

const cleanParams = (params) =>
  Object.fromEntries(Object.entries(params).filter(([, value]) => value));

export const calendarApi = api
  .enhanceEndpoints({ addTagTypes: ["CalendarConnection"] })
  .injectEndpoints({
    endpoints: (builder) => ({
      // Range is inclusive, at most 45 days. Tagged "Appointment" so bookings refresh it.
      getAppointmentCalendar: builder.query({
        query: (params) => ({ url: "/appointments/calendar", params: cleanParams(params) }),
        providesTags: ["Appointment"],
      }),
      getCalendarConnections: builder.query({
        query: () => "/calendar/connections",
        providesTags: CONNECTIONS,
      }),
      connectGoogleCalendar: builder.mutation({
        query: (owner) => ({ url: `/calendar/connections/${owner}/google`, method: "POST" }),
      }),
      disconnectGoogleCalendar: builder.mutation({
        query: (owner) => ({ url: `/calendar/connections/${owner}/google`, method: "DELETE" }),
        invalidatesTags: CONNECTIONS,
      }),
      createCalendarFeed: builder.mutation({
        query: (owner) => ({ url: `/calendar/connections/${owner}/feed`, method: "POST" }),
        invalidatesTags: CONNECTIONS,
      }),
      deleteCalendarFeed: builder.mutation({
        query: (owner) => ({ url: `/calendar/connections/${owner}/feed`, method: "DELETE" }),
        invalidatesTags: CONNECTIONS,
      }),
    }),
  });

export const {
  useGetAppointmentCalendarQuery,
  useGetCalendarConnectionsQuery,
  useConnectGoogleCalendarMutation,
  useDisconnectGoogleCalendarMutation,
  useCreateCalendarFeedMutation,
  useDeleteCalendarFeedMutation,
} = calendarApi;

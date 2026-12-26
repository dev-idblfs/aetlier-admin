/**
 * RTK Query API Service
 * RESTful endpoints following naming conventions
 */

import { createApi, fetchBaseQuery } from "@reduxjs/toolkit/query/react";
import config from "@/config";
import {
  getAccessTokenCookie,
  setAccessTokenCookie,
  removeAccessTokenCookie,
} from "@/lib/authCookies";
import {
  refreshAccessToken,
  canRefreshSession,
  clearRefreshToken,
  isRefreshAuthFailure,
  storeRefreshToken,
  usesCookieAuth,
} from "@/services/sessionApi";
import { mfaStepUp } from "@/lib/mfaSession";
import {
  clearPlatformSession,
  getPlatformToken,
  refreshPlatformSession,
} from "@/services/platformSession";
import { isMfaVerificationRequired, sendWithMfaStepUp } from "@/lib/mfaStepUp";
import { withReadablePlanError } from "@/lib/apiErrors";

const baseQuery = fetchBaseQuery({
  baseUrl: config.apiUrl,
  credentials: "include",
  prepareHeaders: (headers) => {
    const token = getAccessTokenCookie();
    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }
    headers.set("X-Client-App", "admin");
    // Brand resolution falls back to X-Forwarded-Host (see backend brand_context), so the
    // admin host picks the right brand even when Origin is absent.
    if (typeof window !== "undefined") {
      headers.set("X-Forwarded-Host", window.location.host);
    }
    return headers;
  },
});

// The platform console signs in separately: its own token, refresh and no clinic redirect.
const platformBaseQuery = fetchBaseQuery({
  baseUrl: config.apiUrl,
  credentials: "include",
  prepareHeaders: (headers) => {
    const token = getPlatformToken();
    if (token) headers.set("Authorization", `Bearer ${token}`);
    headers.set("X-Client-App", "admin");
    return headers;
  },
});

async function platformQueryWithReauth(args, api, extraOptions) {
  const result = await platformBaseQuery(args, api, extraOptions);
  if (result.error?.status !== 401) return result;
  try {
    await refreshPlatformSession();
  } catch (error) {
    if (error.response?.status === 401) {
      clearPlatformSession();
      window.location.reload(); // back to the console sign-in
    }
    return result;
  }
  return platformBaseQuery(args, api, extraOptions);
}

let refreshPromise = null;

// Refresh on 401, then retry once — never hard-reload while already on /login.
const baseQueryWithReauth = async (args, api, extraOptions) => {
  const url = typeof args === "string" ? args : args.url;
  if (url.startsWith("/platform/")) {
    return platformQueryWithReauth(args, api, extraOptions);
  }

  let result = await baseQuery(args, api, extraOptions);

  if (result.error?.status !== 401) {
    return result;
  }

  const onLoginPage =
    typeof window !== "undefined" && window.location.pathname === "/login";

  if (!onLoginPage && canRefreshSession()) {
    try {
      if (!refreshPromise) {
        refreshPromise = refreshAccessToken().finally(() => {
          refreshPromise = null;
        });
      }
      const refreshed = await refreshPromise;
      const nextToken = refreshed?.tokens?.access_token;
      if (nextToken) {
        setAccessTokenCookie(nextToken);
        if (refreshed?.tokens?.refresh_token && !usesCookieAuth()) {
          storeRefreshToken(refreshed.tokens.refresh_token);
        }
        result = await baseQuery(args, api, extraOptions);
        if (!result.error) {
          return result;
        }
      }
    } catch (refreshError) {
      console.warn("Admin RTK token refresh failed:", refreshError);
      // Offline / 5xx: keep the session and surface the original error.
      if (!isRefreshAuthFailure(refreshError)) {
        return result;
      }
    }
  }

  removeAccessTokenCookie();
  clearRefreshToken();
  if (typeof window !== "undefined" && !onLoginPage) {
    const path = window.location.pathname + window.location.search;
    const safe =
      path.startsWith("/") && !path.startsWith("//") && path !== "/login"
        ? path
        : null;
    const qs = safe ? `?returnTo=${encodeURIComponent(safe)}` : "";
    window.location.href = `/login${qs}`;
  }

  return result;
};

// Platform calls need a TOTP-verified token: prompt once, then resend (FormData bodies included).
// The refusal comes from the route guard, so nothing was written by the first attempt.
const baseQueryWithMfa = async (args, api, extraOptions) =>
  withReadablePlanError(
    await sendWithMfaStepUp(
      mfaStepUp,
      () => baseQueryWithReauth(args, api, extraOptions),
      (result) => isMfaVerificationRequired(result.error?.status, result.error?.data),
    ),
  );

export const api = createApi({
  reducerPath: "api",
  baseQuery: baseQueryWithMfa,
  // Optimize cache behavior for smooth navigation without refetching
  refetchOnReconnect: true, // Refetch when internet connection is restored
  tagTypes: [
    "WhatsApp",
    "Appointment",
    "User",
    "Doctor",
    "DoctorService",
    "Verification",
    "Service",
    "Role",
    "Permission",
    "UserAccess",
    "Invoice",
    "Expense",
    "ExpenseCategory",
    "Customer",
    "Report",
    "Navigation",
    "NavigationPresets",
    "Preferences",
    "Integration",
    "Wallet",
    "Category",
    "Lead",
    "AuditLog",
    "Consultation",
    "MobilePromotion",
    "Prescription",
    "Location",
    "Specialization",
    "Trend",
    "ReelIdea",
    "TrendSettings",
    "PlatformBrand",
    "PlatformSignup",
    "PlatformDomain",
    "PlatformApiKey",
    "PlatformPlan",
    "PlatformUsage",
    "PlatformGrant",
    "PlatformOnboarding",
    "PlatformFeatureLimit",
    "BrandFeature",
    "FeatureFlag",
    "Onboarding",
    "BrandProfile",
    "BookingHours",
    "BrandIntegration",
    "BrandDocument",
    "BrandBootstrap",
    "BrandApiKey",
    "Package",
    "ServiceCredit",
  ],

  endpoints: (builder) => ({
    getWhatsAppWorkspace: builder.query({
      query: ({ resource, ...params }) => ({ url: `/admin/whatsapp/${resource}`, params }),
      providesTags: ["WhatsApp"],
    }),
    mutateWhatsAppWorkspace: builder.mutation({
      query: ({ resource, method = "POST", body }) => ({ url: `/admin/whatsapp/${resource}`, method, body }),
      invalidatesTags: ["WhatsApp", { type: "Campaign", id: "LIST" }],
    }),
    // =========================================================================
    // AUTH ENDPOINTS
    // =========================================================================

    // =========================================================================
    // APPOINTMENT ENDPOINTS (RESTful)
    // =========================================================================

    // GET /appointments - List all appointments with pagination
    getAppointments: builder.query({
      query: ({
        page = 1,
        page_size = 10,
        size,
        status,
        date_from,
        date_to,
        scope,
        q,
        doctor_id,
        patient_id,
        service_id,
        consultation_mode,
        source,
        sort,
      } = {}) => {
        const params = new URLSearchParams({
          page: page.toString(),
          size: String(size ?? page_size),
        });
        if (patient_id) params.append("patient_id", patient_id);
        if (status) params.append("status", status);
        if (date_from) params.append("date_from", date_from);
        if (date_to) params.append("date_to", date_to);
        if (scope) params.append("scope", scope);
        if (q) params.append("q", q);
        if (doctor_id) params.append("doctor_id", doctor_id);
        if (service_id) params.append("service_id", service_id);
        if (consultation_mode)
          params.append("consultation_mode", consultation_mode);
        if (source) params.append("source", source);
        if (sort) params.append("sort", sort);
        return `/appointments?${params.toString()}`;
      },
      providesTags: ["Appointment"],
    }),

    // GET /appointments/:id - Get single appointment
    getAppointment: builder.query({
      query: (id) => `/appointments/${id}`,
      providesTags: (result, error, id) => [{ type: "Appointment", id }],
    }),

    // GET /appointments/availability/:serviceId/:date
    getAppointmentDateAvailability: builder.query({
      query: ({ serviceId, date, doctorId }) => {
        const params = new URLSearchParams();
        if (doctorId) params.append("doctor_id", doctorId);
        const qs = params.toString();
        return `/appointments/availability/${serviceId}/${date}${qs ? `?${qs}` : ""}`;
      },
    }),

    // GET /appointments/:id/consultation - Consultation status & join metadata
    getConsultation: builder.query({
      query: (appointmentId) => `/appointments/${appointmentId}/consultation`,
      providesTags: (result, error, appointmentId) => [
        { type: "Consultation", id: appointmentId },
      ],
    }),

    getConsultationToken: builder.mutation({
      query: ({ appointmentId, media_mode }) => ({
        url: `/appointments/${appointmentId}/consultation/token`,
        method: "POST",
        body: media_mode ? { media_mode } : {},
      }),
    }),

    setMediaMode: builder.mutation({
      query: ({ appointmentId, media_mode }) => ({
        url: `/appointments/${appointmentId}/consultation/media-mode`,
        method: "PATCH",
        body: { media_mode },
      }),
      invalidatesTags: (result, error, { appointmentId }) => [
        { type: "Consultation", id: appointmentId },
      ],
    }),

    startConsultation: builder.mutation({
      query: ({ appointmentId }) => ({
        url: `/appointments/${appointmentId}/consultation/start`,
        method: "POST",
      }),
      invalidatesTags: (result, error, { appointmentId }) => [
        { type: "Consultation", id: appointmentId },
        { type: "Appointment", id: appointmentId },
        "Appointment",
      ],
    }),

    endConsultation: builder.mutation({
      query: ({ appointmentId, end_reason }) => ({
        url: `/appointments/${appointmentId}/consultation/end`,
        method: "POST",
        body: end_reason ? { end_reason } : {},
      }),
      invalidatesTags: (result, error, { appointmentId }) => [
        { type: "Consultation", id: appointmentId },
        { type: "Appointment", id: appointmentId },
        "Appointment",
      ],
    }),

    // POST /appointments - Create new appointment
    createAppointment: builder.mutation({
      query: (data) => ({
        url: "/appointments",
        method: "POST",
        body: data,
      }),
      invalidatesTags: ["Appointment"],
    }),

    // PATCH /appointments/:id - Update appointment
    updateAppointment: builder.mutation({
      query: ({ id, ...data }) => ({
        url: `/appointments/${id}`,
        method: "PATCH",
        body: data,
      }),
      invalidatesTags: (result, error, { id }) => [
        { type: "Appointment", id },
        "Appointment",
      ],
    }),

    // DELETE /appointments/:id - Cancel appointment
    deleteAppointment: builder.mutation({
      query: ({ id, reason }) => ({
        url: `/appointments/${id}${
          reason ? `?reason=${encodeURIComponent(reason)}` : ""
        }`,
        method: "DELETE",
      }),
      invalidatesTags: ["Appointment"],
    }),

    // POST /appointments/:id/complete - Complete visit and create DRAFT invoice
    completeAppointment: builder.mutation({
      query: ({ id, ...body }) => ({
        url: `/appointments/${id}/complete`,
        method: "POST",
        body,
      }),
      invalidatesTags: ["Appointment", "Invoice"],
    }),

    // =========================================================================
    // PRESCRIPTION ENDPOINTS
    // =========================================================================

    getAppointmentPrescriptions: builder.query({
      query: (appointmentId) => `/prescriptions/appointment/${appointmentId}`,
      providesTags: (result, error, appointmentId) => [
        { type: "Prescription", id: appointmentId },
        "Prescription",
      ],
    }),

    createPrescription: builder.mutation({
      query: ({ appointmentId, ...body }) => ({
        url: "/prescriptions",
        method: "POST",
        body: { appointment_id: appointmentId, ...body },
      }),
      invalidatesTags: (result, error, { appointmentId }) => [
        { type: "Prescription", id: appointmentId },
        "Prescription",
      ],
    }),

    updatePrescription: builder.mutation({
      query: ({ prescriptionId, appointmentId, ...body }) => ({
        url: `/prescriptions/${prescriptionId}`,
        method: "PATCH",
        body,
      }),
      invalidatesTags: (result, error, { appointmentId }) => [
        { type: "Prescription", id: appointmentId },
        "Prescription",
      ],
    }),

    sendPrescription: builder.mutation({
      query: ({ prescriptionId, appointmentId }) => ({
        url: `/prescriptions/${prescriptionId}/send`,
        method: "POST",
      }),
      invalidatesTags: (result, error, { appointmentId }) => [
        { type: "Prescription", id: appointmentId },
        "Prescription",
      ],
    }),

    // =========================================================================
    // USER ENDPOINTS (Admin)
    // =========================================================================

    // GET /admin/users - List all users with roles
    getUsers: builder.query({
      query: ({ skip = 0, limit = 100, role_id, q } = {}) => {
        const params = new URLSearchParams({
          skip: skip.toString(),
          limit: limit.toString(),
        });
        if (role_id) params.set("role_id", role_id);
        if (q) params.set("q", q);
        return `/admin/users?${params.toString()}`;
      },
      providesTags: ["User"],
    }),

    // GET /admin/users/:id - Get single user
    getUser: builder.query({
      query: (userId) => `/admin/users/${userId}`,
      providesTags: (result, error, userId) => [{ type: "User", id: userId }],
    }),

    // POST /admin/users - Create new user
    createUser: builder.mutation({
      query: ({ email, name, phone, age, password, is_active, user_type }) => ({
        url: "/admin/users",
        method: "POST",
        body: {
          email,
          name,
          ...(user_type ? { user_type } : {}),
          ...(phone ? { phone } : {}),
          ...(age !== undefined ? { age } : {}),
          ...(password ? { password } : {}),
          ...(is_active !== undefined ? { is_active } : {}),
        },
      }),
      invalidatesTags: ["User"],
    }),

    // POST /admin/users/import/preview - Dry-run a CSV import (multipart; writes nothing)
    previewUserImport: builder.mutation({
      query: (formData) => ({
        url: "/admin/users/import/preview",
        method: "POST",
        body: formData,
      }),
    }),

    // POST /admin/users/import - Import patients from CSV (multipart)
    importUsers: builder.mutation({
      query: (formData) => ({
        url: "/admin/users/import",
        method: "POST",
        body: formData,
      }),
      invalidatesTags: ["User", "Customer"],
    }),

    // PATCH /admin/users/:id - Update user
    updateUser: builder.mutation({
      query: ({ id, name, phone, age, password, is_active, is_verified, user_type }) => ({
        url: `/admin/users/${id}`,
        method: "PATCH",
        body: {
          ...(user_type ? { user_type } : {}),
          ...(name !== undefined ? { name } : {}),
          ...(phone !== undefined ? { phone } : {}),
          ...(age !== undefined ? { age } : {}),
          ...(password !== undefined && password !== "" ? { password } : {}),
          ...(is_active !== undefined ? { is_active } : {}),
          ...(is_verified !== undefined ? { is_verified } : {}),
        },
      }),
      invalidatesTags: ["User"],
    }),

    // DELETE /admin/users/:id - Delete user
    deleteUser: builder.mutation({
      query: (userId) => ({
        url: `/admin/users/${userId}`,
        method: "DELETE",
      }),
      invalidatesTags: ["User", "Customer", "Appointment", "Invoice", "Doctor"],
    }),

    // GET /admin/users/:id/access - Roles, role grants, overrides, effective permissions
    getUserAccess: builder.query({
      query: (userId) => `/admin/users/${userId}/access`,
      providesTags: (result, error, userId) => [{ type: "UserAccess", id: userId }],
    }),

    // PUT /admin/users/:id/access - Replace roles and/or set overrides (null = inherit)
    updateUserAccess: builder.mutation({
      query: ({ userId, role_ids, overrides }) => ({
        url: `/admin/users/${userId}/access`,
        method: "PUT",
        body: {
          ...(role_ids ? { role_ids } : {}),
          ...(overrides ? { overrides } : {}),
        },
      }),
      invalidatesTags: (result, error, { userId }) => [
        "User",
        "Role",
        { type: "UserAccess", id: userId },
      ],
    }),

    // =========================================================================
    // USER PREFERENCES ENDPOINTS
    // =========================================================================

    // GET /users/:userId/preferences - Get user preferences
    getUserPreferences: builder.query({
      query: (userId) => `/users/${userId}/preferences`,
      providesTags: (result, error, userId) => [
        { type: "Preferences", id: userId },
      ],
    }),

    // PATCH /users/:userId/preferences - Update user preferences
    updateUserPreferences: builder.mutation({
      query: ({ userId, preferences }) => ({
        url: `/users/${userId}/preferences`,
        method: "PATCH",
        body: preferences,
      }),
      invalidatesTags: (result, error, { userId }) => [
        { type: "Preferences", id: userId },
      ],
    }),

    // =========================================================================
    // ROLE & PERMISSION ENDPOINTS
    // =========================================================================

    // GET /admin/roles - List all roles
    getRoles: builder.query({
      query: () => "/admin/roles",
      providesTags: ["Role"],
    }),

    // GET /admin/roles/:id - Single role with permissions and member count
    getRole: builder.query({
      query: (id) => `/admin/roles/${id}`,
      providesTags: ["Role"],
    }),

    // POST /admin/roles - Create role
    createRole: builder.mutation({
      query: (data) => ({
        url: "/admin/roles",
        method: "POST",
        body: data,
      }),
      invalidatesTags: ["Role"],
    }),

    // PATCH /admin/roles/:id - Update role
    updateRole: builder.mutation({
      query: ({ id, ...data }) => ({
        url: `/admin/roles/${id}`,
        method: "PATCH",
        body: data,
      }),
      invalidatesTags: ["Role"],
    }),

    // DELETE /admin/roles/:id - Delete role
    deleteRole: builder.mutation({
      query: (id) => ({
        url: `/admin/roles/${id}`,
        method: "DELETE",
      }),
      invalidatesTags: ["Role", "User", "UserAccess"],
    }),

    // GET /admin/permissions - List all permissions
    getPermissions: builder.query({
      query: () => "/admin/permissions",
      providesTags: ["Permission"],
    }),

    // POST /admin/permissions - Create permission
    createPermission: builder.mutation({
      query: (data) => ({
        url: "/admin/permissions",
        method: "POST",
        body: data,
      }),
      invalidatesTags: ["Permission"],
    }),

    // PUT /admin/roles/:id/permissions - Replace a role's permissions
    setRolePermissions: builder.mutation({
      query: ({ roleId, permissionIds }) => ({
        url: `/admin/roles/${roleId}/permissions`,
        method: "PUT",
        body: { permission_ids: permissionIds },
      }),
      invalidatesTags: ["Role", "UserAccess", "Navigation"],
    }),

    // GET /admin/roles/:id/users - Role members
    getRoleMembers: builder.query({
      query: (roleId) => `/admin/roles/${roleId}/users`,
      providesTags: (result, error, roleId) => [{ type: "Role", id: `members-${roleId}` }, "User"],
    }),

    // GET /admin/access/pages - Admin pages and the permissions that open them
    getAccessPages: builder.query({
      query: () => "/admin/access/pages",
      providesTags: ["Navigation", "Permission"],
    }),

    // =========================================================================
    // DOCTOR ENDPOINTS (RESTful)
    // =========================================================================

    // GET /doctors — RBAC-scoped list (public=published; doctor.read.any=all+filters)
    getDoctors: builder.query({
      query: ({
        verification_status,
        is_active,
        is_published,
        q,
        specialization,
      } = {}) => {
        const params = new URLSearchParams();
        if (verification_status)
          params.append("verification_status", verification_status);
        if (is_active !== undefined && is_active !== null && is_active !== "") {
          params.append("is_active", String(is_active));
        }
        if (
          is_published !== undefined &&
          is_published !== null &&
          is_published !== ""
        ) {
          params.append("is_published", String(is_published));
        }
        if (q) params.append("q", q);
        if (specialization) params.append("specialization", specialization);
        const qs = params.toString();
        return qs ? `/doctors?${qs}` : `/doctors`;
      },
      providesTags: ["Doctor"],
    }),

    // GET /doctors/:id - Get single doctor
    getDoctor: builder.query({
      query: (id) => `/doctors/${id}`,
      providesTags: (result, error, id) => [{ type: "Doctor", id }],
    }),

    // GET /doctors/:id/rx-assets - Private stamp/signature preview URLs
    getDoctorRxAssets: builder.query({
      query: (doctorId) => `/doctors/${doctorId}/rx-assets`,
      providesTags: (result, error, doctorId) => [
        { type: "Doctor", id: doctorId },
      ],
    }),

    // GET /doctors/:id/services - Doctor service assignments
    getDoctorServices: builder.query({
      query: (arg) => {
        const doctorId = typeof arg === "string" ? arg : arg?.doctorId;
        const mode = typeof arg === "object" ? arg?.mode : undefined;
        const params = new URLSearchParams();
        if (mode) params.append("mode", mode);
        const qs = params.toString();
        return `/doctors/${doctorId}/services${qs ? `?${qs}` : ""}`;
      },
      providesTags: (result, error, arg) => {
        const doctorId = typeof arg === "string" ? arg : arg?.doctorId;
        return [{ type: "Doctor", id: doctorId }, "DoctorService"];
      },
    }),

    // PUT /doctors/:id/services - Replace doctor service assignments
    updateDoctorServices: builder.mutation({
      query: ({ doctorId, assignments }) => ({
        url: `/doctors/${doctorId}/services`,
        method: "PUT",
        body: assignments,
      }),
      invalidatesTags: (result, error, { doctorId }) => [
        { type: "Doctor", id: doctorId },
        "DoctorService",
      ],
    }),

    // POST /doctors - Create doctor
    createDoctor: builder.mutation({
      query: (data) => ({
        url: "/doctors",
        method: "POST",
        body: data,
      }),
      invalidatesTags: ["Doctor"],
    }),

    // PATCH /doctors/:id - Update doctor
    updateDoctor: builder.mutation({
      query: ({ id, ...data }) => ({
        url: `/doctors/${id}`,
        method: "PATCH",
        body: data,
      }),
      invalidatesTags: (result, error, { id }) => [
        { type: "Doctor", id },
        "Doctor",
      ],
    }),

    // POST /doctors/:id/rx-asset - Upload stamp or signature
    uploadDoctorRxAsset: builder.mutation({
      query: ({ doctorId, formData }) => ({
        url: `/doctors/${doctorId}/rx-asset`,
        method: "POST",
        body: formData,
      }),
      invalidatesTags: (result, error, { doctorId }) => [
        { type: "Doctor", id: doctorId },
        "Doctor",
      ],
    }),

    // DELETE /doctors/:id - Delete doctor (soft-delete)
    deleteDoctor: builder.mutation({
      query: (id) => ({
        url: `/doctors/${id}`,
        method: "DELETE",
      }),
      transformResponse: (response) => response ?? { success: true },
      invalidatesTags: ["Doctor", "User"],
    }),

    // =========================================================================
    // SPECIALIZATION ENDPOINTS (Master Taxonomy)
    // =========================================================================

    // GET /specializations - List master specializations
    getSpecializations: builder.query({
      query: ({ q, category, is_active = true } = {}) => {
        const params = new URLSearchParams();
        if (q) params.append("q", q);
        if (category) params.append("category", category);
        if (is_active !== undefined && is_active !== null) {
          params.append("is_active", String(is_active));
        }
        const qs = params.toString();
        return `/specializations${qs ? `?${qs}` : ""}`;
      },
      providesTags: ["Specialization"],
      keepUnusedDataFor: 300,
    }),

    // =========================================================================
    // VERIFICATION ENDPOINTS
    // =========================================================================

    // GET /verification/doctor/:doctorUserId - Get single doctor's verification
    getDoctorVerification: builder.query({
      query: (doctorUserId) => `/verification/doctor/${doctorUserId}`,
      providesTags: (result, error, id) => [{ type: "Verification", id }],
    }),

    // PUT /verification/admin/:verificationId/status - Approve or reject
    updateVerificationStatus: builder.mutation({
      query: ({ verificationId, ...body }) => ({
        url: `/verification/admin/${verificationId}/status`,
        method: "PUT",
        body,
      }),
      invalidatesTags: (result, error, { verificationId }) => [
        { type: "Verification", id: verificationId },
        "Verification",
        "Doctor",
      ],
    }),

    getPendingVerifications: builder.query({
      query: ({ status_filter, skip = 0, limit = 20 } = {}) => {
        const params = new URLSearchParams({
          skip: String(skip),
          limit: String(limit),
        });
        if (status_filter) params.append("status_filter", status_filter);
        return `/verification/admin/pending?${params.toString()}`;
      },
      providesTags: ["Verification"],
    }),

    getAdminVerificationRecord: builder.query({
      query: (verificationId) =>
        `/verification/admin/records/${verificationId}`,
      providesTags: (result, error, id) => [{ type: "Verification", id }],
    }),

    verifyDocument: builder.mutation({
      query: ({ documentId, is_verified, verification_notes }) => ({
        url: `/verification/admin/document/${documentId}/verify?is_verified=${is_verified}${verification_notes ? `&verification_notes=${encodeURIComponent(verification_notes)}` : ""}`,
        method: "PUT",
      }),
      invalidatesTags: ["Verification", "Doctor"],
    }),

    getAuditLogs: builder.query({
      query: ({
        page = 1,
        page_size = 20,
        entity_type,
        entity_id,
        action,
        actor_user_id,
        date_from,
        date_to,
      } = {}) => {
        const params = new URLSearchParams({
          page: String(page),
          page_size: String(page_size),
        });
        if (entity_type) params.append("entity_type", entity_type);
        if (entity_id) params.append("entity_id", entity_id);
        if (action) params.append("action", action);
        if (actor_user_id) params.append("actor_user_id", actor_user_id);
        if (date_from) params.append("date_from", date_from);
        if (date_to) params.append("date_to", date_to);
        return `/admin/audit-logs?${params.toString()}`;
      },
      providesTags: ["AuditLog"],
    }),

    getEntityAuditLogs: builder.query({
      query: ({ entityType, entityId }) =>
        `/audit-logs/${entityType}/${entityId}`,
      providesTags: (result, error, { entityId }) => [
        { type: "AuditLog", id: entityId },
      ],
    }),

    getDocumentDownloadUrl: builder.query({
      query: (documentId) =>
        `/verification/documents/${documentId}/download-url`,
    }),

    // =========================================================================
    // SERVICE ENDPOINTS (RESTful)
    // =========================================================================

    // GET /services - List all services
    getServices: builder.query({
      query: ({ activeOnly = true } = {}) =>
        activeOnly ? "/services" : "/services?active_only=false",
      providesTags: ["Service"],
    }),

    // GET /services/:id - Get single service
    getService: builder.query({
      query: (id) => `/services/${id}`,
      providesTags: (result, error, id) => [{ type: "Service", id }],
    }),

    // POST /services - Create service
    createService: builder.mutation({
      query: (data) => ({
        url: "/services",
        method: "POST",
        body: data,
      }),
      invalidatesTags: ["Service"],
    }),

    // PATCH /services/:id - Update service
    updateService: builder.mutation({
      query: ({ id, ...data }) => ({
        url: `/services/${id}`,
        method: "PATCH",
        body: data,
      }),
      invalidatesTags: (result, error, { id }) => [
        { type: "Service", id },
        "Service",
      ],
    }),

    // POST /services/:id/medical-reviews - Record a doctor's review of the public page
    addServiceMedicalReview: builder.mutation({
      query: ({ id, ...body }) => ({
        url: `/services/${id}/medical-reviews`,
        method: "POST",
        body,
      }),
      invalidatesTags: (result, error, { id }) => [{ type: "Service", id }],
    }),

    // DELETE /services/:id - Delete service
    deleteService: builder.mutation({
      query: (id) => ({
        url: `/services/${id}`,
        method: "DELETE",
      }),
      invalidatesTags: ["Service"],
    }),

    // POST /catalog/suggestions/service - auto-fill slug, H1, SEO copy (nothing is saved)
    suggestServicePage: builder.mutation({
      query: (body) => ({ url: "/catalog/suggestions/service", method: "POST", body }),
    }),

    // POST /catalog/suggestions/category - auto-fill slug, H1, SEO copy for a category
    suggestCategoryPage: builder.mutation({
      query: (body) => ({ url: "/catalog/suggestions/category", method: "POST", body }),
    }),

    // POST /media/images - Upload one catalog image (service cover/gallery, category banner)
    uploadCatalogImage: builder.mutation({
      query: ({ file, folder }) => {
        const formData = new FormData();
        formData.append("file", file);
        formData.append("folder", folder);
        return { url: "/media/images", method: "POST", body: formData };
      },
    }),

    // POST /services/:id/image - Upload service image
    uploadServiceImage: builder.mutation({
      query: ({ id, formData }) => ({
        url: `/services/${id}/image`,
        method: "POST",
        body: formData,
      }),
      invalidatesTags: (result, error, { id }) => [
        { type: "Service", id },
        "Service",
      ],
    }),

    // =========================================================================
    // GENERIC CATEGORY ENDPOINTS
    // =========================================================================

    // GET /categories - List categories by type
    getCategories: builder.query({
      query: ({ type, active_only = true }) =>
        `/categories?type=${type}&active_only=${active_only}`,
      providesTags: ["Category"],
    }),

    // POST {path} - CSV import of services or categories. dryRun previews; apply writes.
    importCatalogCsv: builder.mutation({
      query: ({ path, file, dryRun, autofill = true }) => {
        const formData = new FormData();
        formData.append("file", file);
        formData.append("dry_run", dryRun ? "true" : "false");
        formData.append("autofill", autofill ? "true" : "false");
        return { url: path, method: "POST", body: formData };
      },
      invalidatesTags: (result, error, { dryRun }) => (dryRun ? [] : ["Service", "Category"]),
    }),

    // GET /categories/:id - One category (full-page edit form)
    getCategory: builder.query({
      query: (id) => `/categories/${id}`,
      providesTags: (result, error, id) => [{ type: "Category", id }],
    }),

    // POST /categories - Create category
    createCategory: builder.mutation({
      query: (data) => ({
        url: "/categories",
        method: "POST",
        body: data,
      }),
      invalidatesTags: ["Category", "Service"],
    }),

    // PATCH /categories/:id - Update category
    updateCategory: builder.mutation({
      query: ({ id, ...data }) => ({
        url: `/categories/${id}`,
        method: "PATCH",
        body: data,
      }),
      invalidatesTags: (result, error, { id }) => [
        { type: "Category", id },
        "Category",
        "Service",
      ],
    }),

    // DELETE /categories/:id - Delete category
    deleteCategory: builder.mutation({
      query: (id) => ({
        url: `/categories/${id}`,
        method: "DELETE",
      }),
      invalidatesTags: ["Category", "Service"],
    }),

    // =========================================================================
    // INVOICE ENDPOINTS
    // =========================================================================

    // GET /invoices/settings - Get invoice settings
    getInvoiceSettings: builder.query({
      query: () => "/invoices/settings",
      providesTags: ["Invoice"],
    }),

    // PATCH /invoices/settings - Update invoice settings
    updateInvoiceSettings: builder.mutation({
      query: (data) => ({
        url: "/invoices/settings",
        method: "PATCH",
        body: data,
      }),
      invalidatesTags: ["Invoice"],
    }),

    getWhatsAppIntegration: builder.query({
      query: () => "/admin/integrations/whatsapp",
      providesTags: ["Integration"],
    }),

    updateWhatsAppIntegration: builder.mutation({
      query: (data) => ({
        url: "/admin/integrations/whatsapp",
        method: "PUT",
        body: data,
      }),
      invalidatesTags: ["Integration", "WhatsApp"],
    }),

    testWhatsAppIntegration: builder.mutation({
      query: () => ({
        url: "/admin/integrations/whatsapp/test",
        method: "POST",
      }),
    }),

    getInstagramIntegration: builder.query({
      query: () => "/admin/integrations/instagram",
      providesTags: ["Integration"],
    }),

    updateInstagramIntegration: builder.mutation({
      query: (data) => ({
        url: "/admin/integrations/instagram",
        method: "PUT",
        body: data,
      }),
      invalidatesTags: ["Integration"],
    }),

    getInstagramAccount: builder.query({
      query: () => "/admin/integrations/instagram/account",
    }),

    publishInstagramPost: builder.mutation({
      query: (formData) => ({
        url: "/admin/integrations/instagram/publish",
        method: "POST",
        body: formData,
      }),
    }),

    getMobilePromotions: builder.query({
      query: ({ placement, channel, active_only = false } = {}) => {
        const params = new URLSearchParams();
        if (placement) params.set("placement", placement);
        if (channel) params.set("channel", channel);
        params.set("active_only", String(active_only));
        const qs = params.toString();
        return `/admin/mobile/promotions${qs ? `?${qs}` : ""}`;
      },
      providesTags: ["MobilePromotion"],
    }),

    createMobilePromotion: builder.mutation({
      query: (body) => ({
        url: "/admin/mobile/promotions",
        method: "POST",
        body,
      }),
      invalidatesTags: ["MobilePromotion"],
    }),

    updateMobilePromotion: builder.mutation({
      query: ({ id, ...body }) => ({
        url: `/admin/mobile/promotions/${id}`,
        method: "PATCH",
        body,
      }),
      invalidatesTags: ["MobilePromotion"],
    }),

    deleteMobilePromotion: builder.mutation({
      query: (id) => ({
        url: `/admin/mobile/promotions/${id}`,
        method: "DELETE",
      }),
      invalidatesTags: ["MobilePromotion"],
    }),

    reorderMobilePromotions: builder.mutation({
      query: (items) => ({
        url: "/admin/mobile/promotions/reorder",
        method: "POST",
        body: { items },
      }),
      invalidatesTags: ["MobilePromotion"],
    }),

    // POST /invoices/settings/logo - Upload invoice logo
    uploadInvoiceLogo: builder.mutation({
      query: (formData) => ({
        url: "/invoices/settings/logo",
        method: "POST",
        body: formData,
      }),
      invalidatesTags: ["Invoice"],
    }),

    // GET /invoices - List invoices
    getInvoices: builder.query({
      query: ({
        page = 1,
        page_size = 20,
        status,
        date_from,
        date_to,
        customer_id,
        search,
      } = {}) => {
        const params = new URLSearchParams({
          page: page.toString(),
          page_size: page_size.toString(),
        });
        if (status) params.append("status", status);
        if (date_from) params.append("date_from", date_from);
        if (date_to) params.append("date_to", date_to);
        if (customer_id) params.append("customer_id", customer_id);
        if (search) params.append("search", search);
        return `/invoices?${params.toString()}`;
      },
      providesTags: ["Invoice"],
    }),

    // GET /invoices/:id - Get single invoice
    getInvoice: builder.query({
      query: (id) => `/invoices/${id}`,
      providesTags: (result, error, id) => [{ type: "Invoice", id }],
    }),

    // POST /invoices - Create invoice
    createInvoice: builder.mutation({
      query: ({ force_create = false, ...data }) => ({
        url: `/invoices?force_create=${force_create}`,
        method: "POST",
        body: data,
      }),
      invalidatesTags: ["Invoice"],
    }),

    // PATCH /invoices/:id - Update invoice
    updateInvoice: builder.mutation({
      query: ({ id, ...data }) => ({
        url: `/invoices/${id}`,
        method: "PATCH",
        body: data,
      }),
      invalidatesTags: (result, error, { id }) => [
        { type: "Invoice", id },
        "Invoice",
      ],
    }),

    // DELETE /invoices/:id - Cancel invoice
    cancelInvoice: builder.mutation({
      query: (id) => ({
        url: `/invoices/${id}`,
        method: "DELETE",
      }),
      invalidatesTags: ["Invoice"],
    }),

    // POST /invoices/:id/payment - Record payment
    recordInvoicePayment: builder.mutation({
      query: ({ id, ...data }) => ({
        url: `/invoices/${id}/payment`,
        method: "POST",
        body: data,
      }),
      invalidatesTags: (result, error, { id }) => [
        { type: "Invoice", id },
        "Invoice",
      ],
    }),

    // GET {path}?columns=...&filters - CSV export of a list (returns CSV text).
    // A mutation so each click runs fresh and nothing is cached.
    exportListCsv: builder.mutation({
      query: ({ path, params = {} }) => {
        const search = new URLSearchParams();
        Object.entries(params).forEach(([key, value]) => {
          if (value === undefined || value === null || value === "") return;
          search.set(key, Array.isArray(value) ? value.join(",") : String(value));
        });
        return {
          url: `${path}?${search.toString()}`,
          method: "GET",
          cache: "no-store",
          responseHandler: (response) =>
            response.ok ? response.text() : response.json().catch(() => ({})),
        };
      },
    }),

    // =========================================================================
    // PLATFORM CONSOLE (platform host only; backend /api/platform/*)
    // =========================================================================
    getPlatformPlans: builder.query({
      query: () => "/platform/plans",
      providesTags: [{ type: "PlatformPlan", id: "LIST" }],
    }),
    getPlatformBrands: builder.query({
      query: (params = {}) => ({ url: "/platform/brands", params }),
      providesTags: [{ type: "PlatformBrand", id: "LIST" }],
    }),
    getPlatformBrand: builder.query({
      query: (brandId) => `/platform/brands/${brandId}`,
      providesTags: (_r, _e, brandId) => [{ type: "PlatformBrand", id: brandId }],
    }),
    getPlatformSignups: builder.query({
      query: (params = {}) => ({ url: "/platform/signups", params }),
      providesTags: [{ type: "PlatformSignup", id: "LIST" }],
    }),
    createSignupLink: builder.mutation({
      query: (body) => ({ url: "/platform/signups", method: "POST", body }),
      invalidatesTags: [{ type: "PlatformSignup", id: "LIST" }],
    }),
    revokeSignupLink: builder.mutation({
      query: (signupId) => ({ url: `/platform/signups/${signupId}`, method: "DELETE" }),
      invalidatesTags: [{ type: "PlatformSignup", id: "LIST" }],
    }),
    approveSignup: builder.mutation({
      query: (signupId) => ({ url: `/platform/signups/${signupId}/approval`, method: "POST" }),
      invalidatesTags: [{ type: "PlatformSignup", id: "LIST" }, { type: "PlatformBrand", id: "LIST" }],
    }),
    rejectSignup: builder.mutation({
      query: ({ signupId, reason }) => ({ url: `/platform/signups/${signupId}/rejection`, method: "POST", body: { reason } }),
      invalidatesTags: [{ type: "PlatformSignup", id: "LIST" }],
    }),
    getClinicSignup: builder.query({
      query: (token) => `/signups/${token}`,
    }),
    checkSignupSlug: builder.query({
      query: ({ token, slug }) => ({ url: `/signups/${token}/slug-availability`, params: { slug } }),
      keepUnusedDataFor: 0,
    }),
    submitClinicSignup: builder.mutation({
      query: ({ token, ...body }) => ({ url: `/signups/${token}/submission`, method: "POST", body }),
    }),
    createPlatformBrand: builder.mutation({
      query: (body) => ({ url: "/platform/brands", method: "POST", body }),
      invalidatesTags: [{ type: "PlatformBrand", id: "LIST" }],
    }),
    updatePlatformBrand: builder.mutation({
      query: ({ brandId, ...body }) => ({ url: `/platform/brands/${brandId}`, method: "PATCH", body }),
      invalidatesTags: (_r, _e, { brandId }) => [
        { type: "PlatformBrand", id: brandId },
        { type: "PlatformBrand", id: "LIST" },
        { type: "PlatformOnboarding", id: brandId },
      ],
    }),
    getPlatformProvisioningRuns: builder.query({
      query: (brandId) => `/platform/brands/${brandId}/provisioning-runs`,
      providesTags: (_r, _e, brandId) => [{ type: "PlatformBrand", id: brandId }],
    }),
    retryPlatformProvisioning: builder.mutation({
      query: (brandId) => ({ url: `/platform/brands/${brandId}/provisioning-runs`, method: "POST" }),
      invalidatesTags: (_r, _e, brandId) => [{ type: "PlatformBrand", id: brandId }],
    }),
    getPlatformDomains: builder.query({
      query: (brandId) => `/platform/brands/${brandId}/domains`,
      providesTags: (_r, _e, brandId) => [{ type: "PlatformDomain", id: brandId }],
    }),
    addPlatformDomain: builder.mutation({
      query: ({ brandId, ...body }) => ({ url: `/platform/brands/${brandId}/domains`, method: "POST", body }),
      invalidatesTags: (_r, _e, { brandId }) => [{ type: "PlatformDomain", id: brandId }],
    }),
    deletePlatformDomain: builder.mutation({
      query: ({ brandId, domainId }) => ({ url: `/platform/brands/${brandId}/domains/${domainId}`, method: "DELETE" }),
      invalidatesTags: (_r, _e, { brandId }) => [{ type: "PlatformDomain", id: brandId }],
    }),
    getPlatformApiKeys: builder.query({
      query: (brandId) => `/platform/brands/${brandId}/api-keys`,
      providesTags: (_r, _e, brandId) => [{ type: "PlatformApiKey", id: brandId }],
    }),
    issuePlatformApiKey: builder.mutation({
      query: ({ brandId, ...body }) => ({ url: `/platform/brands/${brandId}/api-keys`, method: "POST", body }),
      invalidatesTags: (_r, _e, { brandId }) => [{ type: "PlatformApiKey", id: brandId }],
    }),
    revokePlatformApiKey: builder.mutation({
      query: ({ brandId, keyId }) => ({ url: `/platform/brands/${brandId}/api-keys/${keyId}`, method: "DELETE" }),
      invalidatesTags: (_r, _e, { brandId }) => [{ type: "PlatformApiKey", id: brandId }],
    }),
    getPlatformSubscription: builder.query({
      query: (brandId) => `/platform/brands/${brandId}/subscription`,
      providesTags: (_r, _e, brandId) => [{ type: "PlatformPlan", id: `SUB-${brandId}` }],
    }),
    putPlatformSubscription: builder.mutation({
      query: ({ brandId, ...body }) => ({ url: `/platform/brands/${brandId}/subscription`, method: "PUT", body }),
      invalidatesTags: (_r, _e, { brandId }) => [
        { type: "PlatformPlan", id: `SUB-${brandId}` },
        { type: "PlatformUsage", id: brandId },
        { type: "PlatformOnboarding", id: brandId },
      ],
    }),
    getPlatformOverrides: builder.query({
      query: (brandId) => `/platform/brands/${brandId}/entitlement-overrides`,
      providesTags: (_r, _e, brandId) => [{ type: "PlatformPlan", id: `OVR-${brandId}` }],
    }),
    putPlatformOverride: builder.mutation({
      query: ({ brandId, key, ...body }) => ({
        url: `/platform/brands/${brandId}/entitlement-overrides/${key}`,
        method: "PUT",
        body,
      }),
      invalidatesTags: (_r, _e, { brandId }) => [
        { type: "PlatformPlan", id: `OVR-${brandId}` },
        { type: "PlatformUsage", id: brandId },
      ],
    }),
    deletePlatformOverride: builder.mutation({
      query: ({ brandId, key }) => ({
        url: `/platform/brands/${brandId}/entitlement-overrides/${key}`,
        method: "DELETE",
      }),
      invalidatesTags: (_r, _e, { brandId }) => [
        { type: "PlatformPlan", id: `OVR-${brandId}` },
        { type: "PlatformUsage", id: brandId },
      ],
    }),
    getPlatformUsage: builder.query({
      query: (brandId) => `/platform/brands/${brandId}/usage`,
      providesTags: (_r, _e, brandId) => [{ type: "PlatformUsage", id: brandId }],
    }),
    getPlatformGrants: builder.query({
      query: (brandId) => `/platform/brands/${brandId}/credential-grants`,
      providesTags: (_r, _e, brandId) => [{ type: "PlatformGrant", id: brandId }],
    }),
    putPlatformGrant: builder.mutation({
      query: ({ brandId, capability, ...body }) => ({
        url: `/platform/brands/${brandId}/credential-grants/${capability}`,
        method: "PUT",
        body,
      }),
      invalidatesTags: (_r, _e, { brandId }) => [{ type: "PlatformGrant", id: brandId }],
    }),
    deletePlatformGrant: builder.mutation({
      query: ({ brandId, capability }) => ({
        url: `/platform/brands/${brandId}/credential-grants/${capability}`,
        method: "DELETE",
      }),
      invalidatesTags: (_r, _e, { brandId }) => [{ type: "PlatformGrant", id: brandId }],
    }),
    getPlatformOnboarding: builder.query({
      query: (brandId) => `/platform/brands/${brandId}/onboarding`,
      providesTags: (_r, _e, brandId) => [{ type: "PlatformOnboarding", id: brandId }],
    }),
    resendPlatformInvitation: builder.mutation({
      query: ({ brandId, email }) => ({
        url: `/platform/brands/${brandId}/invitations`,
        method: "POST",
        body: email ? { email } : {},
      }),
      invalidatesTags: (_r, _e, { brandId }) => [{ type: "PlatformOnboarding", id: brandId }],
    }),
    reviewPlatformDocument: builder.mutation({
      query: ({ brandId, documentId, ...body }) => ({
        url: `/platform/brands/${brandId}/documents/${documentId}`,
        method: "PATCH",
        body,
      }),
      invalidatesTags: (_r, _e, { brandId }) => [{ type: "PlatformOnboarding", id: brandId }],
    }),
    // The file is an attachment behind auth, so fetch it and hand back an object URL.
    downloadPlatformDocument: builder.mutation({
      query: ({ brandId, documentId }) => ({
        url: `/platform/brands/${brandId}/documents/${documentId}/content`,
        responseHandler: async (response) =>
          response.ok
            ? URL.createObjectURL(await response.blob())
            : response.json().catch(() => null),
      }),
    }),
    createPlatformPlan: builder.mutation({
      query: (body) => ({ url: "/platform/plans", method: "POST", body }),
      invalidatesTags: [{ type: "PlatformPlan", id: "LIST" }],
    }),
    archivePlatformPlan: builder.mutation({
      query: (planId) => ({ url: `/platform/plans/${planId}`, method: "DELETE" }),
      invalidatesTags: [{ type: "PlatformPlan", id: "LIST" }],
    }),
    updatePlatformBrandProfile: builder.mutation({
      query: ({ brandId, ...body }) => ({ url: `/platform/brands/${brandId}/profile`, method: "PATCH", body }),
      invalidatesTags: (_r, _e, { brandId }) => [
        { type: "PlatformBrand", id: brandId },
        { type: "PlatformBrand", id: "LIST" },
      ],
    }),
    rejectPlatformGoLive: builder.mutation({
      query: ({ brandId, reason }) => ({
        url: `/platform/brands/${brandId}/go-live-rejections`,
        method: "POST",
        body: { reason },
      }),
      invalidatesTags: (_r, _e, { brandId }) => [
        { type: "PlatformOnboarding", id: brandId },
        { type: "PlatformBrand", id: brandId },
      ],
    }),

    // =========================================================================
    // BRAND FEATURES (on/off + reward values) and the platform's limits on them
    getBrandFeatures: builder.query({
      query: () => "/settings/features",
      providesTags: ["BrandFeature"],
    }),
    updateBrandFeature: builder.mutation({
      query: ({ key, ...body }) => ({ url: `/settings/features/${key}`, method: "PATCH", body }),
      invalidatesTags: ["BrandFeature", { type: "FeatureFlag", id: "LIST" }, "Onboarding", "Navigation"],
    }),
    getPlatformFeatureLimits: builder.query({
      query: () => "/platform/feature-limits",
      providesTags: ["PlatformFeatureLimit"],
    }),
    updatePlatformFeatureLimit: builder.mutation({
      query: ({ key, ...body }) => ({ url: `/platform/feature-limits/${key}`, method: "PUT", body }),
      invalidatesTags: ["PlatformFeatureLimit", "BrandFeature"],
    }),

    // BRAND SETUP (brand admin; backend /api/onboarding, /api/documents, /api/integrations)
    // =========================================================================
    getBrandBootstrap: builder.query({
      query: () => "/brand",
      providesTags: ["BrandBootstrap"],
    }),
    getOnboarding: builder.query({
      query: () => "/onboarding",
      providesTags: ["Onboarding"],
    }),
    getBookingHours: builder.query({
      query: () => "/settings/booking-hours",
      providesTags: ["BookingHours"],
    }),
    updateBookingHours: builder.mutation({
      query: (body) => ({ url: "/settings/booking-hours", method: "PUT", body }),
      invalidatesTags: ["BookingHours"],
    }),
    getBusinessProfile: builder.query({
      query: () => "/onboarding/business-profile",
      providesTags: ["BrandProfile"],
    }),
    updateBusinessProfile: builder.mutation({
      query: (body) => ({ url: "/onboarding/business-profile", method: "PATCH", body }),
      // A new GSTIN sends an approved GST certificate back to review.
      invalidatesTags: ["BrandProfile", "Onboarding", "BrandDocument"],
    }),
    updateOnboardingStep: builder.mutation({
      query: ({ stepKey, action }) => ({
        url: `/onboarding/steps/${stepKey}`,
        method: "PATCH",
        body: { action },
      }),
      invalidatesTags: ["Onboarding"],
    }),
    acceptOnboardingAgreement: builder.mutation({
      query: (body) => ({ url: "/onboarding/agreements", method: "POST", body }),
      invalidatesTags: ["Onboarding"],
    }),
    requestGoLive: builder.mutation({
      query: () => ({ url: "/onboarding/go-live-requests", method: "POST" }),
      invalidatesTags: ["Onboarding"],
    }),
    getBrandDocuments: builder.query({
      query: () => "/documents",
      providesTags: ["BrandDocument"],
    }),
    uploadBrandDocument: builder.mutation({
      query: (formData) => ({ url: "/documents", method: "POST", body: formData }),
      invalidatesTags: ["BrandDocument", "Onboarding"],
    }),
    getBrandApiKeys: builder.query({
      query: () => "/api-keys",
      providesTags: ["BrandApiKey"],
    }),
    issueBrandApiKey: builder.mutation({
      query: (body) => ({ url: "/api-keys", method: "POST", body }),
      invalidatesTags: ["BrandApiKey"],
    }),
    revokeBrandApiKey: builder.mutation({
      query: (keyId) => ({ url: `/api-keys/${keyId}`, method: "DELETE" }),
      invalidatesTags: ["BrandApiKey"],
    }),
    getBrandInvitation: builder.query({
      query: (token) => `/invitations/${token}`,
    }),
    acceptBrandInvitation: builder.mutation({
      query: ({ token, ...body }) => ({ url: `/invitations/${token}/acceptance`, method: "POST", body }),
    }),
    getIntegrations: builder.query({
      query: () => "/integrations",
      providesTags: ["BrandIntegration"],
    }),
    getIntegration: builder.query({
      query: (capability) => `/integrations/${capability}`,
      providesTags: (_r, _e, capability) => [{ type: "BrandIntegration", id: capability }],
    }),
    saveIntegration: builder.mutation({
      query: ({ capability, ...body }) => ({ url: `/integrations/${capability}`, method: "PUT", body }),
      invalidatesTags: ["BrandIntegration", "Onboarding"],
    }),
    removeIntegration: builder.mutation({
      query: ({ capability, provider }) => ({
        url: `/integrations/${capability}`,
        method: "DELETE",
        params: provider ? { provider } : undefined,
      }),
      invalidatesTags: ["BrandIntegration", "Onboarding"],
    }),
    testIntegration: builder.mutation({
      query: ({ capability, provider }) => ({
        url: `/integrations/${capability}/connection-tests`,
        method: "POST",
        body: provider ? { provider } : {},
      }),
      invalidatesTags: ["Onboarding"],
    }),

    // GET /invoices/:id/pdf - Download PDF (returns blob URL)
    getInvoicePdfUrl: builder.query({
      query: (id) => `/invoices/${id}/pdf`,
      responseHandler: async (response) => {
        if (!response.ok) {
          const errorData = await response.json().catch(() => ({}));
          const errorMsg =
            errorData.detail ||
            `Failed to download PDF (HTTP ${response.status})`;
          console.error("[RTK Query PDF Error]:", errorMsg);
          return {
            error: { status: response.status, data: { detail: errorMsg } },
          };
        }
        const blob = await response.blob();
        console.log(`[RTK Query PDF] Received PDF blob (${blob.size} bytes)`);
        return URL.createObjectURL(blob);
      },
    }),

    // POST /invoices/:id/send - Send invoice email
    sendInvoice: builder.mutation({
      query: ({ id, ...data }) => ({
        url: `/invoices/${id}/send`,
        method: "POST",
        body: data,
      }),
      invalidatesTags: (result, error, { id }) => [
        { type: "Invoice", id },
        "Invoice",
      ],
    }),

    // POST /invoices/:id/mark-sent - Issue a draft handed over outside email (DRAFT -> SENT)
    markInvoiceSent: builder.mutation({
      query: ({ id, sent_via }) => ({
        url: `/invoices/${id}/mark-sent`,
        method: "POST",
        body: { sent_via },
      }),
      invalidatesTags: (result, error, { id }) => [
        { type: "Invoice", id },
        "Invoice",
      ],
    }),

    // POST /invoices/create-from-appointment - Create invoice from appointment
    createInvoiceFromAppointment: builder.mutation({
      query: (appointmentId) => ({
        url: `/invoices/create-from-appointment?appointment_id=${appointmentId}`,
        method: "POST",
      }),
      invalidatesTags: ["Invoice", "Appointment"],
    }),

    // =========================================================================
    // EXPENSE ENDPOINTS
    // =========================================================================

    // GET /expenses/categories - List expense categories
    getExpenseCategories: builder.query({
      query: (includeInactive = false) =>
        `/expenses/categories?include_inactive=${includeInactive}`,
      providesTags: ["ExpenseCategory"],
    }),

    // GET /expenses - List expenses
    getExpenses: builder.query({
      query: ({
        page = 1,
        page_size = 20,
        category_id,
        date_from,
        date_to,
        payment_status,
        search,
      } = {}) => {
        const params = new URLSearchParams({
          page: page.toString(),
          page_size: page_size.toString(),
        });
        if (category_id) params.append("category_id", category_id);
        if (date_from) params.append("date_from", date_from);
        if (date_to) params.append("date_to", date_to);
        if (payment_status) params.append("payment_status", payment_status);
        if (search) params.append("search", search);
        return `/expenses?${params.toString()}`;
      },
      providesTags: ["Expense"],
    }),

    // GET /expenses/:id - Get single expense
    getExpense: builder.query({
      query: (id) => `/expenses/${id}`,
      providesTags: (result, error, id) => [{ type: "Expense", id }],
    }),

    // POST /expenses - Create expense
    createExpense: builder.mutation({
      query: (data) => ({
        url: "/expenses",
        method: "POST",
        body: data,
      }),
      invalidatesTags: ["Expense"],
    }),

    // PATCH /expenses/:id - Update expense
    updateExpense: builder.mutation({
      query: ({ id, ...data }) => ({
        url: `/expenses/${id}`,
        method: "PATCH",
        body: data,
      }),
      invalidatesTags: (result, error, { id }) => [
        { type: "Expense", id },
        "Expense",
      ],
    }),

    // DELETE /expenses/:id - Delete expense
    deleteExpense: builder.mutation({
      query: (id) => ({
        url: `/expenses/${id}`,
        method: "DELETE",
      }),
      invalidatesTags: ["Expense"],
    }),

    // POST /expenses/:id/receipt - Upload receipt
    uploadExpenseReceipt: builder.mutation({
      query: ({ id, formData }) => ({
        url: `/expenses/${id}/receipt`,
        method: "POST",
        body: formData,
      }),
      invalidatesTags: (result, error, { id }) => [{ type: "Expense", id }],
    }),

    // =========================================================================
    // SERVICE PACKAGES, DESK SALES AND SITTINGS
    // =========================================================================

    // GET /packages - List packages (signed-in staff with package.update.any also see one-offs)
    getPackages: builder.query({
      query: (params) => ({ url: "/packages", params }),
      providesTags: ["Package"],
    }),

    getPackage: builder.query({
      query: (id) => `/packages/${id}`,
      providesTags: (result, error, id) => [{ type: "Package", id }],
    }),

    createPackage: builder.mutation({
      query: (body) => ({ url: "/packages", method: "POST", body }),
      invalidatesTags: ["Package"],
    }),

    updatePackage: builder.mutation({
      query: ({ id, ...body }) => ({ url: `/packages/${id}`, method: "PATCH", body }),
      invalidatesTags: ["Package"],
    }),

    // DELETE /packages/:id - Soft delete (deactivate)
    deletePackage: builder.mutation({
      query: (id) => ({ url: `/packages/${id}`, method: "DELETE" }),
      invalidatesTags: ["Package"],
    }),

    // POST /admin/package-sales - Record a desk sale paid in full
    sellPackage: builder.mutation({
      query: ({ idempotencyKey, ...body }) => ({
        url: "/admin/package-sales",
        method: "POST",
        headers: { "Idempotency-Key": idempotencyKey },
        body,
      }),
      invalidatesTags: ["ServiceCredit", "Invoice"],
    }),

    getCustomerServiceCredits: builder.query({
      query: (customerId) => `/admin/customers/${customerId}/service-credits`,
      providesTags: ["ServiceCredit"],
    }),

    // POST /admin/service-credits/:id/appointments - preview, or book every sitting or none
    bookSittings: builder.mutation({
      query: ({ creditId, ...body }) => ({
        url: `/admin/service-credits/${creditId}/appointments`,
        method: "POST",
        body,
      }),
      invalidatesTags: (result) =>
        result?.booked ? ["ServiceCredit", "Appointment"] : [],
    }),

    // =========================================================================
    // CUSTOMER ENDPOINTS
    // =========================================================================

    // GET /customers - List customers
    getCustomers: builder.query({
      query: ({
        page = 1,
        page_size = 20,
        search,
        customer_type,
        is_active = true,
      } = {}) => {
        const params = new URLSearchParams({
          page: page.toString(),
          page_size: page_size.toString(),
        });
        if (search) params.append("search", search);
        if (customer_type) params.append("customer_type", customer_type);
        if (is_active !== undefined) params.append("is_active", is_active);
        return `/customers?${params.toString()}`;
      },
      providesTags: ["Customer"],
    }),

    // GET /customers/search - Search customers (autocomplete)
    searchCustomers: builder.query({
      query: ({ q, limit = 20 }) =>
        `/customers/search?q=${encodeURIComponent(q)}&limit=${limit}`,
      transformResponse: (response) => {
        if (Array.isArray(response)) return response;
        if (response?.items && Array.isArray(response.items)) {
          return response.items;
        }
        return [];
      },
      providesTags: ["Customer"],
    }),

    getIndiaStates: builder.query({
      query: () => "/locations/states",
      providesTags: [{ type: "Location", id: "STATES" }],
    }),

    getIndiaCities: builder.query({
      query: ({ stateId, q, limit = 500 } = {}) => {
        const params = new URLSearchParams();
        if (stateId) params.append("state_id", stateId);
        if (q) params.append("q", q);
        if (limit) params.append("limit", String(limit));
        const qs = params.toString();
        return `/locations/cities${qs ? `?${qs}` : ""}`;
      },
      providesTags: (result, error, arg) => [
        {
          type: "Location",
          id: `CITIES-${arg?.stateId || "ALL"}-${arg?.q || ""}`,
        },
      ],
    }),

    // GET /customers/:id - Get single customer
    getCustomer: builder.query({
      query: (id) => `/customers/${id}`,
      providesTags: (result, error, id) => [{ type: "Customer", id }],
    }),

    // POST /customers - Create customer
    createCustomer: builder.mutation({
      query: (data) => ({
        url: "/customers",
        method: "POST",
        body: data,
      }),
      invalidatesTags: ["Customer"],
    }),

    // PATCH /customers/:id - Update customer
    updateCustomer: builder.mutation({
      query: ({ id, ...data }) => ({
        url: `/customers/${id}`,
        method: "PATCH",
        body: data,
      }),
      invalidatesTags: (result, error, { id }) => [
        { type: "Customer", id },
        "Customer",
      ],
    }),

    // DELETE /customers/:id - Delete customer
    deleteCustomer: builder.mutation({
      query: (id) => ({
        url: `/customers/${id}`,
        method: "DELETE",
      }),
      invalidatesTags: ["Customer", "User", "Appointment", "Invoice"],
    }),

    // =========================================================================
    // WALLET / REFERRAL ENDPOINTS
    // =========================================================================

    // GET /referral/wallet/:user_id - Get user's coin wallet (admin only)
    getUserWallet: builder.query({
      query: (userId) => `/referral/wallet/${userId}`,
      providesTags: (result, error, userId) => [{ type: "Wallet", id: userId }],
    }),

    // GET /referral/wallet/:user_id/transactions - Paginated coin ledger (admin only)
    getUserWalletTransactions: builder.query({
      query: ({ userId, page = 1, limit = 10 }) =>
        `/referral/wallet/${userId}/transactions?page=${page}&limit=${limit}`,
      providesTags: (result, error, { userId }) => [{ type: "Wallet", id: userId }],
    }),

    // =========================================================================
    // FINANCIAL REPORTS ENDPOINTS
    // =========================================================================

    // GET /reports/dashboard - Financial dashboard
    getFinancialDashboard: builder.query({
      query: ({ date_from, date_to } = {}) => {
        const params = new URLSearchParams();
        if (date_from) params.append("date_from", date_from);
        if (date_to) params.append("date_to", date_to);
        const queryString = params.toString();
        return `/reports/dashboard${queryString ? `?${queryString}` : ""}`;
      },
      providesTags: ["Report"],
    }),

    // GET /reports/revenue - Revenue report
    getRevenueReport: builder.query({
      query: ({ date_from, date_to, group_by = "month" }) => {
        const params = new URLSearchParams({ date_from, date_to, group_by });
        return `/reports/revenue?${params.toString()}`;
      },
      providesTags: ["Report"],
    }),

    // GET /reports/expenses - Expense report
    getExpenseReport: builder.query({
      query: ({ date_from, date_to, group_by = "category" }) => {
        const params = new URLSearchParams({ date_from, date_to, group_by });
        return `/reports/expenses?${params.toString()}`;
      },
      providesTags: ["Report"],
    }),

    // GET /reports/profit-loss - Profit & Loss report
    getProfitLossReport: builder.query({
      query: ({ date_from, date_to }) => {
        const params = new URLSearchParams({ date_from, date_to });
        return `/reports/profit-loss?${params.toString()}`;
      },
      providesTags: ["Report"],
    }),

    // GET /reports/tax - Tax summary report
    getTaxSummaryReport: builder.query({
      query: ({ date_from, date_to }) => {
        const params = new URLSearchParams({ date_from, date_to });
        return `/reports/tax?${params.toString()}`;
      },
      providesTags: ["Report"],
    }),

    // =========================================================================
    // NAVIGATION / SETTINGS ENDPOINTS
    // =========================================================================

    // GET /settings/navigation - Get navigation for current user (filtered by permissions)
    getNavigation: builder.query({
      query: () => "/settings/navigation",
      providesTags: ["Navigation"],
    }),

    getNavigationPermissionPresets: builder.query({
      query: () => "/settings/navigation/permission-presets",
      providesTags: ["NavigationPresets"],
    }),

    // GET /settings/navigation/all - Get all navigation for admin management
    getAllNavigation: builder.query({
      query: () => "/settings/navigation/all",
      providesTags: ["Navigation"],
    }),

    // POST /settings/navigation - Create navigation item
    createNavigationItem: builder.mutation({
      query: (data) => ({
        url: "/settings/navigation",
        method: "POST",
        body: data,
      }),
      invalidatesTags: ["Navigation"],
    }),

    // PUT /settings/navigation/:id - Update navigation item
    updateNavigationItem: builder.mutation({
      query: ({ id, ...data }) => ({
        url: `/settings/navigation/${id}`,
        method: "PUT",
        body: data,
      }),
      invalidatesTags: ["Navigation"],
    }),

    // DELETE /settings/navigation/:id - Delete navigation item
    deleteNavigationItem: builder.mutation({
      query: (id) => ({
        url: `/settings/navigation/${id}`,
        method: "DELETE",
      }),
      invalidatesTags: ["Navigation"],
    }),

    // PUT /settings/navigation/:id/permissions - Update navigation permissions
    updateNavigationPermissions: builder.mutation({
      query: ({ id, permission_ids }) => ({
        url: `/settings/navigation/${id}/permissions`,
        method: "PUT",
        body: { permission_ids },
      }),
      invalidatesTags: ["Navigation"],
    }),

    // POST /settings/navigation/reorder - Reorder navigation items
    reorderNavigation: builder.mutation({
      query: (items) => ({
        url: "/settings/navigation/reorder",
        method: "POST",
        body: { items },
      }),
      invalidatesTags: ["Navigation"],
    }),

    // =========================================================================
    // LEAD ENDPOINTS
    // =========================================================================

    // GET /admin/leads - List leads with pagination + filters
    getLeads: builder.query({
      query: ({ page = 1, page_size = 20, status, search } = {}) => {
        const params = new URLSearchParams({
          page: page.toString(),
          page_size: page_size.toString(),
        });
        if (status) params.append("status", status);
        if (search) params.append("search", search);
        return `/admin/leads?${params.toString()}`;
      },
      providesTags: ["Lead"],
    }),

    // GET /admin/leads/:id - Get single lead
    getLead: builder.query({
      query: (id) => `/admin/leads/${id}`,
      providesTags: (result, error, id) => [{ type: "Lead", id }],
    }),

    // PATCH /admin/leads/:id - Update lead
    updateLead: builder.mutation({
      query: ({ id, ...data }) => ({
        url: `/admin/leads/${id}`,
        method: "PATCH",
        body: data,
      }),
      invalidatesTags: (result, error, { id }) => [
        { type: "Lead", id },
        "Lead",
      ],
    }),

    // DELETE /admin/leads/:id - Delete lead
    deleteLead: builder.mutation({
      query: (id) => ({
        url: `/admin/leads/${id}`,
        method: "DELETE",
      }),
      invalidatesTags: ["Lead"],
    }),

    // =========================================================================
    // BULK DELETE / CANCEL (REST: DELETE collection, POST /batch for cancel)
    // =========================================================================
    bulkDeleteServices: builder.mutation({
      query: (body) => ({
        url: "/services",
        method: "DELETE",
        body,
      }),
      invalidatesTags: ["Service"],
    }),
    bulkDeleteUsers: builder.mutation({
      query: (body) => ({
        url: "/admin/users",
        method: "DELETE",
        body,
      }),
      invalidatesTags: ["User", "Customer", "Appointment", "Invoice", "Doctor"],
    }),
    bulkDeleteRoles: builder.mutation({
      query: (body) => ({
        url: "/admin/roles",
        method: "DELETE",
        body,
      }),
      invalidatesTags: ["Role"],
    }),
    bulkDeleteDoctors: builder.mutation({
      query: (body) => ({
        url: "/doctors",
        method: "DELETE",
        body,
      }),
      invalidatesTags: ["Doctor", "User"],
    }),
    bulkDeleteLeads: builder.mutation({
      query: (body) => ({
        url: "/admin/leads",
        method: "DELETE",
        body,
      }),
      invalidatesTags: ["Lead"],
    }),
    bulkDeleteCustomers: builder.mutation({
      query: (body) => ({
        url: "/customers",
        method: "DELETE",
        body,
      }),
      invalidatesTags: ["Customer", "User", "Appointment", "Invoice"],
    }),
    bulkDeleteCategories: builder.mutation({
      query: (body) => ({
        url: "/categories",
        method: "DELETE",
        body,
      }),
      invalidatesTags: ["Category"],
    }),
    bulkDeleteExpenses: builder.mutation({
      query: (body) => ({
        url: "/expenses",
        method: "DELETE",
        body,
      }),
      invalidatesTags: ["Expense"],
    }),
    bulkDeleteNavigation: builder.mutation({
      query: (body) => ({
        url: "/settings/navigation",
        method: "DELETE",
        body,
      }),
      invalidatesTags: ["Navigation"],
    }),
    bulkCancelInvoices: builder.mutation({
      query: (body) => ({
        url: "/invoices/batch",
        method: "POST",
        body: { action: "cancel", ids: body.ids },
      }),
      invalidatesTags: ["Invoice"],
    }),
    bulkCancelAppointments: builder.mutation({
      query: (body) => ({
        url: "/appointments/batch",
        method: "POST",
        body: { action: "cancel", ids: body.ids },
      }),
      invalidatesTags: ["Appointment"],
    }),
    // Trend research and reel ideas (admin only; backend enforces the admin check)
    getTrendRuns: builder.query({
      query: (params = {}) => ({ url: "/admin/trends/runs", params }),
      providesTags: ["Trend"],
    }),
    getTrendItems: builder.query({
      query: (params = {}) => ({ url: "/admin/trends/items", params }),
      providesTags: ["Trend"],
    }),
    runTrendsNow: builder.mutation({
      query: () => ({ url: "/admin/trends/runs", method: "POST" }),
      invalidatesTags: ["Trend", "ReelIdea"],
    }),
    getReelIdeas: builder.query({
      query: (params = {}) => ({ url: "/admin/reel-ideas", params }),
      providesTags: ["ReelIdea"],
    }),
    updateReelIdea: builder.mutation({
      query: ({ id, ...body }) => ({
        url: `/admin/reel-ideas/${id}`,
        method: "PATCH",
        body,
      }),
      invalidatesTags: ["ReelIdea"],
    }),
    getTrendSettings: builder.query({
      query: () => "/admin/trends/settings",
      providesTags: ["TrendSettings"],
    }),
    updateTrendSettings: builder.mutation({
      query: (body) => ({ url: "/admin/trends/settings", method: "PUT", body }),
      invalidatesTags: ["TrendSettings"],
    }),
    resetSearchTerms: builder.mutation({
      query: () => ({ url: "/admin/trends/search-terms/reset", method: "POST" }),
      invalidatesTags: ["TrendSettings"],
    }),
  }),
});

export const {
  // Trends & reel ideas
  useGetTrendRunsQuery,
  useGetTrendItemsQuery,
  useRunTrendsNowMutation,
  useGetReelIdeasQuery,
  useUpdateReelIdeaMutation,
  useGetTrendSettingsQuery,
  useUpdateTrendSettingsMutation,
  useResetSearchTermsMutation,
  // Auth
  // Appointments
  useGetAppointmentsQuery,
  useGetAppointmentQuery,
  useGetAppointmentDateAvailabilityQuery,
  useGetConsultationQuery,
  useGetConsultationTokenMutation,
  useSetMediaModeMutation,
  useStartConsultationMutation,
  useEndConsultationMutation,
  useCreateAppointmentMutation,
  useUpdateAppointmentMutation,
  useDeleteAppointmentMutation,
  useCompleteAppointmentMutation,
  useGetAppointmentPrescriptionsQuery,
  useCreatePrescriptionMutation,
  useUpdatePrescriptionMutation,
  useSendPrescriptionMutation,
  // Users & Roles
  useGetUsersQuery,
  useGetUserQuery,
  useCreateUserMutation,
  usePreviewUserImportMutation,
  useImportUsersMutation,
  useUpdateUserMutation,
  useDeleteUserMutation,
  useGetUserAccessQuery,
  useUpdateUserAccessMutation,
  useGetUserPreferencesQuery,
  useUpdateUserPreferencesMutation,
  useGetRolesQuery,
  useGetRoleQuery,
  useCreateRoleMutation,
  useUpdateRoleMutation,
  useDeleteRoleMutation,
  // Permissions
  useGetPermissionsQuery,
  useCreatePermissionMutation,
  useSetRolePermissionsMutation,
  useGetRoleMembersQuery,
  useGetAccessPagesQuery,
  // Doctors
  useGetDoctorsQuery,
  useGetDoctorQuery,
  useGetDoctorRxAssetsQuery,
  useCreateDoctorMutation,
  useUpdateDoctorMutation,
  useUploadDoctorRxAssetMutation,
  useDeleteDoctorMutation,
  // Specializations (Master Taxonomy)
  useGetSpecializationsQuery,
  // Services
  useGetServicesQuery,
  useGetServiceQuery,
  useCreateServiceMutation,
  useUpdateServiceMutation,
  useAddServiceMedicalReviewMutation,
  useDeleteServiceMutation,
  useUploadServiceImageMutation,
  useUploadCatalogImageMutation,
  useSuggestServicePageMutation,
  useSuggestCategoryPageMutation,
  // Invoices
  useGetInvoiceSettingsQuery,
  useUpdateInvoiceSettingsMutation,
  useUploadInvoiceLogoMutation,
  useGetInvoicesQuery,
  useGetInvoiceQuery,
  useCreateInvoiceMutation,
  useUpdateInvoiceMutation,
  useCancelInvoiceMutation,
  useRecordInvoicePaymentMutation,
  useLazyGetInvoicePdfUrlQuery,
  useMarkInvoiceSentMutation,
  useSendInvoiceMutation,
  useCreateInvoiceFromAppointmentMutation,
  // Expenses
  useGetExpenseCategoriesQuery,
  useGetExpensesQuery,
  useGetExpenseQuery,
  useCreateExpenseMutation,
  useUpdateExpenseMutation,
  useDeleteExpenseMutation,
  useUploadExpenseReceiptMutation,
  // Customers
  useGetCustomersQuery,
  useLazySearchCustomersQuery,
  useGetCustomerQuery,
  useCreateCustomerMutation,
  useUpdateCustomerMutation,
  useDeleteCustomerMutation,
  useGetIndiaStatesQuery,
  useGetIndiaCitiesQuery,
  // Wallet
  useGetUserWalletQuery,
  useGetUserWalletTransactionsQuery,
  // Financial Reports
  useGetFinancialDashboardQuery,
  useGetRevenueReportQuery,
  useGetExpenseReportQuery,
  useGetProfitLossReportQuery,
  useGetTaxSummaryReportQuery,
  // Navigation / Settings
  useGetNavigationQuery,
  useGetNavigationPermissionPresetsQuery,
  useGetAllNavigationQuery,
  useCreateNavigationItemMutation,
  useUpdateNavigationItemMutation,
  useDeleteNavigationItemMutation,
  useUpdateNavigationPermissionsMutation,
  useReorderNavigationMutation,
  // App Settings
  useGetWhatsAppIntegrationQuery,
  useGetInstagramIntegrationQuery,
  useUpdateInstagramIntegrationMutation,
  useGetInstagramAccountQuery,
  usePublishInstagramPostMutation,
  useUpdateWhatsAppIntegrationMutation,
  useTestWhatsAppIntegrationMutation,
  useGetMobilePromotionsQuery,
  useCreateMobilePromotionMutation,
  useUpdateMobilePromotionMutation,
  useDeleteMobilePromotionMutation,
  useReorderMobilePromotionsMutation,
  // Categories
  useGetCategoriesQuery,
  useGetCategoryQuery,
  useImportCatalogCsvMutation,
  useCreateCategoryMutation,
  useUpdateCategoryMutation,
  useDeleteCategoryMutation,
  // Doctor Verifications
  useGetDoctorServicesQuery,
  useUpdateDoctorServicesMutation,
  useGetDoctorVerificationQuery,
  useUpdateVerificationStatusMutation,
  useGetPendingVerificationsQuery,
  useGetAdminVerificationRecordQuery,
  useVerifyDocumentMutation,
  useGetAuditLogsQuery,
  useGetEntityAuditLogsQuery,
  useLazyGetDocumentDownloadUrlQuery,
  // Leads
  useGetLeadsQuery,
  useGetLeadQuery,
  useUpdateLeadMutation,
  useDeleteLeadMutation,
  useBulkDeleteServicesMutation,
  useBulkDeleteUsersMutation,
  useBulkDeleteRolesMutation,
  useBulkDeleteDoctorsMutation,
  useBulkDeleteLeadsMutation,
  useBulkDeleteCustomersMutation,
  useBulkDeleteCategoriesMutation,
  useBulkDeleteExpensesMutation,
  useBulkDeleteNavigationMutation,
  useBulkCancelInvoicesMutation,
  useBulkCancelAppointmentsMutation,
  useGetWhatsAppWorkspaceQuery,
  useMutateWhatsAppWorkspaceMutation,
  // Platform console + brand setup
  useGetPlatformPlansQuery,
  useGetPlatformBrandsQuery,
  useGetPlatformBrandQuery,
  useCreatePlatformBrandMutation,
  useUpdatePlatformBrandMutation,
  useGetPlatformProvisioningRunsQuery,
  useRetryPlatformProvisioningMutation,
  useGetPlatformDomainsQuery,
  useAddPlatformDomainMutation,
  useDeletePlatformDomainMutation,
  useGetPlatformApiKeysQuery,
  useIssuePlatformApiKeyMutation,
  useRevokePlatformApiKeyMutation,
  useGetPlatformSubscriptionQuery,
  usePutPlatformSubscriptionMutation,
  useGetPlatformOverridesQuery,
  usePutPlatformOverrideMutation,
  useDeletePlatformOverrideMutation,
  useGetPlatformUsageQuery,
  useGetPlatformGrantsQuery,
  usePutPlatformGrantMutation,
  useDeletePlatformGrantMutation,
  useGetPlatformOnboardingQuery,
  useResendPlatformInvitationMutation,
  useReviewPlatformDocumentMutation,
  useDownloadPlatformDocumentMutation,
  useGetBrandBootstrapQuery,
  useGetOnboardingQuery,
  useGetBrandFeaturesQuery,
  useUpdateBrandFeatureMutation,
  useGetPlatformFeatureLimitsQuery,
  useUpdatePlatformFeatureLimitMutation,
  useUpdateOnboardingStepMutation,
  useGetBookingHoursQuery,
  useUpdateBookingHoursMutation,
  useGetBusinessProfileQuery,
  useUpdateBusinessProfileMutation,
  useAcceptOnboardingAgreementMutation,
  useRequestGoLiveMutation,
  useGetBrandDocumentsQuery,
  useUploadBrandDocumentMutation,
  useCreatePlatformPlanMutation,
  useArchivePlatformPlanMutation,
  useUpdatePlatformBrandProfileMutation,
  useRejectPlatformGoLiveMutation,
  useGetBrandApiKeysQuery,
  useIssueBrandApiKeyMutation,
  useRevokeBrandApiKeyMutation,
  useGetBrandInvitationQuery,
  useGetPlatformSignupsQuery,
  useCreateSignupLinkMutation,
  useRevokeSignupLinkMutation,
  useApproveSignupMutation,
  useRejectSignupMutation,
  useGetClinicSignupQuery,
  useCheckSignupSlugQuery,
  useSubmitClinicSignupMutation,
  useAcceptBrandInvitationMutation,
  useGetIntegrationsQuery,
  useGetIntegrationQuery,
  useSaveIntegrationMutation,
  useRemoveIntegrationMutation,
  useTestIntegrationMutation,
  // Service packages
  useGetPackagesQuery,
  useGetPackageQuery,
  useCreatePackageMutation,
  useUpdatePackageMutation,
  useDeletePackageMutation,
  useSellPackageMutation,
  useGetCustomerServiceCreditsQuery,
  useBookSittingsMutation,
  // List exports
  useExportListCsvMutation,
} = api;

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
  storeRefreshToken,
  usesCookieAuth,
} from "@/services/sessionApi";

const baseQuery = fetchBaseQuery({
  baseUrl: config.apiUrl,
  credentials: "include",
  prepareHeaders: (headers) => {
    const token = getAccessTokenCookie();
    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }
    headers.set("X-Client-App", "admin");
    return headers;
  },
});

let refreshPromise = null;

// Refresh on 401, then retry once — never hard-reload while already on /login.
const baseQueryWithReauth = async (args, api, extraOptions) => {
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

export const api = createApi({
  reducerPath: "api",
  baseQuery: baseQueryWithReauth,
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
  ],

  endpoints: (builder) => ({
    getWhatsAppWorkspace: builder.query({
      query: ({ resource, ...params }) => ({ url: `/admin/whatsapp/${resource}`, params }),
      providesTags: ["WhatsApp"],
    }),
    mutateWhatsAppWorkspace: builder.mutation({
      query: ({ resource, method = "POST", body }) => ({ url: `/admin/whatsapp/${resource}`, method, body }),
      invalidatesTags: ["WhatsApp"],
    }),
    // =========================================================================
    // AUTH ENDPOINTS
    // =========================================================================

    // POST /auth/google - Google OAuth login
    googleLogin: builder.mutation({
      query: (credentials) => ({
        url: "/auth/google",
        method: "POST",
        body: credentials,
      }),
    }),

    // POST /auth/signin - Email/password login
    login: builder.mutation({
      query: (credentials) => ({
        url: "/auth/signin",
        method: "POST",
        body: credentials,
      }),
    }),

    // GET /auth/me - Get current user
    getCurrentUser: builder.query({
      query: () => "/auth/me",
      providesTags: ["User"],
    }),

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
        service_id,
        consultation_mode,
        sort,
      } = {}) => {
        const params = new URLSearchParams({
          page: page.toString(),
          size: String(size ?? page_size),
        });
        if (status) params.append("status", status);
        if (date_from) params.append("date_from", date_from);
        if (date_to) params.append("date_to", date_to);
        if (scope) params.append("scope", scope);
        if (q) params.append("q", q);
        if (doctor_id) params.append("doctor_id", doctor_id);
        if (service_id) params.append("service_id", service_id);
        if (consultation_mode)
          params.append("consultation_mode", consultation_mode);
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

    generatePrescriptionPdf: builder.mutation({
      query: ({ prescriptionId, appointmentId }) => ({
        url: `/prescriptions/${prescriptionId}/generate-pdf`,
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
      query: ({ skip = 0, limit = 100 } = {}) => {
        const params = new URLSearchParams({
          skip: skip.toString(),
          limit: limit.toString(),
        });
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

    // GET /admin/users/:id/permissions - Get user's permissions
    getUserPermissions: builder.query({
      query: (userId) => `/admin/users/${userId}/permissions`,
      providesTags: (result, error, userId) => [{ type: "User", id: userId }],
    }),

    // POST /admin/users/:id/assign-role - Assign role to user
    assignUserRole: builder.mutation({
      query: ({ userId, roleId }) => ({
        url: `/admin/users/${userId}/assign-role?role_id=${roleId}`,
        method: "POST",
      }),
      invalidatesTags: ["User"],
    }),

    // DELETE /admin/users/:id/revoke-role - Revoke role from user
    revokeUserRole: builder.mutation({
      query: ({ userId, roleId }) => ({
        url: `/admin/users/${userId}/revoke-role?role_id=${roleId}`,
        method: "DELETE",
      }),
      invalidatesTags: ["User"],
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
      invalidatesTags: ["Role"],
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

    // POST /admin/roles/:id/permissions - Add permission to role
    addPermissionToRole: builder.mutation({
      query: ({ roleId, permissionId }) => ({
        url: `/admin/roles/${roleId}/permissions/${permissionId}`,
        method: "POST",
      }),
      invalidatesTags: ["Role"],
    }),

    // DELETE /admin/roles/:id/permissions/:permissionId - Remove permission from role
    removePermissionFromRole: builder.mutation({
      query: ({ roleId, permissionId }) => ({
        url: `/admin/roles/${roleId}/permissions/${permissionId}`,
        method: "DELETE",
      }),
      invalidatesTags: ["Role"],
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
        active_only,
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
        if (active_only !== undefined && active_only !== null) {
          params.append("active_only", active_only ? "true" : "false");
        }
        const qs = params.toString();
        return qs ? `/doctors?${qs}` : `/doctors`;
      },
      providesTags: ["Doctor"],
    }),

    // GET /doctors/specialty/:specialization - Filter by specialization
    getDoctorsBySpecialty: builder.query({
      query: (specialization) =>
        `/doctors/specialty/${encodeURIComponent(specialization)}`,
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

    // GET /specializations/:id - Get single specialization
    getSpecialization: builder.query({
      query: (id) => `/specializations/${id}`,
      providesTags: (result, error, id) => [{ type: "Specialization", id }],
    }),

    // POST /specializations - Create specialization
    createSpecialization: builder.mutation({
      query: (data) => ({
        url: "/specializations",
        method: "POST",
        body: data,
      }),
      invalidatesTags: ["Specialization"],
    }),

    // PATCH /specializations/:id - Update specialization
    updateSpecialization: builder.mutation({
      query: ({ id, ...data }) => ({
        url: `/specializations/${id}`,
        method: "PATCH",
        body: data,
      }),
      invalidatesTags: ["Specialization"],
    }),

    // DELETE /specializations/:id - Delete specialization
    deleteSpecialization: builder.mutation({
      query: (id) => ({
        url: `/specializations/${id}`,
        method: "DELETE",
      }),
      invalidatesTags: ["Specialization"],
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

    getVerificationAudit: builder.query({
      query: (verificationId) => `/verification/${verificationId}/audit`,
      providesTags: (result, error, id) => [
        { type: "Verification", id: `audit-${id}` },
      ],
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

    getVerificationStatistics: builder.query({
      query: () => "/verification/admin/statistics",
      providesTags: ["Verification"],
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
      query: () => "/services",
      providesTags: ["Service"],
    }),

    // GET /services/category/:category - Get services by category
    getServicesByCategory: builder.query({
      query: (category) => `/services/category/${encodeURIComponent(category)}`,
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

    // DELETE /services/:id - Delete service
    deleteService: builder.mutation({
      query: (id) => ({
        url: `/services/${id}`,
        method: "DELETE",
      }),
      invalidatesTags: ["Service"],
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

    // GET /categories/:id - Get single category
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

    getMobilePromotions: builder.query({
      query: ({ placement, active_only = false } = {}) => {
        const params = new URLSearchParams();
        if (placement) params.set("placement", placement);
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

    // POST /invoices/check-duplicates - Check for duplicate invoices
    checkDuplicateInvoices: builder.mutation({
      query: ({ user_id, grand_total, invoice_date, exclude_invoice_id }) => {
        const params = new URLSearchParams({
          user_id: user_id,
          grand_total: grand_total.toString(),
          invoice_date: invoice_date,
        });
        if (exclude_invoice_id) {
          params.append("exclude_invoice_id", exclude_invoice_id);
        }
        return {
          url: `/invoices/check-duplicates?${params.toString()}`,
          method: "POST",
        };
      },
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

    // POST /expenses/categories - Create category
    createExpenseCategory: builder.mutation({
      query: (data) => ({
        url: "/expenses/categories",
        method: "POST",
        body: data,
      }),
      invalidatesTags: ["ExpenseCategory"],
    }),

    // PATCH /expenses/categories/:id - Update category
    updateExpenseCategory: builder.mutation({
      query: ({ id, ...data }) => ({
        url: `/expenses/categories/${id}`,
        method: "PATCH",
        body: data,
      }),
      invalidatesTags: ["ExpenseCategory"],
    }),

    // DELETE /expenses/categories/:id - Delete category
    deleteExpenseCategory: builder.mutation({
      query: (id) => ({
        url: `/expenses/categories/${id}`,
        method: "DELETE",
      }),
      invalidatesTags: ["ExpenseCategory"],
    }),

    // POST /expenses/categories/seed - Seed default categories
    seedExpenseCategories: builder.mutation({
      query: () => ({
        url: "/expenses/categories/seed",
        method: "POST",
      }),
      invalidatesTags: ["ExpenseCategory"],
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
    bulkDeletePackages: builder.mutation({
      query: (body) => ({
        url: "/packages",
        method: "DELETE",
        body,
      }),
      invalidatesTags: ["Service"],
    }),
  }),
});

export const {
  // Auth
  useGoogleLoginMutation,
  useLoginMutation,
  useGetCurrentUserQuery,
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
  useGeneratePrescriptionPdfMutation,
  // Users & Roles
  useGetUsersQuery,
  useGetUserQuery,
  useCreateUserMutation,
  useUpdateUserMutation,
  useDeleteUserMutation,
  useGetUserPermissionsQuery,
  useLazyGetUserPermissionsQuery,
  useAssignUserRoleMutation,
  useRevokeUserRoleMutation,
  useGetUserPreferencesQuery,
  useUpdateUserPreferencesMutation,
  useGetRolesQuery,
  useCreateRoleMutation,
  useUpdateRoleMutation,
  useDeleteRoleMutation,
  // Permissions
  useGetPermissionsQuery,
  useCreatePermissionMutation,
  useAddPermissionToRoleMutation,
  useRemovePermissionFromRoleMutation,
  // Doctors
  useGetDoctorsQuery,
  useGetDoctorsBySpecialtyQuery,
  useGetDoctorQuery,
  useGetDoctorRxAssetsQuery,
  useCreateDoctorMutation,
  useUpdateDoctorMutation,
  useUploadDoctorRxAssetMutation,
  useDeleteDoctorMutation,
  // Specializations (Master Taxonomy)
  useGetSpecializationsQuery,
  useGetSpecializationQuery,
  useCreateSpecializationMutation,
  useUpdateSpecializationMutation,
  useDeleteSpecializationMutation,

  // Services
  useGetServicesQuery,
  useGetServicesByCategoryQuery,
  useGetServiceQuery,
  useCreateServiceMutation,
  useUpdateServiceMutation,
  useDeleteServiceMutation,
  useUploadServiceImageMutation,
  // Invoices
  useGetInvoiceSettingsQuery,
  useUpdateInvoiceSettingsMutation,
  useUploadInvoiceLogoMutation,
  useGetInvoicesQuery,
  useGetInvoiceQuery,
  useLazyGetInvoiceQuery,
  useCheckDuplicateInvoicesMutation,
  useCreateInvoiceMutation,
  useUpdateInvoiceMutation,
  useCancelInvoiceMutation,
  useRecordInvoicePaymentMutation,
  useGetInvoicePdfUrlQuery,
  useLazyGetInvoicePdfUrlQuery,
  useMarkInvoiceSentMutation,
  useSendInvoiceMutation,
  useCreateInvoiceFromAppointmentMutation,
  // Expenses
  useGetExpenseCategoriesQuery,
  useCreateExpenseCategoryMutation,
  useUpdateExpenseCategoryMutation,
  useDeleteExpenseCategoryMutation,
  useSeedExpenseCategoriesMutation,
  useGetExpensesQuery,
  useGetExpenseQuery,
  useCreateExpenseMutation,
  useUpdateExpenseMutation,
  useDeleteExpenseMutation,
  useUploadExpenseReceiptMutation,
  // Customers
  useGetCustomersQuery,
  useSearchCustomersQuery,
  useLazySearchCustomersQuery,
  useGetCustomerQuery,
  useCreateCustomerMutation,
  useUpdateCustomerMutation,
  useDeleteCustomerMutation,
  useGetIndiaStatesQuery,
  useGetIndiaCitiesQuery,
  // Wallet
  useGetUserWalletQuery,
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
  useGetVerificationAuditQuery,
  useGetAuditLogsQuery,
  useGetEntityAuditLogsQuery,
  useGetVerificationStatisticsQuery,
  useGetDocumentDownloadUrlQuery,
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
  useBulkDeletePackagesMutation,
  useGetWhatsAppWorkspaceQuery,
  useLazyGetWhatsAppWorkspaceQuery,
  useMutateWhatsAppWorkspaceMutation,
} = api;

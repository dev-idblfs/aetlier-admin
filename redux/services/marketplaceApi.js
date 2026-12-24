/**
 * Marketplace endpoints: partners (labs), diagnostics catalog, lab-test orders,
 * settlements, payments and feature flags.
 *
 * Injected into the shared `api` slice so auth/refresh and the cache are shared.
 * Kept in its own module so `api.js` does not keep growing per vertical.
 */
import { api } from "./api";

/** Drop empty filter values so the backend sees only real filters. */
const cleanParams = (params = {}) =>
  Object.fromEntries(
    Object.entries(params).filter(
      ([, value]) => value !== undefined && value !== null && value !== "",
    ),
  );

/** Multipart body from a plain object (`File` values are appended as files). */
const toFormData = (fields) => {
  const form = new FormData();
  Object.entries(fields).forEach(([key, value]) => {
    if (value === undefined || value === null || value === "") return;
    form.append(key, value instanceof Blob ? value : String(value));
  });
  return form;
};

const partnerTag = (id) => [{ type: "Partner", id }, { type: "Partner", id: "LIST" }];

export const marketplaceApi = api
  .enhanceEndpoints({
    addTagTypes: [
      "Partner",
      "PartnerAreas",
      "PartnerCapacity",
      "PartnerOfferings",
      "DxCatalogItem",
      "DxTag",
      "LabOrder",
      "Settlement",
      "Payment",
      "PaymentProviders",
      "FeatureFlag",
    ],
  })
  .injectEndpoints({
    endpoints: (builder) => ({
      // ---------------------------------------------------------------- Partners
      getPartners: builder.query({
        query: (params) => ({ url: "/admin/partners", params: cleanParams(params) }),
        providesTags: [{ type: "Partner", id: "LIST" }],
      }),
      getPartner: builder.query({
        query: (id) => `/admin/partners/${id}`,
        providesTags: (result, error, id) => [{ type: "Partner", id }],
      }),
      createPartner: builder.mutation({
        query: (body) => ({ url: "/admin/partners", method: "POST", body }),
        invalidatesTags: [{ type: "Partner", id: "LIST" }],
      }),
      updatePartner: builder.mutation({
        query: ({ id, ...body }) => ({ url: `/admin/partners/${id}`, method: "PATCH", body }),
        invalidatesTags: (r, e, { id }) => partnerTag(id),
      }),
      changePartnerStatus: builder.mutation({
        query: ({ id, ...body }) => ({ url: `/admin/partners/${id}/status`, method: "POST", body }),
        invalidatesTags: (r, e, { id }) => partnerTag(id),
      }),
      uploadPartnerLogo: builder.mutation({
        query: ({ id, file }) => ({
          url: `/admin/partners/${id}/logo`,
          method: "POST",
          body: toFormData({ file }),
        }),
        invalidatesTags: (r, e, { id }) => partnerTag(id),
      }),
      savePartnerContact: builder.mutation({
        query: ({ partnerId, contactId, ...body }) => ({
          url: contactId
            ? `/admin/partners/${partnerId}/contacts/${contactId}`
            : `/admin/partners/${partnerId}/contacts`,
          method: contactId ? "PUT" : "POST",
          body,
        }),
        invalidatesTags: (r, e, { partnerId }) => partnerTag(partnerId),
      }),
      deletePartnerContact: builder.mutation({
        query: ({ partnerId, contactId }) => ({
          url: `/admin/partners/${partnerId}/contacts/${contactId}`,
          method: "DELETE",
        }),
        invalidatesTags: (r, e, { partnerId }) => partnerTag(partnerId),
      }),
      uploadPartnerDocument: builder.mutation({
        query: ({ partnerId, documentType, expiresOn, file }) => ({
          url: `/admin/partners/${partnerId}/documents`,
          method: "POST",
          body: toFormData({ document_type: documentType, expires_on: expiresOn, file }),
        }),
        invalidatesTags: (r, e, { partnerId }) => partnerTag(partnerId),
      }),
      reviewPartnerDocument: builder.mutation({
        query: ({ partnerId, documentId, ...body }) => ({
          url: `/admin/partners/${partnerId}/documents/${documentId}/review`,
          method: "POST",
          body,
        }),
        invalidatesTags: (r, e, { partnerId }) => partnerTag(partnerId),
      }),
      getPartnerDocumentUrl: builder.query({
        query: ({ partnerId, documentId }) =>
          `/admin/partners/${partnerId}/documents/${documentId}/download`,
        keepUnusedDataFor: 0,
      }),
      addPartnerAccreditation: builder.mutation({
        query: ({ partnerId, ...body }) => ({
          url: `/admin/partners/${partnerId}/accreditations`,
          method: "POST",
          body,
        }),
        invalidatesTags: (r, e, { partnerId }) => partnerTag(partnerId),
      }),
      deletePartnerAccreditation: builder.mutation({
        query: ({ partnerId, accreditationId }) => ({
          url: `/admin/partners/${partnerId}/accreditations/${accreditationId}`,
          method: "DELETE",
        }),
        invalidatesTags: (r, e, { partnerId }) => partnerTag(partnerId),
      }),
      addPartnerBankAccount: builder.mutation({
        query: ({ partnerId, ...body }) => ({
          url: `/admin/partners/${partnerId}/bank-accounts`,
          method: "POST",
          body,
        }),
        invalidatesTags: (r, e, { partnerId }) => partnerTag(partnerId),
      }),
      verifyPartnerBankAccount: builder.mutation({
        query: ({ partnerId, accountId }) => ({
          url: `/admin/partners/${partnerId}/bank-accounts/${accountId}/verify`,
          method: "POST",
        }),
        invalidatesTags: (r, e, { partnerId }) => partnerTag(partnerId),
      }),
      addPartnerCommercialTerm: builder.mutation({
        query: ({ partnerId, ...body }) => ({
          url: `/admin/partners/${partnerId}/commercial-terms`,
          method: "POST",
          body,
        }),
        invalidatesTags: (r, e, { partnerId }) => partnerTag(partnerId),
      }),
      savePartnerLocation: builder.mutation({
        query: ({ partnerId, locationId, ...body }) => ({
          url: locationId
            ? `/admin/partners/${partnerId}/locations/${locationId}`
            : `/admin/partners/${partnerId}/locations`,
          method: locationId ? "PUT" : "POST",
          body,
        }),
        invalidatesTags: (r, e, { partnerId }) => partnerTag(partnerId),
      }),

      // Service areas
      getPartnerServiceAreas: builder.query({
        query: ({ partnerId, mode }) => ({
          url: `/admin/partners/${partnerId}/service-areas`,
          params: cleanParams({ mode }),
        }),
        providesTags: (r, e, { partnerId }) => [{ type: "PartnerAreas", id: partnerId }],
      }),
      upsertPartnerServiceAreas: builder.mutation({
        query: ({ partnerId, rows, dryRun = false }) => ({
          url: `/admin/partners/${partnerId}/service-areas`,
          method: "POST",
          params: { dry_run: dryRun },
          body: rows,
        }),
        invalidatesTags: (r, e, { partnerId, dryRun }) =>
          dryRun ? [] : [{ type: "PartnerAreas", id: partnerId }],
      }),
      importPartnerServiceAreas: builder.mutation({
        query: ({ partnerId, file, dryRun = true }) => ({
          url: `/admin/partners/${partnerId}/service-areas/import`,
          method: "POST",
          body: toFormData({ file, dry_run: dryRun }),
        }),
        invalidatesTags: (r, e, { partnerId, dryRun }) =>
          dryRun ? [] : [{ type: "PartnerAreas", id: partnerId }],
      }),
      deletePartnerServiceArea: builder.mutation({
        query: ({ partnerId, areaId }) => ({
          url: `/admin/partners/${partnerId}/service-areas/${areaId}`,
          method: "DELETE",
        }),
        invalidatesTags: (r, e, { partnerId }) => [{ type: "PartnerAreas", id: partnerId }],
      }),

      // Capacity
      getPartnerCapacityTemplates: builder.query({
        query: (partnerId) => `/admin/partners/${partnerId}/capacity-templates`,
        providesTags: (r, e, partnerId) => [{ type: "PartnerCapacity", id: partnerId }],
      }),
      savePartnerCapacityTemplate: builder.mutation({
        query: ({ partnerId, templateId, ...body }) => ({
          url: templateId
            ? `/admin/partners/${partnerId}/capacity-templates/${templateId}`
            : `/admin/partners/${partnerId}/capacity-templates`,
          method: templateId ? "PUT" : "POST",
          body,
        }),
        invalidatesTags: (r, e, { partnerId }) => [{ type: "PartnerCapacity", id: partnerId }],
      }),
      deletePartnerCapacityTemplate: builder.mutation({
        query: ({ partnerId, templateId }) => ({
          url: `/admin/partners/${partnerId}/capacity-templates/${templateId}`,
          method: "DELETE",
        }),
        invalidatesTags: (r, e, { partnerId }) => [{ type: "PartnerCapacity", id: partnerId }],
      }),
      getPartnerCapacityExceptions: builder.query({
        query: ({ partnerId, fromDate }) => ({
          url: `/admin/partners/${partnerId}/capacity-exceptions`,
          params: cleanParams({ from_date: fromDate }),
        }),
        providesTags: (r, e, { partnerId }) => [{ type: "PartnerCapacity", id: partnerId }],
      }),
      addPartnerCapacityException: builder.mutation({
        query: ({ partnerId, ...body }) => ({
          url: `/admin/partners/${partnerId}/capacity-exceptions`,
          method: "POST",
          body,
        }),
        invalidatesTags: (r, e, { partnerId }) => [{ type: "PartnerCapacity", id: partnerId }],
      }),
      deletePartnerCapacityException: builder.mutation({
        query: ({ partnerId, exceptionId }) => ({
          url: `/admin/partners/${partnerId}/capacity-exceptions/${exceptionId}`,
          method: "DELETE",
        }),
        invalidatesTags: (r, e, { partnerId }) => [{ type: "PartnerCapacity", id: partnerId }],
      }),
      getPartnerSlots: builder.query({
        query: ({ partnerId, mode, on, locationId }) => ({
          url: `/admin/partners/${partnerId}/slots`,
          params: cleanParams({ mode, on, location_id: locationId }),
        }),
        providesTags: (r, e, { partnerId }) => [{ type: "PartnerCapacity", id: partnerId }],
      }),

      // Offerings (price list)
      getPartnerOfferings: builder.query({
        query: (partnerId) => `/admin/partners/${partnerId}/offerings`,
        providesTags: (r, e, partnerId) => [{ type: "PartnerOfferings", id: partnerId }],
      }),
      upsertPartnerOffering: builder.mutation({
        query: ({ partnerId, ...body }) => ({
          url: `/admin/partners/${partnerId}/offerings`,
          method: "PUT",
          body,
        }),
        invalidatesTags: (r, e, { partnerId }) => [
          { type: "PartnerOfferings", id: partnerId },
          { type: "DxCatalogItem", id: "LIST" },
        ],
      }),
      importPartnerOfferings: builder.mutation({
        query: ({ partnerId, file, dryRun = true }) => ({
          url: `/admin/partners/${partnerId}/offerings/import`,
          method: "POST",
          body: toFormData({ file, dry_run: dryRun }),
        }),
        invalidatesTags: (r, e, { partnerId, dryRun }) =>
          dryRun ? [] : [{ type: "PartnerOfferings", id: partnerId }],
      }),

      // ------------------------------------------------------- Diagnostics catalog
      getDxCatalogItems: builder.query({
        query: (params) => ({
          url: "/admin/diagnostics/catalog-items",
          params: cleanParams(params),
        }),
        providesTags: [{ type: "DxCatalogItem", id: "LIST" }],
      }),
      getDxCatalogItem: builder.query({
        query: (id) => `/admin/diagnostics/catalog-items/${id}`,
        providesTags: (r, e, id) => [{ type: "DxCatalogItem", id }],
      }),
      createDxCatalogItem: builder.mutation({
        query: (body) => ({ url: "/admin/diagnostics/catalog-items", method: "POST", body }),
        invalidatesTags: [{ type: "DxCatalogItem", id: "LIST" }],
      }),
      updateDxCatalogItem: builder.mutation({
        query: ({ id, ...body }) => ({
          url: `/admin/diagnostics/catalog-items/${id}`,
          method: "PATCH",
          body,
        }),
        invalidatesTags: (r, e, { id }) => [
          { type: "DxCatalogItem", id },
          { type: "DxCatalogItem", id: "LIST" },
        ],
      }),
      setDxCatalogItemPublished: builder.mutation({
        query: ({ id, published }) => ({
          url: `/admin/diagnostics/catalog-items/${id}/${published ? "publish" : "unpublish"}`,
          method: "POST",
        }),
        invalidatesTags: (r, e, { id }) => [
          { type: "DxCatalogItem", id },
          { type: "DxCatalogItem", id: "LIST" },
        ],
      }),
      addDxMedicalReview: builder.mutation({
        query: ({ id, ...body }) => ({
          url: `/admin/diagnostics/catalog-items/${id}/medical-reviews`,
          method: "POST",
          body,
        }),
        invalidatesTags: (r, e, { id }) => [{ type: "DxCatalogItem", id }],
      }),
      uploadDxCatalogImage: builder.mutation({
        query: ({ id, file }) => ({
          url: `/admin/diagnostics/catalog-items/${id}/image`,
          method: "POST",
          body: toFormData({ file }),
        }),
        invalidatesTags: (r, e, { id }) => [{ type: "DxCatalogItem", id }],
      }),
      getDxTags: builder.query({
        query: (type) => ({ url: "/admin/diagnostics/tags", params: cleanParams({ type }) }),
        providesTags: [{ type: "DxTag", id: "LIST" }],
      }),
      saveDxTag: builder.mutation({
        query: ({ id, ...body }) => ({
          url: id ? `/admin/diagnostics/tags/${id}` : "/admin/diagnostics/tags",
          method: id ? "PUT" : "POST",
          body,
        }),
        invalidatesTags: [{ type: "DxTag", id: "LIST" }],
      }),
      getDxSpecimenTypes: builder.query({
        query: () => "/admin/diagnostics/specimen-types",
        keepUnusedDataFor: 3600,
      }),

      // ------------------------------------------------------------ Lab orders
      getLabOrders: builder.query({
        query: (params) => ({ url: "/admin/orders", params: cleanParams(params) }),
        providesTags: [{ type: "LabOrder", id: "LIST" }],
      }),
      getLabOrder: builder.query({
        query: (id) => `/admin/orders/${id}`,
        providesTags: (r, e, id) => [{ type: "LabOrder", id }],
      }),
      cancelLabOrder: builder.mutation({
        query: ({ orderId, ...body }) => ({
          url: `/admin/orders/${orderId}/cancellation`,
          method: "POST",
          body,
        }),
        invalidatesTags: (r, e, { orderId }) => [
          { type: "LabOrder", id: orderId },
          { type: "LabOrder", id: "LIST" },
        ],
      }),
      refundLabOrder: builder.mutation({
        query: ({ orderId, ...body }) => ({
          url: `/admin/orders/${orderId}/refunds`,
          method: "POST",
          body,
        }),
        invalidatesTags: (r, e, { orderId }) => [
          { type: "LabOrder", id: orderId },
          { type: "LabOrder", id: "LIST" },
        ],
      }),
      recordLabOrderOfflinePayment: builder.mutation({
        query: ({ orderId, ...body }) => ({
          url: `/admin/orders/${orderId}/offline-payments`,
          method: "POST",
          body,
        }),
        invalidatesTags: (r, e, { orderId }) => [
          { type: "LabOrder", id: orderId },
          { type: "LabOrder", id: "LIST" },
        ],
      }),
      transitionDxBooking: builder.mutation({
        query: ({ bookingId, ...body }) => ({
          url: `/admin/diagnostics/bookings/${bookingId}/transitions`,
          method: "POST",
          body,
        }),
        invalidatesTags: (r, e, { orderId }) => [
          { type: "LabOrder", id: orderId },
          { type: "LabOrder", id: "LIST" },
        ],
      }),
      assignDxBookingAgent: builder.mutation({
        query: ({ bookingId, ...body }) => ({
          url: `/admin/diagnostics/bookings/${bookingId}/agent`,
          method: "PUT",
          body,
        }),
        invalidatesTags: (r, e, { orderId }) => [
          { type: "LabOrder", id: orderId },
          { type: "LabOrder", id: "LIST" },
        ],
      }),
      rescheduleDxBooking: builder.mutation({
        query: ({ bookingId, ...body }) => ({
          url: `/admin/diagnostics/bookings/${bookingId}/reschedule`,
          method: "POST",
          body,
        }),
        invalidatesTags: (r, e, { orderId }) => [
          { type: "LabOrder", id: orderId },
          { type: "LabOrder", id: "LIST" },
        ],
      }),
      uploadDxReport: builder.mutation({
        query: ({ bookingId, file, title, isPartial, orderItemId }) => ({
          url: `/admin/diagnostics/bookings/${bookingId}/reports`,
          method: "POST",
          params: cleanParams({ title, is_partial: isPartial, order_item_id: orderItemId }),
          body: toFormData({ file }),
        }),
        invalidatesTags: (r, e, { orderId }) => [
          { type: "LabOrder", id: orderId },
          { type: "LabOrder", id: "LIST" },
        ],
      }),
      getDxReportUrl: builder.query({
        query: ({ bookingId, reportId }) =>
          `/admin/diagnostics/bookings/${bookingId}/reports/${reportId}`,
        keepUnusedDataFor: 0,
      }),

      // ------------------------------------------------------------ Settlements
      getSettlementEntries: builder.query({
        query: (params) => ({ url: "/admin/settlements/entries", params: cleanParams(params) }),
        providesTags: [{ type: "Settlement", id: "ENTRIES" }],
      }),
      addSettlementAdjustment: builder.mutation({
        query: (body) => ({ url: "/admin/settlements/adjustments", method: "POST", body }),
        invalidatesTags: [{ type: "Settlement", id: "ENTRIES" }],
      }),
      getSettlementBatches: builder.query({
        query: (params) => ({ url: "/admin/settlements/batches", params: cleanParams(params) }),
        providesTags: [{ type: "Settlement", id: "BATCHES" }],
      }),
      createSettlementBatch: builder.mutation({
        query: (body) => ({ url: "/admin/settlements/batches", method: "POST", body }),
        invalidatesTags: [
          { type: "Settlement", id: "BATCHES" },
          { type: "Settlement", id: "ENTRIES" },
        ],
      }),
      markSettlementBatchPaid: builder.mutation({
        query: ({ batchId, ...body }) => ({
          url: `/admin/settlements/batches/${batchId}/payment`,
          method: "POST",
          body,
        }),
        invalidatesTags: [
          { type: "Settlement", id: "BATCHES" },
          { type: "Settlement", id: "ENTRIES" },
        ],
      }),
      cancelSettlementBatch: builder.mutation({
        query: (batchId) => ({
          url: `/admin/settlements/batches/${batchId}/cancellation`,
          method: "POST",
        }),
        invalidatesTags: [
          { type: "Settlement", id: "BATCHES" },
          { type: "Settlement", id: "ENTRIES" },
        ],
      }),

      // -------------------------------------------------------------- Payments
      getPayments: builder.query({
        query: (params) => ({ url: "/admin/payments", params: cleanParams(params) }),
        providesTags: [{ type: "Payment", id: "LIST" }],
      }),
      getPayment: builder.query({
        query: ({ id, sync = false }) => ({ url: `/admin/payments/${id}`, params: { sync } }),
        providesTags: (r, e, { id }) => [{ type: "Payment", id }],
      }),
      refundPayment: builder.mutation({
        query: ({ id, ...body }) => ({ url: `/admin/payments/${id}/refunds`, method: "POST", body }),
        invalidatesTags: (r, e, { id }) => [
          { type: "Payment", id },
          { type: "Payment", id: "LIST" },
          { type: "LabOrder", id: "LIST" },
        ],
      }),
      getPaymentProviders: builder.query({
        query: () => "/admin/payment-providers",
        providesTags: ["PaymentProviders"],
      }),
      updatePaymentProviders: builder.mutation({
        query: (body) => ({ url: "/admin/payment-providers", method: "PUT", body }),
        invalidatesTags: ["PaymentProviders"],
      }),

      // ---------------------------------------------------------- Feature flags
      getFeatureFlags: builder.query({
        query: () => "/admin/features",
        providesTags: [{ type: "FeatureFlag", id: "LIST" }],
      }),
      updateFeatureFlag: builder.mutation({
        query: ({ key, ...body }) => ({ url: `/admin/features/${key}`, method: "PUT", body }),
        invalidatesTags: [{ type: "FeatureFlag", id: "LIST" }, "PaymentProviders", "BrandFeature"],
      }),
    }),
  });

export const {
  // Partners
  useGetPartnersQuery,
  useGetPartnerQuery,
  useCreatePartnerMutation,
  useUpdatePartnerMutation,
  useChangePartnerStatusMutation,
  useUploadPartnerLogoMutation,
  useSavePartnerContactMutation,
  useDeletePartnerContactMutation,
  useUploadPartnerDocumentMutation,
  useReviewPartnerDocumentMutation,
  useLazyGetPartnerDocumentUrlQuery,
  useAddPartnerAccreditationMutation,
  useDeletePartnerAccreditationMutation,
  useAddPartnerBankAccountMutation,
  useVerifyPartnerBankAccountMutation,
  useAddPartnerCommercialTermMutation,
  useSavePartnerLocationMutation,
  useGetPartnerServiceAreasQuery,
  useUpsertPartnerServiceAreasMutation,
  useImportPartnerServiceAreasMutation,
  useDeletePartnerServiceAreaMutation,
  useGetPartnerCapacityTemplatesQuery,
  useSavePartnerCapacityTemplateMutation,
  useDeletePartnerCapacityTemplateMutation,
  useGetPartnerCapacityExceptionsQuery,
  useAddPartnerCapacityExceptionMutation,
  useDeletePartnerCapacityExceptionMutation,
  useGetPartnerSlotsQuery,
  useGetPartnerOfferingsQuery,
  useUpsertPartnerOfferingMutation,
  useImportPartnerOfferingsMutation,
  // Diagnostics catalog
  useGetDxCatalogItemsQuery,
  useGetDxCatalogItemQuery,
  useCreateDxCatalogItemMutation,
  useUpdateDxCatalogItemMutation,
  useSetDxCatalogItemPublishedMutation,
  useAddDxMedicalReviewMutation,
  useUploadDxCatalogImageMutation,
  useGetDxTagsQuery,
  useSaveDxTagMutation,
  useGetDxSpecimenTypesQuery,
  // Lab orders
  useGetLabOrdersQuery,
  useGetLabOrderQuery,
  useCancelLabOrderMutation,
  useRefundLabOrderMutation,
  useRecordLabOrderOfflinePaymentMutation,
  useTransitionDxBookingMutation,
  useAssignDxBookingAgentMutation,
  useRescheduleDxBookingMutation,
  useUploadDxReportMutation,
  useLazyGetDxReportUrlQuery,
  // Settlements
  useGetSettlementEntriesQuery,
  useAddSettlementAdjustmentMutation,
  useGetSettlementBatchesQuery,
  useCreateSettlementBatchMutation,
  useMarkSettlementBatchPaidMutation,
  useCancelSettlementBatchMutation,
  // Payments
  useGetPaymentsQuery,
  useGetPaymentQuery,
  useLazyGetPaymentQuery,
  useRefundPaymentMutation,
  useGetPaymentProvidersQuery,
  useUpdatePaymentProvidersMutation,
  // Feature flags
  useGetFeatureFlagsQuery,
  useUpdateFeatureFlagMutation,
} = marketplaceApi;

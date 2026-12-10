/**
 * Coin vouchers: shareable claim links that credit a user's coin wallet.
 * Backend: /api/admin/vouchers (voucher.read.any / voucher.manage.any) — docs/VOUCHERS.md.
 */
import { api } from "./api";

const cleanParams = (params = {}) =>
  Object.fromEntries(
    Object.entries(params).filter(
      ([, value]) => value !== undefined && value !== null && value !== "",
    ),
  );

const voucherTags = (id) => [
  { type: "Voucher", id },
  { type: "Voucher", id: "LIST" },
];

export const vouchersApi = api
  .enhanceEndpoints({ addTagTypes: ["Voucher", "VoucherRedemptions", "VoucherDeliveries"] })
  .injectEndpoints({
    endpoints: (builder) => ({
      getVouchers: builder.query({
        query: (params) => ({ url: "/admin/vouchers", params: cleanParams(params) }),
        providesTags: [{ type: "Voucher", id: "LIST" }],
      }),
      getVoucher: builder.query({
        query: (id) => `/admin/vouchers/${id}`,
        providesTags: (result, error, id) => [{ type: "Voucher", id }],
      }),
      createVoucher: builder.mutation({
        query: (body) => ({ url: "/admin/vouchers", method: "POST", body }),
        invalidatesTags: [{ type: "Voucher", id: "LIST" }],
      }),
      createVoucherBatch: builder.mutation({
        query: (body) => ({ url: "/admin/vouchers/batch", method: "POST", body }),
        invalidatesTags: [{ type: "Voucher", id: "LIST" }],
      }),
      updateVoucher: builder.mutation({
        query: ({ id, ...body }) => ({ url: `/admin/vouchers/${id}`, method: "PATCH", body }),
        invalidatesTags: (r, e, { id }) => voucherTags(id),
      }),
      revokeVoucher: builder.mutation({
        query: ({ id, reason }) => ({
          url: `/admin/vouchers/${id}/revoke`,
          method: "POST",
          body: { reason: reason || null },
        }),
        invalidatesTags: (r, e, { id }) => voucherTags(id),
      }),
      getVoucherRedemptions: builder.query({
        query: ({ id, ...params }) => ({
          url: `/admin/vouchers/${id}/redemptions`,
          params: cleanParams(params),
        }),
        providesTags: (r, e, { id }) => [{ type: "VoucherRedemptions", id }],
      }),
      getVoucherDeliveries: builder.query({
        query: (id) => `/admin/vouchers/${id}/deliveries`,
        providesTags: (r, e, id) => [{ type: "VoucherDeliveries", id }],
      }),
      sendVoucherEmail: builder.mutation({
        query: ({ id, recipients }) => ({
          url: `/admin/vouchers/${id}/deliveries`,
          method: "POST",
          body: { recipients },
        }),
        invalidatesTags: (r, e, { id }) => [{ type: "VoucherDeliveries", id }],
      }),
      getVoucherEmailPreview: builder.query({
        query: ({ id, recipientName }) => ({
          url: `/admin/vouchers/${id}/email-preview`,
          params: cleanParams({ recipient_name: recipientName }),
        }),
      }),
    }),
  });

export const {
  useGetVouchersQuery,
  useGetVoucherQuery,
  useCreateVoucherMutation,
  useCreateVoucherBatchMutation,
  useUpdateVoucherMutation,
  useRevokeVoucherMutation,
  useGetVoucherRedemptionsQuery,
  useGetVoucherDeliveriesQuery,
  useSendVoucherEmailMutation,
  useGetVoucherEmailPreviewQuery,
} = vouchersApi;

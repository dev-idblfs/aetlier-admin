/**
 * Campaigns: channels, trackable short links and attribution reports.
 * Backend: /api/admin/campaigns, /api/admin/links (campaign.read.any / campaign.manage.any).
 */
import { api } from "./api";

const cleanParams = (params = {}) =>
  Object.fromEntries(
    Object.entries(params).filter(
      ([, value]) => value !== undefined && value !== null && value !== "",
    ),
  );

const campaignTags = (id) => [
  { type: "Campaign", id },
  { type: "Campaign", id: "LIST" },
  { type: "CampaignReport", id },
];

export const campaignsApi = api
  .enhanceEndpoints({
    addTagTypes: ["Campaign", "CampaignChannels", "CampaignLinks", "CampaignReport", "LinkDestinations", "LinkClicks"],
  })
  .injectEndpoints({
    endpoints: (builder) => ({
      getCampaigns: builder.query({
        query: (params) => ({ url: "/admin/campaigns", params: cleanParams(params) }),
        providesTags: [{ type: "Campaign", id: "LIST" }],
      }),
      getCampaign: builder.query({
        query: (id) => `/admin/campaigns/${id}`,
        providesTags: (r, e, id) => [{ type: "Campaign", id }],
      }),
      createCampaign: builder.mutation({
        query: (body) => ({ url: "/admin/campaigns", method: "POST", body }),
        invalidatesTags: [{ type: "Campaign", id: "LIST" }],
      }),
      updateCampaign: builder.mutation({
        query: ({ id, ...body }) => ({ url: `/admin/campaigns/${id}`, method: "PATCH", body }),
        invalidatesTags: (r, e, { id }) => campaignTags(id),
      }),
      archiveCampaign: builder.mutation({
        query: (id) => ({ url: `/admin/campaigns/${id}`, method: "DELETE" }),
        invalidatesTags: (r, e, id) => campaignTags(id),
      }),

      getCampaignChannels: builder.query({
        query: (id) => `/admin/campaigns/${id}/channels`,
        providesTags: (r, e, id) => [{ type: "CampaignChannels", id }],
      }),
      createCampaignChannel: builder.mutation({
        query: ({ campaignId, ...body }) => ({
          url: `/admin/campaigns/${campaignId}/channels`,
          method: "POST",
          body,
        }),
        invalidatesTags: (r, e, { campaignId }) => [
          { type: "CampaignChannels", id: campaignId },
          ...campaignTags(campaignId),
        ],
      }),

      getCampaignLinks: builder.query({
        query: ({ campaignId, ...params }) => ({
          url: `/admin/campaigns/${campaignId}/links`,
          params: cleanParams(params),
        }),
        providesTags: (r, e, { campaignId }) => [{ type: "CampaignLinks", id: campaignId }],
      }),
      createLink: builder.mutation({
        query: ({ campaignId, ...body }) => ({
          url: `/admin/campaigns/${campaignId}/links`,
          method: "POST",
          body,
        }),
        invalidatesTags: (r, e, { campaignId }) => [
          { type: "CampaignLinks", id: campaignId },
          ...campaignTags(campaignId),
        ],
      }),
      updateLink: builder.mutation({
        query: ({ id, campaignId, ...body }) => ({ url: `/admin/links/${id}`, method: "PATCH", body }),
        invalidatesTags: (r, e, { id, campaignId }) => [
          { type: "CampaignLinks", id: campaignId },
          { type: "LinkDestinations", id },
        ],
      }),
      deleteLink: builder.mutation({
        query: ({ id }) => ({ url: `/admin/links/${id}`, method: "DELETE" }),
        invalidatesTags: (r, e, { campaignId }) => [
          { type: "CampaignLinks", id: campaignId },
          ...campaignTags(campaignId),
        ],
      }),
      getLinkDestinations: builder.query({
        query: (id) => `/admin/links/${id}/destinations`,
        providesTags: (r, e, id) => [{ type: "LinkDestinations", id }],
      }),

      getLinkClicks: builder.query({
        query: ({ id, limit = 50, offset = 0 }) => ({ url: `/admin/links/${id}/clicks`, params: { limit, offset } }),
        providesTags: (r, e, { id }) => [{ type: "LinkClicks", id }],
      }),

      getCampaignReport: builder.query({
        query: ({ id, ...params }) => ({
          url: `/admin/campaigns/${id}/report`,
          params: cleanParams(params),
        }),
        providesTags: (r, e, { id }) => [{ type: "CampaignReport", id }],
      }),
      getCampaignConversions: builder.query({
        query: ({ id, ...params }) => ({
          url: `/admin/campaigns/${id}/conversions`,
          params: cleanParams(params),
        }),
        providesTags: (r, e, { id }) => [{ type: "CampaignReport", id }],
      }),
    }),
  });

export const {
  useGetCampaignsQuery,
  useGetCampaignQuery,
  useCreateCampaignMutation,
  useUpdateCampaignMutation,
  useArchiveCampaignMutation,
  useGetCampaignChannelsQuery,
  useCreateCampaignChannelMutation,
  useGetCampaignLinksQuery,
  useCreateLinkMutation,
  useUpdateLinkMutation,
  useDeleteLinkMutation,
  useGetLinkDestinationsQuery,
  useGetLinkClicksQuery,
  useGetCampaignReportQuery,
  useGetCampaignConversionsQuery,
} = campaignsApi;

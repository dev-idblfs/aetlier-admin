'use client';

import { useCallback } from 'react';
import { useSelector } from 'react-redux';
import { useGetBrandFeaturesQuery } from '@/redux/services/api';
import { isFeatureOn } from '@/lib/features';

const NONE = [];

/** The brand's features. A list that failed to load is empty, so nothing gets hidden. */
export default function useBrandFeatures() {
  const signedIn = useSelector((state) => state.auth.isAuthenticated);
  const { data, error, isLoading } = useGetBrandFeaturesQuery(undefined, { skip: !signedIn });
  const features = error ? NONE : data?.items ?? NONE;
  const isOn = useCallback((key) => isFeatureOn(features, key), [features]);
  return { features, isOn, isLoading };
}

/**
 * Parse FastAPI / backend validation and error payloads into field-level errors.
 */

function normalizeDetailArray(body) {
  if (!body) return [];

  const raw = body.detail ?? body.details;
  if (!raw) return [];
  if (Array.isArray(raw)) return raw;
  if (typeof raw === 'string') {
    return [{ loc: ['body'], msg: raw, type: 'value_error' }];
  }
  if (typeof raw === 'object' && raw.msg) return [raw];

  return [];
}

/**
 * @param {unknown} body - Response body from failed API call
 * @returns {{ fieldErrors: Record<string, string>, formError?: string }}
 */
export function parseApiValidationErrors(body) {
  const items = normalizeDetailArray(body);
  const fieldErrors = {};
  const formMessages = [];

  for (const item of items) {
    const loc = Array.isArray(item.loc) ? item.loc : [];
    const msg = item.msg || item.message || 'Invalid value';
    const fieldName = loc.find(
      (part, idx) => idx > 0 && part !== 'body' && typeof part === 'string'
    );

    if (fieldName) {
      if (!fieldErrors[fieldName]) {
        fieldErrors[fieldName] = msg;
      }
    } else {
      formMessages.push(msg);
    }
  }

  return {
    fieldErrors,
    formError: formMessages.length ? formMessages.join('. ') : undefined,
  };
}

/**
 * Apply server validation errors to a react-hook-form instance.
 * @param {import('react-hook-form').UseFormReturn} methods
 * @param {Record<string, string>} fieldErrors
 */
export function applyServerErrors(methods, fieldErrors) {
  Object.entries(fieldErrors).forEach(([field, message]) => {
    methods.setError(field, { type: 'server', message });
  });
}

/**
 * Extract a human-readable message from any API error shape.
 * @param {unknown} error - RTK Query error, axios error, or plain Error
 */
export function getApiErrorMessage(error, fallback = 'Something went wrong') {
  if (!error) return fallback;

  const data =
    error?.data ??
    error?.response?.data ??
    (typeof error === 'object' && 'detail' in error ? error : null);

  if (typeof data === 'string') return data;
  if (data?.detail && typeof data.detail === 'string') return data.detail;
  if (data?.message && typeof data.message === 'string') return data.message;
  if (error?.message && typeof error.message === 'string') return error.message;

  const { formError } = parseApiValidationErrors(data);
  return formError || fallback;
}

/**
 * Backend error code for a failed request. Platform and gate errors send `{ detail: code }`;
 * provider errors send `{ error_code: code }`.
 * @returns {string | null}
 */
export function getErrorCode(error) {
  const data = error?.data ?? error?.response?.data;
  if (!data || typeof data !== 'object') return null;
  if (typeof data.error_code === 'string') return data.error_code;
  if (typeof data.detail === 'string') return data.detail;
  return null;
}

/** HTTP status of a failed request (RTK Query or axios), or null. */
export function getErrorStatus(error) {
  return error?.status ?? error?.response?.status ?? null;
}

/** 403 `module_not_in_plan`: the brand's plan does not include the module. */
export function isModuleNotInPlan(error) {
  return getErrorStatus(error) === 403 && getErrorCode(error) === 'module_not_in_plan';
}

export const PLAN_REFUSAL_MESSAGE =
  'This module is not included in your current plan. Ask your Aetlier account manager to upgrade.';

/**
 * Swaps the bare `module_not_in_plan` code for a sentence, since screens print `detail` as sent.
 * The code stays in `error_code`, so `isModuleNotInPlan` still matches.
 */
export function withReadablePlanError(result) {
  if (!isModuleNotInPlan(result.error)) return result;
  const data = { detail: PLAN_REFUSAL_MESSAGE, error_code: 'module_not_in_plan' };
  return { ...result, error: { ...result.error, data } };
}

/** 409 `provider_not_configured`: the capability has no usable provider for this brand. */
export function isProviderNotConfigured(error) {
  return getErrorStatus(error) === 409 && getErrorCode(error) === 'provider_not_configured';
}

/** Go-live blockers returned with 409 `go_live_blocked` (array of `{ code, message, capability? }`). */
export function getGoLiveBlockers(error) {
  const data = error?.data ?? error?.response?.data;
  return Array.isArray(data?.blockers) ? data.blockers : [];
}

/**
 * Every message a failed request carries, as plain strings. Handles string details
 * (`{ detail: "code" }`), lists of strings (integration 422 errors) and FastAPI validation items.
 * @returns {string[]}
 */
export function getErrorMessages(error, fallback = 'Something went wrong') {
  const data = error?.data ?? error?.response?.data;
  const raw = data?.detail ?? data?.message;
  if (typeof raw === 'string') return [raw];
  if (Array.isArray(raw)) {
    const messages = raw
      .map((item) => (typeof item === 'string' ? item : item?.msg))
      .filter(Boolean);
    if (messages.length) return messages;
  }
  if (error?.message && typeof error.message === 'string') return [error.message];
  return [fallback];
}

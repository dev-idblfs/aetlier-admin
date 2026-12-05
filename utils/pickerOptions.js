/**
 * Pure mappers from API records to SearchableSelect options
 * ({ id, label, description, imageUrl, imageShape }), so every picker shows
 * doctors, services and people the same way.
 */
import { normalizeApiList } from "./normalizeApiList";

const formatPrice = (value) => {
  const n = Number(value);
  return Number.isFinite(n) && value !== null && value !== "" ? `₹${n.toFixed(2)}` : undefined;
};

export function doctorName(doctor) {
  const full = [doctor?.first_name, doctor?.last_name]
    .map((part) => (part === "Unknown" ? "" : part))
    .filter(Boolean)
    .join(" ")
    .trim();
  return full || doctor?.name || "Doctor";
}

export function doctorOption(doctor) {
  const specialties = Array.isArray(doctor?.specializations)
    ? doctor.specializations.filter(Boolean).join(", ")
    : "";
  return {
    id: String(doctor?.user_id || doctor?.id),
    label: `Dr. ${doctorName(doctor)}`,
    description: specialties || undefined,
    imageUrl: doctor?.avatar_url || doctor?.profile_image || undefined,
    imageShape: "circle",
  };
}

export function doctorOptions(data) {
  return normalizeApiList(data)
    .filter((doctor) => doctor?.user_id || doctor?.id)
    .map(doctorOption);
}

export function serviceOption(service) {
  return {
    // Catalog rows carry `id`; doctor-service assignments carry `service_id`.
    id: String(service?.id ?? service?.service_id),
    label: service?.name || "Service",
    description: formatPrice(service?.selling_price ?? service?.price),
    imageUrl: service?.image_url || undefined,
    imageShape: "square",
  };
}

export function serviceOptions(data) {
  return normalizeApiList(data)
    .filter((service) => service?.id ?? service?.service_id)
    .map(serviceOption);
}

export function personOption(person) {
  return {
    id: String(person?.id),
    label: person?.name || person?.display_name || person?.email || "Unnamed",
    description: [person?.email, person?.phone].filter(Boolean).join(" · ") || undefined,
    imageUrl: person?.picture || person?.photo_url || undefined,
    imageShape: "circle",
  };
}

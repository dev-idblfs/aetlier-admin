/**
 * "Book appointment" from anywhere with the patient already filled in.
 *
 * A person with an account goes by id in the URL. Someone without one (a new WhatsApp
 * contact or lead) has their name and number handed over in sessionStorage, so contact
 * details never appear in a URL.
 */

const DRAFT_KEY = 'booking_patient_draft';

export const bookingHref = (patientId) =>
    (patientId ? `/appointments/new?patient_id=${encodeURIComponent(patientId)}` : '/appointments/new?draft=1');

export function saveBookingDraft({ name, phone, email }) {
    window.sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ name, phone, email }));
}

export function readBookingDraft() {
    try {
        return JSON.parse(window.sessionStorage.getItem(DRAFT_KEY) || 'null');
    } catch {
        return null;
    }
}

/** Patient details must not outlive the booking or the signed-in session. */
export function clearBookingDraft() {
    try {
        window.sessionStorage.removeItem(DRAFT_KEY);
    } catch {
        // ignore
    }
}

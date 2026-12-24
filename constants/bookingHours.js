/** Booking hours choices: every half hour from 00:00 to 24:00 (end of day). */
export const HALF_HOURS = Array.from({ length: 49 }, (_, index) =>
  `${String(Math.floor(index / 2)).padStart(2, '0')}:${index % 2 ? '30' : '00'}`,
);

/** Opening can be any slot but 24:00; closing any slot but 00:00. */
export const OPEN_TIME_OPTIONS = HALF_HOURS.slice(0, -1).map((time) => ({ value: time, label: time }));
export const CLOSE_TIME_OPTIONS = HALF_HOURS.slice(1).map((time) => ({ value: time, label: time }));

/** Zero-padded HH:MM compares correctly as text. */
export const isValidWindow = (openTime, closeTime) => Boolean(openTime && closeTime) && openTime < closeTime;

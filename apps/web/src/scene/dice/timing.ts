// Bez Three.js: délku hodu potřebuje i mobilní ovladač.

/** Jak dlouho trvá sebrat kostky z podnosu, než vyletí. */
export const PICK_UP_SECONDS = 0.28;
/** Nejdelší let; hody, které se déle dotáčejí, se nepoužijí. */
export const FLIGHT_SECONDS = 1.75;
/** Od sebrání kostek do chvíle, kdy i nejdelší hod leží. */
export const THROW_SECONDS = PICK_UP_SECONDS + FLIGHT_SECONDS;

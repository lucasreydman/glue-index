/**
 * True once the reader has moved from the page they landed on to another. Remembered
 * table state applies from then on: the first page is server HTML and has to match.
 */
export const hydration = { done: false };

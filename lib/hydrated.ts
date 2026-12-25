/**
 * True once the reader has moved from the page they landed on to another. Entrance
 * animations and remembered table state apply from then on: the first page is server
 * HTML, and it should stand still and match.
 */
export const hydration = { done: false };

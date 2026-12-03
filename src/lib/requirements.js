export const MIN_REQUIREMENTS_WORDS = 50;
export const MAX_REQUIREMENTS_LENGTH = 5000;

export const countWords = (text) => text.trim().split(/\s+/u).filter(Boolean).length;

export const validRequirements = (text) =>
  countWords(text) >= MIN_REQUIREMENTS_WORDS &&
  text.trim().length <= MAX_REQUIREMENTS_LENGTH;

export const REQUIREMENTS_MESSAGE =
  'Describe the work in at least 50 words, within 5,000 characters.';

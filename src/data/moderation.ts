export const EMOJI_PATTERN = /\p{Extended_Pictographic}|\uFE0F|\u200D/u;

export const EXPLICIT_WORDS_PATTERN =
  /\b(fuck|fucking|fucker|fucked|fck|fuk|shit|shitty|bullshit|bitch|asshole|bastard|dick|dickhead|pussy|cunt|slut|whore|nigger|nigga|faggot|fag|motherfucker|cock|porn|porno|sexting|rape|rapist|kill\s*yourself|kys)\b/i;

export type ModerationCheckResult =
  | { ok: true; text: string }
  | { ok: false; reason: 'emoji' | 'explicit' };

export function checkMessageModeration(rawText: string): ModerationCheckResult {
  const trimmed = rawText.trim();
  if (EMOJI_PATTERN.test(trimmed)) {
    return { ok: false, reason: 'emoji' };
  }
  const normalized = trimmed.replace(/[\u200B-\u200D\uFEFF]/g, '');
  if (EXPLICIT_WORDS_PATTERN.test(normalized)) {
    return { ok: false, reason: 'explicit' };
  }
  return { ok: true, text: trimmed };
}

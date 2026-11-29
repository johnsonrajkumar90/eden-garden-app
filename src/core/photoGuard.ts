/*
 * Listing photos may not show a phone number, an email address or a website / WhatsApp link (written on the photo or as
 * a watermark): guests book and talk to hosts through TripArro. The text on the photo is read on the phone with ML Kit
 * (nothing is sent anywhere to read it). Same rules as the website and the server.
 */
import { readLines } from './reader';

export type ContactHit = { reason: string; found: string };

/** Contact details in some text, or null. (No look-behind in these patterns: Hermes-safe.) */
export function contactIn(text: string): ContactHit | null {
  let t = ' ' + String(text || '') + ' ';
  t = t.replace(/(\d)[Oo]/g, '$10').replace(/[Oo](\d)/g, '0$1').replace(/(\d)[Il|](\d)/g, '$11$2');
  const email = t.match(/[A-Z0-9._%+-]{2,}\s?@\s?[A-Z0-9-]{2,}(?:\s?\.\s?[A-Z]{2,})+/i);
  if (email) return { reason: 'an email address', found: email[0].replace(/\s/g, '') };
  const phones = [/(?:^|\D)((?:\+?\s?91[\s.-]*)?[6-9](?:[\s.-]?\d){9})(?!\d)/, /(?:^|\D)(0\d{2,4}[\s.-]?\d{6,8})(?!\d)/, /(?:^|\D)(\d(?:[\s.-]?\d){9,12})(?!\d)/];
  for (const re of phones) { const m = t.match(re); if (m) return { reason: 'a phone number', found: m[1].trim() }; }
  const link = t.replace(/(?:www\.)?triparro\.[a-z.]+/gi, ' ').match(/\b(?:wa\.me|whatsapp\.com|api\.whatsapp|t\.me|instagram\.com|facebook\.com|www\.[a-z0-9-]+\.[a-z]{2,}|[a-z0-9-]{3,}\.(?:com|in|net|org|co\.in))\b/i);
  if (link) return { reason: 'a website or WhatsApp link', found: link[0] };
  return null;
}

/** Read the photo and say what contact details it shows (null when none, or when the phone can't read text). */
export async function photoContact(uri: string): Promise<ContactHit | null> {
  const lines = await readLines(uri);
  if (!lines?.length) return null;
  return contactIn(lines.map((l) => l.text).join('\n'));
}

export const contactMessage = (h: ContactHit) =>
  `This photo shows ${h.reason} (${h.found}). Guests contact you through TripArro — use a photo without phone numbers, emails or links on it.`;

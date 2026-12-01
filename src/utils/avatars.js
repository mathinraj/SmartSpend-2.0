// Built-in profile avatars (`public/avatars/<id>.svg`), the same set and IDs as the Android app's
// `mobile/src/constants/avatars.ts`. The ID lives in settings (`avatarId`) and syncs through Drive.
// People: "Notionists" by Zoish; smiles: "Thumbs" by DiceBear. Both CC0 1.0, generated with DiceBear 9.

export const AVATAR_IDS = [
  ...Array.from({ length: 12 }, (_, i) => `person-${i + 1}`),
  ...Array.from({ length: 6 }, (_, i) => `smile-${i + 1}`),
];

const PHOTO_KEY = 'spendtraq_profile_photo';

export function avatarUrl(id) {
  return AVATAR_IDS.includes(id) ? `/avatars/${id}.svg` : null;
}

/** The picture to show for the user: their own photo, else their avatar, else null (the placeholder). */
export function profileImage(settings) {
  if (typeof window !== 'undefined' && settings.hasProfilePhoto) {
    const photo = localStorage.getItem(PHOTO_KEY);
    if (photo) return photo;
  }
  return avatarUrl(settings.avatarId);
}

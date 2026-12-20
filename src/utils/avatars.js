// Built-in profile avatars (`public/avatars/<id>.svg`), the same set and IDs as the Android app's
// `mobile/src/constants/avatars.ts`. The ID lives in settings (`avatarId`) and syncs through Drive.
// People: "Notionists" by Zoish; smiles: "Thumbs" by DiceBear; faces: "Lorelei" by Lisa Wischofsky; doodles: "Open Peeps"
// by Pablo Stanley; pixel: "Pixel Art" by DiceBear. All CC0 1.0, generated with DiceBear 9.

export const AVATAR_IDS = [
  ...Array.from({ length: 12 }, (_, i) => `person-${i + 1}`),
  ...Array.from({ length: 6 }, (_, i) => `smile-${i + 1}`),
  ...Array.from({ length: 8 }, (_, i) => `face-${i + 1}`),
  ...Array.from({ length: 6 }, (_, i) => `doodle-${i + 1}`),
  ...Array.from({ length: 6 }, (_, i) => `pixel-${i + 1}`),
];

const PHOTO_KEY = 'spendtraq_profile_photo';

export function avatarUrl(id) {
  return AVATAR_IDS.includes(id) ? `/avatars/${id}.svg` : null;
}

/** Turns a chosen image file into a square 256 px JPEG data URL (centre-cropped), small enough for localStorage. */
export async function photoToDataUrl(file, size = 256) {
  if (!file.type.startsWith('image/')) throw new Error('Please choose an image file');
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  canvas.getContext('2d').drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, size, size);
  bitmap.close();
  return canvas.toDataURL('image/jpeg', 0.85);
}

export function saveProfilePhoto(dataUrl) {
  localStorage.setItem(PHOTO_KEY, dataUrl);
}

/** The picture to show for the user: their own photo, else their avatar, else null (the placeholder). */
export function profileImage(settings) {
  if (typeof window !== 'undefined' && settings.hasProfilePhoto) {
    const photo = localStorage.getItem(PHOTO_KEY);
    if (photo) return photo;
  }
  return avatarUrl(settings.avatarId);
}

// Built-in profile avatars (`public/avatars/<id>.svg`), the same set and IDs as the Android app's
// `mobile/src/constants/avatars.ts`. The ID lives in settings (`avatarId`) and syncs through Drive.
// People: "Notionists" by Zoish; Lorelei (and Neutral) by Lisa Wischofsky; other styles by DiceBear; all CC0 1.0.
// Toon Head by Johan Melin is CC BY 4.0 and is credited where avatars are picked. Generated with DiceBear 9 and 11.

export const AVATAR_IDS = [
  'person-1',
  'person-2',
  'person-3',
  'person-4',
  'person-5',
  'person-6',
  'person-7',
  'person-8',
  'person-9',
  'person-10',
  'person-11',
  'person-12',
  'person-13',
  'person-14',
  'person-15',
  'person-16',
  'person-17',
  'person-18',
  'smile-1',
  'smile-2',
  'smile-3',
  'smile-4',
  'smile-5',
  'smile-6',
  'smile-7',
  'smile-8',
  'smile-9',
  'smile-10',
  'smile-11',
  'smile-12',
  'lorelei-1',
  'lorelei-2',
  'lorelei-3',
  'lorelei-4',
  'lorelei-5',
  'lorelei-6',
  'calm-1',
  'calm-2',
  'calm-3',
  'calm-4',
  'calm-5',
  'calm-6',
  'toon-1',
  'toon-2',
  'toon-3',
  'toon-4',
  'toon-5',
  'toon-6',
  'bear-1',
  'bear-2',
  'bear-3',
  'bear-4',
  'bear-5',
  'bear-6',
  'cat-1',
  'cat-2',
  'cat-3',
  'cat-4',
  'cat-5',
  'cat-6',
  'dog-1',
  'dog-2',
  'dog-3',
  'dog-4',
  'dog-5',
  'dog-6',
  'critter-1',
  'critter-2',
  'critter-3',
  'critter-4',
  'critter-5',
  'critter-6',
  'shape-1',
  'shape-2',
  'shape-3',
  'shape-4',
  'shape-5',
  'shape-6',
  'line-1',
  'line-2',
  'line-3',
  'line-4',
  'line-5',
  'line-6',
  'marble-1',
  'marble-2',
  'marble-3',
  'marble-4',
  'marble-5',
  'marble-6',
  'bot-1',
  'bot-2',
  'bot-3',
  'bot-4',
  'bot-5',
  'bot-6',
  'letter-a',
  'letter-b',
  'letter-c',
  'letter-d',
  'letter-e',
  'letter-f',
  'letter-g',
  'letter-h',
  'letter-i',
  'letter-j',
  'letter-k',
  'letter-l',
  'letter-m',
  'letter-n',
  'letter-o',
  'letter-p',
  'letter-q',
  'letter-r',
  'letter-s',
  'letter-t',
  'letter-u',
  'letter-v',
  'letter-w',
  'letter-x',
  'letter-y',
  'letter-z',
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

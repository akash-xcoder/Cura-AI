// Medicine photos (Supabase Storage bucket "medicine-photos"). Doctors and the care team upload a
// photo of the strip or box; the patient app shows it on the medicine card. Images are shrunk in the
// browser first (max 800 px, WebP) so they upload and load quickly. File names are random ids.
import { supabase } from './supabase';

const BUCKET = 'medicine-photos';
const MAX_SIDE = 800;

// Any image the browser can read -> a small WebP (falls back to JPEG where WebP encoding isn't supported)
async function shrink(file) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close?.();
  const toBlob = (type) => new Promise((resolve) => canvas.toBlob(resolve, type, 0.82));
  const webp = await toBlob('image/webp');
  if (webp && webp.type === 'image/webp') return { blob: webp, type: 'image/webp', ext: 'webp' };
  return { blob: await toBlob('image/jpeg'), type: 'image/jpeg', ext: 'jpg' };
}

export async function uploadMedicinePhoto(file) {
  if (!supabase) throw new Error('Photos need the clinic database (Supabase)');
  if (!file || !/^image\//.test(file.type)) throw new Error('Choose an image file');
  if (file.size > 15 * 1024 * 1024) throw new Error('That image is too large (max 15 MB)');
  const { blob, type, ext } = await shrink(file);
  const path = `${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from(BUCKET).upload(path, blob, { contentType: type, cacheControl: '31536000', upsert: false });
  if (error) throw new Error(error.message || 'Upload failed');
  return supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
}

// Best effort: a photo that's been replaced or removed is deleted from storage too
export async function deleteMedicinePhoto(url) {
  if (!supabase || !url) return;
  const marker = `/object/public/${BUCKET}/`;
  const i = url.indexOf(marker);
  if (i < 0) return;
  await supabase.storage.from(BUCKET).remove([decodeURIComponent(url.slice(i + marker.length))]).catch(() => {});
}

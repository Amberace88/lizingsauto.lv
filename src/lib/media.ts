// Supabase Storage publiskās saites → https://tavsauto.eu/media/… (Cloudflare R2 + mala).
// Tā Supabase failu katru bildi atdod tikai vienu reizi; pārējo apkalpo Cloudflare (skat. custom-worker.ts).
import { SUPABASE_URL } from './supabase/env';

const PREFIX = `${SUPABASE_URL}/storage/v1/object/public/cars/`;
export const MEDIA_ORIGIN = 'https://tavsauto.eu';

export function mediaUrl<T extends string | null | undefined>(u: T): T {
  if (typeof u !== 'string' || !u.startsWith(PREFIX)) return u;
  return `${MEDIA_ORIGIN}/media/${u.slice(PREFIX.length)}` as T;
}

/** Pārraksta auto bilžu saites uz /media (tikai publiskajai daļai, ne admin redaktoram). */
export function withMedia<C extends { car_images?: { url: string }[] | null } | null | undefined>(car: C): C {
  if (!car || !car.car_images) return car;
  return { ...car, car_images: car.car_images.map((im) => ({ ...im, url: mediaUrl(im.url) })) } as C;
}

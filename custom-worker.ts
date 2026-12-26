// Tavs Auto Cloudflare Worker ietvars ap OpenNext workeru.
// Mērķis: Supabase Storage trafiks (egress) → gandrīz 0.
//  1) /media/<ceļš> — auto bildes un balss faili. Pirmo reizi paņem no Supabase,
//     saglabā R2 (MEDIA) un tālāk vienmēr dod no R2 + Cloudflare malas kešatmiņas.
//  2) /_next/image — optimizētās bildes (izmērs/formāts) saglabā malas kešatmiņā,
//     lai katrs skatījums netiek pārrēķināts un oriģināls nav jāvelk atkārtoti.
import handler from './.open-next/worker.js';
export { DOQueueHandler, DOShardedTagCache, BucketCachePurge } from './.open-next/worker.js';

type R2Obj = { body: ReadableStream; httpMetadata?: { contentType?: string }; httpEtag: string };
type Env = {
  MEDIA?: { get(k: string): Promise<R2Obj | null>; put(k: string, v: ArrayBuffer, o?: { httpMetadata?: { contentType?: string } }): Promise<unknown> };
  [k: string]: unknown;
};
type Ctx = { waitUntil(p: Promise<unknown>): void; passThroughOnException?(): void };

const SUPABASE_PUBLIC = 'https://kxnzcwnvtvxrgxkfhbtu.supabase.co/storage/v1/object/public/cars/';
const YEAR = 'public, max-age=31536000, immutable';
const MONTH = 'public, max-age=2592000';

// Cache API ir pieejams Workers vidē
const edge = () => (globalThis as unknown as { caches: { default: Cache } }).caches.default;

async function media(req: Request, env: Env, ctx: Ctx, key: string): Promise<Response> {
  if (!key || key.includes('..')) return new Response('Not found', { status: 404 });
  const cacheKey = new Request(new URL(req.url).origin + '/media/' + key);
  const hit = await edge().match(cacheKey);
  if (hit) return hit;

  let body: ArrayBuffer | ReadableStream | null = null;
  let type = 'application/octet-stream';
  const obj = env.MEDIA ? await env.MEDIA.get(key) : null;
  if (obj) {
    body = obj.body;
    type = obj.httpMetadata?.contentType || type;
  } else {
    const up = await fetch(SUPABASE_PUBLIC + key.split('/').map(encodeURIComponent).join('/'));
    if (!up.ok) return new Response('Not found', { status: up.status === 400 ? 404 : up.status, headers: { 'Cache-Control': 'public, max-age=60' } });
    type = up.headers.get('content-type') || type;
    const buf = await up.arrayBuffer();
    body = buf;
    if (env.MEDIA) ctx.waitUntil(env.MEDIA.put(key, buf, { httpMetadata: { contentType: type } }));
  }
  const res = new Response(body, { headers: { 'Content-Type': type, 'Cache-Control': YEAR, 'Access-Control-Allow-Origin': '*', 'X-Content-Type-Options': 'nosniff' } });
  ctx.waitUntil(edge().put(cacheKey, res.clone()));
  return res;
}

async function image(req: Request, env: Env, ctx: Ctx): Promise<Response> {
  const url = new URL(req.url);
  const accept = req.headers.get('accept') || '';
  const fmt = accept.includes('image/avif') ? 'avif' : accept.includes('image/webp') ? 'webp' : 'orig';
  const cacheKey = new Request(`${url.origin}/_next/image?${url.searchParams.toString()}&__f=${fmt}`);
  const hit = await edge().match(cacheKey);
  if (hit) return hit;
  const res = await handler.fetch(req, env, ctx);
  if (res.status !== 200) return res;
  const out = new Response(res.body, res);
  out.headers.set('Cache-Control', MONTH);
  out.headers.set('Vary', 'Accept');
  ctx.waitUntil(edge().put(cacheKey, out.clone()));
  return out;
}

export default {
  async fetch(req: Request, env: Env, ctx: Ctx): Promise<Response> {
    const url = new URL(req.url);
    if (req.method === 'GET' || req.method === 'HEAD') {
      if (url.pathname.startsWith('/media/')) {
        try {
          return await media(req, env, ctx, decodeURIComponent(url.pathname.slice(7)));
        } catch {
          return Response.redirect(SUPABASE_PUBLIC + url.pathname.slice(7), 302);
        }
      }
      if (url.pathname === '/_next/image' || url.pathname === '/_next/image/') {
        try {
          return await image(req, env, ctx);
        } catch {
          /* krītam atpakaļ uz parasto apstrādi */
        }
      }
    }
    return handler.fetch(req, env, ctx);
  },
};

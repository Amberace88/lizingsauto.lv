# Tavs Auto → Cloudflare Workers

Branch `cloudflare` runs the same Next.js app on Cloudflare Workers via `@opennextjs/cloudflare`.
`main` still builds on Netlify unchanged until the domain is switched.

## What changed
- `next` 15.5.26 → 15.5.27 (patch; required by `@opennextjs/cloudflare`).
- Added `@opennextjs/cloudflare`, `wrangler` (dev deps) and scripts `cf:build`, `cf:preview`, `cf:deploy`.
- `wrangler.jsonc`, `open-next.config.ts`:
  - ISR cache in R2 bucket `tavsauto-cache` (+ regional cache, cache interception),
  - on-demand revalidation (`revalidatePath` from admin) via D1 `tavsauto-tags`,
  - background revalidation through the `WORKER_SELF_REFERENCE` service binding,
  - Cloudflare Images binding `IMAGES` (next/image optimisation + image conversion).
- `sharp` is not available on Workers. `src/lib/image-convert.ts` uses the Cloudflare Images binding on Workers
  and falls back to `sharp` on Node (Netlify / local). Used by `/api/admin/portals/mobile-de` (webp → jpeg)
  and `/api/admin/migrate-images` (one-time migration, already done).
- `netlify.toml` build vars moved to `vars` in `wrangler.jsonc` (NEXT_PUBLIC_SITE_URL, MAIL_FROM).

Verified locally: `opennextjs-cloudflare build` OK, bundle 10.2 MB / **2.05 MB gzip** (fits the free 3 MB limit),
`wrangler dev` → `/`, `/katalogs`, `/auto/*`, `/navigacija`, `/fotoradari`, `/robots.txt`, `/sitemap.xml`,
`/_next/image`, `/admin` (→ login) all respond. Plain `next build` still passes.

## Dec 2026 izmaiņas
- Next.js 15.5 → **16.5** (Next 15 vairs netiek atbalstīts; OpenNext atsakās to būvēt). `middleware.ts` paliek (edge, atbalstīts).
- Worker būvē ar webpack (`config.buildCommand` failā `open-next.config.ts`) — 1,99 MB gzip.
- D1 `tavsauto-tags` un R2 `tavsauto-cache` **nav jāveido ar roku**: pirmais `wrangler deploy` tos izveido pats.
- ESLint flat config; jaunie React Compiler noteikumi pagaidām ir brīdinājumi.

## Iestatīšana Cloudflare (vienreiz)
1. Workers & Pages → Create application → Import a repository → GitHub `Amberace88/lizingsauto.lv`.
   - Project name: `tavsauto` (jāsakrīt ar `name` failā `wrangler.jsonc`)
   - Production branch: `main`
   - Build command: `npm run cf:build`
   - Deploy command: `npx wrangler deploy`
   - Build variables (publiskas, nonāk pārlūkā; vērtības no Netlify → Environment variables):
     `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `NODE_VERSION=22`
2. Pēc pirmā deploy: Worker `tavsauto` → Settings → Variables and Secrets → Add → Type **Secret**:
   `RESEND_API_KEY`, `LEAD_NOTIFY_TO`, `FEED_KEY`, `MOBILE_DE_USER`, `MOBILE_DE_PASSWORD` (vērtības no Netlify).
   Tur pašā arī `NEXT_PUBLIC_SUPABASE_URL` un `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` kā Text (serverim).
3. Pārbaude: `https://tavsauto.eddieweb.workers.dev`.
4. Domēns: Cloudflare → Add a domain → `tavsauto.eu` → Free → DNS ieraksti tiek importēti (pārbaudīt MX un Resend
   ierakstus: `resend._domainkey`, `send`, SPF TXT) → Cloudflare iedod 2 nameserverus → īpašnieks GoDaddy:
   My Products → tavsauto.eu → DNS → Nameservers → Change → "I'll use my own nameservers" → ieraksta abus.
5. Kad zona Active: Worker `tavsauto` → Settings → Domains & Routes → Add → Custom domain → `tavsauto.eu`, tad `www.tavsauto.eu`.
6. Netlify: Site configuration → Build & deploy → Stop builds (un pēc pāris dienām dzēst vietni).

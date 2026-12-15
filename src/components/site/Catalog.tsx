'use client';
import { useMemo, useState, useEffect } from 'react';
import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import { SlidersHorizontal, X, Search, Car as CarIcon, Mountain, Bus, Users, Zap, Leaf, Truck, Receipt, Compass, Package, LayoutGrid, type LucideIcon } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import type { Car, LeasingSettings } from '@/lib/types';
import { BODY_LABEL, FUEL_LABEL, GEAR_LABEL, carName } from '@/lib/format';
import { monthlyPayment } from '@/lib/leasing';
import { CarCard } from './CarCard';
import { SearchAlert } from './SearchAlert';
import { track } from '@/lib/track';
import { CAR_CATEGORIES, categoryById } from '@/lib/categories';

const CAT_ICON: Record<string, LucideIcon> = { vieglie: CarIcon, apvidus: Mountain, '4x4': Compass, busi: Bus, gimenei: Users, elektro: Zap, hibridi: Leaf, universali: Package, pikapi: Truck, 'ar-pvn': Receipt };

type F = Record<string, string>;
const SORTS: Record<string, string> = {
  new: 'Ieteicamie',
  recent: 'Jaunākie sludinājumi',
  price_asc: 'Lētākie',
  price_desc: 'Dārgākie',
  year_desc: 'Jaunākie pēc gada',
  km_asc: 'Mazākais nobraukums',
};

export function Catalog({ cars, leasing }: { cars: Car[]; leasing: LeasingSettings }) {
  const sp = useSearchParams();
  const router = useRouter();
  const path = usePathname();
  const [f, setF] = useState<F>(() => Object.fromEntries(sp.entries()));
  const [drawer, setDrawer] = useState(false);

  useEffect(() => {
    const qs = new URLSearchParams(Object.entries(f).filter(([, v]) => v !== '' && v != null)).toString();
    router.replace(qs ? `${path}?${qs}` : path, { scroll: false });
  }, [f, path, router]);

  const set = (k: string, v: string) => {
    if (v) track('catalog_filter', { filter: k }, k);
    setF((p) => ({ ...p, [k]: v }));
  };
  const clear = () => setF({});

  const makes = useMemo(() => [...new Set(cars.map((c) => c.make))].sort(), [cars]);
  const models = useMemo(() => [...new Set(cars.filter((c) => !f.make || c.make === f.make).map((c) => c.model))].sort(), [cars, f.make]);
  const years = useMemo(() => [...new Set(cars.map((c) => c.year).filter(Boolean) as number[])].sort((a, b) => b - a), [cars]);
  const down = +(f.down || leasing.downPct);

  const list = useMemo(() => {
    const q = (f.q || '').toLowerCase().trim();
    const cat = categoryById(f.cat);
    const out = cars.filter((c) => {
      if (f.status !== 'all' && c.status === 'sold') return false;
      if (cat && !cat.match(c)) return false;
      if (f.make && c.make !== f.make) return false;
      if (f.model && c.model !== f.model) return false;
      if (f.fuel && !(f.fuel === 'hybrid' ? c.fuel === 'hybrid' || c.fuel === 'plugin_hybrid' : c.fuel === f.fuel)) return false;
      if (f.body && c.body_type !== f.body) return false;
      if (f.gear && c.transmission !== f.gear) return false;
      if (f.drive && c.drive !== f.drive) return false;
      if (f.minPrice && c.price < +f.minPrice) return false;
      if (f.maxPrice && c.price > +f.maxPrice) return false;
      if (f.minYear && (c.year ?? 0) < +f.minYear) return false;
      if (f.maxYear && (c.year ?? 9999) > +f.maxYear) return false;
      if (f.maxKm && (c.mileage ?? 0) > +f.maxKm) return false;
      if (f.maxMonthly && monthlyPayment({ price: c.price, downPct: down, rate: leasing.rate, term: leasing.term, residualPct: leasing.residualPct }) > +f.maxMonthly) return false;
      if (q && !`${carName(c)} ${c.title} ${c.equipment.join(' ')}`.toLowerCase().includes(q)) return false;
      return true;
    });
    const s = f.sort || 'new';
    const rank: Record<string, number> = { published: 0, reserved: 1, sold: 2 };
    return out.sort((a, b) => {
      const r = rank[a.status] - rank[b.status];
      if (r) return r;
      if (s === 'price_asc') return a.price - b.price;
      if (s === 'price_desc') return b.price - a.price;
      if (s === 'year_desc') return (b.year ?? 0) - (a.year ?? 0);
      if (s === 'km_asc') return (a.mileage ?? 0) - (b.mileage ?? 0);
      if (s === 'recent') return +new Date(b.published_at || b.created_at) - +new Date(a.published_at || a.created_at);
      return a.sort - b.sort;
    });
  }, [cars, f, down, leasing]);

  const cats = useMemo(() => {
    const pool = cars.filter((c) => f.status === 'all' || c.status !== 'sold');
    return CAR_CATEGORIES.map((k) => ({ ...k, n: pool.filter(k.match).length })).filter((k) => k.n > 0);
  }, [cars, f.status]);
  const poolCount = useMemo(() => cars.filter((c) => f.status === 'all' || c.status !== 'sold').length, [cars, f.status]);

  const catBar = cats.length > 1 && (
    <div className="-mx-4 mb-6 sm:mx-0">
      <div className="no-scrollbar flex gap-2 overflow-x-auto px-4 pb-1 sm:flex-wrap sm:px-0" role="tablist" aria-label="Kategorijas">
        {[{ id: '', short: 'Visi auto', label: 'Visi auto', n: poolCount }, ...cats].map((k) => {
          const on = (f.cat || '') === k.id;
          const Icon = k.id ? CAT_ICON[k.id] || CarIcon : LayoutGrid;
          return (
            <button
              key={k.id || 'all'}
              role="tab"
              aria-selected={on}
              title={k.label}
              onClick={() => set('cat', on ? '' : k.id)}
              className={`group relative flex shrink-0 items-center gap-2 rounded-full border px-4 py-2.5 text-sm font-semibold transition-colors ${on ? 'border-transparent text-white' : 'border-line bg-card text-ink-2 hover:border-signal/40 hover:text-ink'}`}
            >
              {on && <motion.span layoutId="cat-pill" className="absolute inset-0 rounded-full bg-signal shadow-[0_6px_20px_-6px_rgba(217,29,43,.6)]" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
              <Icon className={`relative h-4 w-4 ${on ? 'text-white' : 'text-signal'}`} />
              <span className="relative whitespace-nowrap">{k.short}</span>
              <span className={`num relative rounded-full px-1.5 text-xs ${on ? 'bg-white/20 text-white' : 'bg-paper text-mute'}`}>{k.n}</span>
            </button>
          );
        })}
      </div>
    </div>
  );

  const active = Object.entries(f).filter(([k, v]) => v && !['sort', 'down'].includes(k)).length;

  const panel = (
    <div className="space-y-4">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-mute" />
        <input className="field !pl-9" placeholder="Meklēt: X5, Passat, kamera…" value={f.q || ''} onChange={(e) => set('q', e.target.value)} aria-label="Meklēt" />
      </div>
      <Sel label="Marka" value={f.make} onChange={(v) => setF((p) => ({ ...p, make: v, model: '' }))} options={makes.map((m) => [m, m])} />
      <Sel label="Modelis" value={f.model} onChange={(v) => set('model', v)} options={models.map((m) => [m, m])} disabled={!f.make} />
      <Sel label="Degviela" value={f.fuel} onChange={(v) => set('fuel', v)} options={[['petrol', FUEL_LABEL.petrol], ['diesel', FUEL_LABEL.diesel], ['electric', FUEL_LABEL.electric], ['hybrid', 'Hibrīds / plug-in']]} />
      <Sel label="Virsbūve" value={f.body} onChange={(v) => set('body', v)} options={Object.entries(BODY_LABEL)} />
      <div className="grid grid-cols-2 gap-3">
        <Sel label="Ātrumkārba" value={f.gear} onChange={(v) => set('gear', v)} options={Object.entries(GEAR_LABEL)} />
        <Sel label="Piedziņa" value={f.drive} onChange={(v) => set('drive', v)} options={[['awd', '4x4'], ['fwd', 'Priekšējā'], ['rwd', 'Aizmugurējā']]} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Num label="Cena no €" value={f.minPrice} onChange={(v) => set('minPrice', v)} />
        <Num label="Cena līdz €" value={f.maxPrice} onChange={(v) => set('maxPrice', v)} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Sel label="Gads no" value={f.minYear} onChange={(v) => set('minYear', v)} options={years.map((y) => [String(y), String(y)])} />
        <Sel label="Gads līdz" value={f.maxYear} onChange={(v) => set('maxYear', v)} options={years.map((y) => [String(y), String(y)])} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Num label="Nobraukums līdz km" value={f.maxKm} onChange={(v) => set('maxKm', v)} />
        <Num label="Līdz €/mēn." value={f.maxMonthly} onChange={(v) => set('maxMonthly', v)} />
      </div>
      <label className="flex items-center gap-2 text-sm font-medium text-ink-2">
        <input type="checkbox" checked={f.status === 'all'} onChange={(e) => set('status', e.target.checked ? 'all' : '')} className="h-4 w-4 accent-[#d91d2b]" />
        Rādīt arī pārdotos auto
      </label>
      {active > 0 && (
        <button onClick={clear} className="btn btn-ghost w-full">
          Notīrīt filtrus ({active})
        </button>
      )}
    </div>
  );

  return (
    <div className="grid gap-8 lg:grid-cols-[280px_1fr]">
      <aside className="hidden lg:block">
        <div className="filter-scroll sticky top-24 max-h-[calc(100dvh-7.5rem)] overflow-y-auto overscroll-contain rounded-2xl border border-line bg-card p-5">{panel}</div>
      </aside>
      <div className="min-w-0">
        {catBar}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <p className="text-ink-2" aria-live="polite">
            Atrasti <span className="num font-bold text-ink">{list.length}</span> auto
          </p>
          <div className="flex items-center gap-2">
            <button onClick={() => setDrawer(true)} className="btn btn-ghost !py-2 lg:hidden">
              <SlidersHorizontal className="h-4 w-4" /> Filtri {active > 0 && <span className="num rounded-full bg-signal px-1.5 text-xs">{active}</span>}
            </button>
            <select className="field !w-auto !py-2" value={f.sort || 'new'} onChange={(e) => set('sort', e.target.value)} aria-label="Kārtot">
              {Object.entries(SORTS).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>
          </div>
        </div>
        {list.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-line bg-card p-10 text-center">
            <p className="font-semibold text-ink">Pēc šiem kritērijiem auto nav.</p>
            <p className="mt-1 text-sm text-ink-2">Noņem kādu filtru vai pasūti auto — atradīsim to Eiropā.</p>
            <div className="mt-5 flex justify-center gap-3">
              <button onClick={clear} className="btn btn-ghost">Notīrīt filtrus</button>
              <a href="/pasutit-auto" className="btn btn-primary">Pasūtīt auto</a>
            </div>
          </div>
        ) : (
          <motion.div layout className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            <AnimatePresence initial={false}>
              {list.map((c, i) => (
                <motion.div key={c.id} layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
                  <CarCard car={c} leasing={{ ...leasing, downPct: down }} priority={i < 3} />
                </motion.div>
              ))}
            </AnimatePresence>
          </motion.div>
        )}
        <div className="mt-10">
          <SearchAlert criteria={{ make: f.make, model: f.model, fuel: f.fuel, body: f.body, gear: f.gear, drive: f.drive, minPrice: f.minPrice ? +f.minPrice : undefined, maxPrice: f.maxPrice ? +f.maxPrice : undefined, minYear: f.minYear ? +f.minYear : undefined, maxKm: f.maxKm ? +f.maxKm : undefined }} />
        </div>
      </div>

      <AnimatePresence>
        {drawer && (
          <motion.div className="fixed inset-0 z-50 lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="absolute inset-0 bg-night/50" onClick={() => setDrawer(false)} />
            <motion.div
              className="absolute inset-x-0 bottom-0 max-h-[88dvh] overflow-y-auto rounded-t-3xl bg-paper p-5"
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 260 }}
              role="dialog"
              aria-label="Filtri"
            >
              <div className="mb-4 flex items-center justify-between">
                <p className="display-md text-xl">Filtri</p>
                <button onClick={() => setDrawer(false)} aria-label="Aizvērt"><X className="h-6 w-6" /></button>
              </div>
              {panel}
              <button onClick={() => setDrawer(false)} className="btn btn-primary mt-4 w-full">
                Rādīt {list.length} auto
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Sel({ label, value, onChange, options, disabled }: { label: string; value?: string; onChange: (v: string) => void; options: [string, string][]; disabled?: boolean }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      <select className="field" value={value || ''} onChange={(e) => onChange(e.target.value)} disabled={disabled}>
        <option value="">Visi</option>
        {options.map(([k, v]) => (
          <option key={k} value={k}>{v}</option>
        ))}
      </select>
    </label>
  );
}
function Num({ label, value, onChange }: { label: string; value?: string; onChange: (v: string) => void }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      <input className="field num" inputMode="numeric" value={value || ''} onChange={(e) => onChange(e.target.value.replace(/\D/g, ''))} />
    </label>
  );
}

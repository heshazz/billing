import { useEffect, useMemo, useRef, useState } from "react";
import {
  Calculator,
  Check,
  ChevronDown,
  Pencil,
  ReceiptText,
  Search,
  ShoppingBasket,
  ShoppingCart,
  Trash2,
  TriangleAlert,
  X,
} from "lucide-react";

/* ---------------------------------- data --------------------------------- */

const CATALOG: { group: string; items: string[] }[] = [
  { group: "Rice & Grains", items: ["Samba Rice", "Nadu Rice", "Basmati Rice", "Red Rice", "White Raw Rice", "Wheat Flour", "Rice Flour", "Kurakkan Flour", "Atta Flour", "Oats", "Noodles", "Pasta", "Instant Noodles"] },
  { group: "Pulses", items: ["Mysore Dhal", "Chickpeas / Kadala", "Cowpea", "Green Gram / Mung", "Black Gram / Ulundu", "Soya Meat"] },
  { group: "Sugar & Sweet", items: ["White Sugar", "Brown Sugar", "Jaggery", "Treacle", "Honey"] },
  { group: "Tea, Coffee & Milk", items: ["Tea Leaves", "Tea Bags", "Coffee", "Milk Powder", "Fresh Milk", "Condensed Milk", "Malt Drink / Milo"] },
  { group: "Spices", items: ["Chilli Powder", "Chilli Pieces", "Turmeric Powder", "Curry Powder", "Roasted Curry Powder", "Pepper Powder", "Salt", "Mustard Seeds", "Cumin", "Fennel", "Cardamom", "Cinnamon", "Cloves", "Goraka", "Tamarind", "Maldive Fish", "Vinegar"] },
  { group: "Oil & Coconut", items: ["Coconut Oil", "Vegetable Oil", "Coconut / Pol", "Coconut Milk Powder", "Desiccated Coconut"] },
  { group: "Vegetables", items: ["Potato", "Big Onion", "Red Onion", "Garlic", "Ginger", "Tomato", "Carrot", "Beans", "Cabbage", "Leeks", "Brinjal", "Pumpkin", "Lady's Finger", "Green Chilli", "Lime", "Curry Leaves", "Rampe"] },
  { group: "Fruits", items: ["Banana", "Papaya", "Mango", "Pineapple", "Apple", "Orange", "Grapes"] },
  { group: "Bakery & Snacks", items: ["Bread", "Bun", "Biscuit", "Cake", "Crackers"] },
  { group: "Meat, Fish & Eggs", items: ["Chicken", "Beef", "Pork", "Fish", "Sprats / Halmasso", "Dried Fish", "Eggs", "Sausages", "Meatballs", "Canned Fish / Tin Fish"] },
  { group: "Household", items: ["Soap", "Shampoo", "Toothpaste", "Washing Powder", "Dishwash Liquid", "Toilet Paper", "Tissue"] },
];

type Unit = "g" | "kg" | "ml" | "L" | "pc";
const UNITS: Unit[] = ["g", "kg", "ml", "L", "pc"];

type CartValue = {
  name: string;
  shelfPrice: number;
  baseQty: number;
  baseUnit: Unit;
  takenQty: number;
  takenUnit: Unit;
};
type CartRecord = { id: string; value: CartValue };

/* --------------------------------- helpers -------------------------------- */

const unitType = (u: Unit) => (u === "g" || u === "kg" ? "weight" : u === "ml" || u === "L" ? "volume" : "pieces");
const toBase = (qty: number, u: Unit) => (u === "kg" || u === "L" ? qty * 1000 : qty);
const baseUnitOf = (u: Unit): Unit => (unitType(u) === "weight" ? "g" : unitType(u) === "volume" ? "ml" : "pc");

const money = (n: number) =>
  n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const trimNum = (n: number) => {
  const r = Math.round(n * 1000) / 1000;
  return Number.isInteger(r) ? String(r) : String(r).replace(/0+$/, "").replace(/\.$/, "");
};

function friendlyQty(qty: number, unit: Unit): string {
  const base = toBase(qty, unit);
  const t = unitType(unit);
  if (t === "weight") return base >= 1000 ? `${trimNum(base / 1000)}kg` : `${trimNum(base)}g`;
  if (t === "volume") return base >= 1000 ? `${trimNum(base / 1000)}L` : `${trimNum(base)}ml`;
  return `${trimNum(base)} pc`;
}

const lineAmount = (v: CartValue) =>
  (v.shelfPrice / toBase(v.baseQty, v.baseUnit)) * toBase(v.takenQty, v.takenUnit);

async function api(action: string, args: Record<string, unknown>) {
  const res = await fetch("actions", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ action, args }),
  });
  const json = (await res.json().catch(() => null)) as { data?: unknown; error?: string } | null;
  if (!res.ok || !json || json.error) {
    throw new Error(json?.error || "Could not reach the saved bill. Please try again.");
  }
  return json.data;
}

const COLLECTION = "cart_items";

/* ------------------------------- components ------------------------------- */

function BiLabel({ en, si, htmlFor }: { en: string; si: string; htmlFor?: string }) {
  return (
    <label htmlFor={htmlFor} className="block">
      <span className="block text-[15px] font-bold leading-tight text-[var(--ink)]">{en}</span>
      <span className="block text-[12px] leading-tight text-[var(--muted)]">{si}</span>
    </label>
  );
}

function Chips({
  options,
  active,
  onPick,
}: {
  options: { label: string; qty: number; unit: Unit }[];
  active: (o: { qty: number; unit: Unit }) => boolean;
  onPick: (o: { qty: number; unit: Unit }) => void;
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((o) => {
        const on = active(o);
        return (
          <button
            key={o.label}
            type="button"
            aria-pressed={on}
            onClick={() => onPick(o)}
            className={`min-h-[36px] rounded-full px-3 text-[13px] font-bold transition active:scale-95 ${
              on
                ? "bg-[var(--green-900)] text-[var(--lime)] shadow-md shadow-emerald-900/20"
                : "bg-[var(--lime-soft)] text-[var(--green-800)] hover:bg-[#e2f3ba]"
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

function UnitPills({ value, onChange, label }: { value: Unit; onChange: (u: Unit) => void; label: string }) {
  return (
    <div role="group" aria-label={label} className="flex shrink-0 overflow-hidden rounded-xl border border-[var(--line)] bg-[var(--cream-2)] p-0.5">
      {UNITS.map((u) => (
        <button
          key={u}
          type="button"
          aria-pressed={value === u}
          onClick={() => onChange(u)}
          className={`min-h-[40px] min-w-[38px] rounded-[10px] px-1.5 text-[13px] font-bold transition ${
            value === u ? "bg-[var(--green-900)] text-white shadow" : "text-[var(--muted)] hover:text-[var(--ink)]"
          }`}
        >
          {u}
        </button>
      ))}
    </div>
  );
}

const inputCls =
  "w-full min-h-[52px] rounded-2xl border border-[var(--line)] bg-[var(--cream-2)] px-4 text-[17px] font-semibold text-[var(--ink)] placeholder:font-normal placeholder:text-[#a8b3aa] focus:border-[var(--green-700)] focus:outline-none focus:ring-4 focus:ring-[rgba(183,227,61,.35)]";

/* ----------------------------------- app ---------------------------------- */

export default function App() {
  // form state — default example: Samba Rice, 1kg = Rs. 987, taking 250g
  const [itemName, setItemName] = useState("Samba Rice");
  const [isCustom, setIsCustom] = useState(false);
  const [query, setQuery] = useState("");
  const [pickerOpen, setPickerOpen] = useState(false);
  const [price, setPrice] = useState("987");
  const [baseQty, setBaseQty] = useState("1");
  const [baseUnit, setBaseUnit] = useState<Unit>("kg");
  const [takenQty, setTakenQty] = useState("250");
  const [takenUnit, setTakenUnit] = useState<Unit>("g");
  const [editingId, setEditingId] = useState<string | null>(null);

  const [items, setItems] = useState<CartRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const toastTimer = useRef<number | undefined>(undefined);
  const pendingKey = useRef<{ sig: string; key: string } | null>(null);
  const formRef = useRef<HTMLDivElement>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 3200);
  };

  const load = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const data = (await api("records.list", { collection: COLLECTION })) as {
        records: { id: string; value: CartValue }[];
      };
      setItems((data.records ?? []).map((r) => ({ id: r.id, value: r.value })));
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : "Could not load your saved bill.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* calculations */
  const priceN = parseFloat(price);
  const baseN = parseFloat(baseQty);
  const takenN = parseFloat(takenQty);
  const mismatch = unitType(baseUnit) !== unitType(takenUnit);
  const nameOk = itemName.trim().length > 0;
  const priceOk = Number.isFinite(priceN) && priceN > 0;
  const baseOk = Number.isFinite(baseN) && baseN > 0;
  const takenOk = Number.isFinite(takenN) && takenN > 0;
  const calcOk = priceOk && baseOk && takenOk && !mismatch;
  const amount = calcOk ? (priceN / toBase(baseN, baseUnit)) * toBase(takenN, takenUnit) : 0;
  const perHundred = calcOk && unitType(baseUnit) !== "pieces" ? (priceN / toBase(baseN, baseUnit)) * 100 : null;
  const canAdd = calcOk && nameOk && !busy;

  const total = useMemo(() => items.reduce((s, i) => s + lineAmount(i.value), 0), [items]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return CATALOG;
    return CATALOG.map((g) => ({ ...g, items: g.items.filter((i) => i.toLowerCase().includes(q)) })).filter(
      (g) => g.items.length > 0,
    );
  }, [query]);

  /* actions */
  const resetForNext = () => {
    setPrice("");
    setBaseQty("1");
    setBaseUnit("kg");
    setTakenQty("");
    setTakenUnit("g");
    setEditingId(null);
  };

  const addToCart = async () => {
    if (!canAdd) return;
    const value: CartValue = {
      name: itemName.trim(),
      shelfPrice: priceN,
      baseQty: baseN,
      baseUnit,
      takenQty: takenN,
      takenUnit,
    };
    setBusy(true);
    try {
      if (editingId) {
        const saved = (await api("records.replace", {
          collection: COLLECTION,
          id: editingId,
          value,
        })) as { id: string; value: CartValue };
        setItems((prev) => prev.map((i) => (i.id === saved.id ? { id: saved.id, value: saved.value } : i)));
        showToast(`${value.name} updated · වෙනස් කළා`);
      } else {
        // merge with same item at the same unit price
        const unitPrice = value.shelfPrice / toBase(value.baseQty, value.baseUnit);
        const existing = items.find(
          (i) =>
            i.value.name.toLowerCase() === value.name.toLowerCase() &&
            unitType(i.value.baseUnit) === unitType(value.baseUnit) &&
            Math.abs(i.value.shelfPrice / toBase(i.value.baseQty, i.value.baseUnit) - unitPrice) < 0.0001,
        );
        if (existing) {
          const merged: CartValue = {
            ...existing.value,
            takenQty: toBase(existing.value.takenQty, existing.value.takenUnit) + toBase(value.takenQty, value.takenUnit),
            takenUnit: baseUnitOf(value.takenUnit),
          };
          const saved = (await api("records.replace", {
            collection: COLLECTION,
            id: existing.id,
            value: merged,
          })) as { id: string; value: CartValue };
          setItems((prev) => prev.map((i) => (i.id === saved.id ? { id: saved.id, value: saved.value } : i)));
          showToast(`${value.name} added — quantities merged · එකතු කළා`);
        } else {
          const sig = JSON.stringify(value);
          if (!pendingKey.current || pendingKey.current.sig !== sig) {
            pendingKey.current = {
              sig,
              key: `cart-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
            };
          }
          const saved = (await api("records.create", {
            collection: COLLECTION,
            value,
            idempotency_key: pendingKey.current.key,
          })) as { id: string; value: CartValue };
          pendingKey.current = null;
          setItems((prev) => [...prev, { id: saved.id, value: saved.value }]);
          showToast(`${value.name} added to cart · Cart එකට දැම්මා`);
        }
      }
      resetForNext();
    } catch (e) {
      showToast(e instanceof Error ? e.message : "Could not save. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const editItem = (rec: CartRecord) => {
    const v = rec.value;
    const known = CATALOG.some((g) => g.items.includes(v.name));
    setIsCustom(!known);
    setItemName(v.name);
    setPrice(String(v.shelfPrice));
    setBaseQty(String(v.baseQty));
    setBaseUnit(v.baseUnit);
    // show taken quantity in the friendliest unit for editing
    const base = toBase(v.takenQty, v.takenUnit);
    if ((v.takenUnit === "g" || v.takenUnit === "ml") && base >= 1000) {
      setTakenQty(trimNum(base / 1000));
      setTakenUnit(v.takenUnit === "g" ? "kg" : "L");
    } else {
      setTakenQty(String(v.takenQty));
      setTakenUnit(v.takenUnit);
    }
    setEditingId(rec.id);
    setPickerOpen(false);
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const cancelEdit = () => {
    setEditingId(null);
    resetForNext();
  };

  const deleteItem = async (rec: CartRecord) => {
    setBusy(true);
    try {
      await api("records.delete", { collection: COLLECTION, id: rec.id });
      setItems((prev) => prev.filter((i) => i.id !== rec.id));
      if (editingId === rec.id) setEditingId(null);
      showToast(`${rec.value.name} removed · අයින් කළා`);
    } catch (e) {
      showToast(e instanceof Error ? e.message : "Could not remove. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const clearBill = async () => {
    setBusy(true);
    let error: string | null = null;
    const removed: string[] = [];
    for (const rec of items) {
      try {
        await api("records.delete", { collection: COLLECTION, id: rec.id });
        removed.push(rec.id);
      } catch (e) {
        error = e instanceof Error ? e.message : "Could not clear the bill.";
        break;
      }
    }
    setItems((prev) => prev.filter((i) => !removed.includes(i.id)));
    setConfirmClear(false);
    setBusy(false);
    showToast(error ?? "Bill cleared · බිල හිස් කළා");
  };

  const shelfChips: { label: string; qty: number; unit: Unit }[] = [
    { label: "1kg", qty: 1, unit: "kg" },
    { label: "500g", qty: 500, unit: "g" },
    { label: "250g", qty: 250, unit: "g" },
    { label: "100g", qty: 100, unit: "g" },
    { label: "1L", qty: 1, unit: "L" },
    { label: "500ml", qty: 500, unit: "ml" },
    { label: "1 pc", qty: 1, unit: "pc" },
  ];

  const takenChips: { label: string; qty: number; unit: Unit }[] =
    unitType(baseUnit) === "volume"
      ? [
          { label: "100ml", qty: 100, unit: "ml" },
          { label: "250ml", qty: 250, unit: "ml" },
          { label: "500ml", qty: 500, unit: "ml" },
          { label: "750ml", qty: 750, unit: "ml" },
          { label: "1L", qty: 1, unit: "L" },
          { label: "2L", qty: 2, unit: "L" },
        ]
      : unitType(baseUnit) === "pieces"
        ? [1, 2, 3, 4, 5, 10].map((n) => ({ label: `${n} pc`, qty: n, unit: "pc" as Unit }))
        : [
            { label: "100g", qty: 100, unit: "g" },
            { label: "250g", qty: 250, unit: "g" },
            { label: "500g", qty: 500, unit: "g" },
            { label: "750g", qty: 750, unit: "g" },
            { label: "1kg", qty: 1, unit: "kg" },
            { label: "2kg", qty: 2, unit: "kg" },
            { label: "5kg", qty: 5, unit: "kg" },
          ];

  return (
    <div
      data-safe-area-inset-root
      className="min-h-[100dvh] overflow-x-clip bg-[var(--cream)]"
      style={{ boxSizing: "border-box", paddingTop: "var(--safe-area-inset-top)" }}
    >
      <div className="mx-auto w-full max-w-[480px]">
        {/* ------------------------------ header ------------------------------ */}
        <header
          data-safe-area-sticky-top
          className="sticky z-40 overflow-hidden rounded-b-[28px] bg-[var(--green-900)] px-5 pb-5 pt-4 text-white shadow-lg shadow-emerald-950/20"
          style={{ top: "var(--safe-area-inset-top)" }}
        >
          <div aria-hidden className="pointer-events-none absolute -right-10 -top-14 h-40 w-40 rounded-full bg-[var(--lime)] opacity-20" />
          <div aria-hidden className="pointer-events-none absolute -right-2 top-10 h-16 w-16 rounded-full border-[10px] border-[var(--lime)] opacity-25" />
          <div className="relative flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--lime)]">Grocery Bill</p>
              <h1 className="mt-1 text-[26px] font-extrabold leading-none tracking-tight">
                My Shopping Bill
              </h1>
              <p className="mt-1.5 text-[13px] text-emerald-100/85">මගේ බඩු බිල — check the price before you buy</p>
            </div>
            <div className="shrink-0 rounded-2xl bg-white/10 px-3 py-2 text-center backdrop-blur">
              <ShoppingCart className="mx-auto h-5 w-5 text-[var(--lime)]" aria-hidden />
              <p className="tnum mt-0.5 text-[15px] font-extrabold leading-none">{items.length}</p>
              <p className="text-[10px] font-semibold uppercase tracking-wide text-emerald-100/80">items</p>
            </div>
          </div>
        </header>

        <main className="space-y-5 px-4 pb-36 pt-5">
          {/* ------------------------------- form ------------------------------ */}
          <section
            ref={formRef}
            aria-label="Add an item"
            className="rounded-[26px] bg-white p-5 shadow-[0_18px_40px_-18px_rgba(11,61,46,.35)] ring-1 ring-black/5"
          >
            {editingId && (
              <div className="pop-in mb-4 flex items-center justify-between gap-3 rounded-2xl bg-[var(--amber-bg)] px-4 py-3 text-[var(--amber-ink)]">
                <p className="flex min-w-0 items-center gap-2 text-[14px] font-bold">
                  <Pencil className="h-4 w-4 shrink-0" aria-hidden />
                  <span className="[overflow-wrap:anywhere]">Editing {itemName}</span>
                </p>
                <button
                  type="button"
                  onClick={cancelEdit}
                  className="shrink-0 rounded-full bg-white/70 px-3 py-1.5 text-[13px] font-bold"
                >
                  Cancel
                </button>
              </div>
            )}

            {/* 1 — item picker */}
            <BiLabel en="Item Name" si="භාණ්ඩයේ නම" htmlFor="item-search" />
            <div className="relative mt-2">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[var(--muted)]" aria-hidden />
              <input
                id="item-search"
                className={`${inputCls} pl-11 pr-11`}
                placeholder="Search rice, dhal, soap…"
                autoComplete="off"
                value={pickerOpen ? query : isCustom ? "Other (custom item)" : itemName}
                onFocus={() => {
                  setQuery(isCustom ? "" : itemName);
                  setPickerOpen(true);
                }}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPickerOpen(true);
                }}
                aria-expanded={pickerOpen}
                role="combobox"
                aria-controls="item-listbox"
              />
              <button
                type="button"
                aria-label={pickerOpen ? "Close item list" : "Open item list"}
                onClick={() => {
                  if (pickerOpen) setPickerOpen(false);
                  else {
                    setQuery(isCustom ? "" : itemName);
                    setPickerOpen(true);
                  }
                }}
                className="absolute right-1.5 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full text-[var(--muted)]"
              >
                <ChevronDown className={`h-5 w-5 transition ${pickerOpen ? "rotate-180" : ""}`} aria-hidden />
              </button>

              {pickerOpen && (
                <div
                  id="item-listbox"
                  role="listbox"
                  className="pop-in absolute inset-x-0 top-[calc(100%+8px)] z-30 max-h-[320px] overflow-y-auto overscroll-contain rounded-2xl bg-white p-2 shadow-[0_24px_50px_-12px_rgba(11,61,46,.45)] ring-1 ring-black/10"
                >
                  <button
                    type="button"
                    role="option"
                    aria-selected={isCustom}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      setIsCustom(true);
                      setItemName("");
                      setPickerOpen(false);
                    }}
                    className="flex min-h-[48px] w-full items-center justify-between rounded-xl bg-[var(--lime-soft)] px-3 text-left text-[15px] font-bold text-[var(--green-800)]"
                  >
                    Other — type it myself
                    <span className="text-[12px] font-semibold text-[var(--muted)]">වෙනත් භාණ්ඩයක්</span>
                  </button>
                  {filtered.length === 0 && (
                    <p className="px-3 py-4 text-center text-[14px] text-[var(--muted)]">
                      No match — choose “Other” above.
                    </p>
                  )}
                  {filtered.map((g) => (
                    <div key={g.group}>
                      <p className="px-3 pb-1 pt-3 text-[11px] font-extrabold uppercase tracking-[0.14em] text-[var(--muted)]">
                        {g.group}
                      </p>
                      {g.items.map((name) => (
                        <button
                          key={name}
                          type="button"
                          role="option"
                          aria-selected={!isCustom && itemName === name}
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => {
                            setIsCustom(false);
                            setItemName(name);
                            setPickerOpen(false);
                          }}
                          className={`flex min-h-[44px] w-full items-center justify-between rounded-xl px-3 text-left text-[15px] font-semibold transition hover:bg-[var(--cream-2)] ${
                            !isCustom && itemName === name ? "bg-[var(--lime-soft)] text-[var(--green-900)]" : "text-[var(--ink)]"
                          }`}
                        >
                          {name}
                          {!isCustom && itemName === name && <Check className="h-4 w-4 shrink-0" aria-hidden />}
                        </button>
                      ))}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {isCustom && (
              <div className="pop-in mt-3">
                <input
                  id="custom-item"
                  aria-label="Custom item name"
                  className={inputCls}
                  placeholder="Type the item name…"
                  autoFocus
                  value={itemName}
                  onChange={(e) => setItemName(e.target.value)}
                />
                {!nameOk && <p className="mt-1.5 text-[13px] font-semibold text-[var(--danger)]">Type the item name first.</p>}
              </div>
            )}

            {/* 2 — shelf price */}
            <div className="mt-6">
              <BiLabel en="Shelf Price" si="කඩේ මිල — price for this quantity" htmlFor="shelf-price" />
              <div className="mt-2 flex items-stretch gap-2">
                <div className="relative min-w-0 flex-1">
                  <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[15px] font-extrabold text-[var(--green-700)]">
                    Rs.
                  </span>
                  <input
                    id="shelf-price"
                    className={`${inputCls} pl-14 text-[20px]`}
                    placeholder="987"
                    inputMode="decimal"
                    value={price}
                    onChange={(e) => setPrice(e.target.value.replace(/[^0-9.]/g, ""))}
                  />
                </div>
                <span className="flex items-center text-[14px] font-bold text-[var(--muted)]">for</span>
                <input
                  id="base-qty"
                  aria-label="Shelf quantity"
                  className="min-h-[52px] w-[64px] shrink-0 rounded-2xl border border-[var(--line)] bg-[var(--cream-2)] px-2 text-center text-[17px] font-semibold focus:border-[var(--green-700)] focus:outline-none focus:ring-4 focus:ring-[rgba(183,227,61,.35)]"
                  inputMode="decimal"
                  value={baseQty}
                  onChange={(e) => setBaseQty(e.target.value.replace(/[^0-9.]/g, ""))}
                />
              </div>
              <div className="mt-2.5 flex justify-end">
                <UnitPills value={baseUnit} onChange={setBaseUnit} label="Shelf quantity unit" />
              </div>
              <div className="mt-3">
                <Chips
                  options={shelfChips}
                  active={(o) => baseN === o.qty && baseUnit === o.unit}
                  onPick={(o) => {
                    setBaseQty(String(o.qty));
                    setBaseUnit(o.unit);
                  }}
                />
              </div>
              {price !== "" && !priceOk && (
                <p className="mt-2 text-[13px] font-semibold text-[var(--danger)]">Enter a price above Rs. 0.</p>
              )}
              {baseQty !== "" && !baseOk && (
                <p className="mt-2 text-[13px] font-semibold text-[var(--danger)]">Shelf quantity must be above 0.</p>
              )}
            </div>

            {/* 3 — quantity I take */}
            <div className="mt-6">
              <BiLabel en="Quantity I Take" si="මම ගන්න ප්‍රමාණය" htmlFor="taken-qty" />
              <div className="mt-2 flex items-stretch gap-2">
                <input
                  id="taken-qty"
                  className={`${inputCls} min-w-0 flex-1 text-[20px]`}
                  placeholder="250"
                  inputMode="decimal"
                  value={takenQty}
                  onChange={(e) => setTakenQty(e.target.value.replace(/[^0-9.]/g, ""))}
                />
                <UnitPills value={takenUnit} onChange={setTakenUnit} label="Quantity I take unit" />
              </div>
              <div className="mt-3">
                <Chips
                  options={takenChips}
                  active={(o) => takenN === o.qty && takenUnit === o.unit}
                  onPick={(o) => {
                    setTakenQty(String(o.qty));
                    setTakenUnit(o.unit);
                  }}
                />
              </div>
              {takenQty !== "" && !takenOk && (
                <p className="mt-2 text-[13px] font-semibold text-[var(--danger)]">Enter how much you are taking.</p>
              )}
            </div>

            {/* 4 — live calculation */}
            {mismatch ? (
              <div role="alert" className="mt-6 flex gap-3 rounded-3xl bg-[var(--amber-bg)] p-4 text-[var(--amber-ink)]">
                <TriangleAlert className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
                <p className="text-[14px] font-semibold leading-snug">
                  These units don’t match — the shelf price is by{" "}
                  {unitType(baseUnit) === "weight" ? "weight (g / kg)" : unitType(baseUnit) === "volume" ? "volume (ml / L)" : "pieces"},
                  but you are taking by{" "}
                  {unitType(takenUnit) === "weight" ? "weight" : unitType(takenUnit) === "volume" ? "volume" : "pieces"}.
                  Change one unit so they match.
                </p>
              </div>
            ) : (
              <div className="relative mt-6 overflow-hidden rounded-3xl bg-[var(--green-900)] p-5 text-white">
                <div aria-hidden className="pointer-events-none absolute -bottom-12 -right-8 h-32 w-32 rounded-full bg-[var(--lime)] opacity-20" />
                <p className="relative flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.16em] text-[var(--lime)]">
                  <Calculator className="h-3.5 w-3.5" aria-hidden /> You pay · ඔබ ගෙවන මුදල
                </p>
                <p className="tnum relative mt-2 break-words text-[clamp(26px,8vw,36px)] font-extrabold leading-none tracking-tight">
                  {takenOk ? friendlyQty(takenN, takenUnit) : "—"}{" "}
                  <span className="text-[var(--lime)]">=</span> Rs. {calcOk ? money(amount) : "0.00"}
                </p>
                <p className="tnum relative mt-2.5 text-[13.5px] font-medium text-emerald-100/85">
                  {priceOk && baseOk
                    ? `Rs. ${money(priceN)} ÷ ${friendlyQty(baseN, baseUnit)} × ${takenOk ? friendlyQty(takenN, takenUnit) : "…"}`
                    : "Enter the shelf price to see your amount."}
                  {perHundred !== null && (
                    <>
                      {"  ·  "}Rs. {money(perHundred)} per 100{unitType(baseUnit) === "weight" ? "g" : "ml"}
                    </>
                  )}
                </p>
              </div>
            )}

            {/* 5 — add */}
            <button
              type="button"
              disabled={!canAdd}
              onClick={addToCart}
              className="mt-5 flex min-h-[60px] w-full items-center justify-center gap-2.5 rounded-2xl bg-[var(--lime)] px-4 text-[var(--green-950)] shadow-[0_14px_28px_-10px_rgba(140,190,30,.8)] transition enabled:active:scale-[0.98] disabled:opacity-40 disabled:shadow-none"
            >
              <ShoppingCart className="h-6 w-6 shrink-0" aria-hidden />
              <span className="text-left leading-tight">
                <span className="block text-[18px] font-extrabold">
                  {busy ? "Saving…" : editingId ? "Update Item" : "Add to Cart"}
                </span>
                <span className="block text-[12px] font-bold opacity-75">
                  {editingId ? "වෙනස් කිරීම සුරකින්න" : "Cart එකට දාන්න"}
                </span>
              </span>
              {calcOk && <span className="tnum ml-auto shrink-0 text-[17px] font-extrabold">Rs. {money(amount)}</span>}
            </button>
            {!nameOk && !isCustom && (
              <p className="mt-2 text-center text-[13px] font-semibold text-[var(--danger)]">Choose an item first.</p>
            )}
          </section>

          {/* ------------------------------ receipt ----------------------------- */}
          <section id="bill" aria-label="My bill">
            <div className="mb-3 flex items-end justify-between gap-3 px-1">
              <div>
                <h2 className="flex items-center gap-2 text-[20px] font-extrabold tracking-tight text-[var(--green-900)]">
                  <ReceiptText className="h-5 w-5" aria-hidden /> My Bill
                </h2>
                <p className="text-[12.5px] font-semibold text-[var(--muted)]">මගේ බිල · tap a row to edit it</p>
              </div>
              {items.length > 0 && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setConfirmClear(true)}
                  className="min-h-[40px] shrink-0 rounded-full bg-white px-4 text-[13.5px] font-bold text-[var(--danger)] shadow-sm ring-1 ring-black/5 transition active:scale-95 disabled:opacity-50"
                >
                  Clear Bill
                </button>
              )}
            </div>

            {loadError && (
              <div role="alert" className="mb-3 flex items-center justify-between gap-3 rounded-2xl bg-[var(--danger-bg)] px-4 py-3 text-[var(--danger)]">
                <p className="text-[13.5px] font-semibold leading-snug">Couldn’t load your saved bill.</p>
                <button
                  type="button"
                  onClick={() => void load()}
                  className="min-h-[38px] shrink-0 rounded-full bg-white px-4 text-[13px] font-bold shadow-sm"
                >
                  Retry
                </button>
              </div>
            )}

            <div className="rounded-t-[22px] bg-white px-5 pb-2 pt-5 shadow-[0_18px_40px_-18px_rgba(11,61,46,.35)]">
              <p className="font-display text-center text-[19px] font-bold tracking-wide text-[var(--green-900)]">
                GROCERY BILL
              </p>
              <p className="mt-0.5 text-center text-[11.5px] font-semibold uppercase tracking-[0.2em] text-[var(--muted)]">
                {new Date().toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
                {" · "}
                {items.length} {items.length === 1 ? "item" : "items"}
              </p>

              <div className="font-receipt mt-4 flex items-baseline gap-2 border-y border-dashed border-[#cbbf9f] py-2 text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">
                <span className="min-w-0 flex-1">Item</span>
                <span className="w-[64px] shrink-0 text-right">Qty</span>
                <span className="w-[92px] shrink-0 text-right">Amount</span>
                <span className="w-9 shrink-0" aria-hidden />
              </div>

              {loading ? (
                <p className="py-10 text-center text-[14px] font-semibold text-[var(--muted)]">Loading your bill…</p>
              ) : items.length === 0 ? (
                <div className="py-10 text-center">
                  <ShoppingBasket className="mx-auto h-10 w-10 text-[#cdbf9c]" aria-hidden />
                  <p className="mt-3 text-[15px] font-bold text-[var(--ink)]">Your cart is empty</p>
                  <p className="mt-0.5 text-[13px] text-[var(--muted)]">Cart එක හිස් — add your first item above.</p>
                </div>
              ) : (
                <ul>
                  {items.map((rec) => {
                    const v = rec.value;
                    const editing = editingId === rec.id;
                    return (
                      <li
                        key={rec.id}
                        className={`flex items-center gap-2 border-b border-dashed border-[#e3d9bd] py-1 ${
                          editing ? "-mx-2 rounded-xl bg-[var(--amber-bg)] px-2" : ""
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => editItem(rec)}
                          aria-label={`Edit ${v.name}`}
                          className="flex min-w-0 flex-1 items-center gap-2 py-2 text-left"
                        >
                          <span className="min-w-0 flex-1">
                            <span className="block text-[15px] font-bold leading-tight text-[var(--ink)] [overflow-wrap:anywhere]">
                              {v.name}
                            </span>
                            <span className="tnum block text-[12px] font-medium text-[var(--muted)]">
                              {friendlyQty(v.baseQty, v.baseUnit)} @ Rs. {money(v.shelfPrice)}
                            </span>
                          </span>
                          <span className="tnum w-[64px] shrink-0 text-right text-[14px] font-bold text-[var(--green-800)]">
                            {friendlyQty(v.takenQty, v.takenUnit)}
                          </span>
                          <span className="tnum w-[92px] shrink-0 text-right text-[15px] font-extrabold text-[var(--ink)]">
                            {money(lineAmount(v))}
                          </span>
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void deleteItem(rec)}
                          aria-label={`Remove ${v.name}`}
                          className="flex h-10 w-9 shrink-0 items-center justify-center rounded-full text-[#b9a888] transition hover:bg-[var(--danger-bg)] hover:text-[var(--danger)] disabled:opacity-50"
                        >
                          <Trash2 className="h-[18px] w-[18px]" aria-hidden />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}

              <div className="flex items-baseline justify-between gap-3 border-t-2 border-dashed border-[#cbbf9f] py-4">
                <span className="leading-tight">
                  <span className="block text-[13px] font-extrabold uppercase tracking-[0.18em] text-[var(--green-900)]">
                    Total
                  </span>
                  <span className="block text-[12px] font-semibold text-[var(--muted)]">එකතුව</span>
                </span>
                <span className="tnum break-words text-right text-[clamp(24px,7.5vw,32px)] font-extrabold leading-none tracking-tight text-[var(--green-900)]">
                  Rs. {money(total)}
                </span>
              </div>
              <p className="pb-3 text-center text-[12px] font-semibold text-[var(--muted)]">
                ස්තූතියි · Thank you!
              </p>
            </div>
            <div className="receipt-edge" aria-hidden />
          </section>
        </main>
      </div>

      {/* --------------------------- sticky bottom bar --------------------------- */}
      <div className="fixed inset-x-0 bottom-0 z-40">
        <div className="mx-auto w-full max-w-[480px] px-4 pb-[max(0.85rem,env(safe-area-inset-bottom))]">
          <div className="flex items-center gap-3 rounded-[22px] bg-[var(--green-950)] px-5 py-3.5 text-white shadow-[0_20px_40px_-12px_rgba(7,39,29,.7)]">
            <div className="min-w-0 flex-1 leading-tight">
              <p className="text-[10.5px] font-extrabold uppercase tracking-[0.18em] text-[var(--lime)]">
                Total · එකතුව
              </p>
              <p className="tnum break-words text-[22px] font-extrabold leading-tight">Rs. {money(total)}</p>
            </div>
            <p className="tnum shrink-0 text-[13px] font-bold text-emerald-100/80">
              {items.length} {items.length === 1 ? "item" : "items"}
            </p>
            <a
              href="#bill"
              className="flex min-h-[44px] shrink-0 items-center rounded-full bg-[var(--lime)] px-4 text-[14px] font-extrabold text-[var(--green-950)] transition active:scale-95"
            >
              View Bill
            </a>
          </div>
        </div>
      </div>

      {/* --------------------------------- toast -------------------------------- */}
      {toast && (
        <div
          role="status"
          className="toast-in fixed bottom-28 left-1/2 z-50 flex w-[calc(100%-2rem)] max-w-[420px] -translate-x-1/2 items-center gap-2.5 rounded-2xl bg-[var(--green-900)] px-4 py-3 text-white shadow-2xl"
        >
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--lime)] text-[var(--green-950)]">
            <Check className="h-4 w-4" aria-hidden />
          </span>
          <p className="min-w-0 text-[14px] font-bold leading-snug [overflow-wrap:anywhere]">{toast}</p>
        </div>
      )}

      {/* ----------------------------- clear confirm ----------------------------- */}
      {confirmClear && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/55 pt-[max(1rem,var(--safe-area-inset-top))]">
          <div className="flex min-h-full items-center justify-center p-4 pb-8">
            <div role="alertdialog" aria-modal="true" aria-labelledby="clear-title" className="pop-in w-full max-w-[380px] rounded-[26px] bg-white p-6 shadow-2xl">
              <div className="flex items-start justify-between gap-3">
                <h2 id="clear-title" className="text-[19px] font-extrabold tracking-tight">
                  Clear the whole bill?
                </h2>
                <button
                  type="button"
                  aria-label="Close"
                  onClick={() => setConfirmClear(false)}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--cream)] text-[var(--muted)]"
                >
                  <X className="h-5 w-5" aria-hidden />
                </button>
              </div>
              <p className="mt-2 text-[14.5px] leading-relaxed text-[var(--muted)]">
                All {items.length} {items.length === 1 ? "item" : "items"} (Rs. {money(total)}) will be removed.
                බිලේ සියල්ල අයින් වෙනවා.
              </p>
              <div className="mt-5 grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setConfirmClear(false)}
                  className="min-h-[52px] rounded-2xl bg-[var(--cream)] text-[15px] font-extrabold text-[var(--green-900)] transition active:scale-[0.98] disabled:opacity-50"
                >
                  Keep Bill
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void clearBill()}
                  className="min-h-[52px] rounded-2xl bg-[var(--danger)] text-[15px] font-extrabold text-white transition active:scale-[0.98] disabled:opacity-50"
                >
                  {busy ? "Clearing…" : "Yes, Clear"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

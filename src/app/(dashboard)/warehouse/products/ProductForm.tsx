"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { createProduct, updateProduct } from "./actions";
import type { Product } from "@/lib/types";

export function ProductForm({ product }: { product?: Product }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState(product?.name ?? "");
  const [category, setCategory] = useState(product?.category ?? "");
  const [brand, setBrand] = useState(product?.brand ?? "");
  const [sku, setSku] = useState(product?.sku ?? "");
  const [barcode, setBarcode] = useState(product?.barcode ?? "");
  const [hsCode, setHsCode] = useState(product?.hs_code ?? "");
  const [customsDescription, setCustomsDescription] = useState(product?.customs_description ?? "");
  const [lengthCm, setLengthCm] = useState(product?.length_cm?.toString() ?? "");
  const [widthCm, setWidthCm] = useState(product?.width_cm?.toString() ?? "");
  const [heightCm, setHeightCm] = useState(product?.height_cm?.toString() ?? "");
  const [weightG, setWeightG] = useState(product?.weight_g?.toString() ?? "");
  const [fragile, setFragile] = useState(product?.fragile ?? false);
  const [countryOfOrigin, setCountryOfOrigin] = useState(product?.country_of_origin ?? "Japan");
  const [declaredValue, setDeclaredValue] = useState(
    product?.declared_value_jpy_default?.toString() ?? ""
  );

  const [containsBattery, setContainsBattery] = useState(product?.contains_battery ?? false);
  const [batteryType, setBatteryType] = useState(product?.battery_type ?? "");
  const [isFood, setIsFood] = useState(product?.is_food ?? false);
  const [isCosmetic, setIsCosmetic] = useState(product?.is_cosmetic ?? false);
  const [isLiquid, setIsLiquid] = useState(product?.is_liquid ?? false);
  const [isAerosol, setIsAerosol] = useState(product?.is_aerosol ?? false);
  const [isAlcohol, setIsAlcohol] = useState(product?.is_alcohol ?? false);
  const [isPerfume, setIsPerfume] = useState(product?.is_perfume ?? false);
  const [isPlantProduct, setIsPlantProduct] = useState(product?.is_plant_product ?? false);
  const [isAnimalProduct, setIsAnimalProduct] = useState(product?.is_animal_product ?? false);
  const [containsMagnet, setContainsMagnet] = useState(product?.contains_magnet ?? false);
  const [isDangerousGoods, setIsDangerousGoods] = useState(product?.is_dangerous_goods ?? false);
  const [dangerousGoodsClass, setDangerousGoodsClass] = useState(product?.dangerous_goods_class ?? "");
  const [isMedication, setIsMedication] = useState(product?.is_medication ?? false);
  const [isSupplement, setIsSupplement] = useState(product?.is_supplement ?? false);
  const [isFlammable, setIsFlammable] = useState(product?.is_flammable ?? false);
  const [requiresSpecialDocumentation, setRequiresSpecialDocumentation] = useState(
    product?.requires_special_documentation ?? false
  );
  const [specialDocumentationNotes, setSpecialDocumentationNotes] = useState(
    product?.special_documentation_notes ?? ""
  );
  const [isTemperatureSensitive, setIsTemperatureSensitive] = useState(
    product?.is_temperature_sensitive ?? false
  );
  const [isPerishable, setIsPerishable] = useState(product?.is_perishable ?? false);
  const [isHighCounterfeitRiskCategory, setIsHighCounterfeitRiskCategory] = useState(
    product?.is_high_counterfeit_risk_category ?? false
  );

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError("Name is required");
      return;
    }

    const input = {
      name,
      category: category || undefined,
      brand: brand || undefined,
      sku: sku || undefined,
      barcode: barcode || undefined,
      hsCode: hsCode || undefined,
      customsDescription: customsDescription || undefined,
      lengthCm: lengthCm ? Number(lengthCm) : undefined,
      widthCm: widthCm ? Number(widthCm) : undefined,
      heightCm: heightCm ? Number(heightCm) : undefined,
      weightG: weightG ? Number(weightG) : undefined,
      fragile,
      countryOfOrigin: countryOfOrigin || undefined,
      declaredValueJpyDefault: declaredValue ? Number(declaredValue) : undefined,
      containsBattery,
      batteryType: batteryType || undefined,
      isFood,
      isCosmetic,
      isLiquid,
      isAerosol,
      isAlcohol,
      isPerfume,
      isPlantProduct,
      isAnimalProduct,
      containsMagnet,
      isDangerousGoods,
      dangerousGoodsClass: dangerousGoodsClass || undefined,
      isMedication,
      isSupplement,
      isFlammable,
      requiresSpecialDocumentation,
      specialDocumentationNotes: specialDocumentationNotes || undefined,
      isTemperatureSensitive,
      isPerishable,
      isHighCounterfeitRiskCategory,
    };

    startTransition(async () => {
      const result = product ? await updateProduct(product.id, input) : await createProduct(input);
      if (result.error) {
        setError(result.error);
        return;
      }
      router.push("/warehouse/products");
    });
  }

  return (
    <form onSubmit={handleSubmit} className="max-w-xl space-y-5 rounded-lg border border-sand-border bg-white/60 p-6">
      {error && <p className="rounded-md bg-vermilion/10 px-3 py-2 text-sm text-vermilion">{error}</p>}

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">Name</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
            placeholder="Pokémon figure"
          />
        </div>
        <div>
          <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">Category</label>
          <input
            type="text"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
            placeholder="Toy, cosmetics, food..."
          />
        </div>
      </div>

      <div className="grid grid-cols-3 gap-4">
        <div>
          <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">Brand</label>
          <input
            type="text"
            value={brand}
            onChange={(e) => setBrand(e.target.value)}
            className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
          />
        </div>
        <div>
          <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">SKU</label>
          <input
            type="text"
            value={sku}
            onChange={(e) => setSku(e.target.value)}
            className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm font-[family-name:var(--font-mono)] text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
          />
        </div>
        <div>
          <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
            Barcode <span className="normal-case text-slate-muted/70">(JAN/EAN/UPC)</span>
          </label>
          <input
            type="text"
            value={barcode}
            onChange={(e) => setBarcode(e.target.value)}
            className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm font-[family-name:var(--font-mono)] text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">HS code</label>
          <input
            type="text"
            value={hsCode}
            onChange={(e) => setHsCode(e.target.value)}
            className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm font-[family-name:var(--font-mono)] text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
            placeholder="9503.00"
          />
        </div>
        <div>
          <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
            Country of origin
          </label>
          <input
            type="text"
            value={countryOfOrigin}
            onChange={(e) => setCountryOfOrigin(e.target.value)}
            className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
          Customs description
        </label>
        <input
          type="text"
          value={customsDescription}
          onChange={(e) => setCustomsDescription(e.target.value)}
          className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
          placeholder="Plastic toy figure"
        />
      </div>

      <div className="grid grid-cols-4 gap-4">
        <div>
          <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">L (cm)</label>
          <input
            type="number"
            min="0"
            step="0.1"
            value={lengthCm}
            onChange={(e) => setLengthCm(e.target.value)}
            className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
          />
        </div>
        <div>
          <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">W (cm)</label>
          <input
            type="number"
            min="0"
            step="0.1"
            value={widthCm}
            onChange={(e) => setWidthCm(e.target.value)}
            className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
          />
        </div>
        <div>
          <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">H (cm)</label>
          <input
            type="number"
            min="0"
            step="0.1"
            value={heightCm}
            onChange={(e) => setHeightCm(e.target.value)}
            className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
          />
        </div>
        <div>
          <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
            Weight (g)
          </label>
          <input
            type="number"
            min="0"
            value={weightG}
            onChange={(e) => setWeightG(e.target.value)}
            className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
          Default declared value (¥)
        </label>
        <input
          type="number"
          min="0"
          value={declaredValue}
          onChange={(e) => setDeclaredValue(e.target.value)}
          className="mt-1 w-full max-w-xs rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
        />
      </div>

      <label className="flex items-center gap-2 text-sm text-ink">
        <input
          type="checkbox"
          checked={fragile}
          onChange={(e) => setFragile(e.target.checked)}
          className="h-4 w-4 accent-indigo"
        />
        Fragile
      </label>

      <div className="border-t border-sand-border pt-4">
        <p className="mb-3 text-xs font-medium uppercase tracking-wide text-slate-muted">
          Shipping restrictions — checked automatically against destination rules during customs declaration
        </p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {(
            [
              ["Food", isFood, setIsFood],
              ["Cosmetic", isCosmetic, setIsCosmetic],
              ["Liquid", isLiquid, setIsLiquid],
              ["Aerosol", isAerosol, setIsAerosol],
              ["Alcohol", isAlcohol, setIsAlcohol],
              ["Perfume", isPerfume, setIsPerfume],
              ["Plant product", isPlantProduct, setIsPlantProduct],
              ["Animal product", isAnimalProduct, setIsAnimalProduct],
              ["Contains magnet", containsMagnet, setContainsMagnet],
            ] as [string, boolean, (v: boolean) => void][]
          ).map(([label, checked, setChecked]) => (
            <label key={label} className="flex items-center gap-2 text-sm text-ink">
              <input
                type="checkbox"
                checked={checked}
                onChange={(e) => setChecked(e.target.checked)}
                className="h-4 w-4 accent-indigo"
              />
              {label}
            </label>
          ))}
        </div>

        <div className="mt-3">
          <label className="flex items-center gap-2 text-sm text-ink">
            <input
              type="checkbox"
              checked={containsBattery}
              onChange={(e) => setContainsBattery(e.target.checked)}
              className="h-4 w-4 accent-indigo"
            />
            Contains battery
          </label>
          {containsBattery && (
            <input
              type="text"
              value={batteryType}
              onChange={(e) => setBatteryType(e.target.value)}
              placeholder="Lithium-ion, alkaline, button cell..."
              className="mt-2 w-full max-w-xs rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
            />
          )}
        </div>

        <div className="mt-3">
          <label className="flex items-center gap-2 text-sm text-ink">
            <input
              type="checkbox"
              checked={isDangerousGoods}
              onChange={(e) => setIsDangerousGoods(e.target.checked)}
              className="h-4 w-4 accent-indigo"
            />
            Dangerous goods
          </label>
          {isDangerousGoods && (
            <input
              type="text"
              value={dangerousGoodsClass}
              onChange={(e) => setDangerousGoodsClass(e.target.value)}
              placeholder="IATA/IMDG class, if known"
              className="mt-2 w-full max-w-xs rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
            />
          )}
        </div>

        <div className="mt-3 grid grid-cols-3 gap-2">
          <label className="flex items-center gap-2 text-sm text-ink">
            <input
              type="checkbox"
              checked={isMedication}
              onChange={(e) => setIsMedication(e.target.checked)}
              className="h-4 w-4 accent-indigo"
            />
            Medication
          </label>
          <label className="flex items-center gap-2 text-sm text-ink">
            <input
              type="checkbox"
              checked={isSupplement}
              onChange={(e) => setIsSupplement(e.target.checked)}
              className="h-4 w-4 accent-indigo"
            />
            Supplement
          </label>
          <label className="flex items-center gap-2 text-sm text-ink">
            <input
              type="checkbox"
              checked={isFlammable}
              onChange={(e) => setIsFlammable(e.target.checked)}
              className="h-4 w-4 accent-indigo"
            />
            Flammable
          </label>
        </div>

        <div className="mt-3">
          <label className="flex items-center gap-2 text-sm text-ink">
            <input
              type="checkbox"
              checked={requiresSpecialDocumentation}
              onChange={(e) => setRequiresSpecialDocumentation(e.target.checked)}
              className="h-4 w-4 accent-indigo"
            />
            Requires special documentation
          </label>
          {requiresSpecialDocumentation && (
            <input
              type="text"
              value={specialDocumentationNotes}
              onChange={(e) => setSpecialDocumentationNotes(e.target.value)}
              placeholder="What documentation, and from whom"
              className="mt-2 w-full max-w-xs rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
            />
          )}
        </div>

        <div className="mt-3 grid grid-cols-3 gap-2">
          <label className="flex items-center gap-2 text-sm text-ink">
            <input
              type="checkbox"
              checked={isTemperatureSensitive}
              onChange={(e) => setIsTemperatureSensitive(e.target.checked)}
              className="h-4 w-4 accent-indigo"
            />
            Temperature-sensitive
          </label>
          <label className="flex items-center gap-2 text-sm text-ink">
            <input
              type="checkbox"
              checked={isPerishable}
              onChange={(e) => setIsPerishable(e.target.checked)}
              className="h-4 w-4 accent-indigo"
            />
            Expiring soon
          </label>
          <label className="flex items-center gap-2 text-sm text-ink">
            <input
              type="checkbox"
              checked={isHighCounterfeitRiskCategory}
              onChange={(e) => setIsHighCounterfeitRiskCategory(e.target.checked)}
              className="h-4 w-4 accent-indigo"
            />
            High counterfeit-risk category
          </label>
        </div>
      </div>

      <button
        type="submit"
        disabled={isPending}
        className="rounded-md bg-indigo px-4 py-2 text-sm font-medium text-paper transition hover:bg-indigo-deep disabled:opacity-50"
      >
        {isPending ? "Saving..." : product ? "Save changes" : "Add product"}
      </button>
    </form>
  );
}

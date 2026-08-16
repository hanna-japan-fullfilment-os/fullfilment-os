"use client";

import { useState, useTransition } from "react";
import { updateProfile } from "./actions";
import type { Profile } from "@/lib/types";

const TAX_ID_TYPES = [
  { value: "CNPJ", label: "CNPJ (Brazilian company)" },
  { value: "VAT", label: "VAT number" },
  { value: "EORI", label: "EORI (Europe)" },
  { value: "NATIONAL_ID", label: "National ID" },
  { value: "OTHER", label: "Other" },
] as const;

export function ProfileForm({ profile }: { profile: Profile }) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const [fullName, setFullName] = useState(profile.full_name ?? "");
  const [company, setCompany] = useState(profile.company ?? "");
  const [phone, setPhone] = useState(profile.phone ?? "");
  const [addressLine1, setAddressLine1] = useState(profile.address_line1 ?? "");
  const [addressLine2, setAddressLine2] = useState(profile.address_line2 ?? "");
  const [buildingApartment, setBuildingApartment] = useState(profile.building_apartment ?? "");
  const [city, setCity] = useState(profile.city ?? "");
  const [stateProvince, setStateProvince] = useState(profile.state_province ?? "");
  const [postalCode, setPostalCode] = useState(profile.postal_code ?? "");
  const [country, setCountry] = useState(profile.country ?? "");
  const [cpf, setCpf] = useState(profile.cpf ?? "");
  const [taxId, setTaxId] = useState(profile.tax_id ?? "");
  const [taxIdType, setTaxIdType] = useState(profile.tax_id_type ?? "");
  const [skinType, setSkinType] = useState(profile.skin_type ?? "");
  const [hairType, setHairType] = useState(profile.hair_type ?? "");
  const [knownAllergens, setKnownAllergens] = useState((profile.known_allergens ?? []).join(", "));
  const [avoidFragrance, setAvoidFragrance] = useState(profile.avoid_fragrance ?? false);
  const [beautyNotes, setBeautyNotes] = useState(profile.beauty_notes ?? "");

  const isBrazil = country.trim().toLowerCase() === "brazil";

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaved(false);

    if (!fullName.trim()) {
      setError("Full name is required");
      return;
    }

    startTransition(async () => {
      const result = await updateProfile({
        fullName,
        company: company || undefined,
        phone: phone || undefined,
        addressLine1: addressLine1 || undefined,
        addressLine2: addressLine2 || undefined,
        buildingApartment: buildingApartment || undefined,
        city: city || undefined,
        stateProvince: stateProvince || undefined,
        postalCode: postalCode || undefined,
        country: country || undefined,
        cpf: cpf || undefined,
        taxId: taxId || undefined,
        taxIdType: (taxIdType as Profile["tax_id_type"]) || undefined,
        skinType: skinType || undefined,
        hairType: hairType || undefined,
        knownAllergens: knownAllergens ? knownAllergens.split(",").map((a) => a.trim()).filter(Boolean) : undefined,
        avoidFragrance,
        beautyNotes: beautyNotes || undefined,
      });
      if (result.error) {
        setError(result.error);
        return;
      }
      setSaved(true);
    });
  }

  return (
    <form onSubmit={handleSubmit} className="max-w-md space-y-4 rounded-lg border border-sand-border bg-white/60 p-6">
      {error && <p className="rounded-md bg-vermilion/10 px-3 py-2 text-sm text-vermilion">{error}</p>}
      {saved && !error && <p className="rounded-md bg-sage/10 px-3 py-2 text-sm text-sage">Saved.</p>}

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">Full name</label>
          <input
            type="text"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            required
            className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
          />
        </div>
        <div>
          <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
            Company <span className="normal-case text-slate-muted/70">(optional)</span>
          </label>
          <input
            type="text"
            value={company}
            onChange={(e) => setCompany(e.target.value)}
            className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">Email</label>
        <input
          type="text"
          value={profile.email}
          disabled
          className="mt-1 w-full rounded-md border border-sand-border bg-paper px-3 py-2 text-sm text-slate-muted"
        />
      </div>

      <div>
        <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">Phone</label>
        <input
          type="text"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
        />
      </div>

      <div className="border-t border-sand-border pt-4">
        <p className="mb-3 text-xs font-medium uppercase tracking-wide text-slate-muted">
          Shipping address — needed before we can create a real shipping label for you
        </p>

        <div className="space-y-4">
          <div>
            <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
              Street address
            </label>
            <input
              type="text"
              value={addressLine1}
              onChange={(e) => setAddressLine1(e.target.value)}
              className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
            />
          </div>
          <div>
            <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
              Address line 2 <span className="normal-case text-slate-muted/70">(optional)</span>
            </label>
            <input
              type="text"
              value={addressLine2}
              onChange={(e) => setAddressLine2(e.target.value)}
              className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
            />
          </div>
          <div>
            <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
              Building / apartment <span className="normal-case text-slate-muted/70">(optional)</span>
            </label>
            <input
              type="text"
              value={buildingApartment}
              onChange={(e) => setBuildingApartment(e.target.value)}
              className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">City</label>
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
              />
            </div>
            <div>
              <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
                State / Province
              </label>
              <input
                type="text"
                value={stateProvince}
                onChange={(e) => setStateProvince(e.target.value)}
                className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
                Postal code
              </label>
              <input
                type="text"
                value={postalCode}
                onChange={(e) => setPostalCode(e.target.value)}
                className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
              />
            </div>
            <div>
              <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
                Country
              </label>
              <input
                type="text"
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="mt-1 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
              />
            </div>
          </div>

          {isBrazil ? (
            <div>
              <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
                CPF <span className="normal-case text-vermilion">(required for Brazilian customs)</span>
              </label>
              <input
                type="text"
                value={cpf}
                onChange={(e) => setCpf(e.target.value)}
                placeholder="000.000.000-00"
                className="mt-1 w-full max-w-xs rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
              />
              <p className="mt-1 text-xs text-slate-muted">
                Brazilian customs requires a CPF on all international parcels — shipments can be held without one.
              </p>
            </div>
          ) : (
            country.trim() && (
              <div>
                <label className="block text-xs font-medium uppercase tracking-wide text-slate-muted">
                  Tax ID <span className="normal-case text-slate-muted/70">(if your destination requires one)</span>
                </label>
                <div className="mt-1 flex gap-2">
                  <select
                    value={taxIdType}
                    onChange={(e) => setTaxIdType(e.target.value)}
                    className="rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
                  >
                    <option value="">Type...</option>
                    {TAX_ID_TYPES.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={taxId}
                    onChange={(e) => setTaxId(e.target.value)}
                    className="flex-1 rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
                  />
                </div>
              </div>
            )
          )}
        </div>
      </div>

      <div>
        <p className="mb-2 text-xs font-medium uppercase tracking-wide text-slate-muted">
          Beauty profile (Section 29)
        </p>
        <div className="grid grid-cols-2 gap-3">
          <input
            type="text"
            value={skinType}
            onChange={(e) => setSkinType(e.target.value)}
            placeholder="Skin type (e.g. dry, sensitive)"
            className="rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
          />
          <input
            type="text"
            value={hairType}
            onChange={(e) => setHairType(e.target.value)}
            placeholder="Hair type"
            className="rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
          />
          <input
            type="text"
            value={knownAllergens}
            onChange={(e) => setKnownAllergens(e.target.value)}
            placeholder="Known allergens, comma-separated"
            className="col-span-2 rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
          />
        </div>
        <label className="mt-2 flex items-center gap-2 text-sm text-ink">
          <input
            type="checkbox"
            checked={avoidFragrance}
            onChange={(e) => setAvoidFragrance(e.target.checked)}
            className="h-4 w-4 accent-indigo"
          />
          Avoid fragranced products
        </label>
        <textarea
          value={beautyNotes}
          onChange={(e) => setBeautyNotes(e.target.value)}
          placeholder="Other sensitivities or preferences"
          rows={2}
          className="mt-2 w-full rounded-md border border-sand-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-indigo focus:ring-1 focus:ring-indigo"
        />
      </div>

      <button
        type="submit"
        disabled={isPending}
        className="rounded-md bg-indigo px-4 py-2 text-sm font-medium text-paper transition hover:bg-indigo-deep disabled:opacity-50"
      >
        {isPending ? "Saving..." : "Save changes"}
      </button>
    </form>
  );
}

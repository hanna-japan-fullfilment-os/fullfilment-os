import QRCode from "qrcode";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/PageHeader";
import { CopyButton } from "@/components/CopyButton";
import { buildAddressLines, getDefaultWarehouseFacility } from "@/lib/warehouse-address";
import type { Profile, WarehouseAccount } from "@/lib/types";

export default async function CustomerWarehousePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user!.id)
    .single<Profile>();

  const { data: account } = await supabase
    .from("warehouse_accounts")
    .select("*")
    .eq("user_id", user!.id)
    .single<WarehouseAccount>();

  if (!account || !profile) {
    return (
      <div>
        <PageHeader eyebrow="Warehouse" title="My Japan Warehouse" />
        <p className="text-sm text-slate-muted">
          Your warehouse account is still being set up. Refresh in a moment, or contact support if this persists.
        </p>
      </div>
    );
  }

  const disabled = account.status === "DISABLED";
  const facility = await getDefaultWarehouseFacility(supabase);
  const lines = buildAddressLines(profile.full_name || profile.email, account.warehouse_code, facility);
  const addressText = lines.join("\n");
  const qrDataUrl = await QRCode.toDataURL(addressText, {
    margin: 1,
    width: 200,
    color: { dark: "#171b26", light: "#00000000" },
  });

  return (
    <div>
      <PageHeader
        eyebrow="Warehouse"
        title="My Japan Warehouse"
        description="Use this address at checkout on any Japanese store. Include the code exactly as shown so we can match your package."
      />

      {disabled && (
        <div className="mb-6 rounded-md border border-vermilion/30 bg-vermilion/10 px-4 py-3 text-sm text-vermilion">
          This warehouse account is currently disabled. New packages sent to this address may not be accepted — contact support.
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 md:grid-cols-[1fr_auto]">
        <div className="rounded-lg border border-sand-border bg-white/60 p-6">
          <span className="text-xs font-medium uppercase tracking-wide text-slate-muted">
            Your warehouse code
          </span>
          <div className="mt-2">
            <span className="stamp text-lg text-indigo">{account.warehouse_code}</span>
          </div>

          <div className="mt-6 rounded-md border border-sand-border bg-paper p-4 font-[family-name:var(--font-mono)] text-sm leading-relaxed text-ink">
            {lines.map((line, i) => (
              <div key={i} className={i === 0 ? "font-medium" : ""}>
                {line}
              </div>
            ))}
          </div>

          <div className="mt-4">
            <CopyButton text={addressText} />
          </div>
        </div>

        <div className="flex flex-col items-center gap-2 rounded-lg border border-sand-border bg-white/60 p-6">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={qrDataUrl} alt="QR code with your warehouse address" width={160} height={160} />
          <span className="text-center text-xs text-slate-muted">Scan to save this address</span>
        </div>
      </div>

      <div className="mt-6 rounded-lg border border-sand-border bg-white/60 p-6">
        <h3 className="font-[family-name:var(--font-display)] text-sm font-semibold text-ink">
          How to use this address
        </h3>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-slate-muted">
          <li>At checkout on a Japanese store, paste the address above into the shipping address field.</li>
          <li>
            Keep your name and warehouse code together exactly as shown — <span className="text-ink">{account.warehouse_code}</span> is
            how we know the package is yours.
          </li>
          <li>Once the store ships it, add the tracking number from your Packages page so we can watch for it.</li>
          <li>We&apos;ll photograph and log the package the moment it arrives.</li>
        </ol>
      </div>
    </div>
  );
}

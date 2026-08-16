import { PageHeader } from "@/components/PageHeader";
import { IdentifyForm } from "./IdentifyForm";

export default function IdentifyPage() {
  return (
    <div>
      <PageHeader
        eyebrow="Image-Based Shopping"
        title="What is this product?"
        description="Upload a photo, screenshot, barcode, packaging, or Japanese label — Hanna will try to identify it, and tell you plainly when it isn't sure."
      />
      <IdentifyForm />
    </div>
  );
}

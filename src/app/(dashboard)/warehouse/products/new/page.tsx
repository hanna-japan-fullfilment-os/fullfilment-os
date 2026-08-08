import { PageHeader } from "@/components/PageHeader";
import { ProductForm } from "../ProductForm";

export default function NewProductPage() {
  return (
    <div>
      <PageHeader
        eyebrow="Warehouse"
        title="Add a product"
        description="Once saved, this item can be matched to future packages instead of re-entering customs details."
      />
      <ProductForm />
    </div>
  );
}

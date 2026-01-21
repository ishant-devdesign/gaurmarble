// app/admin/(shell)/inventory/page.tsx
import InventoryClient from "./InventoryClient";

export default async function InventoryPage() {
  await new Promise((r) => setTimeout(r, 1));

  return <InventoryClient />;
}

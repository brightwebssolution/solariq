import type { Metadata } from "next";
import { EquipmentRequest } from "../../../features/account/equipment-request";
import { readAuthConfig } from "../../../features/authentication/config";

export const metadata: Metadata = { title: "Request equipment" };

export default function EquipmentRequestPage() {
  return (
    <section className="auth-card">
      <h1>Request equipment</h1>
      <p>
        Send a model for catalog review. Signed-in users can track requests from their accounts.
      </p>
      {readAuthConfig() ? (
        <EquipmentRequest />
      ) : (
        <p>Equipment requests are unavailable on this installation.</p>
      )}
    </section>
  );
}

import { WorkspaceForm } from "./workspace-form";
import { submitEquipmentRequest } from "./workspace-actions";

export function EquipmentRequest() {
  return (
    <details className="form-section">
      <summary>Request missing equipment</summary>
      <WorkspaceForm action={submitEquipmentRequest} label="Submit equipment request">
        <label>
          Manufacturer
          <input name="manufacturer" required maxLength={80} />
        </label>
        <label>
          Product name
          <input name="product" required maxLength={120} />
        </label>
        <label>
          Model number
          <input name="model" maxLength={80} />
        </label>
        <label>
          Product URL
          <input name="url" type="url" maxLength={500} />
        </label>
        <label>
          Notes
          <textarea name="notes" maxLength={1000} />
        </label>
      </WorkspaceForm>
    </details>
  );
}

import { useState } from "react";

export default function CopyFamilyAddress({ address, actionLabel, copiedLabel, fieldLabel }) {
  const [result, setResult] = useState(null);

  async function copyAddress() {
    try {
      await navigator.clipboard.writeText(address);
      setResult({ address, copied: true });
    } catch {
      setResult({ address, copied: false });
    }
  }

  return <>
    <button type="button" className="h-btn h-btn-0 h-btn-s" onClick={copyAddress}>{actionLabel}</button>
    {result?.address === address && (result.copied ? (
      <span className="block w-full" role="status">{copiedLabel}</span>
    ) : (
      <label className="field w-full min-w-0">
        <span>{fieldLabel}</span>
        <input readOnly value={address} onFocus={(event) => event.target.select()} />
      </label>
    ))}
  </>;
}

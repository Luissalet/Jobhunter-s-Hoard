import { familyCopy } from "./family.js";
import { useEffect } from "react";

export function confirmDiscard(dirty) {
  return (
    !dirty ||
    window.confirm(familyCopy("Hay cambios sin guardar. ¿Descartarlos y salir?", "There are unsaved changes. Discard them and leave?"))
  );
}

export function useUnsavedChanges(dirty) {
  useEffect(() => {
    if (!dirty) return;
    const handler = (event) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);
}

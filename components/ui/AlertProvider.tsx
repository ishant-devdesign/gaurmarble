"use client";

import { createContext, useContext, useState } from "react";
import ConfirmDialog from "@/components/ui/ConfirmDialog";

type AlertType = "info" | "success" | "error";

type AlertState = {
  open: boolean;
  message: string;
  type: AlertType;
};

const AlertContext = createContext<
  ((message: string, type?: AlertType) => void) | null
>(null);

export function AlertProvider({ children }: { children: React.ReactNode }) {
  const [alert, setAlert] = useState<AlertState>({
    open: false,
    message: "",
    type: "info",
  });

  function showAlert(message: string, type: AlertType = "info") {
    setAlert({ open: true, message, type });
  }

  return (
    <AlertContext.Provider value={showAlert}>
      {children}

      <ConfirmDialog
        open={alert.open}
        title={
          alert.type === "success"
            ? "Success"
            : alert.type === "error"
            ? "Error"
            : "Notice"
        }
        description={alert.message}
        confirmText="OK"
        cancelText={undefined}
        onConfirm={() => setAlert((a) => ({ ...a, open: false }))}
        onCancel={() => setAlert((a) => ({ ...a, open: false }))}
      />
    </AlertContext.Provider>
  );
}

export function useAlert() {
  const ctx = useContext(AlertContext);
  if (!ctx) {
    throw new Error("useAlert must be used inside AlertProvider");
  }
  return ctx;
}

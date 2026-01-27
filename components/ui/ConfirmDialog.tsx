// components/ui/ConfirmDialog.tsx
"use client";

import React from "react";

type ConfirmDialogProps = {
  open: boolean;
  title: string;
  description?: string;

  confirmText: string;
  cancelText?: string;

  confirmVariant?: "default" | "danger";
  loading?: boolean;

  onConfirm: () => void;
  onCancel: () => void;
};

export default function ConfirmDialog({
  open,
  title,
  description,
  confirmText,
  cancelText,
  confirmVariant = "default",
  loading = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-6">
      {/* Overlay */}
      <div className="absolute inset-0 bg-black/40" onClick={onCancel} />

      {/* Dialog */}
      <div className="relative w-full max-w-md rounded-4xl bg-card-background p-6 shadow-lg">
        <h2 className="text-2xl font-semibold">{title}</h2>

        {description && (
          <p className="mt-2 text-md text-gray-600">{description}</p>
        )}

        <div className="mt-12 flex justify-end gap-3">
          {cancelText && (
            <button
              onClick={onCancel}
              disabled={loading}
              className="rounded-full bg-input-background hover:bg-input-border px-4 py-2 text-xl"
            >
              {cancelText}
            </button>
          )}

          <button
            onClick={onConfirm}
            disabled={loading}
            className={`rounded-full px-4 py-2 text-xl text-white ${
              confirmVariant === "danger"
                ? "bg-rose-500 hover:bg-rose-600"
                : "bg-black hover:bg-gray-900"
            }`}
          >
            {loading ? "Please wait…" : confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}

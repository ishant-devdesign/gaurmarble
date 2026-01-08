"use client";

import { Hash, Upload, Image as ImageIcon, X, Check } from "lucide-react";
import { useEffect, useRef, useState } from "react";

export type StepDetailsProps = {
  serialNumber: string;
  name: string;
  description: string;
  imageUrl: string | null;

  onChangeSerial: (v: string) => void;
  onChangeName: (v: string) => void;
  onChangeDescription: (v: string) => void;
  onSelectImage: (file: File) => void;

  onSerialValidated?: (valid: boolean) => void;

  serialValid?: boolean;
  serialReadOnly?: boolean;
};

type SerialStatus = "idle" | "checking" | "valid" | "invalid";

const MAX_SIZE_MB = 5;

export default function StepDetails({
  serialNumber,
  name,
  description,
  imageUrl,
  onChangeSerial,
  onChangeName,
  onChangeDescription,
  onSelectImage,
  onSerialValidated,
  serialValid,
  serialReadOnly = false,
}: StepDetailsProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const dragCounter = useRef(0);

  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [serialStatus, setSerialStatus] = useState<SerialStatus>("idle");

  const derivedSerialStatus: SerialStatus = serialReadOnly
    ? "valid"
    : serialStatus === "idle" && serialValid
    ? "valid"
    : serialStatus;

  function validateFile(file: File) {
    if (!["image/png", "image/jpeg"].includes(file.type)) {
      return "Only PNG and JPG images are allowed.";
    }

    if (file.size > MAX_SIZE_MB * 1024 * 1024) {
      return "Image size must be under 5 MB.";
    }

    return null;
  }

  async function handleFile(file: File) {
    const validationError = validateFile(file);
    if (validationError) {
      setError(validationError);
      return;
    }

    setError(null);
    setUploading(true);

    try {
      await new Promise((r) => setTimeout(r, 400));
      onSelectImage(file);
    } finally {
      setUploading(false);
    }
  }

  function handleFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    handleFile(files[0]);
  }

  async function validateSerial() {
    if (!serialNumber.trim()) return;

    try {
      setSerialStatus("checking");

      const res = await fetch("/api/admin/catalogue/check-serial", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ serial: serialNumber.trim() }),
      });

      if (!res.ok) throw new Error("Check failed");

      const data = await res.json();

      if (data.exists) {
        setSerialStatus("invalid");
        onSerialValidated?.(false);
      } else {
        setSerialStatus("valid");
        onSerialValidated?.(true);
      }
    } catch (e) {
      console.error(e);
      setSerialStatus("invalid");
      onSerialValidated?.(false);
    }
  }

  return (
    <div className="flex flex-col gap-6 bg-card-background h-fit overflow-y-auto rounded-3xl">
      <div className="text-5xl md:text-7xl font-light py-1">Entry Details</div>
      <div className="flex flex-col gap-6">
        {/* Serial Number */}
        <div className="flex flex-col">
          <label className="block text-sm mb-2">Serial Number</label>
          <div className="flex items-center gap-2 w-full rounded-full border py-3 px-3 text-2xl border-input-border bg-input-background">
            <Hash size={24} className="text-gray-400" />
            <input
              value={serialNumber}
              readOnly={serialReadOnly}
              onChange={(e) => onChangeSerial(e.target.value)}
              placeholder="8817-ST-2131"
              className="bg-transparent outline-none flex-1 w-full"
            />

            {!serialReadOnly && (
              <button
                type="button"
                onClick={validateSerial}
                disabled={
                  derivedSerialStatus === "checking" || !serialNumber.trim()
                }
                className="text-sm px-3 py-1 rounded-full border border-badge-border flex items-center gap-2 cursor-pointer
                bg-badge-background hover:bg-white
                transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {derivedSerialStatus === "idle" && "Validate"}
                {derivedSerialStatus === "checking" && "Checking…"}
                {derivedSerialStatus === "valid" && (
                  <div className="text-green-600 flex items-center gap-1">
                    <Check size={14} className="text-green-600" />
                    Available
                  </div>
                )}
                {derivedSerialStatus === "invalid" && (
                  <div className="text-rose-600 flex items-center gap-1">
                    <X size={14} className="text-rose-600" />
                    Not available
                  </div>
                )}
              </button>
            )}
          </div>
        </div>

        {/* Name */}
        <div className="flex flex-col">
          <label className="block text-sm mb-2">Name</label>
          <input
            value={name}
            onChange={(e) => onChangeName(e.target.value)}
            placeholder="e.g. Calacatta Viola"
            className="w-full rounded-full border py-3 px-6 text-2xl border-input-border bg-input-background outline-none"
          />
        </div>

        {/* Description */}
        <div className="flex flex-col">
          <label className="block text-sm mb-2">Description</label>
          <textarea
            rows={4}
            value={description}
            placeholder="Type stone description here."
            onChange={(e) => onChangeDescription(e.target.value)}
            className="w-full rounded-4xl border py-3 px-6 text-2xl border-input-border bg-input-background outline-none resize-y min-h-14.5"
          />
        </div>

        {/* Image Upload */}
        <div className="flex flex-col gap-2">
          <label className="block text-sm">Image</label>

          {error && (
            <div className="text-sm text-red-600 flex items-center gap-1">
              <X size={14} />
              {error}
            </div>
          )}

          <div className="flex gap-3 items-start h-40">
            <div className="relative h-full aspect-square rounded-3xl border border-input-border bg-gray-50 flex items-center justify-center overflow-hidden">
              {imageUrl ? (
                <img
                  src={imageUrl}
                  alt="Preview"
                  className="absolute inset-0 w-full h-full object-cover"
                />
              ) : (
                <div className="text-gray-400 flex flex-col items-center gap-1">
                  <ImageIcon size={20} />
                  <span className="text-xs">No image</span>
                </div>
              )}

              {uploading && (
                <div className="absolute inset-0 bg-black/60 flex items-center justify-center text-white text-sm">
                  Uploading…
                </div>
              )}
            </div>

            <div
              className={`
              flex-1 h-full rounded-3xl border-2 border-dashed p-6 cursor-pointer
              transition-colors relative
              ${
                isDragging
                  ? "border-black bg-gray-100"
                  : "border-input-border hover:border-black"
              }
            `}
              onClick={() => inputRef.current?.click()}
              onDragEnter={(e) => {
                e.preventDefault();
                dragCounter.current += 1;
                setIsDragging(true);
              }}
              onDragLeave={(e) => {
                e.preventDefault();
                dragCounter.current -= 1;
                if (dragCounter.current === 0) {
                  setIsDragging(false);
                }
              }}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                dragCounter.current = 0;
                setIsDragging(false);
                handleFiles(e.dataTransfer.files);
              }}
            >
              <div className="flex flex-col items-center justify-center gap-2 text-sm text-text-highlight h-full">
                <div className="bg-input-background p-4 rounded-full">
                  <Upload size={18} />
                </div>
                <div>
                  <span className="font-medium text-foreground">
                    Click to upload
                  </span>{" "}
                  or drag & drop
                </div>
                <div className="text-xs">PNG or JPG • Max 5 MB</div>
              </div>
            </div>
          </div>

          <input
            ref={inputRef}
            type="file"
            accept="image/png,image/jpeg"
            className="hidden"
            onChange={(e) => handleFiles(e.target.files)}
          />
        </div>
      </div>
    </div>
  );
}

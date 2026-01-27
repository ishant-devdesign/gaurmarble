"use client";

import { Hash, Upload, Image as ImageIcon, X, Check } from "lucide-react";
import { useRef, useState } from "react";

export type StepDetailsProps = {
  serialNumber: string;
  name: string;
  description: string;
  imageUrl: string | null;

  onChangeSerial: (v: string) => void;
  onChangeName: (v: string) => void;
  onChangeDescription: (v: string) => void;
  onSelectImage: (file: File) => void;

  serialValid?: boolean;
  serialChecking?: boolean;
  serialFormatValid?: boolean;
  serialReadOnly?: boolean;
};

type SerialStatus =
  | "idle"
  | "checking"
  | "valid"
  | "invalid"
  | "format-invalid";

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
  serialValid = false,
  serialChecking = false,
  serialFormatValid = true,
  serialReadOnly = false,
}: StepDetailsProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const dragCounter = useRef(0);

  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /* =========================
     Image helpers
  ========================= */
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
      // simulate upload latency UI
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

  /* =========================
     Serial pill (driven by parent props)
  ========================= */
  function SerialPill() {
    if (!serialNumber.trim()) {
      return (
        <div className="px-4 py-1.5 rounded-full text-sm bg-gray-100 text-gray-500">
          Waiting…
        </div>
      );
    }

    const base =
      "px-4 py-1.5 rounded-full text-sm font-medium flex items-center gap-2 whitespace-nowrap";

    let status: SerialStatus = "idle";

    if (!serialFormatValid) status = "format-invalid";
    else if (serialChecking) status = "checking";
    else if (serialValid) status = "valid";
    else status = "invalid";

    if (status === "format-invalid") {
      return (
        <div className={`${base} bg-amber-100 text-amber-700`}>
          <X size={14} />
          Invalid format
        </div>
      );
    }

    if (status === "checking") {
      return (
        <div className={`${base} bg-blue-100 text-blue-700`}>
          <span className="animate-pulse">Checking…</span>
        </div>
      );
    }

    if (status === "valid") {
      return (
        <div className={`${base} bg-green-100 text-green-700`}>
          <Check size={14} />
          Available
        </div>
      );
    }

    return (
      <div className={`${base} bg-rose-100 text-rose-700`}>
        <X size={14} />
        Not available
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6 bg-card-background rounded-3xl">
      <div className="text-5xl md:text-7xl font-light py-1">Entry Details</div>

      {/* Serial */}
      <div className="flex flex-col">
        <label className="block text-sm mb-2">Serial Number</label>

        <div className="flex items-center gap-3 w-full rounded-full border py-3 px-4 text-2xl border-input-border bg-input-background">
          <Hash size={24} className="text-gray-400" />

          <input
            value={serialNumber}
            readOnly={serialReadOnly}
            onChange={(e) => {
              // normalize to uppercase (case-insensitive)
              const value = e.target.value.toUpperCase();
              onChangeSerial(value);
            }}
            placeholder="ST-002"
            className="bg-transparent outline-none flex-1"
          />

          {!serialReadOnly && <SerialPill />}
        </div>

        {!serialFormatValid && (
          <div className="text-xs text-amber-700 mt-1">
            Only A–Z, 0–9 and hyphens are allowed
          </div>
        )}
      </div>

      {/* Name */}
      <div className="flex flex-col">
        <label className="block text-sm mb-2">Name</label>
        <input
          value={name}
          onChange={(e) => onChangeName(e.target.value)}
          className="w-full rounded-full border py-3 px-6 text-2xl border-input-border bg-input-background outline-none"
        />
      </div>

      {/* Description */}
      <div className="flex flex-col">
        <label className="block text-sm mb-2">Description</label>
        <textarea
          rows={4}
          value={description}
          onChange={(e) => onChangeDescription(e.target.value)}
          className="w-full rounded-3xl border py-3 px-6 text-2xl border-input-border bg-input-background outline-none"
        />
      </div>

      {/* Image */}
      <div className="flex flex-col gap-2">
        <label className="block text-sm">Image</label>

        {error && (
          <div className="text-sm text-red-600 flex items-center gap-1">
            <X size={14} />
            {error}
          </div>
        )}

        <div className="flex gap-3 items-start h-40">
          <div className="relative h-full aspect-square rounded-3xl border bg-gray-50 flex items-center justify-center overflow-hidden">
            {imageUrl ? (
              <img
                src={imageUrl ?? "/image-placeholder.svg"}
                className="absolute inset-0 w-full h-full object-cover"
              />
            ) : (
              <div className="text-gray-400 flex flex-col items-center gap-1">
                <ImageIcon size={20} />
                <span className="text-xs">No image</span>
              </div>
            )}

            {uploading && (
              <div className="absolute inset-0 bg-black/60 flex items-center justify-center text-white">
                Uploading…
              </div>
            )}
          </div>

          <div
            className={`flex-1 h-full rounded-3xl border-2 border-dashed p-6 cursor-pointer ${
              isDragging ? "border-black bg-gray-100" : "border-input-border"
            }`}
            onClick={() => inputRef.current?.click()}
            onDragEnter={(e) => {
              e.preventDefault();
              dragCounter.current += 1;
              setIsDragging(true);
            }}
            onDragLeave={(e) => {
              e.preventDefault();
              dragCounter.current -= 1;
              if (dragCounter.current === 0) setIsDragging(false);
            }}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              dragCounter.current = 0;
              setIsDragging(false);
              handleFiles(e.dataTransfer.files);
            }}
          >
            <div className="flex flex-col items-center justify-center h-full gap-2">
              <Upload size={18} />
              <div>Click or drag & drop</div>
              <div className="text-xs opacity-70">PNG/JPG • Max 5MB</div>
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
  );
}

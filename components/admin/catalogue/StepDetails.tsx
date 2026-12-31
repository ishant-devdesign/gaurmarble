// components/admin/catalogue/StepDetails.tsx
"use client";

import {
  Hash,
  Camera,
  Upload,
  Image as ImageIcon,
  X,
  Check,
  RotateCcw,
  RefreshCw,
  ZoomIn,
  Sun,
  Contrast as ContrastIcon,
  Droplets,
  Palette,
  Thermometer,
  Pipette,
  RotateCw as RotateIcon,
  FlipHorizontal,
  FlipVertical,
  Save,
} from "lucide-react";
import React, {
  useRef,
  useState,
  useEffect,
  useCallback,
  useMemo,
} from "react";
import { motion, AnimatePresence } from "framer-motion";
import SharedSlider from "./SharedSlider";
import Tooltip from "@/components/ui/Tooltip";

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
  photoAssist?: React.ReactNode;
};

type SerialStatus =
  | "idle"
  | "checking"
  | "valid"
  | "invalid"
  | "format-invalid";

// === CONFIG ===
const MAX_SIZE_MB = 1; // final target <= 1 MB
const MAX_SIZE_BYTES = MAX_SIZE_MB * 1024 * 1024;
const OUTPUT_SIZE = 1024; // final saved square size (pixels)
const PREVIEW_SIZE = 512; // preview canvas px (square)

type ToolKey =
  | "zoom"
  | "brightness"
  | "contrast"
  | "saturation"
  | "tone"
  | "warmth"
  | "tint";

const TOOL_ICONS: Record<ToolKey, any> = {
  zoom: ZoomIn,
  brightness: Sun,
  contrast: ContrastIcon,
  saturation: Droplets,
  tone: Palette,
  warmth: Thermometer,
  tint: Pipette,
};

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
  photoAssist,
}: StepDetailsProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const cameraRef = useRef<HTMLInputElement | null>(null);
  const dragCounter = useRef(0);

  const [isDragging, setIsDragging] = useState(false);
  const [fullScreenDragging, setFullScreenDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Editor states
  const [editingFile, setEditingFile] = useState<File | null>(null);
  const [previewObjectUrl, setPreviewObjectUrl] = useState<string | null>(null);
  const cachedImgRef = useRef<HTMLImageElement | null>(null);

  // transforms
  const [editorZoom, setEditorZoom] = useState(1);
  const [editorRotate, setEditorRotate] = useState(0);
  const [flipH, setFlipH] = useState(false);
  const [flipV, setFlipV] = useState(false);

  // image effect values (shared slider)
  const [brightness, setBrightness] = useState(1);
  const [contrast, setContrast] = useState(1);
  const [saturation, setSaturation] = useState(1);
  // symmetric sliders centered at 0
  const [tone, setTone] = useState(0);
  const [warmth, setWarmth] = useState(0);
  const [tint, setTint] = useState(0);

  // pan uses ref for smooth immediate drawing, state only for occasional rendering
  const panRef = useRef({ x: 0, y: 0 });
  const [pan, setPan] = useState({ x: 0, y: 0 });

  // compression progress
  const [compressProgress, setCompressProgress] = useState(0);

  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const previewContainerRef = useRef<HTMLDivElement | null>(null);

  const [isPanning, setIsPanning] = useState(false);

  const isMobile =
    typeof navigator !== "undefined" &&
    /Mobi|Android/i.test(navigator.userAgent);

  // RAF ref for throttling redraws
  const rafRef = useRef<number | null>(null);
  function scheduleRedraw() {
    if (rafRef.current != null) return;
    rafRef.current = requestAnimationFrame(() => {
      redrawPreview().catch(() => {});
      rafRef.current = null;
    });
  }

  /* ---------------- File validation ---------------- */
  function validateFile(file: File) {
    if (!["image/png", "image/jpeg"].includes(file.type)) {
      return "Only PNG and JPG images are allowed.";
    }
    return null;
  }

  /* ---------------- Canvas helpers ---------------- */
  function canvasToBlob(canvas: HTMLCanvasElement, quality = 0.92) {
    return new Promise<Blob | null>((resolve) => {
      canvas.toBlob((b) => resolve(b), "image/jpeg", quality);
    });
  }

  // draw image onto a canvas with transforms
  async function drawImageToCanvas(
    targetCanvas: HTMLCanvasElement,
    img: HTMLImageElement,
    opts: {
      zoom: number;
      rotate: number;
      flipH: boolean;
      flipV: boolean;
      panX: number;
      panY: number;
      previewSize: number;
    },
  ) {
    const { zoom, rotate, flipH, flipV, panX, panY, previewSize } = opts;
    const ctx = targetCanvas.getContext("2d")!;

    const size = OUTPUT_SIZE;
    targetCanvas.width = size;
    targetCanvas.height = size;

    // background
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, size, size);

    // ✅ Calculate dimensions AFTER rotation to ensure full coverage
    const rad = ((rotate % 360) * Math.PI) / 180;
    const absRad = Math.abs(rad);

    // For rotated images, we need to calculate the bounding box
    const cos = Math.abs(Math.cos(rad));
    const sin = Math.abs(Math.sin(rad));

    const imgRatio = img.width / img.height;
    let baseDrawWidth, baseDrawHeight;

    // Calculate base size to cover the canvas after rotation
    if (imgRatio > 1) {
      // Landscape
      baseDrawHeight = size;
      baseDrawWidth = img.width * (size / img.height);
    } else {
      // Portrait
      baseDrawWidth = size;
      baseDrawHeight = img.height * (size / img.width);
    }

    // Increase size to account for rotation
    const rotatedWidth = baseDrawWidth * cos + baseDrawHeight * sin;
    const rotatedHeight = baseDrawWidth * sin + baseDrawHeight * cos;
    const scale = Math.max(size / rotatedWidth, size / rotatedHeight);

    baseDrawWidth *= scale;
    baseDrawHeight *= scale;

    const drawWidth = baseDrawWidth * zoom;
    const drawHeight = baseDrawHeight * zoom;

    // convert pan from preview -> final scale
    const panScale = size / previewSize;
    const panXFinal = panX * panScale;
    const panYFinal = panY * panScale;

    ctx.save();
    ctx.translate(size / 2 + panXFinal, size / 2 + panYFinal);
    ctx.rotate(rad);
    ctx.scale(flipH ? -1 : 1, flipV ? -1 : 1);
    ctx.drawImage(img, -drawWidth / 2, -drawHeight / 2, drawWidth, drawHeight);
    ctx.restore();
  }

  /* ---------------- Compression utility ---------------- */
  async function compressCanvasToFile(
    sourceCanvas: HTMLCanvasElement,
    originalName = "image.jpg",
    targetBytes = MAX_SIZE_BYTES,
  ) {
    const qualities = [
      0.92, 0.86, 0.78, 0.72, 0.66, 0.6, 0.52, 0.44, 0.36, 0.28,
    ];
    for (let i = 0; i < qualities.length; i++) {
      const q = qualities[i];
      setCompressProgress(Math.round(((i / qualities.length) * 100) as number));
      // let UI breathe
      await new Promise((r) => setTimeout(r, 25));
      const blob = await canvasToBlob(sourceCanvas, q);
      if (!blob) continue;
      if (blob.size <= targetBytes) {
        setCompressProgress(100);
        return new File(
          [blob],
          originalName.replace(/\.[^/.]+$/, "") + ".jpg",
          {
            type: "image/jpeg",
          },
        );
      }
    }

    // last attempt with lowest quality
    const lastBlob = await canvasToBlob(
      sourceCanvas,
      qualities[qualities.length - 1],
    );
    if (lastBlob) {
      setCompressProgress(100);
      return new File(
        [lastBlob],
        originalName.replace(/\.[^/.]+$/, "") + ".jpg",
        {
          type: "image/jpeg",
        },
      );
    }
    return null;
  }

  /* ---------------- File flow ---------------- */
  function handleFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    const file = files[0];
    const validationError = validateFile(file);
    if (validationError) {
      setError(validationError);
      return;
    }
    setError(null);
    setEditingFile(file);
    const url = URL.createObjectURL(file);
    setPreviewObjectUrl(url);
    setEditorZoom(1);
    setEditorRotate(0);
    setFlipH(false);
    setFlipV(false);
    panRef.current = { x: 0, y: 0 };
    setPan({ x: 0, y: 0 });
    setCompressProgress(0);
    cachedImgRef.current = null;
  }

  /* ---------------- Editor Save ---------------- */
  async function handleEditorSave() {
    if (!previewObjectUrl || !editingFile) return;
    setUploading(true);
    setCompressProgress(0);
    try {
      // ensure image is loaded into cachedImgRef
      let img = cachedImgRef.current;
      if (!img) {
        img = new Image();
        img.src = previewObjectUrl;
        // decode helps avoid onload/onerror mess
        await img.decode();
        cachedImgRef.current = img;
      }

      // create final canvas
      const finalCanvas = document.createElement("canvas");
      finalCanvas.width = finalCanvas.height = OUTPUT_SIZE;

      await drawImageToCanvas(finalCanvas, img, {
        zoom: editorZoom,
        rotate: editorRotate,
        flipH,
        flipV,
        panX: panRef.current.x,
        panY: panRef.current.y,
        previewSize: PREVIEW_SIZE,
      });

      const finalFile = await compressCanvasToFile(
        finalCanvas,
        editingFile.name,
        MAX_SIZE_BYTES,
      );
      if (!finalFile) throw new Error("Compression failed");

      onSelectImage(finalFile);

      // update preview to compressed image
      const newUrl = URL.createObjectURL(finalFile);
      if (previewObjectUrl) URL.revokeObjectURL(previewObjectUrl);
      setPreviewObjectUrl(newUrl);

      setEditingFile(null);
      panRef.current = { x: 0, y: 0 };
      setPan({ x: 0, y: 0 });
    } catch (err) {
      console.error("save editor failed", err);
      setError("Failed to process image.");
    } finally {
      setUploading(false);
    }
  }

  /* ---------------- Preview rendering ---------------- */
  const redrawPreview = useCallback(async () => {
    const canvas = previewCanvasRef.current;
    if (!canvas || !previewObjectUrl) return;
    let img = cachedImgRef.current;
    if (!img) {
      img = new Image();
      img.src = previewObjectUrl;
      await img.decode();
      cachedImgRef.current = img;
    }

    const ctx = canvas.getContext("2d")!;
    canvas.width = canvas.height = PREVIEW_SIZE;

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // ✅ Calculate with rotation for full coverage
    const rad = ((editorRotate % 360) * Math.PI) / 180;
    const cos = Math.abs(Math.cos(rad));
    const sin = Math.abs(Math.sin(rad));

    const imgRatio = img.width / img.height;
    let baseDrawWidth, baseDrawHeight;

    if (imgRatio > 1) {
      baseDrawHeight = PREVIEW_SIZE;
      baseDrawWidth = img.width * (PREVIEW_SIZE / img.height);
    } else {
      baseDrawWidth = PREVIEW_SIZE;
      baseDrawHeight = img.height * (PREVIEW_SIZE / img.width);
    }

    const rotatedWidth = baseDrawWidth * cos + baseDrawHeight * sin;
    const rotatedHeight = baseDrawWidth * sin + baseDrawHeight * cos;
    const scale = Math.max(
      PREVIEW_SIZE / rotatedWidth,
      PREVIEW_SIZE / rotatedHeight,
    );

    baseDrawWidth *= scale;
    baseDrawHeight *= scale;

    const drawWidth = baseDrawWidth * editorZoom;
    const drawHeight = baseDrawHeight * editorZoom;

    // clamp pan
    const maxPanX = Math.max(0, (drawWidth - PREVIEW_SIZE) / 2);
    const maxPanY = Math.max(0, (drawHeight - PREVIEW_SIZE) / 2);

    panRef.current.x = Math.max(-maxPanX, Math.min(maxPanX, panRef.current.x));
    panRef.current.y = Math.max(-maxPanY, Math.min(maxPanY, panRef.current.y));
    setPan({ x: panRef.current.x, y: panRef.current.y });

    ctx.save();
    ctx.translate(
      PREVIEW_SIZE / 2 + panRef.current.x,
      PREVIEW_SIZE / 2 + panRef.current.y,
    );
    ctx.rotate(rad);
    ctx.scale(flipH ? -1 : 1, flipV ? -1 : 1);
    ctx.drawImage(img, -drawWidth / 2, -drawHeight / 2, drawWidth, drawHeight);
    ctx.restore();

    ctx.strokeStyle = "rgba(0,0,0,0.06)";
    ctx.lineWidth = 2;
    ctx.strokeRect(0.5, 0.5, PREVIEW_SIZE - 1, PREVIEW_SIZE - 1);
  }, [previewObjectUrl, editorZoom, editorRotate, flipH, flipV]);

  useEffect(() => {
    // redraw when things change (tiny debounce)
    let id: number | undefined;
    if (previewObjectUrl) {
      id = window.setTimeout(() => {
        redrawPreview().catch(() => {});
      }, 8);
    }
    return () => {
      if (id) window.clearTimeout(id);
    };
  }, [previewObjectUrl, editorZoom, editorRotate, flipH, flipV, redrawPreview]);

  /* ---------------- Full-screen drag handlers ---------------- */
  useEffect(() => {
    const onDragEnter = (e: DragEvent) => {
      e.preventDefault();
      dragCounter.current += 1;
      setFullScreenDragging(true);
    };
    const onDragLeave = (e: DragEvent) => {
      e.preventDefault();
      dragCounter.current -= 1;
      if (dragCounter.current <= 0) {
        setFullScreenDragging(false);
        dragCounter.current = 0;
      }
    };
    const onDragOver = (e: DragEvent) => {
      e.preventDefault();
    };
    const onDrop = (e: DragEvent) => {
      e.preventDefault();
      dragCounter.current = 0;
      setFullScreenDragging(false);
      if (e.dataTransfer?.files) {
        handleFiles(e.dataTransfer.files);
      }
    };

    window.addEventListener("dragenter", onDragEnter);
    window.addEventListener("dragleave", onDragLeave);
    window.addEventListener("dragover", onDragOver);
    window.addEventListener("drop", onDrop);

    return () => {
      window.removeEventListener("dragenter", onDragEnter);
      window.removeEventListener("dragleave", onDragLeave);
      window.removeEventListener("dragover", onDragOver);
      window.removeEventListener("drop", onDrop);
    };
  }, []);

  /* ---------------- Pointer panning with requestAnimationFrame ---------------- */
  useEffect(() => {
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    let dragging = false;
    let lastX = 0;
    let lastY = 0;

    function onPointerDown(e: PointerEvent) {
      dragging = true;
      setIsPanning(true);
      lastX = e.clientX;
      lastY = e.clientY;
      try {
        (e.target as Element).setPointerCapture((e as any).pointerId);
      } catch {}
    }
    function onPointerMove(e: PointerEvent) {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      panRef.current.x += dx;
      panRef.current.y += dy;
      // schedule redraw via RAF
      scheduleRedraw();
    }
    function onPointerUp(e: PointerEvent) {
      dragging = false;
      setIsPanning(false);
      try {
        (e.target as Element).releasePointerCapture((e as any).pointerId);
      } catch {}
    }

    canvas.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);

    return () => {
      canvas.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [previewObjectUrl, redrawPreview]);

  // cleanup preview url on unmount
  useEffect(() => {
    return () => {
      if (previewObjectUrl) URL.revokeObjectURL(previewObjectUrl);
    };
  }, [previewObjectUrl]);

  /* ---------------- Serial pill UI ---------------- */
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

  /* ---------------- Tool config ---------------- */
  const TOOL_CONFIG = useMemo(
    () => ({
      zoom: {
        label: "Zoom",
        min: 0,
        max: 100,
        step: 1,
        symmetric: false,
        get: () => (editorZoom - 1) * 100,
        set: (v: number) => setEditorZoom(1 + v / 100),
      },

      brightness: {
        label: "Brightness",
        min: -100,
        max: 100,
        step: 1,
        symmetric: true,
        get: () => (brightness - 1) * 100,
        set: (v: number) => setBrightness(1 + v / 100),
      },

      contrast: {
        label: "Contrast",
        min: -100,
        max: 100,
        step: 1,
        symmetric: true,
        get: () => (contrast - 1) * 100,
        set: (v: number) => setContrast(1 + v / 100),
      },

      saturation: {
        label: "Saturation",
        min: -100,
        max: 100,
        step: 1,
        symmetric: true,
        get: () => (saturation - 1) * 100,
        set: (v: number) => setSaturation(1 + v / 100),
      },

      tone: {
        label: "Tone",
        min: -100,
        max: 100,
        step: 1,
        symmetric: true,
        get: () => tone * 100,
        set: (v: number) => setTone(v / 100),
      },

      warmth: {
        label: "Warmth",
        min: -100,
        max: 100,
        step: 1,
        symmetric: true,
        get: () => warmth * 100,
        set: (v: number) => setWarmth(v / 100),
      },

      tint: {
        label: "Tint",
        min: -100,
        max: 100,
        step: 1,
        symmetric: true,
        get: () => tint * 100,
        set: (v: number) => setTint(v / 100),
      },
    }),
    [editorZoom, brightness, contrast, saturation, tone, warmth, tint],
  );

  const [activeTool, setActiveTool] = useState<ToolKey>("zoom");

  // apply CSS filters to preview canvas container for live visual feedback
  const filterStyle = useMemo(() => {
    const hueRotate = tone * 180;
    const warm = Math.max(-1, Math.min(1, warmth));
    const sepia = Math.max(0, warm); // 0..1
    const tintHue = tint * 60;

    // create a small boost for positive warmth
    const extraSaturate = 1 + sepia * 0.35;
    const extraBrightness = 1 + sepia * 0.03;

    // for negative warmth, nudge towards cool (slight hue shift & desat)
    const coolHue = warm < 0 ? -15 * Math.abs(warm) : 0;
    const coolSaturate = warm < 0 ? 1 - Math.abs(warm) * 0.15 : 1;

    return {
      filter: `
      brightness(${brightness * extraBrightness})
      contrast(${contrast})
      saturate(${saturation * extraSaturate * coolSaturate})
      hue-rotate(${hueRotate + coolHue}deg)
      sepia(${sepia})
      hue-rotate(${tintHue}deg)
    `
        .replace(/\s+/g, " ")
        .trim(),
    };
  }, [brightness, contrast, saturation, tone, warmth, tint]);

  /* ---------------- UI rendering ---------------- */
  return (
    <div className="h-full overflow-y-auto overflow-clip rounded-3xl">
      {/* Full-screen drag overlay */}
      <AnimatePresence>
        {fullScreenDragging && (
          <motion.div
            key="fsdrag"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-40 flex items-center justify-center"
          >
            <motion.div
              className="absolute inset-0 bg-black/40"
              initial={{ backdropFilter: "blur(0px)", opacity: 0 }}
              animate={{ backdropFilter: "blur(6px)", opacity: 1 }}
              exit={{ backdropFilter: "blur(0px)", opacity: 0 }}
              transition={{ duration: 0.22, ease: "easeOut" }}
            />
            <div className="relative z-50 pointer-events-none">
              <div className="bg-white/95 rounded-2xl p-8 border border-gray-200 shadow-xl flex items-center gap-4">
                <Upload size={24} />
                <div>
                  <div className="font-medium">Drop image to upload</div>
                  <div className="text-sm text-gray-500">
                    PNG/JPG • Will be optimized
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="flex flex-col gap-6 bg-card-background rounded-3xl">
        <div className="text-5xl md:text-7xl font-light py-1">
          Entry Details
        </div>

        {/* Image */}
        <div className="flex flex-col gap-2">
          <label className="block text-sm">Stone photo (required)</label>

          {error && (
            <div className="text-sm text-red-600 flex items-center gap-1">
              <X size={14} />
              {error}
            </div>
          )}

          <div className="flex gap-2 items-start h-32 sm:h-40 min-w-0">
            <div className="relative h-full aspect-square rounded-3xl border border-badge-border bg-gray-50 flex items-center justify-center overflow-hidden">
              {previewObjectUrl || imageUrl ? (
                <img
                  src={previewObjectUrl ?? imageUrl ?? "/image-placeholder.svg"}
                  alt={name ? `${name} image` : "Entry image"}
                  className="absolute inset-0 w-full h-full object-cover"
                  style={{
                    filter: `brightness(${brightness}) contrast(${contrast}) saturate(${saturation})`,
                    transform: `${flipH ? "scaleX(-1)" : ""} ${flipV ? "scaleY(-1)" : ""}`,
                  }}
                />
              ) : (
                <div className="text-gray-400 flex flex-col items-center gap-1">
                  <ImageIcon size={20} />
                  <span className="text-xs">No image</span>
                </div>
              )}

              {uploading && (
                <div className="absolute inset-0 bg-black/60 flex items-center justify-center text-white">
                  <div className="flex flex-col items-center gap-2">
                    <div>Uploading…</div>
                    <div className="w-40 h-2 bg-white/20 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-white"
                        style={{ width: `${compressProgress}%` }}
                      />
                    </div>
                    <div className="text-xs opacity-80">
                      {compressProgress}%
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div
              className={`flex-1 h-full min-w-0 rounded-3xl border-2 border-dashed p-2 sm:p-4 cursor-pointer ${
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
              onDragOver={(e) => {
                e.preventDefault();
              }}
              onDrop={(e) => {
                e.preventDefault();
                dragCounter.current = 0;
                setIsDragging(false);
                if (e.dataTransfer?.files) handleFiles(e.dataTransfer.files);
              }}
              role="button"
              aria-label="Choose or drop stone image"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") { e.preventDefault(); inputRef.current?.click(); }
              }}
            >
              <div className="flex flex-col items-center justify-center h-full gap-2">
                <Upload size={18} />
                <div className="text-center">Click or drag & drop</div>
                <div className="text-xs opacity-70 text-center">PNG/JPG</div>
              </div>
            </div>
          </div>

          <input
            ref={inputRef}
            type="file"
            accept="image/png,image/jpeg"
            className="hidden"
            onChange={(e) => { handleFiles(e.target.files); e.target.value = ""; }}
          />
          <input ref={cameraRef} type="file" accept="image/png,image/jpeg" capture="environment" className="hidden" onChange={(e)=>{handleFiles(e.target.files);e.target.value="";}} />
          <button type="button" className="lg:hidden rounded-full border border-badge-border bg-input-background px-4 py-3 flex items-center gap-2 w-fit" onClick={()=>cameraRef.current?.click()}><Camera size={18}/>Take a photo</button>
        </div>
        {photoAssist}

        {/* Serial */}
        <div className="flex flex-col">
          <label htmlFor="serial-input" className="block text-sm mb-2">
            Serial Number
          </label>

          <div className="flex items-center gap-3 w-full rounded-full border py-3 px-4 text-2xl border-input-border bg-input-background">
            <Hash size={24} className="text-gray-400" />

            <input
              id="serial-input"
              value={serialNumber}
              readOnly={serialReadOnly}
              onChange={(e) => {
                const value = e.target.value.toUpperCase();
                onChangeSerial(value);
              }}
              placeholder="ST-002"
              maxLength={80}
              aria-invalid={!serialFormatValid}
              className="bg-transparent outline-none flex-1 min-w-0 w-full"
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
          <label htmlFor="name-input" className="block text-sm mb-2">
            Name
          </label>
          <input
            id="name-input"
            maxLength={200}
            required
            value={name}
            onChange={(e) => onChangeName(e.target.value)}
            className="w-full rounded-full border py-3 px-6 text-2xl border-input-border bg-input-background outline-none"
          />
        </div>

        {/* Description */}
        <div className="flex flex-col">
          <label htmlFor="desc-input" className="block text-sm mb-2">
            Description
          </label>
          <textarea
            id="desc-input"
            maxLength={3000}
            rows={4}
            value={description}
            onChange={(e) => onChangeDescription(e.target.value)}
            className="w-full rounded-4xl border py-3 px-6 text-2xl border-input-border bg-input-background outline-none min-h-14.5"
          />
        </div>

      </div>

      {/* Editor modal */}
      <AnimatePresence>
        {editingFile && previewObjectUrl && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-6"
          >
            <div className="absolute inset-0 bg-black/40" />

            <motion.div
              initial={{ y: 20, scale: 0.98, opacity: 0 }}
              animate={{ y: 0, scale: 1, opacity: 1 }}
              exit={{ y: 20, scale: 0.98, opacity: 0 }}
              transition={{ duration: 0.25 }}
              className="relative w-full max-w-2xl bg-card-background rounded-3xl p-3 z-50"
            >
              <div className="flex items-start justify-between gap-2 mb-2">
                <h3 className="text-3xl font-light px-2">Edit Image</h3>
                <div className="flex items-center gap-2">
                  <Tooltip label="Reset All">
                    <button
                      type="button"
                      onClick={() => {
                        // Reset all transform values
                        setEditorZoom(1);
                        setEditorRotate(0);
                        setFlipH(false);
                        setFlipV(false);

                        // Reset all color adjustment values
                        setBrightness(1);
                        setContrast(1);
                        setSaturation(1);
                        setTone(0);
                        setWarmth(0);
                        setTint(0);

                        // Reset pan
                        panRef.current = { x: 0, y: 0 };
                        setPan({ x: 0, y: 0 });

                        // Redraw
                        redrawPreview().catch(() => {});
                      }}
                      className="rounded-full p-2 hover:bg-input-background"
                    >
                      <RefreshCw size={16} />
                    </button>
                  </Tooltip>

                  <Tooltip label="Close">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingFile(null);
                        if (previewObjectUrl) {
                          URL.revokeObjectURL(previewObjectUrl);
                          setPreviewObjectUrl(null);
                        }
                        cachedImgRef.current = null;
                      }}
                      className="rounded-full p-2 hover:bg-input-background"
                      title="Close"
                    >
                      <X size={16} />
                    </button>
                  </Tooltip>
                </div>
              </div>

              <div className="md:flex gap-3">
                {/* Preview square */}
                <div className="w-full md:w-1/2 flex items-center justify-center">
                  <div
                    className="w-full max-w-sm aspect-square bg-gray-100 rounded-2xl overflow-hidden relative border border-badge-border"
                    ref={previewContainerRef}
                    style={filterStyle}
                  >
                    <canvas
                      ref={previewCanvasRef}
                      width={PREVIEW_SIZE}
                      height={PREVIEW_SIZE}
                      style={{
                        width: "100%",
                        height: "100%",
                        display: "block",
                        touchAction: "none",
                        cursor: isPanning ? "grabbing" : "grab",
                      }}
                    />

                    <div className="absolute left-2 bottom-2 text-xs text-white/90 bg-black/40 px-2 py-1 rounded-full">
                      Square crop preview
                    </div>
                  </div>
                </div>

                {/* Controls */}
                <div className="w-full md:w-1/2 flex flex-col gap-4 justify-between">
                  <div className="w-full flex flex-col justify-start">
                    <div>
                      {/* Shared slider */}
                      <motion.div
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.25 }}
                      >
                        <SharedSlider
                          label={TOOL_CONFIG[activeTool].label}
                          min={TOOL_CONFIG[activeTool].min}
                          max={TOOL_CONFIG[activeTool].max}
                          step={TOOL_CONFIG[activeTool].step}
                          value={TOOL_CONFIG[activeTool].get()}
                          symmetric={TOOL_CONFIG[activeTool].symmetric}
                          onChange={(v) => {
                            TOOL_CONFIG[activeTool].set(v);
                            if (activeTool === "zoom") {
                              setTimeout(
                                () => redrawPreview().catch(() => {}),
                                12,
                              );
                            }
                          }}
                          onReset={() => {
                            switch (activeTool) {
                              case "zoom":
                                setEditorZoom(1);
                                break;
                              case "brightness":
                                setBrightness(1);
                                break;
                              case "contrast":
                                setContrast(1);
                                break;
                              case "saturation":
                                setSaturation(1);
                                break;
                              case "tone":
                                setTone(0);
                                break;
                              case "warmth":
                                setWarmth(0);
                                break;
                              case "tint":
                                setTint(0);
                                break;
                            }
                            if (activeTool === "zoom") {
                              redrawPreview().catch(() => {});
                            }
                          }}
                        />
                      </motion.div>

                      {/* Toolbar: ICON toggle buttons */}
                      <div className="flex gap-2 flex-wrap my-2">
                        {(Object.keys(TOOL_CONFIG) as ToolKey[]).map((k) => {
                          const cfg = TOOL_CONFIG[k];
                          const Icon = TOOL_ICONS[k];
                          const active = k === activeTool;
                          return (
                            <Tooltip key={k} label={cfg.label}>
                              <button
                                type="button"
                                onClick={() => setActiveTool(k)}
                                className={`rounded-full p-3 border border-badge-border transition ${
                                  active
                                    ? "bg-foreground text-white"
                                    : "bg-badge-background hover:bg-input-background"
                                }`}
                              >
                                <Icon size={18} />
                              </button>
                            </Tooltip>
                          );
                        })}

                        {/* 90° rotate button */}
                        <Tooltip label="Rotate 90°">
                          <button
                            type="button"
                            onClick={() => {
                              // Rotate by 90° and reset the slider to 0
                              const newRotation = (editorRotate + 90) % 360;
                              setEditorRotate(newRotation);
                              redrawPreview().catch(() => {});
                            }}
                            className="rounded-full p-3 border bg-badge-background border-badge-border hover:bg-input-background"
                          >
                            <RotateCcw size={18} />
                          </button>
                        </Tooltip>

                        {/* flip quick actions */}
                        <Tooltip label="Flip horizontal">
                          <button
                            type="button"
                            onClick={() => setFlipH((f) => !f)}
                            className="rounded-full p-3 border bg-badge-background border-badge-border hover:bg-input-background"
                          >
                            <FlipHorizontal size={18} />
                          </button>
                        </Tooltip>

                        <Tooltip label="Flip vertical">
                          <button
                            type="button"
                            onClick={() => setFlipV((f) => !f)}
                            className="rounded-full p-3 border bg-badge-background border-badge-border hover:bg-input-background"
                          >
                            <FlipVertical size={18} />
                          </button>
                        </Tooltip>
                      </div>

                      {/* <div className="mt-2 flex gap-2">
                        <div className="text-xs text-gray-500 ml-auto">
                          Output:{" "}
                          <strong>
                            {OUTPUT_SIZE}×{OUTPUT_SIZE}
                          </strong>{" "}
                          JPG (≤ {MAX_SIZE_MB} MB)
                        </div>
                      </div> */}
                    </div>

                    {/* compression progress */}
                    {uploading && (
                      <div className="mt-2">
                        <div className="w-full h-2 bg-gray-200 rounded overflow-hidden">
                          <div
                            className="h-full bg-black"
                            style={{ width: `${compressProgress}%` }}
                          />
                        </div>
                        <div className="text-xs mt-1 text-gray-600">
                          {compressProgress}%
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="mt-4 flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingFile(null);
                        if (previewObjectUrl) {
                          URL.revokeObjectURL(previewObjectUrl);
                          setPreviewObjectUrl(null);
                        }
                        panRef.current = { x: 0, y: 0 };
                        setPan({ x: 0, y: 0 });
                        cachedImgRef.current = null;
                      }}
                      className="flex justify-center items-center gap-2 px-3 py-1.5 text-md rounded-full bg-button-background hover:bg-button-hover-background"
                    >
                      <X size={20} />
                      Cancel
                    </button>

                    <button
                      type="button"
                      onClick={handleEditorSave}
                      disabled={uploading}
                      className="flex justify-center items-center gap-2 px-3 py-1.5 text-md rounded-full bg-black text-white hover:bg-gray-900"
                    >
                      <Save size={20} />
                      {uploading ? "Saving…" : "Save"}
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

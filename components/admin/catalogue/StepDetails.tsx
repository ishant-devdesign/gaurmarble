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
import GalleryPhotoControls from "./GalleryPhotoControls";
import {MAX_STONE_PHOTOS,type GalleryPhoto} from "@/lib/catalogue/gallery";

export type StepDetailsProps = {
  serialNumber: string;
  name: string;
  description: string;
  imageUrl: string | null;

  onChangeSerial: (v: string) => void;
  onChangeName: (v: string) => void;
  onChangeDescription: (v: string) => void;
  onSelectImage: (file: File) => void | Promise<void>;
  galleryPhotos?: GalleryPhoto[];
  onStarPhoto?: (key:string)=>void;
  onRemovePhoto?: (key:string)=>void;
  onMovePhoto?: (key:string,direction:-1|1)=>void;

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
  galleryPhotos, onStarPhoto, onRemovePhoto, onMovePhoto,
  serialValid = false,
  serialChecking = false,
  serialFormatValid = true,
  serialReadOnly = false,
  photoAssist,
}: StepDetailsProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const cameraRef = useRef<HTMLInputElement | null>(null);
  const photoDialogRef=useRef<HTMLDialogElement|null>(null);
  const processingRef=useRef(false);
  const [advancedTools,setAdvancedTools]=useState(false);
  const dragCounter = useRef(0);

  const [isDragging, setIsDragging] = useState(false);
  const [fullScreenDragging, setFullScreenDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Editor states
  const [editingFile, setEditingFile] = useState<File | null>(null);
  const photoQueue=useRef<File[]>([]);
  const [queuedCount,setQueuedCount]=useState(0);
  const atPhotoLimit=(galleryPhotos?.length??0)>=MAX_STONE_PHOTOS;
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
    if(file.size>30*1024*1024)return "Choose a photo smaller than 30 MB.";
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
    if (processingRef.current || editingFile || !files || files.length === 0) return;
    const available=galleryPhotos?MAX_STONE_PHOTOS-galleryPhotos.length:1;
    if(files.length>available){setError(`Choose up to ${available} more photo${available===1?'':'s'}.`);return;}
    const chosen=Array.from(files);
    const invalid=chosen.map(validateFile).find(Boolean);
    if(invalid){setError(invalid);return;}
    photoQueue.current=chosen.slice(1);setQueuedCount(photoQueue.current.length);
    editPhoto(chosen[0]);
  }
  function editPhoto(file:File) {
    if(previewObjectUrl)URL.revokeObjectURL(previewObjectUrl);
    setError(null);
    setEditingFile(file);
    setAdvancedTools(false);
    const url = URL.createObjectURL(file);
    setPreviewObjectUrl(url);
    setEditorZoom(1);
    setEditorRotate(0);
    setFlipH(false);
    setFlipV(false);
    setBrightness(1);setContrast(1);setSaturation(1);setTone(0);setWarmth(0);setTint(0);
    panRef.current = { x: 0, y: 0 };
    setPan({ x: 0, y: 0 });
    setCompressProgress(0);
    cachedImgRef.current = null;
  }

  function closePhotoEditor() {
    if(processingRef.current)return;
    photoQueue.current=[];setQueuedCount(0);
    setEditingFile(null);
    if(previewObjectUrl){URL.revokeObjectURL(previewObjectUrl);setPreviewObjectUrl(null);}
    panRef.current={x:0,y:0};setPan({x:0,y:0});cachedImgRef.current=null;
  }

  useEffect(()=>{
    const dialog=photoDialogRef.current;
    if(editingFile&&previewObjectUrl&&dialog&&!dialog.open)dialog.showModal();
    return()=>{if(dialog?.open)dialog.close();};
  },[editingFile,previewObjectUrl]);

  /* ---------------- Editor Save ---------------- */
  async function handleEditorSave() {
    if (!previewObjectUrl || !editingFile || processingRef.current) return;
    processingRef.current=true;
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

      if(finalFile.size>MAX_SIZE_BYTES)throw new Error("Photo could not be compressed below 1 MB");
      await onSelectImage(finalFile);
      // The parent owns committed local previews and their lifetime.
      const next=photoQueue.current.shift();setQueuedCount(photoQueue.current.length);
      if(next){editPhoto(next);return;}
      if (previewObjectUrl) URL.revokeObjectURL(previewObjectUrl);
      setPreviewObjectUrl(null);
      setEditingFile(null);
      panRef.current = { x: 0, y: 0 };
      setPan({ x: 0, y: 0 });
    } catch (err) {
      console.error("save editor failed", err);
      setError(err instanceof Error?err.message:"Failed to process image.");
    } finally {
      processingRef.current=false;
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
  }, [editingFile,galleryPhotos,previewObjectUrl]);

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
    <div className="min-w-0 rounded-3xl">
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

      <div className="flex flex-col gap-5 md:gap-6 bg-card-background rounded-3xl min-w-0">
        <div className="text-3xl md:text-7xl font-light py-1">
          Entry Details
        </div>

        {/* Image */}
        <div className="flex flex-col gap-2">
          <h2 className="text-base font-medium">{galleryPhotos?"Stone photos":"Stone photo"} <span className="font-normal text-neutral-500">(required)</span></h2>
          <p className="text-sm text-neutral-600">{galleryPhotos?"Add up to six views of the stone. Choose the starred cover for the catalogue card.":"Take a clear photo of the stone face, or choose one already on your phone."}</p>

          {error && (
            <div className="text-sm text-red-600 flex items-center gap-1">
              <X size={14} />
              {error}
            </div>
          )}

          <div className="flex gap-2 items-center min-w-0 h-32 sm:h-40">
            <div className="relative shrink-0 h-24 sm:h-full aspect-square rounded-3xl border border-badge-border bg-gray-50 flex items-center justify-center overflow-hidden">
              {imageUrl ? (
                <img
                  src={imageUrl}
                  alt={name ? `${name} image` : "Entry image"}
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
                  <div className="flex flex-col items-center gap-2">
                    <div>Preparing…</div>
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

            <div className="lg:hidden min-w-0 flex-1 flex flex-col gap-2 justify-center h-full">
              <button type="button" disabled={uploading||atPhotoLimit} className="min-h-12 w-full rounded-2xl bg-black text-white px-3 py-2 text-base font-medium flex items-center justify-center gap-2 focus-visible:ring-2 focus-visible:ring-accent" onClick={()=>cameraRef.current?.click()}><Camera size={20} className="shrink-0"/>Take photo</button>
              <button type="button" disabled={uploading||atPhotoLimit} className="min-h-12 w-full rounded-2xl border border-badge-border bg-input-background px-3 py-2 text-base font-medium flex items-center justify-center gap-2 focus-visible:ring-2 focus-visible:ring-accent" aria-label="Choose photo from gallery" onClick={()=>inputRef.current?.click()}><ImageIcon size={20} className="shrink-0"/>Gallery</button>
            </div>
            <div
              className={`hidden lg:block flex-1 h-full min-w-0 rounded-3xl border-2 border-dashed p-2 sm:p-4 cursor-pointer ${
                isDragging ? "border-black bg-gray-100" : "border-input-border"
              }`}
              onClick={() => !atPhotoLimit&&inputRef.current?.click()}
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
                e.preventDefault(); e.stopPropagation(); setFullScreenDragging(false);
                dragCounter.current = 0;
                setIsDragging(false);
                if (e.dataTransfer?.files) handleFiles(e.dataTransfer.files);
              }}
              role="button"
              aria-label="Choose or drop stone image" aria-disabled={atPhotoLimit}
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") { e.preventDefault(); if(!atPhotoLimit)inputRef.current?.click(); }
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
            multiple={!!galleryPhotos}
            accept="image/png,image/jpeg"
            className="hidden"
            onChange={(e) => { handleFiles(e.target.files); e.target.value = ""; }}
          />
          <input ref={cameraRef} type="file" accept="image/png,image/jpeg" capture="environment" className="hidden" onChange={(e)=>{handleFiles(e.target.files);e.target.value="";}} />
          {galleryPhotos&&onStarPhoto&&onRemovePhoto&&onMovePhoto&&<GalleryPhotoControls photos={galleryPhotos} onStar={onStarPhoto} onRemove={onRemovePhoto} onMove={onMovePhoto} busy={uploading}/>}

        </div>
        {photoAssist}

        <h2 id="manual-stone-details" tabIndex={-1} className="text-lg font-medium scroll-mt-3">Stone details</h2>
        {/* Serial */}
        <div className="flex flex-col">
          <label htmlFor="serial-input" className="block text-base mb-2 font-medium">
            Serial Number
          </label>

          <div className="flex min-h-12 items-center gap-2 w-full rounded-2xl lg:rounded-full border py-3 px-3 text-lg lg:text-2xl border-input-border bg-input-background">
            <Hash size={24} className="text-gray-400" />

            <input
              id="serial-input"
              autoCapitalize="characters" autoCorrect="off" spellCheck={false} enterKeyHint="next"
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
          <label htmlFor="name-input" className="block text-base mb-2 font-medium">
            Name
          </label>
          <input
            id="name-input"
            autoCapitalize="words" enterKeyHint="next"
            maxLength={200}
            required
            value={name}
            onChange={(e) => onChangeName(e.target.value)}
            placeholder="e.g. Mango granite"
            className="w-full min-h-12 rounded-2xl lg:rounded-full border py-3 px-4 text-lg lg:text-2xl border-input-border bg-input-background outline-none focus-visible:ring-2 focus-visible:ring-accent"
          />
        </div>

        {/* Description */}
        <div className="flex flex-col">
          <label htmlFor="desc-input" className="block text-base mb-2 font-medium">
            Description
          </label>
          <textarea
            id="desc-input"
            maxLength={3000}
            rows={4}
            value={description}
            onChange={(e) => onChangeDescription(e.target.value)}
            placeholder="Add a short description, or use Photo assist above"
            className="w-full rounded-2xl lg:rounded-4xl border py-3 px-4 text-base lg:text-2xl border-input-border bg-input-background outline-none min-h-24 focus-visible:ring-2 focus-visible:ring-accent"
          />
        </div>

      </div>

      {/* Native modal stays above the editor and contains keyboard focus. */}
      {editingFile&&previewObjectUrl&&(
        <dialog ref={photoDialogRef} aria-labelledby="image-editor-title" onCancel={event=>{event.preventDefault();closePhotoEditor();}}
          className="m-auto w-[calc(100%-1rem)] max-w-2xl max-h-[calc(100dvh-1rem)] overflow-hidden rounded-3xl border border-badge-border bg-card-background p-0 text-foreground shadow-2xl backdrop:bg-black/40">
            <motion.div
              initial={{ y: 20, scale: 0.98, opacity: 0 }}
              animate={{ y: 0, scale: 1, opacity: 1 }}
              exit={{ y: 20, scale: 0.98, opacity: 0 }}
              transition={{ duration: 0.25 }}
              className="relative flex max-h-[calc(100dvh-1rem)] min-h-0 w-full flex-col gap-2 p-3"
            >
              <div className="flex shrink-0 items-center justify-between gap-2">
                <h3 id="image-editor-title" className="text-xl md:text-3xl font-light px-2">Adjust your photo</h3>
                <div className="flex items-center gap-2">
                  <Tooltip label="Reset All">
                    <button
                      type="button" disabled={uploading} aria-label="Reset photo adjustments"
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
                      className="rounded-full min-h-11 min-w-11 p-2 hover:bg-input-background focus-visible:ring-2 focus-visible:ring-accent"
                    >
                      <RefreshCw size={16} />
                    </button>
                  </Tooltip>

                  <Tooltip label="Close">
                    <button
                      type="button"
                      onClick={closePhotoEditor}
                      className="rounded-full min-h-11 min-w-11 p-2 hover:bg-input-background focus-visible:ring-2 focus-visible:ring-accent"
                      title="Close" aria-label="Close photo editor" disabled={uploading}
                    >
                      <X size={16} />
                    </button>
                  </Tooltip>
                </div>
              </div>

              <div inert={uploading||undefined} className="flex-1 min-h-0 overflow-y-auto overscroll-contain">
              <div className="md:flex gap-3">
                {/* Preview square */}
                <div className="w-full md:w-1/2 flex items-center justify-center">
                  <div
                    className="w-full max-w-[min(72vw,280px)] md:max-w-sm aspect-square bg-gray-100 rounded-2xl overflow-hidden relative border border-badge-border"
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

                <button type="button" aria-expanded={advancedTools} aria-controls="advanced-photo-tools" className="md:hidden w-full min-h-12 rounded-full border border-badge-border px-4 py-2 mt-3 text-base font-medium" onClick={()=>setAdvancedTools(value=>!value)}>{advancedTools?"Hide editing tools":"Show editing tools"}</button>
                {/* Controls */}
                <div id="advanced-photo-tools" className={`w-full md:w-1/2 md:flex flex-col gap-4 justify-between ${advancedTools?"flex":"hidden"}`}>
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

                </div>
              </div>
              </div>
              {queuedCount>0&&<p role="status" className="shrink-0 text-sm text-neutral-600 px-2">{queuedCount} more photo{queuedCount===1?"":"s"} to review. Save each crop to continue.</p>}
              {error&&<p role="alert" className="shrink-0 text-sm text-red-700 px-2">{error}</p>}
              {uploading&&<p role="status" className="shrink-0 text-sm text-neutral-600 px-2">Preparing photo… {compressProgress}%</p>}
              <div className="shrink-0 flex items-center justify-end gap-2 border-t border-badge-border pt-2">
                <button type="button" disabled={uploading} onClick={closePhotoEditor} className="min-h-12 flex-1 md:flex-none flex items-center justify-center gap-2 px-4 rounded-full border border-badge-border bg-input-background text-base"><X size={19}/>Cancel</button>
                <button type="button" onClick={handleEditorSave} disabled={uploading} className="min-h-12 flex-[1.3] md:flex-none flex items-center justify-center gap-2 px-4 rounded-full bg-black text-white text-base font-medium disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-accent"><Save size={19}/>{uploading?"Preparing…":<><span className="md:hidden">Use photo</span><span className="hidden md:inline">Save</span></>}</button>
              </div>
            </motion.div>
        </dialog>
      )}
    </div>
  );
}

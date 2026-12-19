import React, { memo, useEffect, useRef, useState } from "react";
import { ImageItem, PdfOptions } from "../types";
import { calculateGeometry } from "../lib/layout";
import { CopyIcon, EditIcon, GripIcon, RotateIcon, TrashIcon } from "./Icons";

interface ThumbnailSheetProps {
  item: ImageItem;
  pageIndex: number;
  options: PdfOptions;
  isSelected: boolean;
  disabled?: boolean;
  justMoved?: boolean;
  onToggleSelect: (id: string) => void;
  onInspect: (id: string) => void;
  onEdit: (id: string) => void;
  total: number;
  onMove: (id: string, direction: -1 | 1) => void;
  onMoveToTop: (id: string) => void;
  onMoveToBottom: (id: string) => void;
  onMoveToPosition: (id: string, positionOneBased: number) => void;
  onRemove: (id: string) => void;
  onDuplicate: (id: string) => void;
  onRotate: (id: string) => void;
  onCardPointerDown: (
    id: string,
    e: React.PointerEvent,
    cardEl: HTMLElement,
    fromGrip: boolean
  ) => void;
  shouldSuppressInspectClick: () => boolean;
}

function resolveEffectiveMargins(
  opts: PdfOptions
): [number, number, number, number] {
  return opts.customMargins;
}

function hasCustomOverrides(item: ImageItem): boolean {
  return Boolean(item.customOptions && Object.keys(item.customOptions).length > 0);
}

function areMarginsEqual(
  a: [number, number, number, number],
  b: [number, number, number, number]
): boolean {
  return a[0] === b[0] && a[1] === b[1] && a[2] === b[2] && a[3] === b[3];
}

function arePropsEqual(prev: ThumbnailSheetProps, next: ThumbnailSheetProps): boolean {
  if (
    prev.pageIndex !== next.pageIndex ||
    prev.total !== next.total ||
    prev.isSelected !== next.isSelected ||
    Boolean(prev.disabled) !== Boolean(next.disabled) ||
    Boolean(prev.justMoved) !== Boolean(next.justMoved) ||
    prev.item.id !== next.item.id ||
    prev.item.name !== next.item.name ||
    prev.item.objectUrl !== next.item.objectUrl ||
    prev.item.width !== next.item.width ||
    prev.item.height !== next.item.height ||
    prev.item.rotation !== next.item.rotation ||
    Boolean(prev.item.flipH) !== Boolean(next.item.flipH) ||
    Boolean(prev.item.flipV) !== Boolean(next.item.flipV) ||
    prev.item.crop?.x !== next.item.crop?.x ||
    prev.item.crop?.y !== next.item.crop?.y ||
    prev.item.crop?.width !== next.item.crop?.width ||
    prev.item.crop?.height !== next.item.crop?.height ||
    hasCustomOverrides(prev.item) !== hasCustomOverrides(next.item)
  ) {
    return false;
  }

  const prevEff: PdfOptions = { ...prev.options, ...(prev.item.customOptions || {}) };
  const nextEff: PdfOptions = { ...next.options, ...(next.item.customOptions || {}) };
  return (
    prevEff.pageSize === nextEff.pageSize &&
    prevEff.orientation === nextEff.orientation &&
    prevEff.fit === nextEff.fit &&
    prevEff.profile === nextEff.profile &&
    prevEff.marginPreset === nextEff.marginPreset &&
    prevEff.marginMm === nextEff.marginMm &&
    areMarginsEqual(resolveEffectiveMargins(prevEff), resolveEffectiveMargins(nextEff))
  );
}

export const ThumbnailSheet = memo(function ThumbnailSheet({
  item,
  pageIndex,
  options,
  isSelected,
  disabled = false,
  justMoved = false,
  onToggleSelect,
  onInspect,
  onEdit,
  onDuplicate,
  onRotate,
  total,
  onMove,
  onMoveToTop,
  onMoveToBottom,
  onMoveToPosition,
  onRemove,
  onCardPointerDown,
  shouldSuppressInspectClick,
}: ThumbnailSheetProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const menuRef = useRef<HTMLDetailsElement | null>(null);
  const summaryRef = useRef<HTMLElement | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [movePosValue, setMovePosValue] = useState("");

  const itemOptions = React.useMemo(
    (): PdfOptions => ({
      ...options,
      ...(item.customOptions || {}),
    }),
    [
      options.pageSize,
      options.orientation,
      options.fit,
      options.profile,
      options.marginPreset,
      options.marginMm,
      options.customMargins[0],
      options.customMargins[1],
      options.customMargins[2],
      options.customMargins[3],
      item.customOptions?.pageSize,
      item.customOptions?.orientation,
      item.customOptions?.fit,
      item.customOptions?.profile,
      item.customOptions?.marginPreset,
      item.customOptions?.marginMm,
      item.customOptions?.customMargins?.[0],
      item.customOptions?.customMargins?.[1],
      item.customOptions?.customMargins?.[2],
      item.customOptions?.customMargins?.[3],
    ]
  );

  // Calculate layout geometry using the exact shared engine
  const geometry = React.useMemo(() => {
    try {
      return calculateGeometry({
        imageWidth: item.width,
        imageHeight: item.height,
        rotation: item.rotation,
        crop: item.crop,
        options: itemOptions,
      });
    } catch {
      return null;
    }
  }, [
    item.width,
    item.height,
    item.rotation,
    item.crop?.x,
    item.crop?.y,
    item.crop?.width,
    item.crop?.height,
    itemOptions,
  ]);
  const layoutError = !geometry;
  const sheetAspect = geometry
    ? geometry.pageWidthPt / geometry.pageHeightPt
    : 210 / 297;

  const [isVisible, setIsVisible] = React.useState(false);

  useEffect(() => {
    if (!containerRef.current || typeof IntersectionObserver === "undefined") {
      setIsVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setIsVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: "400px" }
    );

    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, []);

  // Close menu on outside click or Escape
  useEffect(() => {
    if (!menuOpen) return;
    function onDocMouseDown(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        menuRef.current.open = false;
        setMenuOpen(false);
      }
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && menuRef.current?.open) {
        e.stopPropagation();
        menuRef.current.open = false;
        setMenuOpen(false);
        summaryRef.current?.focus();
      }
    }
    document.addEventListener("mousedown", onDocMouseDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onDocMouseDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [menuOpen]);

  // Render miniature sheet onto canvas for 100% faithful preview
  useEffect(() => {
    if (!isVisible) return;
    const canvas = canvasRef.current;
    if (!canvas || !geometry) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let isMounted = true;
    const img = new Image();

    img.onload = () => {
      if (!isMounted) return;

      const { pageWidthPt, pageHeightPt, marginsPt, imageRect, cropRect } = geometry!;

      // Display dimensions of thumbnail canvas
      const displayW = 200;
      const scale = displayW / pageWidthPt;
      const displayH = Math.round(pageHeightPt * scale);

      canvas.width = displayW * 2; // 2x for sharp retina rendering
      canvas.height = displayH * 2;
      canvas.style.width = "100%";
      canvas.style.height = "100%";

      const cScale = (displayW * 2) / pageWidthPt;

      // 1. Clean white paper sheet background
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // 2. Faint dashed printable area margins
      const printableX = marginsPt.left * cScale;
      const printableY = marginsPt.top * cScale;
      const printableW = (pageWidthPt - marginsPt.left - marginsPt.right) * cScale;
      const printableH = (pageHeightPt - marginsPt.top - marginsPt.bottom) * cScale;

      ctx.save();
      ctx.strokeStyle = "rgba(79, 110, 84, 0.28)";
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      ctx.strokeRect(printableX, printableY, printableW, printableH);
      ctx.restore();

      // 3. Render rotated and flipped image on intermediate canvas
      const rotation = ((item.rotation % 360) + 360) % 360;
      const isQuarterTurn = rotation === 90 || rotation === 270;
      const turnedWidth = isQuarterTurn ? img.naturalHeight : img.naturalWidth;
      const turnedHeight = isQuarterTurn ? img.naturalWidth : img.naturalHeight;

      const tempCanvas = document.createElement("canvas");
      tempCanvas.width = turnedWidth;
      tempCanvas.height = turnedHeight;
      const tempCtx = tempCanvas.getContext("2d");

      if (tempCtx) {
        tempCtx.translate(turnedWidth / 2, turnedHeight / 2);
        if (item.flipH) tempCtx.scale(-1, 1);
        if (item.flipV) tempCtx.scale(1, -1);
        if (rotation !== 0) {
          tempCtx.rotate((rotation * Math.PI) / 180);
        }
        tempCtx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);

        let sx = 0;
        let sy = 0;
        let sWidth = turnedWidth;
        let sHeight = turnedHeight;

        if (cropRect) {
          sx = cropRect.sx;
          sy = cropRect.sy;
          sWidth = cropRect.sWidth;
          sHeight = cropRect.sHeight;
        }

        // Convert PDF coordinates (y=0 bottom) to Canvas coordinates (y=0 top)
        const canvasImageX = imageRect.x * cScale;
        const canvasImageY = (pageHeightPt - imageRect.y - imageRect.height) * cScale;
        const canvasImageW = imageRect.width * cScale;
        const canvasImageH = imageRect.height * cScale;

        // Clip to printable area
        ctx.save();
        ctx.beginPath();
        ctx.rect(printableX, printableY, printableW, printableH);
        ctx.clip();

        // Draw image
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "medium";
        ctx.drawImage(
          tempCanvas,
          sx,
          sy,
          sWidth,
          sHeight,
          canvasImageX,
          canvasImageY,
          canvasImageW,
          canvasImageH
        );
        ctx.restore();
      }
    };

    img.src = item.objectUrl;

    return () => {
      isMounted = false;
    };
  }, [
    item.objectUrl,
    item.rotation,
    item.flipH,
    item.flipV,
    geometry,
    isVisible,
  ]);

  const closeMenu = () => {
    if (menuRef.current) menuRef.current.open = false;
    setMenuOpen(false);
  };

  const handleSurfacePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled || menuOpen) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const target = e.target as HTMLElement;
    if (
      target.closest(
        ".thumbnail-select, .page-options, .thumbnail-action-row, .drag-grip"
      )
    ) {
      return;
    }
    // On touch, allow normal vertical scrolling unless dragging from the grip handle
    if (e.pointerType === "touch") return;
    const cardEl = containerRef.current;
    if (!cardEl) return;
    onCardPointerDown(item.id, e, cardEl, false);
  };

  const pageNumStr = String(pageIndex + 1).padStart(2, "0");
  const hasCustomSettings = hasCustomOverrides(item);
  const isImageEdited =
    !!item.crop || item.rotation !== 0 || !!item.flipH || !!item.flipV;

  return (
    <div
      ref={containerRef}
      id={`page-card-${item.id}`}
      data-card-id={item.id}
      role="listitem"
      onPointerDown={handleSurfacePointerDown}
      className={`page-card${isSelected ? " selected" : ""}${menuOpen ? " menu-open" : ""}${justMoved ? " just-moved" : ""}${!disabled ? " movable" : ""}`}
      aria-label={`Page ${pageIndex + 1}, ${item.name}`}
    >
      <label className="thumbnail-select">
        <input
          type="checkbox"
          checked={isSelected}
          disabled={disabled}
          onChange={() => onToggleSelect(item.id)}
          aria-label={`Select page ${pageIndex + 1}`}
        />
      </label>

      <button
        type="button"
        className="drag-grip"
        disabled={disabled}
        aria-label={`Drag to move page ${pageIndex + 1}`}
        title="Drag to reorder"
        onPointerDown={(e) => {
          if (disabled) return;
          if (e.pointerType === "mouse" && e.button !== 0) return;
          e.stopPropagation();
          const cardEl = containerRef.current;
          if (cardEl) onCardPointerDown(item.id, e, cardEl, true);
        }}
      >
        <GripIcon className="drag-grip-icon" />
      </button>

      <details
        ref={menuRef}
        className="page-options"
        onToggle={(e) => setMenuOpen(e.currentTarget.open)}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
            event.currentTarget.open = false;
            setMenuOpen(false);
          }
        }}
      >
        <summary
          ref={summaryRef}
          aria-label={`Actions for page ${pageIndex + 1}`}
          title="More page actions"
        >
          ⋮
        </summary>
        <div className="page-options-list">
          <button
            type="button"
            onClick={() => {
              closeMenu();
              onInspect(item.id);
            }}
          >
            Inspect page
          </button>
          <button
            type="button"
            disabled={disabled || pageIndex === 0}
            onClick={() => {
              closeMenu();
              onMoveToTop(item.id);
            }}
          >
            Move to top
          </button>
          <button
            type="button"
            disabled={disabled || pageIndex === 0}
            onClick={() => {
              closeMenu();
              onMove(item.id, -1);
            }}
          >
            Move earlier
          </button>
          <button
            type="button"
            disabled={disabled || pageIndex + 1 === total}
            onClick={() => {
              closeMenu();
              onMove(item.id, 1);
            }}
          >
            Move later
          </button>
          <button
            type="button"
            disabled={disabled || pageIndex + 1 === total}
            onClick={() => {
              closeMenu();
              onMoveToBottom(item.id);
            }}
          >
            Move to bottom
          </button>
          <form
            className="menu-move-form"
            onSubmit={(e) => {
              e.preventDefault();
              const pos = Number.parseInt(movePosValue, 10);
              if (!Number.isFinite(pos) || pos < 1) return;
              setMovePosValue("");
              closeMenu();
              onMoveToPosition(item.id, Math.min(total, pos));
            }}
          >
            <label>
              <span>Position</span>
              <input
                type="number"
                min={1}
                max={total}
                placeholder={`1–${total}`}
                disabled={disabled}
                value={movePosValue}
                onChange={(e) => setMovePosValue(e.target.value)}
              />
            </label>
            <button type="submit" disabled={disabled || !movePosValue}>
              Go
            </button>
          </form>
          <button
            type="button"
            className="page-action-delete"
            disabled={disabled}
            onClick={() => {
              closeMenu();
              onRemove(item.id);
            }}
          >
            <TrashIcon /> Delete page
          </button>
        </div>
      </details>

      {/* Miniature Paper Sheet container */}
      <button
        type="button"
        className="sheet-backdrop thumbnail-preview"
        onClick={() => {
          if (shouldSuppressInspectClick()) return;
          onInspect(item.id);
        }}
        aria-label={`Inspect page ${pageIndex + 1}, ${item.name}`}
      >
        <span
          className="sheet-paper"
          style={{
            aspectRatio: `${sheetAspect}`,
          }}
        >
          {layoutError ? (
            <span className="sheet-error-notice">Margins exceed page</span>
          ) : (
            <canvas ref={canvasRef} className="sheet-canvas" />
          )}
        </span>
      </button>

      {/* Card bottom metadata */}
      <div className="card-meta">
        <span className="card-page-num">{pageNumStr}</span>
        <span className="card-filename" title={item.name}>
          {item.name}
        </span>

        {/* Badges */}
        {hasCustomSettings && (
          <span
            className="card-custom-badge"
            title="Custom per-page document settings applied"
          >
            Custom settings
          </span>
        )}
        {isImageEdited && !hasCustomSettings && (
          <span className="card-edit-badge" title="Image cropped, rotated, or flipped">
            Edited
          </span>
        )}
      </div>
      <div className="thumbnail-action-row">
        <button
          type="button"
          disabled={disabled}
          onClick={() => onEdit(item.id)}
          aria-label={`Edit page ${pageIndex + 1}`}
        >
          <EditIcon />
          <span>Edit</span>
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={() => onDuplicate(item.id)}
          aria-label={`Copy page ${pageIndex + 1}`}
          title="Duplicate this page"
        >
          <CopyIcon />
          <span>Copy</span>
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={() => onRotate(item.id)}
          aria-label={`Rotate page ${pageIndex + 1} clockwise 90 degrees`}
        >
          <RotateIcon />
          <span>Rotate</span>
        </button>
      </div>
    </div>
  );
}, arePropsEqual);

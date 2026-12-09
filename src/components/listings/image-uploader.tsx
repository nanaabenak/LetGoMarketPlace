"use client";

import { useRef, useState } from "react";
import { ImagePlus, Loader2, X } from "lucide-react";
import { appConfig } from "@/config/app";
import { cn } from "@/lib/utils";

export type UploadedImage = { key: string; url: string };

const MAX_BYTES = appConfig.maxImageBytes;
const ALLOWED = ["image/jpeg", "image/png", "image/webp"];

export function ImageUploader({
  initialImages,
  max = appConfig.maxImagesPerListing,
}: {
  initialImages: UploadedImage[];
  max?: number;
}) {
  const [images, setImages] = useState<UploadedImage[]>(initialImages);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  async function uploadFiles(fileList: FileList | File[]) {
    const files = Array.from(fileList);
    if (files.length === 0) return;
    setError(null);

    if (images.length + files.length > max) {
      setError(`You can add up to ${max} photos.`);
      return;
    }
    for (const file of files) {
      if (!ALLOWED.includes(file.type)) {
        setError("Please choose JPEG, PNG or WebP images.");
        return;
      }
      if (file.size > MAX_BYTES) {
        setError(
          `Each photo must be smaller than ${Math.round(MAX_BYTES / (1024 * 1024))} MB.`,
        );
        return;
      }
    }

    const formData = new FormData();
    formData.set("kind", "listing");
    files.forEach((file) => formData.append("files", file));

    setUploading(true);
    try {
      const response = await fetch("/api/uploads", {
        method: "POST",
        body: formData,
      });
      const data = (await response.json().catch(() => ({}))) as {
        files?: UploadedImage[];
        error?: string;
      };
      if (!response.ok || !data.files) {
        setError(data.error ?? "Could not upload those photos. Please try again.");
        return;
      }
      setImages((current) => [...current, ...data.files!].slice(0, max));
    } catch {
      setError("Network error while uploading photos. Please try again.");
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  function remove(key: string) {
    setImages((current) => current.filter((image) => image.key !== key));
  }

  return (
    <div className="space-y-3">
      <input
        type="hidden"
        name="imageKeys"
        value={JSON.stringify(images.map((image) => image.key))}
      />

      {images.length > 0 ? (
        <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {images.map((image, index) => (
            <li
              key={image.key}
              className="group relative aspect-square overflow-hidden rounded-lg border border-line bg-brand-50"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={image.url}
                alt={`Listing photo ${index + 1}`}
                className="h-full w-full object-cover"
              />
              {index === 0 ? (
                <span className="absolute bottom-1 left-1 rounded bg-ink/80 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                  Cover
                </span>
              ) : null}
              <button
                type="button"
                onClick={() => remove(image.key)}
                className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-ink/75 text-white transition hover:bg-red-600"
                aria-label={`Remove photo ${index + 1}`}
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      {images.length < max ? (
        <div
          onDragOver={(event) => {
            event.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragActive(false);
            uploadFiles(event.dataTransfer.files);
          }}
          className={cn(
            "relative flex flex-col items-center justify-center rounded-xl border border-dashed px-4 py-7 text-center transition",
            dragActive
              ? "border-brand-500 bg-brand-50"
              : "border-line bg-paper/60 hover:border-brand-300 hover:bg-brand-50/40",
          )}
        >
          <input
            ref={inputRef}
            id="listing-photos"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            disabled={uploading}
            onChange={(event) => {
              if (event.target.files) uploadFiles(event.target.files);
            }}
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-wait"
            aria-describedby="listing-photos-hint"
          />
          {uploading ? (
            <>
              <Loader2 className="h-6 w-6 animate-spin text-brand-600" aria-hidden="true" />
              <p className="mt-2 text-sm font-medium text-ink">Uploading…</p>
            </>
          ) : (
            <>
              <ImagePlus className="h-6 w-6 text-brand-500" aria-hidden="true" />
              <p className="mt-2 text-sm font-semibold text-ink">
                Add photos
                <span className="font-normal text-muted">
                  {" "}
                  ({images.length}/{max})
                </span>
              </p>
              <p className="mt-1 text-xs text-muted">
                Tap to choose or drag images here. JPEG, PNG or WebP · max{" "}
                {Math.round(MAX_BYTES / (1024 * 1024))} MB each.
              </p>
            </>
          )}
        </div>
      ) : null}

      <p id="listing-photos-hint" className="text-xs text-muted">
        The first photo becomes the cover image. Add clear photos from a few angles.
      </p>

      {error ? (
        <p className="text-xs font-medium text-red-600" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

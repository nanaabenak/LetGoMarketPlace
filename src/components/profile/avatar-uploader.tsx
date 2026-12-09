"use client";

import { useRef, useState } from "react";
import { Camera, Loader2, Trash2 } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { appConfig } from "@/config/app";

const MAX_BYTES = appConfig.maxImageBytes;
const ALLOWED = ["image/jpeg", "image/png", "image/webp"];

export function AvatarUploader({
  name,
  initialKey,
  initialUrl,
}: {
  name: string;
  initialKey: string | null;
  initialUrl: string | null;
}) {
  const [key, setKey] = useState(initialKey ?? "");
  const [url, setUrl] = useState<string | null>(initialUrl);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  async function upload(file: File | undefined) {
    if (!file) return;
    setError(null);
    if (!ALLOWED.includes(file.type)) {
      setError("Choose a JPEG, PNG or WebP image.");
      return;
    }
    if (file.size > MAX_BYTES) {
      setError(
        `Your photo must be smaller than ${Math.round(MAX_BYTES / (1024 * 1024))} MB.`,
      );
      return;
    }

    const formData = new FormData();
    formData.set("kind", "avatar");
    formData.append("file", file);

    setUploading(true);
    try {
      const response = await fetch("/api/uploads", {
        method: "POST",
        body: formData,
      });
      const data = (await response.json().catch(() => ({}))) as {
        files?: { key: string; url: string }[];
        error?: string;
      };
      if (!response.ok || !data.files?.[0]) {
        setError(data.error ?? "Could not upload your photo. Please try again.");
        return;
      }
      setKey(data.files[0].key);
      setUrl(data.files[0].url);
    } catch {
      setError("Network error while uploading. Please try again.");
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-4">
      <input type="hidden" name="profileImageKey" value={key} />
      <div className="relative">
        <Avatar name={name} src={url} size="xl" />
        {uploading ? (
          <span className="absolute inset-0 flex items-center justify-center rounded-full bg-white/75">
            <Loader2 className="h-5 w-5 animate-spin text-brand-600" aria-hidden="true" />
          </span>
        ) : null}
      </div>

      <div className="space-y-2">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={uploading}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line bg-white px-3 text-[13px] font-semibold text-ink shadow-sm transition hover:bg-paper disabled:opacity-60"
          >
            <Camera className="h-4 w-4" aria-hidden="true" />
            {url ? "Change photo" : "Add photo"}
          </button>
          {url ? (
            <button
              type="button"
              onClick={() => {
                setKey("");
                setUrl(null);
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 text-[13px] font-semibold text-red-700 transition hover:bg-red-50"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              Remove
            </button>
          ) : null}
        </div>
        <p className="text-xs text-muted">Optional. JPEG, PNG or WebP up to 5 MB.</p>
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="sr-only"
          onChange={(event) => upload(event.target.files?.[0])}
        />
        {error ? (
          <p className="text-xs font-medium text-red-600" role="alert">
            {error}
          </p>
        ) : null}
      </div>
    </div>
  );
}

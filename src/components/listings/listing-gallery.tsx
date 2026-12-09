"use client";

import { useState } from "react";
import { ImageOff } from "lucide-react";
import { cn } from "@/lib/utils";

type GalleryImage = { id: string; url: string | null; alt: string };

export function ListingGallery({
  images,
  title,
}: {
  images: GalleryImage[];
  title: string;
}) {
  const valid = images.filter((image) => image.url);
  const [active, setActive] = useState(0);
  const current = valid[active];

  if (!current) {
    return (
      <div className="flex aspect-[4/3] items-center justify-center rounded-2xl border border-line bg-brand-50 text-brand-300">
        <ImageOff className="h-12 w-12" aria-hidden="true" />
        <span className="sr-only">No photos available</span>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="overflow-hidden rounded-2xl border border-line bg-brand-50">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={current.url!}
          alt={current.alt || title}
          className="aspect-[4/3] h-full w-full object-cover"
        />
      </div>

      {valid.length > 1 ? (
        <div className="grid grid-cols-5 gap-2">
          {valid.map((image, index) => (
            <button
              key={image.id}
              type="button"
              onClick={() => setActive(index)}
              aria-label={`Show photo ${index + 1} of ${valid.length}`}
              aria-pressed={index === active}
              className={cn(
                "overflow-hidden rounded-lg border-2 bg-brand-50 transition",
                index === active
                  ? "border-brand-600"
                  : "border-transparent opacity-75 hover:opacity-100",
              )}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={image.url!}
                alt=""
                loading="lazy"
                className="aspect-square h-full w-full object-cover"
              />
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

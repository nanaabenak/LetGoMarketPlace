import { NextResponse } from "next/server";
import { isValidStorageKey, getStorage } from "@/lib/storage";
import { storageDriverName } from "@/lib/env";

export const dynamic = "force-dynamic";

const CONTENT_TYPES: Record<string, string> = {
  jpg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};

/**
 * Serves locally stored uploads. In production with S3 enabled, this route
 * redirects to the public or presigned S3 URL instead.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ key: string[] }> },
) {
  const { key } = await params;
  const joined = key.join("/");

  if (!isValidStorageKey(joined)) {
    return new NextResponse("Not found", { status: 404 });
  }

  if (storageDriverName() === "s3") {
    try {
      const url = await getStorage().urlFor(joined);
      return NextResponse.redirect(url, 307);
    } catch {
      return new NextResponse("Not found", { status: 404 });
    }
  }

  const extension = joined.split(".").pop() ?? "";
  const contentType = CONTENT_TYPES[extension];
  if (!contentType) {
    return new NextResponse("Not found", { status: 404 });
  }

  try {
    const buffer = await getStorage().read!(joined);
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Content-Length": String(buffer.byteLength),
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
        "Content-Disposition": "inline",
        "Content-Security-Policy": "default-src 'none'; sandbox",
      },
    });
  } catch {
    return new NextResponse("Not found", { status: 404 });
  }
}

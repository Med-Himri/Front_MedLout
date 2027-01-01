"use client";

import Image from "next/image";
import { cloudinaryLoader, isCloudinary } from "@/utils/cloudinaryImage";

/**
 * Use this for every product photo instead of next/image: the photo comes
 * straight from Cloudinary and does not use Vercel's image limit.
 * (A client component, because a loader function cannot be passed from a
 * server component.)
 */
export function ProductImage({ alt = "", ...props }) {
  return <Image {...props} alt={alt} loader={isCloudinary(props.src) ? cloudinaryLoader : undefined} />;
}

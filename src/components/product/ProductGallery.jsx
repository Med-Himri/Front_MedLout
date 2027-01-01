"use client";

import { useEffect, useState } from "react";
import { ProductImage } from "@/components/product/ProductImage";
import dynamic from "next/dynamic";
import { Box, Package } from "lucide-react";
import { getUniformThumbnail } from "@/utils/cloudinaryImage";
import { TiltCard } from "@/components/TiltCard";
import { hasWebGL } from "@/components/three/webgl";

// The 3D view is loaded only when the visitor opens it.
const ProductBoxScene = dynamic(() => import("@/components/three/ProductBoxScene"), {
  ssr: false,
  loading: () => null,
});

export default function ProductGallery({ mainImage, gallery = [], title }) {
  // All available images: the main one first, then the gallery photos.
  const allImages = [
    ...(mainImage ? [{ url: mainImage }] : []),
    ...gallery.filter((img) => img?.url),
  ];

  const [selectedUrl, setSelectedUrl] = useState(mainImage || allImages[0]?.url);
  const [view3D, setView3D] = useState(false);
  const [can3D, setCan3D] = useState(false);
  // Checked after mount: the server has no WebGL, and both renders must match.
  useEffect(() => {
    setCan3D(hasWebGL());
  }, []);

  return (
    <div>
      <TiltCard key={view3D ? "3d" : "photo"} max={view3D ? 0 : 7} glare={!view3D} className="rounded-2xl">
      <div className="relative aspect-square bg-[#F4F4F5] rounded-2xl border border-[#2A2A2A] overflow-hidden shadow-2xl">
        {view3D ? (
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_40%,#2a2a2a,#121212_70%)]">
            <ProductBoxScene imageUrl={selectedUrl ? getUniformThumbnail(selectedUrl, 1024) : null} title={title} />
          </div>
        ) : selectedUrl ? (
          <ProductImage
            src={getUniformThumbnail(selectedUrl, 1200)}
            alt={title}
            fill
            priority
            sizes="(max-width: 1024px) 100vw, 50vw"
            className="object-contain p-10"
          />
        ) : (
          <Package className="absolute inset-0 m-auto text-[#B4B4B4]" size={64} />
        )}
        {can3D && (
          <button
            type="button"
            onClick={() => setView3D((v) => !v)}
            aria-pressed={view3D}
            className="absolute top-3 right-3 z-10 inline-flex items-center gap-1.5 rounded-full bg-[#121212]/85 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-white border border-[#C41E3A]/60 hover:bg-[#C41E3A] transition-colors"
          >
            <Box size={14} />
            {view3D ? "Photo" : "Vue 3D"}
          </button>
        )}
      </div>
      </TiltCard>

      {allImages.length > 1 && (
        <div className="flex gap-3 mt-4">
          {allImages.map((img, i) => {
            const isActive = img.url === selectedUrl;
            return (
              <button
                key={i}
                type="button"
                onClick={() => setSelectedUrl(img.url)}
                aria-label={`Voir la photo ${i + 1}`}
                aria-pressed={isActive}
                className={`relative w-20 h-20 rounded-xl border bg-[#F4F4F5] overflow-hidden shrink-0 transition-colors ${
                  isActive ? "border-[#C41E3A] border-2" : "border-[#2A2A2A] hover:border-[#C41E3A]/60"
                }`}
              >
                <ProductImage
                  src={getUniformThumbnail(img.url, 300)}
                  alt={`Vue ${i + 1}`}
                  fill
                  sizes="80px"
                  className="object-cover"
                />
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
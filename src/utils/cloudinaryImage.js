/**
 * Inserts a Cloudinary transformation into an existing Cloudinary URL so
 * every product image renders at the same actual pixel dimensions —
 * padded onto a square canvas rather than relying on CSS alone, which
 * can't fully normalize wildly different source aspect ratios.
 *
 * c_pad   = fit the whole image inside the box without cropping
 * w_/h_   = target square size
 * b_white = fills empty space with white (matches your product card background)
 *
 * If the URL isn't a Cloudinary URL (e.g. a local fallback image), it's
 * returned unchanged.
 */
export function getUniformThumbnail(url, size = 800) {
  if (!url || !url.includes("res.cloudinary.com") || !url.includes("/upload/")) {
    return url;
  }

  return url.replace(
    "/upload/",
    `/upload/c_pad,w_${size},h_${size},b_white/`
  );
}

// Every photo is made in these widths only, whatever the screen asks for.
const WIDTHS = [96, 256, 384, 640, 828, 1200];

export function isCloudinary(url) {
  return typeof url === "string" && url.includes("res.cloudinary.com") && url.includes("/upload/");
}

/**
 * next/image loader: Cloudinary resizes and compresses its own photos, so they
 * never go through Vercel's image service (5,000 pictures a month on the free
 * plan; one product page alone could ask for 75).
 *
 * A URL from getUniformThumbnail() keeps its square canvas and is never made
 * bigger than the size asked there. Any other Cloudinary URL is only shrunk.
 */
export function cloudinaryLoader({ src, width }) {
  const step = WIDTHS.find((w) => w >= width) ?? WIDTHS[WIDTHS.length - 1];
  const square = src.match(/\/upload\/c_pad,w_(\d+),h_\d+,b_white\//);
  if (square) {
    const side = Math.min(step, Number(square[1]));
    return src.replace(square[0], `/upload/c_pad,w_${side},h_${side},b_white,f_auto,q_auto:eco/`);
  }
  return src.replace("/upload/", `/upload/c_limit,w_${step},f_auto,q_auto:eco/`);
}

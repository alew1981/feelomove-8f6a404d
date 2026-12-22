/**
 * URLs de la foto principal de la ficha de evento (ImageKit). La usan Producto.tsx y el prerender,
 * que pone en el <head> estático un preload de la foto móvil: así empieza a bajar con el HTML,
 * sin esperar al JS ni a los datos del evento. Las dos URLs tienen que ser idénticas.
 */
const IMAGEKIT_ENDPOINT = "https://ik.imagekit.io/feelomove";
const TM_SUFFIXES = ["_CUSTOM.jpg", "_SOURCE.jpg", "_RECOMENDATION.jpg", "_TABLET_LANDSCAPE_LARGE_16_9.jpg", "_TABLET_LANDSCAPE_3_2.jpg"];

export interface HeroImageUrls {
  src: string;
  srcSet: string;
  showOnMobile: boolean;
  mobileSrc: string | null;
}

export function heroImageUrls(standardUrl?: string | null, largeUrl?: string | null): HeroImageUrls {
  const rawUrl = standardUrl || largeUrl || "/placeholder.svg";
  if (rawUrl === "/placeholder.svg" || rawUrl.startsWith("/")) {
    return { src: rawUrl, srcSet: "", showOnMobile: false, mobileSrc: null };
  }
  let normalizedUrl = rawUrl;
  for (const suffix of TM_SUFFIXES) {
    if (normalizedUrl.includes(suffix)) {
      normalizedUrl = normalizedUrl.replace(suffix, "_TABLET_LANDSCAPE_16_9.jpg");
      break;
    }
  }
  const createUrl = (width: number, quality = 70) => {
    try {
      const path = new URL(normalizedUrl).pathname;
      return `${IMAGEKIT_ENDPOINT}/tr:w-${width},q-${quality},f-auto${path}`;
    } catch {
      return normalizedUrl;
    }
  };
  // Desktop/tablet: srcSet completo. Móvil: una sola imagen pequeña (480px, q60) para no penalizar el LCP.
  return {
    mobileSrc: createUrl(480, 60),
    src: createUrl(640, 70),
    srcSet: `${createUrl(640, 70)} 640w, ${createUrl(800, 70)} 800w, ${createUrl(1200, 70)} 1200w`,
    showOnMobile: false,
  };
}

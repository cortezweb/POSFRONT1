import { useState } from "react";
import { UtensilsCrossed } from "lucide-react";

/**
 * Imagen con carga perezosa y fallback visual limpio cuando la URL falta o falla.
 */
export const SafeImage = ({
  src,
  alt = "",
  className = "",
  fallbackClassName = "",
  iconSize = 24
}) => {
  const [failedSrc, setFailedSrc] = useState(null);

  if (!src || failedSrc === src) {
    return (
      <div
        className={`w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-pizza-red/10 via-orange-50 to-amber-50 text-pizza-red/45 select-none ${fallbackClassName}`}
        aria-label={alt || "Sin imagen"}
      >
        <UtensilsCrossed size={iconSize} strokeWidth={1.75} />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      className={className}
      onError={() => setFailedSrc(src)}
    />
  );
};

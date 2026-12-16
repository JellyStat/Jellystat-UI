import React, { useState } from "react";
import { Blurhash } from "react-blurhash";
import { Image as ImageIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Spinner } from "@/components/ui";

type Props = {
  imageUrl: string;
  /** Tried once if imageUrl fails, before falling back to the placeholder icon. */
  fallbackUrl?: string;
  imageHash?: string | null;
  archived?: boolean;
  width?: number | string;
  height?: number | string;
  PlaceHolderIcon?: React.ElementType;
  onClick?: () => void;
  borderRadius?: number[];
  /** Tailwind aspect class for the image box; defaults to the 2:3 poster ratio. */
  aspectClassName?: string;
};

export default function ItemImage({
  imageUrl,
  fallbackUrl,
  imageHash,
  archived = false,
  width = "100%",
  height = 250,
  PlaceHolderIcon = ImageIcon,
  onClick,
  borderRadius = [8, 0, 0, 0],
  aspectClassName = "aspect-2/3",
}: Props) {
  const [imageError, setImageError] = useState(false);
  const [imageLoaded, setImageLoaded] = useState(false);
  const [useFallback, setUseFallback] = useState(false);
  const src = useFallback && fallbackUrl ? fallbackUrl : imageUrl;
  const radiusStyle = borderRadius.map((r) => `${r}px`).join(" ");
  const { t } = useTranslation("common");

  // A clickable image behaves as a button for keyboard and screen-reader users
  // (a <button> can't hold the block-level layers inside).
  const clickableProps = onClick
    ? {
        role: "button",
        tabIndex: 0,
        onClick,
        onKeyDown: (e: React.KeyboardEvent) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onClick();
          }
        },
      }
    : {};

  return (
    <div
      {...clickableProps}
      className={`relative flex-none overflow-hidden bg-surface-hover transition-colors ${onClick ? "cursor-pointer group focus:outline-none focus-visible:ring-2 focus-visible:ring-primary" : ""}`}
      style={{
        width,
        height,
        borderRadius: radiusStyle,
      }}
    >
      {/* Fallback / Loading Overlay */}
      {(!imageLoaded || imageError) && (
        <div className="absolute inset-0 z-20 flex items-center justify-center overflow-hidden bg-surface">
          {/* Blurhash Background */}
          {imageHash && imageHash.length > 6 && (
            <Blurhash
              hash={imageHash}
              width="100%"
              height="100%"
              resolutionX={32}
              resolutionY={32}
              punch={1}
              style={{ position: "absolute", inset: 0, display: "block", opacity: 0.8 }}
            />
          )}

          {/* Icons & Loading Spinners */}
          <div className="absolute z-30 flex items-center justify-center text-fg-subtle drop-shadow-lg">
            {!imageLoaded && !imageError && (
              <Spinner size={32} className="text-primary" />
            )}
            {!imageLoaded && imageError && !archived && PlaceHolderIcon && <PlaceHolderIcon size={48} className="opacity-30" />}
          </div>
        </div>
      )}

      {/* Actual Image */}

      <div className={`relative w-full ${aspectClassName} overflow-hidden transition-all duration-300 group-hover:shadow-accent/20  group-hover:shadow-lg shrink-0`}>
        {/* Background Image */}
        <img
          className={`absolute inset-0 w-full h-full object-cover transition-transform duration-500 ease-out ${
            imageLoaded ? "opacity-100" : "opacity-0"
          } ${onClick ? "group-hover:scale-105" : ""}`}
          // style={{ backgroundImage: `url('${imageUrl}')` }}
          src={src}
          onError={() => {
            if (fallbackUrl && !useFallback) {
              setUseFallback(true);
              return;
            }
            setImageError(true);
            setImageLoaded(false);
          }}
          onLoad={() => {
            setImageError(false);
            setImageLoaded(true);
          }}
        />

        {/* Inner shadow overlay for depth */}
        <div className="absolute inset-0 ring-1 ring-inset ring-on-media/10 pointer-events-none"></div>

        {/* Archived Badge (if applicable) */}
        {archived && (
          <div className="absolute top-2 right-2 z-20 bg-black/80 backdrop-blur-md text-xs font-bold text-on-media/80 px-2 py-1 rounded-md border border-on-media/10 uppercase tracking-widest shadow-lg">
            {t("common.archived", "Archived")}
          </div>
        )}
      </div>
    </div>
  );
}

import clsx from "clsx";

export const avatarSrc = (photoId: string) => `/api/avatar/${photoId}`;

/**
 * Profilbild oder Emoji. Das Bild skaliert mit der Schriftgröße (em) und passt so überall dorthin,
 * wo vorher das Emoji stand.
 */
export function Avatar({
  emoji,
  photoId,
  className,
  size = 1.45,
}: {
  emoji: string;
  photoId?: string | null;
  className?: string;
  /** Größe des Bildes in em */
  size?: number;
}) {
  if (!photoId) return <span className={className}>{emoji}</span>;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={avatarSrc(photoId)}
      alt=""
      draggable={false}
      className={clsx("inline-block shrink-0 object-contain align-middle", className)}
      style={{ width: `${size}em`, height: `${size}em`, margin: `${-(size - 1) / 2}em 0` }}
    />
  );
}

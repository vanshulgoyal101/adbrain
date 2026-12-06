"use client";

import { useState, type ImgHTMLAttributes } from "react";
import { creativeThumbnailUrl } from "@/lib/creative/thumbnail";

type Props = Omit<ImgHTMLAttributes<HTMLImageElement>, "src"> & { src: string };

/** #3457: a thumbnail that is missing from storage falls back to the full picture once, instead of a broken image. */
export function CreativeThumbnail({ src, alt = "", onError, ...rest }: Props) {
  const thumbnail = creativeThumbnailUrl(src);
  const [failed, setFailed] = useState(false);
  // eslint-disable-next-line @next/next/no-img-element
  return <img {...rest} alt={alt} src={failed ? src : thumbnail} onError={(event) => {
    if (!failed && thumbnail !== src) setFailed(true);
    onError?.(event);
  }} />;
}

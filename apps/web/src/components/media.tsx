"use client";
import Image from "next/image";
import { useEffect, useRef } from "react";
import { isCloudinary, isVideo, videoPoster, videoSmall, videoSource } from "@/lib/content";
import { loaderFor, PHONE } from "@/lib/media";

/**
 * What a <video> of any upload may play, best first: the phone's rendition, the
 * full one and, while Cloudinary is still preparing those, the original file
 * (the browser moves on by itself from one that does not load).
 */
export function VideoSources({ src }: { src: string }) {
  if (!isCloudinary(src)) return <source src={src} />;
  return (
    <>
      <source media={PHONE} src={videoSmall(src)} type="video/mp4" />
      <source src={videoSource(src)} type="video/mp4" />
      <source src={src} />
    </>
  );
}

/** An uploaded image or an MP4/WebM loop that only plays while visible. */
export function Media({
  src,
  alt = "",
  sizes = "100vw",
  priority = false,
  className = "",
}: {
  src: string;
  alt?: string;
  sizes?: string;
  priority?: boolean;
  className?: string;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const moving = !!src && isVideo(src);
  useEffect(() => {
    const element = video.current;
    if (!element || !moving) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) void element.play().catch(() => {});
        else element.pause();
      },
      { threshold: 0.05 },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [moving, src]);
  if (!src) return <span className={"media media-empty " + className} />;
  return moving ? (
    <video
      key={src}
      ref={video}
      className={"media " + className}
      poster={videoPoster(src) || undefined}
      muted
      loop
      playsInline
      preload="metadata"
      aria-label={alt || undefined}
      aria-hidden={alt ? undefined : true}
    >
      <VideoSources src={src} />
    </video>
  ) : (
    <Image
      className={"media " + className}
      src={src}
      {...loaderFor(src)}
      alt={alt}
      fill
      sizes={sizes}
      loading={priority ? "eager" : undefined}
      fetchPriority={priority ? "high" : undefined}
    />
  );
}

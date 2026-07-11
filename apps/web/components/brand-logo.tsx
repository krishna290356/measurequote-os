import Image from "next/image";

import { cn } from "@/lib/utils";

type BrandLogoProps = {
  className?: string;
  imageClassName?: string;
  priority?: boolean;
};

export function BrandLogo({ className, imageClassName, priority = false }: BrandLogoProps) {
  return (
    <div className={cn("relative shrink-0", className)}>
      <Image
        src="/branding/quotexa-logo.png"
        alt="QUOTEXA"
        width={1254}
        height={1254}
        priority={priority}
        className={cn("h-full w-full object-contain", imageClassName)}
      />
    </div>
  );
}

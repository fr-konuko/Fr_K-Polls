"use client";

import { useState } from "react";

interface CandidatePhotoProps {
  name: string;
  url?: string;
}

export function CandidatePhoto({ name, url }: CandidatePhotoProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  if (url && failedUrl !== url) {
    // Serve hosted assets directly; external images do not use the image proxy.
    // eslint-disable-next-line @next/next/no-img-element
    return <img className="candidate-photo" src={url} alt="" width={64} height={64} referrerPolicy="no-referrer" onError={() => setFailedUrl(url)} />;
  }

  return (
    <span className="candidate-photo candidate-initials" aria-hidden="true">
      {name
        .split(/\s+/)
        .slice(0, 2)
        .map((part) => part[0])
        .join("")
        .toUpperCase()}
    </span>
  );
}

export function isCandidateImageUrl(value: string) {
  if (/^\/aspirants\/[a-z0-9_-]+\.(?:jpe?g|png|webp)$/i.test(value)) return true;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !!url.hostname && !url.username && !url.password;
  } catch {
    return false;
  }
}

export function candidateImageUrl(value: unknown) {
  const url = typeof value === "string" ? value.trim() : "";
  return isCandidateImageUrl(url) ? url : "";
}

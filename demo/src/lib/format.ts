export function formatBytes(bytes: number): string {
  return `${(bytes / 1024).toFixed(1)} kB`;
}

export function titleCase(slug: string): string {
  return slug
    .split(/[-_]/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

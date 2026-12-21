const LATEST_RELEASE_API = 'https://api.github.com/repos/mathinraj/SmartSpend-2.0/releases/latest';

/**
 * One-click APK download: redirects to the newest release's APK, so the site never links to where the
 * releases are hosted. `?variant=universal` gives the APK for every processor type; the default
 * (arm64-v8a) fits most phones. The release lookup is cached for 10 minutes (GitHub rate-limits it).
 */
export async function GET(request) {
  const variant = new URL(request.url).searchParams.get('variant') === 'universal' ? 'universal' : 'arm64-v8a';
  try {
    const headers = { Accept: 'application/vnd.github+json' };
    if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
    const res = await fetch(LATEST_RELEASE_API, { headers, next: { revalidate: 600 } });
    if (res.ok) {
      const release = await res.json();
      const asset = (release.assets ?? []).find((a) => a.name.endsWith('.apk') && a.name.includes(variant));
      if (asset) return Response.redirect(asset.browser_download_url, 302);
    }
  } catch {
    // Falls through to the Android page, which offers Google Play.
  }
  return Response.redirect(new URL('/android', request.url), 302);
}

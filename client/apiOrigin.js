const LOCAL_HOSTS = ['localhost', '127.0.0.1'];

// Checks VITE_API_URL while the app is built, so a typing mistake stops the build and not the site.
// Gives the origin, or '' when the API is behind the same address as the page.
export function readApiOrigin(value = '') {
  const address = value.trim();
  if (!address) return '';
  const url = URL.parse(address);
  // URL reads "https:host" as an address too, but fetch would take it for a path.
  const isSafe =
    /^https?:\/\//i.test(address) &&
    url &&
    !url.hostname.includes('*') &&
    (url.protocol === 'https:' || (url.protocol === 'http:' && LOCAL_HOSTS.includes(url.hostname)));
  if (!isSafe || url.href !== `${url.origin}/`) {
    throw new Error(
      'VITE_API_URL must be an address such as https://api.example.com, with nothing after it, ' +
        'or empty. http is only for localhost.'
    );
  }
  return url.origin;
}

// The policy of customHttp.yml, with the API added to what the page may connect to.
export function addApiToPolicy(policy, apiOrigin) {
  if (!apiOrigin) return policy;
  return policy.replace(/connect-src [^;]*/, `connect-src 'self' ${apiOrigin}`);
}

// For a <meta> element, where a browser ignores frame-ancestors and warns about it.
export function toMetaPolicy(policy) {
  return policy.replace(/;\s*frame-ancestors [^;]*/, '');
}

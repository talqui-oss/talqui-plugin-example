/**
 * `pnpm manifest:check [url]` — fetches the served discovery manifest and validates it against the
 * local schema copy (`src/@infra/plugin/manifest.ts`), the hash included. Defaults to the local API.
 * It cannot tell whether the platform's own schema moved on: see the header of that file.
 */
import 'dotenv/config';

import { hashOf, MANIFEST_MEDIA_TYPE, manifestSchema, WELL_KNOWN_PATH } from '@/@infra/plugin/manifest';

const main = async () => {
  const base = (process.argv[2] || `http://localhost:${process.env.PORT || 9050}`).replace(/\/+$/, '');
  const url = base.endsWith(WELL_KNOWN_PATH) ? base : `${base}${WELL_KNOWN_PATH}`;

  const response = await fetch(url, { headers: { Accept: `${MANIFEST_MEDIA_TYPE}, application/json` } });
  if (!response.ok) throw new Error(`${url} answered ${response.status}`);
  const contentType = response.headers.get('content-type') || '';
  if (!contentType.startsWith(MANIFEST_MEDIA_TYPE)) throw new Error(`unexpected content-type "${contentType}"`);

  const manifest = manifestSchema.parse(await response.json());
  const { hash, ...hashable } = manifest;
  if (hashOf(hashable) !== hash) throw new Error('hash does not match the manifest body');

  console.log(JSON.stringify(manifest, null, 2));
  console.log(`\nOK: ${url} serves a valid manifest for ${manifest.plugin.urn}`);
};

main().catch((error) => {
  console.error(`manifest:check failed: ${error.message}`);
  process.exit(1);
});

import { createClient } from '@aws-amplifygen3/backend-client-js';
import type { Database } from '../db.types';

export interface AmplifyConfig {
  url: string;
  publishableKey: string;
}

const PLACEHOLDER_URL_MARKERS = ['example-amplify-gen3', '<tu-app-id>'];
const PLACEHOLDER_KEY_MARKERS = ['pk_xxxxxxxxxxxxxxxxxxxxxxxx', 'hpk_v1.local_placeholder', 'change_me'];

function readEnv(key: string): string {
  const metaVal = (import.meta.env as Record<string, string | undefined>)[key];
  const procVal = typeof process !== 'undefined' ? process.env[key] : undefined;
  return (metaVal || procVal || '').trim();
}

export function getAmplifyConfig(): AmplifyConfig {
  return {
    url: readEnv('AMPLIFY_BACKEND_URL'),
    publishableKey: readEnv('AMPLIFY_BACKEND_PUBLISHABLE_KEY'),
  };
}

export function isAmplifyConfigured(): boolean {
  const { url, publishableKey } = getAmplifyConfig();
  if (!url || !publishableKey) return false;

  const hasPlaceholderUrl = PLACEHOLDER_URL_MARKERS.some((marker) => url.includes(marker));
  const hasPlaceholderKey = PLACEHOLDER_KEY_MARKERS.some((marker) => publishableKey.includes(marker));
  return !hasPlaceholderUrl && !hasPlaceholderKey;
}

export function createAmplifyClient(accessToken?: string) {
  const { url, publishableKey } = getAmplifyConfig();
  if (!url || !publishableKey) {
    throw new Error('AMPLIFY_BACKEND_URL y AMPLIFY_BACKEND_PUBLISHABLE_KEY son obligatorios para conectar con Amplify Gen 3.');
  }

  return createClient<Database>(
    url,
    publishableKey,
    accessToken
      ? {
          webTokenProvider: () => accessToken,
        }
      : undefined
  );
}

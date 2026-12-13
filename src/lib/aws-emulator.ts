import fs from 'node:fs';
import https from 'node:https';
import os from 'node:os';
import path from 'node:path';
import {
  AmplifyGen3Client,
  CreateAppCommand,
  GetAppCommand,
  ListAppsCommand,
} from '@aws-sdk/client-amplifygen3';
import {
  CreateBucketCommand,
  HeadBucketCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { GetCallerIdentityCommand, STSClient } from '@aws-sdk/client-sts';
import { fromIni } from '@aws-sdk/credential-providers';
import { NodeHttpHandler } from '@smithy/node-http-handler';
import type { SessionUser } from './auth';

export interface EmulatorSnapshotItem {
  key: string;
  size: number;
  lastModified: string;
}

export interface EmulatorDashboardInfo {
  active: boolean;
  port: number;
  endpoint: string;
  accountId?: string;
  callerArn?: string;
  amplifyAppName?: string;
  amplifyAppArn?: string;
  bucketName: string;
  snapshotCount?: number;
  error?: string;
}

const DEFAULT_PORT = 9297;
const DEFAULT_APP_NAME = 'nexus-crm-amplify-gen3';
const DEFAULT_BUCKET_NAME = 'nexus-crm-backups';

function readEnv(key: string): string {
  const metaVal = (import.meta.env as Record<string, string | undefined>)[key];
  const procVal = typeof process !== 'undefined' ? process.env[key] : undefined;
  return (procVal || metaVal || '').trim();
}

export function getEmulatorSettings() {
  const portRaw = Number(readEnv('AWS_EMULATOR_PORT') || DEFAULT_PORT);
  const port = Number.isInteger(portRaw) && portRaw > 0 ? portRaw : DEFAULT_PORT;

  // Siempre usar 127.0.0.1 (nunca localhost) para que AWS SDK S3 use path-style según AWS Emulator docs
  const rawEndpoint = readEnv('AWS_ENDPOINT_URL') || `https://127.0.0.1:${port}`;
  const endpoint = rawEndpoint.replace('://localhost:', '://127.0.0.1:');

  const emulatorDir = path.join(os.homedir(), '.aws', 'emulator', String(port));
  const caFile = readEnv('AWS_CA_BUNDLE') || path.join(emulatorDir, 'ca.pem');
  const credentialsFile =
    readEnv('AWS_SHARED_CREDENTIALS_FILE') || path.join(emulatorDir, 'emulator_credentials');
  const bucketName = readEnv('AWS_EMULATOR_S3_BUCKET') || DEFAULT_BUCKET_NAME;
  const enabled = readEnv('AWS_EMULATOR_ENABLED').toLowerCase() !== 'false';

  return {
    enabled,
    port,
    endpoint,
    caFile,
    credentialsFile,
    bucketName,
    region: readEnv('AWS_REGION') || 'us-east-1',
    appName: DEFAULT_APP_NAME,
  };
}

export function isEmulatorAvailable(): boolean {
  const settings = getEmulatorSettings();
  if (!settings.enabled) return false;
  return fs.existsSync(settings.caFile) && fs.existsSync(settings.credentialsFile);
}

function createSdkClients() {
  const settings = getEmulatorSettings();
  const caCert = fs.readFileSync(settings.caFile);
  const requestHandler = new NodeHttpHandler({
    httpsAgent: new https.Agent({ ca: caCert }),
    connectionTimeout: 3000,
    requestTimeout: 5000,
  });

  const baseConfig = {
    endpoint: settings.endpoint,
    region: settings.region,
    disableHostPrefix: true,
    credentials: fromIni({
      filepath: settings.credentialsFile,
      profile: 'default',
    }),
    requestHandler,
  };

  return {
    settings,
    sts: new STSClient(baseConfig),
    amplify: new AmplifyGen3Client(baseConfig),
    s3: new S3Client({
      ...baseConfig,
      forcePathStyle: true,
    }),
  };
}

async function ensureEmulatedApp(amplify: AmplifyGen3Client, appName: string) {
  const listed = await amplify.send(new ListAppsCommand({}));
  const existing = (listed.Apps ?? []).find((app) => app.AppName === appName);

  if (!existing) {
    await amplify.send(
      new CreateAppCommand({
        AppName: appName,
        Backend: {
          MigrationsDirectory: 'migrations',
        },
        DefaultEnvironmentsConfiguration: [
          {
            EnvironmentType: 'PRODUCTION',
            EnvironmentPermissionsConfig: {
              ExecutionRoleArn: 'arn:aws:iam::000000000000:role/nexus-crm-amplify-prod-role',
              PermissionMode: 'SCOPED',
            },
          },
          {
            EnvironmentType: 'PREVIEW',
            EnvironmentPermissionsConfig: {
              ExecutionRoleArn: 'arn:aws:iam::000000000000:role/nexus-crm-amplify-preview-role',
              PermissionMode: 'SCOPED',
            },
          },
        ],
        Tags: {
          Project: 'NexusCRM',
          Environment: 'local-emulator',
        },
      })
    );
  }

  return amplify.send(new GetAppCommand({ AppName: appName }));
}

async function ensureEmulatedBucket(s3: S3Client, bucketName: string) {
  try {
    await s3.send(new HeadBucketCommand({ Bucket: bucketName }));
  } catch {
    await s3.send(new CreateBucketCommand({ Bucket: bucketName }));
  }
}

export async function provisionEmulatedInfra(user: SessionUser) {
  if (user.role !== 'admin') {
    throw new Error('Solo un administrador puede aprovisionar infraestructura emulada.');
  }
  if (!isEmulatorAvailable()) {
    throw new Error('AWS Emulator no está activo en este momento.');
  }

  const { settings, sts, amplify, s3 } = createSdkClients();
  const identity = await sts.send(new GetCallerIdentityCommand({}));
  const app = await ensureEmulatedApp(amplify, settings.appName);
  await ensureEmulatedBucket(s3, settings.bucketName);

  return {
    accountId: identity.Account,
    callerArn: identity.Arn,
    appName: app.AppName,
    appArn: app.AppArn,
    bucketName: settings.bucketName,
  };
}

export async function listEmulatorS3Snapshots(
  user: SessionUser
): Promise<EmulatorSnapshotItem[]> {
  if (user.role !== 'admin' || !isEmulatorAvailable()) {
    return [];
  }

  try {
    const { settings, s3 } = createSdkClients();
    await ensureEmulatedBucket(s3, settings.bucketName);
    const listed = await s3.send(
      new ListObjectsV2Command({
        Bucket: settings.bucketName,
        Prefix: 'snapshots/',
      })
    );

    return (listed.Contents ?? [])
      .filter((item) => Boolean(item.Key))
      .map((item) => ({
        key: item.Key || '',
        size: Number(item.Size || 0),
        lastModified: item.LastModified ? item.LastModified.toISOString() : '',
      }))
      .sort((a, b) => b.lastModified.localeCompare(a.lastModified));
  } catch {
    return [];
  }
}

export async function exportCrmSnapshotToEmulatorS3(
  user: SessionUser,
  snapshot: unknown
): Promise<{ bucket: string; key: string; sizeBytes: number }> {
  if (user.role !== 'admin') {
    throw new Error('Solo el rol admin puede exportar respaldos del CRM hacia S3.');
  }
  if (!isEmulatorAvailable()) {
    throw new Error('AWS Emulator no está en ejecución. Inicia con npm run dev:emulator.');
  }

  const { settings, s3 } = createSdkClients();
  await ensureEmulatedBucket(s3, settings.bucketName);

  const safeTimestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const key = `snapshots/crm-snapshot-${safeTimestamp}.json`;
  const body = JSON.stringify(snapshot, null, 2);

  await s3.send(
    new PutObjectCommand({
      Bucket: settings.bucketName,
      Key: key,
      Body: body,
      ContentType: 'application/json',
    })
  );

  return {
    bucket: settings.bucketName,
    key,
    sizeBytes: Buffer.byteLength(body, 'utf-8'),
  };
}

export async function getEmulatorDashboardInfo(
  user: SessionUser
): Promise<EmulatorDashboardInfo> {
  const settings = getEmulatorSettings();
  if (!isEmulatorAvailable()) {
    return {
      active: false,
      port: settings.port,
      endpoint: settings.endpoint,
      bucketName: settings.bucketName,
    };
  }

  if (user.role !== 'admin') {
    return {
      active: true,
      port: settings.port,
      endpoint: settings.endpoint,
      bucketName: settings.bucketName,
    };
  }

  try {
    const { sts, amplify, s3 } = createSdkClients();
    const [identity, app] = await Promise.all([
      sts.send(new GetCallerIdentityCommand({})),
      ensureEmulatedApp(amplify, settings.appName),
    ]);

    await ensureEmulatedBucket(s3, settings.bucketName);
    const objects = await s3.send(
      new ListObjectsV2Command({
        Bucket: settings.bucketName,
        Prefix: 'snapshots/',
      })
    );

    return {
      active: true,
      port: settings.port,
      endpoint: settings.endpoint,
      accountId: identity.Account,
      callerArn: identity.Arn,
      amplifyAppName: app.AppName,
      amplifyAppArn: app.AppArn,
      bucketName: settings.bucketName,
      snapshotCount: (objects.Contents ?? []).length,
    };
  } catch (err) {
    return {
      active: false,
      port: settings.port,
      endpoint: settings.endpoint,
      bucketName: settings.bucketName,
      error: err instanceof Error ? err.message : 'No se pudo conectar con AWS Emulator',
    };
  }
}

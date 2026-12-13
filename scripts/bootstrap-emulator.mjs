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
  S3Client,
} from '@aws-sdk/client-s3';
import { GetCallerIdentityCommand, STSClient } from '@aws-sdk/client-sts';
import { fromIni } from '@aws-sdk/credential-providers';
import { NodeHttpHandler } from '@smithy/node-http-handler';

const port = Number(process.env.AWS_EMULATOR_PORT || 9297);
const endpoint = (process.env.AWS_ENDPOINT_URL || `https://127.0.0.1:${port}`).replace(
  '://localhost:',
  '://127.0.0.1:'
);
const region = process.env.AWS_REGION || 'us-east-1';
const appName = 'nexus-crm-amplify-gen3';
const bucketName = process.env.AWS_EMULATOR_S3_BUCKET || 'nexus-crm-backups';

const emulatorDir = path.join(os.homedir(), '.aws', 'emulator', String(port));
const caFile = process.env.AWS_CA_BUNDLE || path.join(emulatorDir, 'ca.pem');
const credentialsFile =
  process.env.AWS_SHARED_CREDENTIALS_FILE || path.join(emulatorDir, 'emulator_credentials');

if (!fs.existsSync(caFile) || !fs.existsSync(credentialsFile)) {
  console.error(`No se encontraron certificados/credenciales del emulador en ${emulatorDir}.`);
  console.error('Asegúrate de haber iniciado aws-emulator antes de ejecutar bootstrap.');
  process.exit(1);
}

const requestHandler = new NodeHttpHandler({
  httpsAgent: new https.Agent({ ca: fs.readFileSync(caFile) }),
});

const commonConfig = {
  endpoint,
  region,
  disableHostPrefix: true,
  credentials: fromIni({ filepath: credentialsFile, profile: 'default' }),
  requestHandler,
};

const sts = new STSClient(commonConfig);
const amplify = new AmplifyGen3Client(commonConfig);
const s3 = new S3Client({ ...commonConfig, forcePathStyle: true });

async function main() {
  const identity = await sts.send(new GetCallerIdentityCommand({}));
  console.log(`[emulator] STS Account: ${identity.Account} (${identity.Arn})`);

  const listed = await amplify.send(new ListAppsCommand({}));
  const exists = (listed.Apps ?? []).some((a) => a.AppName === appName);
  if (!exists) {
    await amplify.send(
      new CreateAppCommand({
        AppName: appName,
        Backend: { MigrationsDirectory: 'migrations' },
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
      })
    );
  }
  const app = await amplify.send(new GetAppCommand({ AppName: appName }));
  console.log(`[emulator] Amplify Gen 3 App: ${app.AppName} (${app.AppArn})`);

  try {
    await s3.send(new HeadBucketCommand({ Bucket: bucketName }));
  } catch {
    await s3.send(new CreateBucketCommand({ Bucket: bucketName }));
  }
  console.log(`[emulator] S3 Bucket listo: s3://${bucketName}/`);
}

main().catch((err) => {
  console.error('[emulator] Error durante bootstrap:', err);
  process.exit(1);
});

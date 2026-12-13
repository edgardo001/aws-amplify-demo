/// <reference types="astro/client" />

import type { SessionUser } from './lib/auth';

declare namespace App {
  interface Locals {
    user: SessionUser | null;
  }
}

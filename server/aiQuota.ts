import {createHash} from 'node:crypto';
import {JWT} from 'google-auth-library';

export interface AiQuotaStore { reserve(uid: string, nowMs: number): Promise<void> }
export class AiQuotaExceeded extends Error {
  constructor(public retryAfter: number) { super('AI_QUOTA_LIMIT'); }
}
export class AiQuotaUnavailable extends Error {
  constructor() { super('AI_QUOTA_UNAVAILABLE'); }
}
export const AI_HOURLY_LIMITS = {user: 10, global: 30} as const;
type Fields = Record<string, {integerValue?: string}>;
type Document = {name: string; fields: Fields};
class FirestoreFailure extends Error {
  constructor(public aborted: boolean) { super('FIRESTORE_QUOTA_FAILURE'); }
}

/** Server-only counters: browsers have no permission to read or write this collection. */
export class FirestoreAiQuota implements AiQuotaStore {
  private database: string;
  constructor(projectId: string, databaseId: string, private token: () => Promise<string>, private fetcher: typeof fetch = fetch) {
    if (!/^[a-z][a-z0-9-]{4,62}$/.test(projectId) || !/^(\(default\)|[a-z][a-z0-9-]{2,62})$/.test(databaseId)) throw new AiQuotaUnavailable();
    this.database = `projects/${projectId}/databases/${databaseId}`;
  }
  async reserve(uid: string, nowMs: number): Promise<void> {
    if (!uid || !Number.isSafeInteger(nowMs) || nowMs < 0) throw new AiQuotaUnavailable();
    const window = Math.floor(nowMs / 3600000);
    const retryAfter = Math.max(1,Math.ceil(((window + 1) * 3600000 - nowMs) / 1000));
    const names = [
      `${this.database}/documents/_memora_ai_quota/global`,
      `${this.database}/documents/_memora_ai_quota/u_${createHash('sha256').update(uid).digest('hex')}`,
    ];
    const signal = AbortSignal.timeout(15000);
    try {
      const token = await this.token();
      if (!token) throw new AiQuotaUnavailable();
      const call = async (method: string, body: unknown): Promise<unknown> => {
        const response = await this.fetcher(`https://firestore.googleapis.com/v1/${this.database}/documents:${method}`, {
          method:'POST', headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},
          body:JSON.stringify(body), signal,
        });
        if (!response.ok) {
          // Only known aborted transactions are retried; an uncertain commit must never be repeated.
          const detail = await response.json().catch(() => null);
          throw new FirestoreFailure(response.status === 409 && detail?.error?.status === 'ABORTED');
        }
        return response.json();
      };
      for (let attempt = 0; attempt < 3; attempt++) {
        let transaction: string | null = null;
        try {
          const begin = await call('beginTransaction',{options:{readWrite:{}}}) as {transaction?: unknown};
          if (typeof begin.transaction !== 'string' || !begin.transaction) throw new AiQuotaUnavailable();
          transaction = begin.transaction;
          const rows = await call('batchGet',{documents:names,transaction}) as Array<{found?: Document;missing?: string}>;
          if (!Array.isArray(rows) || rows.length !== names.length) throw new AiQuotaUnavailable();
          const seen = new Set<string>();
          const counts = new Map<string,number>();
          for (const row of rows) {
            const name = row.found?.name ?? row.missing;
            if (!name || !names.includes(name) || seen.has(name)) throw new AiQuotaUnavailable();
            seen.add(name);
            if (row.found) {
              const readInteger = (key: string) => {
                const value = row.found?.fields?.[key]?.integerValue;
                if (typeof value !== 'string' || !/^\d+$/.test(value) || !Number.isSafeInteger(Number(value))) throw new AiQuotaUnavailable();
                return Number(value);
              };
              const previousWindow = readInteger('window');
              const previousCount = readInteger('count');
              // A clock that moves backwards must not reset a counter from the future.
              if (previousWindow > window) throw new AiQuotaUnavailable();
              counts.set(name,previousWindow === window ? previousCount : 0);
            } else counts.set(name,0);
          }
          if (counts.get(names[0])! >= AI_HOURLY_LIMITS.global || counts.get(names[1])! >= AI_HOURLY_LIMITS.user) throw new AiQuotaExceeded(retryAfter);
          const writes = names.map(name => ({update:{name,fields:{
            window:{integerValue:String(window)}, count:{integerValue:String(counts.get(name)! + 1)},
          }}}));
          await call('commit',{transaction,writes});
          return;
        } catch (error) {
          if (transaction && !signal.aborted) {
            // Best effort release of read locks; never roll back user study data.
            await call('rollback',{transaction}).catch(() => {});
          }
          if (error instanceof FirestoreFailure && error.aborted && attempt < 2) continue;
          throw error;
        }
      }
      throw new AiQuotaUnavailable();
    } catch (error) {
      if (error instanceof AiQuotaExceeded) throw error;
      // Do not expose tokens, credentials, remote messages or request payloads.
      throw new AiQuotaUnavailable();
    }
  }
}

export function createConfiguredAiQuota(env: NodeJS.ProcessEnv, projectId: string, databaseId: string): {
  mode: 'memory' | 'firestore' | 'unavailable'; store?: AiQuotaStore;
} {
  // Explicit opt-in permits configuration before deployment without breaking the current service.
  if (!env.AI_QUOTA_STORAGE || env.AI_QUOTA_STORAGE === 'memory') return {mode:'memory'};
  const unavailable = {mode:'unavailable' as const,store:{reserve:async () => {throw new AiQuotaUnavailable();}}};
  if (env.AI_QUOTA_STORAGE !== 'firestore') return unavailable;
  try {
    const credentials = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT_JSON || '');
    if (credentials?.type !== 'service_account' || credentials.project_id !== projectId ||
      typeof credentials.client_email !== 'string' || !credentials.client_email.endsWith('.iam.gserviceaccount.com') ||
      typeof credentials.private_key !== 'string' || !credentials.private_key.includes('BEGIN PRIVATE KEY')) return unavailable;
    const client = new JWT({email:credentials.client_email,key:credentials.private_key,
      scopes:['https://www.googleapis.com/auth/datastore'],transporterOptions:{timeout:8000,retry:false}});
    return {mode:'firestore',store:new FirestoreAiQuota(projectId,databaseId,async () => (await client.getAccessToken()).token || '')};
  } catch { return unavailable; }
}

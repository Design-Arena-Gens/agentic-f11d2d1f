import { Opportunity, StorageDriver } from './types';

const hasUpstash = !!process.env.UPSTASH_REDIS_REST_URL && !!process.env.UPSTASH_REDIS_REST_TOKEN;

class MemoryStorage implements StorageDriver {
  private items: Opportunity[] = [];
  private maxItems: number;
  constructor(maxItems = 500) {
    this.maxItems = maxItems;
  }
  async add(items: Opportunity[]): Promise<void> {
    this.items.unshift(...items);
    if (this.items.length > this.maxItems) {
      this.items = this.items.slice(0, this.maxItems);
    }
  }
  async list(limit = 200): Promise<Opportunity[]> {
    return this.items.slice(0, limit);
  }
  async clear(): Promise<void> {
    this.items = [];
  }
}

class UpstashStorage implements StorageDriver {
  private base: string;
  private token: string;
  private key: string;
  constructor(key = 'opportunities') {
    this.base = process.env.UPSTASH_REDIS_REST_URL as string;
    this.token = process.env.UPSTASH_REDIS_REST_TOKEN as string;
    this.key = key;
  }
  private async call<T>(cmd: string, ...args: string[]): Promise<T> {
    const url = `${this.base}/${cmd}/${args.map((a) => encodeURIComponent(a)).join('/')}`;
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${this.token}` },
      cache: 'no-store',
    });
    if (!res.ok) throw new Error(`Upstash error: ${res.status}`);
    return (await res.json()) as T;
  }
  async add(items: Opportunity[]): Promise<void> {
    if (items.length === 0) return;
    const serialized = items.map((it) => JSON.stringify(it));
    await this.call('lpush', this.key, ...serialized);
    await this.call('ltrim', this.key, '0', '499');
  }
  async list(limit = 200): Promise<Opportunity[]> {
    const { result } = (await this.call<{ result: string[] }>('lrange', this.key, '0', String(limit - 1)));
    return (result || []).map((s) => {
      try {
        return JSON.parse(s) as Opportunity;
      } catch {
        return null as unknown as Opportunity;
      }
    }).filter(Boolean);
  }
  async clear(): Promise<void> {
    await this.call('del', this.key);
  }
}

export const storage: StorageDriver = hasUpstash ? new UpstashStorage() : new MemoryStorage();


export type OpportunityType = 'scholarship' | 'internship';

export interface Opportunity {
  id: string;
  title: string;
  link: string;
  source: string;
  publishedAt?: string;
  type: OpportunityType;
  location?: string;
  remote?: boolean;
  level?: 'bachelor' | 'master' | 'phd' | 'postdoc' | 'highschool' | 'other';
  deadline?: string;
  stipendCurrency?: string;
  stipendAmount?: number;
  description?: string;
  tags?: string[];
}

export interface FeedConfig {
  url: string;
  category: OpportunityType;
  region?: 'europe' | 'algeria' | 'global';
  name?: string;
}

export interface AggregateRequestBody {
  feeds?: FeedConfig[];
  query?: string;
  types?: OpportunityType[];
}

export interface AggregateResponseBody {
  items: Opportunity[];
  meta: {
    total: number;
    sources: number;
  };
}

export interface TelegramUpdate {
  update_id: number;
  message?: {
    message_id: number;
    text?: string;
    caption?: string;
    date: number;
    chat: {
      id: number;
      title?: string;
      type: string;
      username?: string;
    };
    entities?: Array<{ type: string; offset: number; length: number }>;
  };
  channel_post?: TelegramUpdate['message'];
}

export interface StoredItem {
  id: string;
  payload: Opportunity;
  createdAt: number;
}

export interface StorageDriver {
  add(items: Opportunity[]): Promise<void>;
  list(limit?: number): Promise<Opportunity[]>;
  clear(): Promise<void>;
}


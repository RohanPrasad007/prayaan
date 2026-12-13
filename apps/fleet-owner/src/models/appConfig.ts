export interface AppConfig {
  id: string;
  name: string;
  version: string;
  status: 'Online' | 'Ready' | 'Maintenance';
  createdAt: string;
  updatedAt: string;
}

export type CreateAppConfigInput = Omit<AppConfig, 'id' | 'createdAt' | 'updatedAt'>;


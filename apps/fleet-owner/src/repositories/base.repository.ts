export interface IRepository<
  T,
  CreateInput = Partial<T>,
  UpdateInput = Partial<T>,
> {
  getAll(): Promise<T[]>;
  getById(id: string): Promise<T | null>;
  create(data: CreateInput): Promise<T>;
  update(id: string, data: UpdateInput): Promise<T>;
  delete(id: string): Promise<boolean>;
}

/**
 * Creates a repository proxy that delegates all calls to the live API repository.
 */
export function createRepositoryProxy<T extends object>(
  getApiImpl: () => T,
): T {
  return new Proxy({} as T, {
    get(_target, prop) {
      const apiImpl = getApiImpl();
      const value = Reflect.get(apiImpl, prop);
      if (typeof value === 'function') {
        return value.bind(apiImpl);
      }
      return value;
    },
  });
}

import { ConsignmentItem } from '../models';
import { createRepositoryProxy } from './base.repository';
import { apiPoolingRepository } from '@/api/repositories/apiPooling.repository';

export const INVALID_FIT_CONSIGNMENT: ConsignmentItem = {
  id: 'csg-0104',
  displayRef: 'C4',
  publicRef: 'CSG-0104',
  commodity: 'Heavy industrial machinery',
  weightTonnes: 12.0,
  volumeM3: 30,
  origin: 'Cuttack Goods Yard',
  destination: 'Balasore Industrial Area',
};

export type PoolingRepository = typeof apiPoolingRepository;
export const poolingRepository = createRepositoryProxy(
  () => apiPoolingRepository,
);

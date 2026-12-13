import { httpClient } from '../client/httpClient';
import {
  PoolingScenario,
  ConsignmentItem,
  PoolingRejectionRecord,
} from '@/models';

export class ApiPoolingRepository {
  async getScenario(): Promise<PoolingScenario> {
    return httpClient.get<PoolingScenario>('/api/v1/pooling/scenario');
  }

  async saveScenario(scenario: PoolingScenario): Promise<PoolingScenario> {
    return httpClient.post<PoolingScenario>('/api/v1/pooling/scenario', scenario);
  }

  async resetScenario(): Promise<PoolingScenario> {
    return httpClient.post<PoolingScenario>('/api/v1/pooling/reset', {});
  }

  async evaluateFit(params: {
    truckId: string;
    consignment: ConsignmentItem;
  }): Promise<PoolingRejectionRecord> {
    try {
      return await httpClient.post<PoolingRejectionRecord>('/api/v1/pooling/evaluate-fit', {
        truck_id: params.truckId,
        consignment: params.consignment,
      });
    } catch {
      // Local fallback calculation if backend endpoint unavailable
      const scenario = await this.getScenario();
      const truck = scenario.trucks.find((t) => t.id === params.truckId);
      if (!truck) {
        return {
          consignment: params.consignment,
          targetTruckId: params.truckId,
          targetTruckDisplayRef: params.truckId,
          isEligible: false,
          weightEligible: false,
          volumeEligible: false,
          reasons: [`Truck "${params.truckId}" not found in scenario.`],
        };
      }
      const reasons: string[] = [];
      const totalWeight = truck.currentLoad.weightTonnes + params.consignment.weightTonnes;
      const weightEligible = totalWeight <= truck.capacity.payloadTonnes;
      if (!weightEligible) {
        reasons.push(
          `Weight constraint exceeded: ${params.consignment.weightTonnes} t + ${truck.currentLoad.weightTonnes} t aboard = ${totalWeight.toFixed(1)} t > ${truck.capacity.payloadTonnes} t max`
        );
      }
      const totalVolume = truck.currentLoad.volumeM3 + params.consignment.volumeM3;
      const volumeEligible = totalVolume <= truck.capacity.volumeM3;
      if (!volumeEligible) {
        reasons.push(
          `Volume constraint exceeded: ${params.consignment.volumeM3} m³ + ${truck.currentLoad.volumeM3} m³ aboard = ${totalVolume} m³ > ${truck.capacity.volumeM3} m³ usable`
        );
      }
      return {
        consignment: params.consignment,
        targetTruckId: truck.id,
        targetTruckDisplayRef: `${truck.displayRef} (${truck.vehicleRegistration})`,
        isEligible: weightEligible && volumeEligible,
        weightEligible,
        volumeEligible,
        reasons,
      };
    }
  }
}

export const apiPoolingRepository = new ApiPoolingRepository();


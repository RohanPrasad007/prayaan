import {
  apiVehicleRepository,
  ApiVehicleRepository,
} from '@/api/repositories/apiVehicle.repository';
import {
  apiAuthRepository,
  ApiAuthRepository,
} from '@/api/repositories/apiAuth.repository';
import {
  apiOwnerRepository,
  ApiOwnerRepository,
} from '@/api/repositories/apiOwner.repository';
import {
  apiTransportRequestRepository,
  ApiTransportRequestRepository,
} from '@/api/repositories/apiTransportRequest.repository';
import {
  apiDriverRepository,
  ApiDriverRepository,
} from '@/api/repositories/apiDriver.repository';
import {
  apiAssignmentRepository,
  ApiAssignmentRepository,
} from '@/api/repositories/apiAssignment.repository';
import {
  apiDocumentRepository,
  ApiDocumentRepository,
} from '@/api/repositories/apiDocument.repository';
import {
  apiNotificationRepository,
  ApiNotificationRepository,
} from '@/api/repositories/apiNotification.repository';
import {
  apiSubscriptionRepository,
  ApiSubscriptionRepository,
} from '@/api/repositories/apiSubscription.repository';
import {
  apiPoolingRepository,
  ApiPoolingRepository,
} from '@/api/repositories/apiPooling.repository';

export class RepositoryRegistry {
  // API repo getters
  getApiAuth(): ApiAuthRepository {
    return apiAuthRepository;
  }
  getApiOwner(): ApiOwnerRepository {
    return apiOwnerRepository;
  }
  getApiTransportRequest(): ApiTransportRequestRepository {
    return apiTransportRequestRepository;
  }
  getApiVehicle(): ApiVehicleRepository {
    return apiVehicleRepository;
  }
  getApiDriver(): ApiDriverRepository {
    return apiDriverRepository;
  }
  getApiAssignment(): ApiAssignmentRepository {
    return apiAssignmentRepository;
  }
  getApiDocument(): ApiDocumentRepository {
    return apiDocumentRepository;
  }
  getApiNotification(): ApiNotificationRepository {
    return apiNotificationRepository;
  }
  getApiSubscription(): ApiSubscriptionRepository {
    return apiSubscriptionRepository;
  }
  getApiPooling(): ApiPoolingRepository {
    return apiPoolingRepository;
  }
}

export const repositoryRegistry = new RepositoryRegistry();

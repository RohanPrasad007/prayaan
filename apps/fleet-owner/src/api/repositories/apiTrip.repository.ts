import {
  ApiAssignmentRepository,
  apiAssignmentRepository,
  CreateTripPayload,
  RouteStopPayload,
  RouteLegPayload,
  PlanRoadRoutePayload,
  AssignDriverAndVehiclePayload,
  FullDispatchPayload,
} from './apiAssignment.repository';

export type {
  CreateTripPayload,
  RouteStopPayload,
  RouteLegPayload,
  PlanRoadRoutePayload,
  AssignDriverAndVehiclePayload,
  FullDispatchPayload,
};

export class ApiTripRepository extends ApiAssignmentRepository {}

export const apiTripRepository = apiAssignmentRepository;

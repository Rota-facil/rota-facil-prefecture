import { parseISO } from "date-fns";
import { env } from "@/config/env";
import { getToken } from "@/service/auth/TokenService";
import { handleHttpError } from "@/service/HttpErrorService";
import type {
  TripEntity,
  TripRoutePointEntity,
} from "@/types/entites/TripEntity";
import type { Progress } from "@/types/enums/Progress";
import type { PageResponse } from "@/types/response/PageResponse";

interface SpringPageResponse<T> {
  content: T[];
  number: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

interface TripPointResponse {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
}

interface TripResponse {
  id: string;
  name: string;
  reasonOfCancellation?: string | null;
  students: number;
  latitude: number;
  longitude: number;
  wayPointSequence?: string | null;
  distanceTravelEstimated?: number | null;
  durationEstimated?: number | null;
  path?: number[][] | null;
  createdAt: string;
  actualStatus: Progress;
  vehicle: {
    id: string;
    prefectureId: string;
    capacity: number;
    plate: string;
    driver?: {
      id: string;
      name?: string | null;
      email: string;
    } | null;
  };
  route: {
    id: string;
    name: string;
    shift: string;
    going: string;
    return_: string;
    goingFinish: string;
    returnFinish: string;
    institutions: TripPointResponse[];
    boardPoints: TripPointResponse[];
  };
  tripStatus: Array<{
    id: string;
    progress: Progress;
    delay: string;
    description: string;
    createdAt: string;
  }>;
}

export interface CreateTripRequest {
  routeId: string;
  vehicleId: string;
  name?: string;
}

export interface StartTripRequest {
  latitude: number;
  longitude: number;
}

function mapPoint(point: TripPointResponse): TripRoutePointEntity {
  return {
    id: point.id,
    name: point.name,
    latitude: point.latitude,
    longitude: point.longitude,
  };
}

function parseTripDate(value: string): Date {
  // LocalDate has no timezone: keep its calendar day in the user's timezone.
  return /^\d{4}-\d{2}-\d{2}$/.test(value) ? parseISO(value) : new Date(value);
}

function formatTripDate(value: string): string {
  const date = parseTripDate(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(date);
}

function mapTrip(response: TripResponse): TripEntity {
  return {
    id: response.id,
    code: `V-${response.id.slice(0, 4).toUpperCase()}`,
    prefectureId: response.vehicle.prefectureId,
    name: response.name,
    reasonOfCancellation: response.reasonOfCancellation ?? undefined,
    vehicle: {
      id: response.vehicle.id,
      prefectureId: response.vehicle.prefectureId,
      capacity: response.vehicle.capacity,
      plate: response.vehicle.plate,
      createdAt: new Date(),
      driver: response.vehicle.driver
        ? {
            id: response.vehicle.driver.id,
            name: response.vehicle.driver.name ?? response.vehicle.driver.email,
            email: response.vehicle.driver.email,
            cpf: "",
            prefecture: { id: response.vehicle.prefectureId, name: "" },
          }
        : null,
    },
    route: {
      id: response.route.id,
      code: `R-${response.route.id.slice(0, 4).toUpperCase()}`,
      name: response.route.name,
      shift: response.route.shift,
      going: response.route.going.slice(0, 5),
      return_: response.route.return_.slice(0, 5),
      goingFinish: response.route.goingFinish.slice(0, 5),
      returnFinish: response.route.returnFinish.slice(0, 5),
      institutions: response.route.institutions.map(mapPoint),
      boardPoints: response.route.boardPoints.map(mapPoint),
    },
    actualStatus: response.actualStatus,
    students: response.students,
    expectedStudents: response.vehicle.capacity,
    latitude: response.latitude,
    longitude: response.longitude,
    createdAt: parseTripDate(response.createdAt),
    startedAtLabel: formatTripDate(response.createdAt),
    tripStatus: response.tripStatus.map((status) => ({
      id: status.id,
      progress: status.progress,
      delay: status.delay,
      description: status.description,
      createdAt: new Date(status.createdAt),
    })),
    wayPointSequence: response.wayPointSequence ?? undefined,
    distanceTravelEstimated: response.distanceTravelEstimated ?? undefined,
    durationEstimated: response.durationEstimated ?? undefined,
    path: response.path ?? undefined,
  };
}

export async function fetchTripDetails(tripId: string): Promise<TripEntity> {
  const response = await fetch(`${env.WEB_BASE_URL}/trips/${tripId}`, {
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${getToken()}`,
    },
  });

  if (!response.ok) {
    await handleHttpError(response, "Erro ao carregar detalhes da viagem");
  }

  return mapTrip((await response.json()) as TripResponse);
}

export async function listActiveTrips(): Promise<TripEntity[]> {
  const response = await fetch(`${env.WEB_BASE_URL}/trips/today`, {
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${getToken()}`,
    },
  });

  if (!response.ok) {
    await handleHttpError(response, "Erro ao listar viagens em andamento");
  }

  const data = (await response.json()) as TripResponse[];
  return data.map(mapTrip);
}

export async function listTrips(
  page: number,
  size: number,
): Promise<PageResponse<TripEntity>> {
  const response = await fetch(`${env.WEB_BASE_URL}/trips/today`, {
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${getToken()}`,
    },
  });

  if (!response.ok) {
    await handleHttpError(response, "Erro ao listar viagens");
  }

  const data = (await response.json()) as SpringPageResponse<TripResponse>;

  return {
    content: data.content.map(mapTrip),
    page: {
      size: data.size,
      number: data.number,
      totalElements: data.totalElements,
      totalPages: data.totalPages,
    },
  };
}

export async function createTrip(request: CreateTripRequest): Promise<void> {
  const response = await fetch(`${env.WEB_BASE_URL}/trips`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${getToken()}`,
    },
    body: JSON.stringify(request),
  });

  if (!response.ok) {
    await handleHttpError(response, "Erro ao criar viagem");
  }
}

export async function startTrip(tripId: string): Promise<TripEntity> {
  const request: StartTripRequest = {
    latitude: -6.15814555635142,
    longitude: -37.766544839894244,
  };

  const response = await fetch(`${env.WEB_BASE_URL}/trips/${tripId}/init`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${getToken()}`,
    },
    body: JSON.stringify(request),
  });

  if (!response.ok) {
    await handleHttpError(response, "Erro ao iniciar viagem");
  }

  return mapTrip((await response.json()) as TripResponse);
}

export async function deleteTrip(tripId: string): Promise<void> {
  const response = await fetch(`${env.WEB_BASE_URL}/trips/${tripId}`, {
    method: "DELETE",
    headers: {
      Authorization: `Bearer ${getToken()}`,
    },
  });

  if (!response.ok) {
    await handleHttpError(response, "Erro ao excluir viagem");
  }
}

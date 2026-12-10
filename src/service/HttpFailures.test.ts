import { describe, expect, test } from "vitest";
import { mockHttp } from "../test/http.test-support";
import type { RouteEntity } from "../types/entites/RouteEntity";
import { listAudits } from "./AuditService";
import {
  createBoardPoint,
  listBoardPoints,
  updateBoardPoint,
} from "./BoardPointService";
import {
  evaluateDriverDocument,
  uploadDriverCnh,
  uploadDriverPhoto,
} from "./DriverDocumentService";
import { listEntityPhotos, uploadEntityPhoto } from "./EntityPhotoService";
import {
  deleteRouteHeatMap,
  listRouteHeatMapPoints,
  listRouteHeatMaps,
} from "./HeatMapService";
import {
  listInstitutionPhotos,
  uploadInstitutionPhoto,
} from "./InstitutionPhotoService";
import {
  createInstitution,
  listInstitutionsPage,
  updateInstitution,
} from "./InstitutionService";
import { updateCurrentUser, uploadCurrentUserPhoto } from "./ProfileService";
import { addRoute, listRoutes, updateRoute } from "./RouteService";
import { evaluateStudentEnrollmentCertificate } from "./StudentDocumentService";
import { createTrip, listTrips } from "./TripService";
import { listUserPhotos } from "./UserPhotoService";
import { listStudents } from "./UserService";
import {
  createVehicle,
  deleteVehicle,
  listVehicles,
  updateVehicle,
  updateVehicleDriver,
} from "./VehicleService";

const { fetchMock, toastError } = mockHttp();
const place = { name: "Escola Aurora", latitude: -6.78, longitude: -38.55 };
const vehicle = { plate: "ABC1D23", capacity: 24, driverId: null };
const file = new File(["documento de teste"], "documento.pdf", {
  type: "application/pdf",
});
const route: RouteEntity = {
  id: "rota-1",
  code: "R-0001",
  name: "Linha da Escola",
  shift: "MORNING",
  going: "07:00",
  goingFinish: "08:00",
  return_: "12:00",
  returnFinish: "13:00",
  daysOfWeek: [],
  institutions: [],
  boardPoints: [],
  vehicles: [],
  status: "ACTIVE",
  updatedAtLabel: "Cadastrada",
};
const routeRequest = {
  ...route,
  vehicles: [],
  institutions: [],
  boardPoints: [],
};

// A resposta de erro contém JSON válido: ignorar response.ok não pode se
// confundir com uma rejeição incidental causada por um JSON inválido.
describe.each([
  ["listar auditoria", () => listAudits(), "Erro ao listar auditoria"],
  [
    "listar pontos",
    () => listBoardPoints(0, 10),
    "Erro ao listar pontos de embarque",
  ],
  [
    "criar ponto",
    () => createBoardPoint(place),
    "Erro ao criar ponto de embarque",
  ],
  [
    "editar ponto",
    () => updateBoardPoint("ponto-1", place),
    "Erro ao atualizar ponto de embarque",
  ],
  [
    "listar instituições",
    () => listInstitutionsPage(0, 10),
    "Erro ao listar instituições",
  ],
  [
    "criar instituição",
    () => createInstitution(place),
    "Erro ao criar instituição",
  ],
  [
    "editar instituição",
    () => updateInstitution("escola-1", place),
    "Erro ao atualizar instituição",
  ],
  [
    "enviar CNH",
    () => uploadDriverCnh("motorista-1", file),
    "Erro ao enviar documento",
  ],
  [
    "enviar foto do motorista",
    () => uploadDriverPhoto("motorista-1", file),
    "Erro ao enviar documento",
  ],
  [
    "avaliar CNH",
    () => evaluateDriverDocument("documento-1", "APPROVED"),
    "Erro ao avaliar documento",
  ],
  [
    "avaliar matrícula",
    () => evaluateStudentEnrollmentCertificate("documento-1", "REJECTED"),
    "Erro ao avaliar comprovante de matrícula",
  ],
  [
    "listar fotos do veículo",
    () => listEntityPhotos("vehicles", "veiculo-1"),
    "Erro ao buscar foto",
  ],
  [
    "enviar foto do veículo",
    () => uploadEntityPhoto("vehicles", "veiculo-1", file),
    "Erro ao salvar foto",
  ],
  [
    "listar fotos da instituição",
    () => listInstitutionPhotos("escola-1"),
    "Erro ao buscar foto da instituição",
  ],
  [
    "enviar foto da instituição",
    () => uploadInstitutionPhoto("escola-1", file),
    "Erro ao salvar foto da instituição",
  ],
  [
    "atualizar perfil",
    () =>
      updateCurrentUser({
        name: "Ana Silva",
        email: "ana@example.test",
        cpf: "123.456.789-00",
      }),
    "Não foi possível atualizar seu perfil",
  ],
  [
    "enviar foto do perfil",
    () => uploadCurrentUserPhoto(file),
    "Não foi possível atualizar sua foto",
  ],
  [
    "consultar pontos do mapa",
    () => listRouteHeatMapPoints(route.id),
    "Erro ao carregar pontos do mapa de calor",
  ],
  [
    "listar mapas",
    () => listRouteHeatMaps(route),
    "Erro ao listar mapas de calor da rota",
  ],
  [
    "excluir mapa",
    () => deleteRouteHeatMap("mapa-1"),
    "Erro ao excluir mapa de calor",
  ],
  ["listar rotas", () => listRoutes(0, 10), "Erro ao listar rotas"],
  ["criar rota", () => addRoute(routeRequest), "Erro ao cadastrar rota"],
  [
    "editar rota",
    () => updateRoute(route.id, routeRequest),
    "Erro ao atualizar rota",
  ],
  ["listar viagens", () => listTrips(0, 10), "Erro ao listar viagens"],
  [
    "criar viagem",
    () =>
      createTrip({
        name: "Viagem da manhã",
        routeId: route.id,
        vehicleId: "veiculo-1",
      }),
    "Erro ao criar viagem",
  ],
  [
    "listar fotos dos alunos",
    () => listUserPhotos(["aluno-1"]),
    "Erro ao buscar fotos dos estudantes",
  ],
  ["listar alunos", () => listStudents(0, 10), "Erro ao listar alunos"],
  ["listar veículos", () => listVehicles(), "Erro ao listar veículos"],
  [
    "criar veículo",
    () => createVehicle({ ...vehicle, vehicleType: "BUS" }),
    "Erro ao registrar veículo",
  ],
  [
    "editar veículo",
    () =>
      updateVehicle("veiculo-1", { ...vehicle, status: "OUT_OF_OPERATION" }),
    "Erro ao atualizar veículo",
  ],
  [
    "excluir veículo",
    () => deleteVehicle("veiculo-1"),
    "Erro ao excluir veículo",
  ],
  [
    "trocar motorista do veículo",
    () => updateVehicleDriver("motorista-1", { vehicleId: "veiculo-1" }),
    "Erro ao alterar motorista do veículo",
  ],
] as const)("erro HTTP ao %s", (_operation, request, fallback) => {
  test("rejeita a operação e apresenta os detalhes da recusa do backend", async () => {
    const message = "Acesso à prefeitura negado.";
    fetchMock.mockResolvedValueOnce(
      Response.json({ message }, { status: 403 }),
    );

    await expect(request()).rejects.toThrow(new Error(message));
    expect(toastError).toHaveBeenCalledExactlyOnceWith(message);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  test("usa a mensagem da operação quando o backend não fornece detalhes", async () => {
    fetchMock.mockResolvedValueOnce(Response.json({}, { status: 503 }));

    await expect(request()).rejects.toThrow(new Error(fallback));
    expect(toastError).toHaveBeenCalledExactlyOnceWith(fallback);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

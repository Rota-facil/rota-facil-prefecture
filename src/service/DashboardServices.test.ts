import { expect, test } from "vitest";
import { mockHttp } from "../test/http.test-support";
import { listAudits } from "./AuditService";
import { listReceivedFeedbacks } from "./FeedbackService";
import { getMetrics } from "./MetricService";
import { listMyNotifications } from "./NotificationService";

const { fetchMock, expectRequest } = mockHttp();

test("mapeia os registros de auditoria e usa um hífen para datas ausentes ou inválidas", async () => {
  const event = {
    id: "auditoria-1",
    userId: "usuario-1",
    prefectureId: null,
    email: "ana@example.test",
    role: "ADMIN",
    actionTitle: "Rota criada",
    actionType: "CREATE",
    resourceName: "ROUTE",
    resourceId: "rota-1",
  };
  const responseEvent = {
    id: event.id,
    actorId: event.userId,
    actorName: "Ana",
    actorEmail: event.email,
    actorRole: event.role,
    prefectureId: event.prefectureId,
    description: event.actionTitle,
    action: event.actionType,
    resourceType: event.resourceName,
    resourceId: event.resourceId,
  };
  const page = { number: 0, size: 10, totalElements: 3, totalPages: 1 };
  fetchMock.mockResolvedValueOnce(
    Response.json({
      content: [
        { ...responseEvent, occurredAt: "2026-07-15T14:35:00" },
        { ...responseEvent, id: "auditoria-2" },
        { ...responseEvent, id: "auditoria-3", occurredAt: "inválida" },
      ],
      page,
    }),
  );

  await expect(listAudits()).resolves.toEqual({
    content: [
      { ...event, prefectureId: undefined, date: "15/07/2026, 14:35" },
      { ...event, id: "auditoria-2", prefectureId: undefined, date: "-" },
      { ...event, id: "auditoria-3", prefectureId: undefined, date: "-" },
    ],
    page,
  });
  expectRequest("/audit?page=0&size=10");
});

test("retorna uma lista vazia quando o usuário ainda não recebeu feedback", async () => {
  fetchMock.mockResolvedValueOnce(Response.json([]));

  await expect(listReceivedFeedbacks("usuario-1")).resolves.toEqual([]);
  expectRequest("/feedbacks/users/usuario-1");
});

test("retorna comentários e notas do destinatário solicitado", async () => {
  const feedback = {
    id: "feedback-1",
    senderName: "Leo Costa",
    senderEmail: "leo@example.test",
    note: 4.5,
    feedback: "Viagem pontual",
    createdAt: "2026-07-15T14:35:00Z",
  };
  fetchMock.mockResolvedValueOnce(Response.json([feedback]));

  await expect(listReceivedFeedbacks("usuario-2")).resolves.toEqual([feedback]);
  expectRequest("/feedbacks/users/usuario-2");
});

test("retorna a página solicitada de notificações com seu conteúdo", async () => {
  const response = {
    content: [
      {
        id: "notificacao-1",
        recipientId: "prefeitura-1",
        recipientType: "PREFECTURE",
        notificationType: "TRIP_STARTED",
        title: "Viagem iniciada",
        message: "A rota Linha da Escola saiu.",
        targetType: "TRIP",
        targetId: "viagem-1",
        priority: "LOW",
        createdAt: "2026-07-15T14:35:00Z",
      },
    ],
    page: { number: 1, size: 2, totalElements: 3, totalPages: 2 },
  };
  fetchMock.mockResolvedValueOnce(Response.json(response));

  await expect(listMyNotifications(1, 2)).resolves.toEqual(response);
  expectRequest("/notifications/my?page=1&size=2");
});

test("preserva a paginação quando a caixa de notificações está vazia", async () => {
  const notifications = {
    content: [],
    page: { number: 0, size: 20, totalElements: 0, totalPages: 0 },
  };
  fetchMock.mockResolvedValueOnce(Response.json(notifications));

  await expect(listMyNotifications(0, 20)).resolves.toEqual(notifications);
  expectRequest("/notifications/my?page=0&size=20");
});

test("retorna as métricas de jornada do backend", async () => {
  const metrics = {
    activeRoutes: 2,
    tripsToday: 10,
    cancelledTrips: 2,
    students: 50,
    drivers: 5,
    vehicle: 5,
    totalTripsStarted: 9,
    percentPointTrips: 90,
    studentsServed: 42,
    tripsInRoute: 3,
    tripsFinishedToday: 4,
    tripsCancelledToday: 2,
    tripsWaiting: 1,
  };
  fetchMock.mockResolvedValueOnce(Response.json(metrics));

  await expect(getMetrics()).resolves.toEqual(metrics);
  expectRequest("/journey/metrics");
});

test.each([
  ["auditoria", listAudits, "Erro ao listar auditoria"],
  [
    "feedback",
    () => listReceivedFeedbacks("usuario-1"),
    "Erro ao buscar feedbacks do usuário",
  ],
  [
    "notificações",
    () => listMyNotifications(0, 20),
    "Erro ao listar notificações",
  ],
  ["métricas", getMetrics, "Erro ao buscar métricas"],
])(
  "informa quando falha a consulta de %s",
  async (_resource, request, message) => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 503 }));

    await expect(request()).rejects.toThrow(new Error(message));
  },
);

import { env } from "@/config/env";
import { getToken } from "@/service/auth/TokenService";
import { handleHttpError } from "@/service/HttpErrorService";
import type { AuditEntity } from "@/types/entites/AuditEntity";

interface AuditApiResponse {
  id: string;
  occurredAt: string;
  action: string;
  resourceType: string;
  resourceId: string;
  actorId: string | null;
  actorName: string | null;
  actorEmail: string | null;
  actorRole: string | null;
  prefectureId: string | null;
  description: string;
}

export interface AuditPageResponse {
  content: AuditEntity[];
  page: {
    size: number;
    number: number;
    totalElements: number;
    totalPages: number;
  };
}

function formatAuditDate(value?: string | null): string {
  if (!value) {
    return "-";
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "-";
  }

  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function mapAudit(response: AuditApiResponse): AuditEntity {
  return {
    id: response.id,
    userId: response.actorId ?? response.resourceId,
    prefectureId: response.prefectureId ?? undefined,
    email: response.actorEmail ?? response.actorName ?? "-",
    role: response.actorRole ?? "-",
    actionTitle: response.description,
    actionType: response.action,
    resourceName: response.resourceType,
    resourceId: response.resourceId,
    date: formatAuditDate(response.occurredAt),
  };
}

export async function listAudits(params?: {
  page?: number;
  size?: number;
}): Promise<AuditPageResponse> {
  const query = new URLSearchParams({
    page: String(params?.page ?? 0),
    size: String(params?.size ?? 10),
  });

  const response = await fetch(`${env.WEB_BASE_URL}/audit?${query}`, {
    method: "GET",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${getToken()}`,
    },
  });

  if (!response.ok) {
    await handleHttpError(response, "Erro ao listar auditoria");
  }

  const data = (await response.json()) as {
    content: AuditApiResponse[];
    page: AuditPageResponse["page"];
  };

  return {
    content: data.content.map(mapAudit),
    page: data.page,
  };
}

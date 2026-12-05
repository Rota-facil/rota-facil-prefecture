import { env } from "@/config/env";
import { getToken } from "@/service/auth/TokenService";
import { handleHttpError } from "@/service/HttpErrorService";

export type RadarAnswer = {
  id: string;
  answer: string;
};

function normalizePreviousResponseId(value?: string | null): string | null {
  if (!value || value === "null") return null;
  return value;
}

export async function askRadar(
  question: string,
  previousResponseId?: string | null,
  files: File[] = [],
): Promise<RadarAnswer> {
  const formData = new FormData();
  const normalizedPreviousResponseId =
    normalizePreviousResponseId(previousResponseId);
  formData.append(
    "question",
    new Blob(
      [
        JSON.stringify({
          question,
          previous_response_id: normalizedPreviousResponseId,
        }),
      ],
      { type: "application/json" },
    ),
  );

  for (const file of files) {
    formData.append("files", file);
  }

  const response = await fetch(`${env.WEB_BASE_URL}/agents/radar`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${getToken()}`,
    },
    body: formData,
  });

  if (!response.ok) {
    await handleHttpError(response, "Não foi possível falar com o Radar.");
  }

  return (await response.json()) as RadarAnswer;
}

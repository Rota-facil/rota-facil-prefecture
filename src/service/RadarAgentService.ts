import { env } from "@/config/env";
import { getToken } from "@/service/auth/TokenService";
import { handleHttpError } from "@/service/HttpErrorService";

export type RadarAnswer = {
  id: string;
  answer: string;
};

export async function askRadar(
  question: string,
  previousResponseId?: string | null,
): Promise<RadarAnswer> {
  const response = await fetch(`${env.WEB_BASE_URL}/agents/radar`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${getToken()}`,
    },
    body: JSON.stringify({
      question,
      previous_response_id: previousResponseId || null,
    }),
  });

  if (!response.ok) {
    await handleHttpError(response, "Não foi possível falar com o Radar.");
  }

  return (await response.json()) as RadarAnswer;
}

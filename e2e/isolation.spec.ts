import { expect } from "@playwright/test";
import {
  createRoute,
  createRouteResources,
  post,
  signIn,
  test,
} from "./support/prefecture";

test("cada prefeitura vê os próprios alunos e viagens", async ({
  browser,
  createPrefecture,
  page,
}) => {
  const first = await createPrefecture();
  const second = await createPrefecture();

  async function seed(prefecture: typeof first, label: string) {
    const studentName = `Aluno Isolamento ${label}`;
    const tripName = `Viagem Isolamento ${label}`;
    await prefecture.createUser("STUDENT", studentName);
    const resources = await createRouteResources(prefecture);
    const route = await createRoute(
      prefecture.api,
      resources,
      `Rota Isolamento ${label}`,
    );
    await post(prefecture.api, "/trips", {
      name: tripName,
      routeId: route.id,
      vehicleId: resources.vehicle.id,
    });
    return { studentName, tripName };
  }

  const firstData = await seed(first, "A");
  const secondData = await seed(second, "B");
  const secondPage = await browser.newPage({
    baseURL: test.info().project.use.baseURL,
  });

  try {
    for (const [currentPage, prefecture, own, other] of [
      [page, first, firstData, secondData],
      [secondPage, second, secondData, firstData],
    ] as const) {
      await signIn(currentPage, prefecture.admin, prefecture.name);

      await currentPage.goto("/students");
      await expect(
        currentPage.getByRole("row").filter({ hasText: own.studentName }),
      ).toBeVisible();
      await expect(
        currentPage.getByRole("row").filter({ hasText: other.studentName }),
      ).toHaveCount(0);

      await currentPage.goto("/trips");
      await expect(
        currentPage.getByRole("row").filter({ hasText: own.tripName }),
      ).toBeVisible();
      await expect(
        currentPage.getByRole("row").filter({ hasText: other.tripName }),
      ).toHaveCount(0);
    }
  } finally {
    await secondPage.close();
  }
});

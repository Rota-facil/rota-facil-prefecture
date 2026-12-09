import { isValidElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import Audit from "@/components/organims/audit/audit";
import BoardPoints from "@/components/organims/board-points/BoardPoints";
import Drivers from "@/components/organims/drivers/drivers";
import HeatMap from "@/components/organims/heat-map/HeatMap";
import Home from "@/components/organims/home/Home";
import Institutions from "@/components/organims/institutions/Institutions";
import Login from "@/components/organims/login/Login";
import PredictiveAnalysis from "@/components/organims/predictive-analysis/PredictiveAnalysis";
import PrefectureApplicationDetails from "@/components/organims/prefecture-applications/PrefectureApplicationDetailsPage";
import PrefectureApplications from "@/components/organims/prefecture-applications/PrefectureApplicationsPage";
import Profile from "@/components/organims/profile/ProfilePage";
import Routes from "@/components/organims/routes/Routes";
import Students from "@/components/organims/students/Students";
import SuperuserDashboard from "@/components/organims/superuser/SuperuserDashboard";
import PrefectureDetails from "@/components/organims/superuser/SuperuserPrefectureDetailsPage";
import SuperuserPrefectures from "@/components/organims/superuser/SuperuserPrefecturesPage";
import Trips from "@/components/organims/trips/Trips";
import Vehicles from "@/components/organims/vehicles/Vehicles";
import ActivateAccount from "@/components/public/ActivateAccountPage";
import JoinApplication from "@/components/public/JoinApplicationPage";
import LandingPage from "@/components/public/LandingPage";
import TrackApplication from "@/components/public/TrackApplicationPage";
import AuditPage from "./(authenticated)/audit/page";
import BoardPointPage from "./(authenticated)/board-points/page";
import DriverPage from "./(authenticated)/drivers/page";
import HeatMapPage from "./(authenticated)/heat-map/page";
import HomePage from "./(authenticated)/home/page";
import InstitutionPage from "./(authenticated)/institutions/page";
import PredictiveAnalysisPage from "./(authenticated)/predictive-analysis/page";
import ApplicationDetailsRoute from "./(authenticated)/prefecture-applications/[id]/page";
import ApplicationsRoute from "./(authenticated)/prefecture-applications/page";
import ProfileRoute from "./(authenticated)/profile/page";
import RoutePage from "./(authenticated)/routes/page";
import StudentPage from "./(authenticated)/students/page";
import SuperuserPage from "./(authenticated)/superuser/page";
import PrefectureDetailsPage from "./(authenticated)/superuser/prefectures/[id]/page";
import PrefecturesPage from "./(authenticated)/superuser/prefectures/page";
import TripPage from "./(authenticated)/trips/page";
import LegacyVehiclePage from "./(authenticated)/vehicle/page";
import VehiclePage from "./(authenticated)/vehicles/page";
import ActivatePage from "./activate/page";
import JoinPage from "./join/page";
import TrackPage from "./join/track/page";
import RootLayout, { metadata } from "./layout";
import LoginPage from "./login/page";
import CallbackPage from "./oauth2/callback/page";
import RootPage from "./page";
import PrivacyPage from "./privacy/page";

vi.mock("next/font/google", () => ({
  Inter: () => ({ variable: "fonte-principal" }),
  Plus_Jakarta_Sans: () => ({ className: "fonte-corpo" }),
  Geist: () => ({ variable: "fonte-geist" }),
  Geist_Mono: () => ({ variable: "fonte-mono" }),
}));
const { redirect } = vi.hoisted(() => ({ redirect: vi.fn() }));
vi.mock("next/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/navigation")>()),
  redirect,
}));
vi.mock("@/components/oath2/Oauth2CallBack", () => ({
  default: () => <p>Validando o retorno da autenticação</p>,
}));

test.each([
  ["/", RootPage, LandingPage],
  ["/login", LoginPage, Login],
  ["/activate", ActivatePage, ActivateAccount],
  ["/join", JoinPage, JoinApplication],
  ["/join/track", TrackPage, TrackApplication],
  ["/audit", AuditPage, Audit],
  ["/board-points", BoardPointPage, BoardPoints],
  ["/drivers", DriverPage, Drivers],
  ["/heat-map", HeatMapPage, HeatMap],
  ["/home", HomePage, Home],
  ["/institutions", InstitutionPage, Institutions],
  ["/predictive-analysis", PredictiveAnalysisPage, PredictiveAnalysis],
  ["/prefecture-applications", ApplicationsRoute, PrefectureApplications],
  ["/profile", ProfileRoute, Profile],
  ["/routes", RoutePage, Routes],
  ["/students", StudentPage, Students],
  ["/superuser", SuperuserPage, SuperuserDashboard],
  ["/superuser/prefectures", PrefecturesPage, SuperuserPrefectures],
  ["/trips", TripPage, Trips],
  ["/vehicles", VehiclePage, Vehicles],
])("a entrada %s monta a tela correspondente", (_path, Page, screen) => {
  const result = Page();
  expect(isValidElement(result) && result.type).toBe(screen);
});

test("aguarda parâmetros dinâmicos e encaminha cada ID à tela de detalhes", async () => {
  const application = await ApplicationDetailsRoute({
    params: Promise.resolve({ id: "adesao-1" }),
  });
  const prefecture = await PrefectureDetailsPage({
    params: Promise.resolve({ id: "cidade-2" }),
  });
  expect(application.type).toBe(PrefectureApplicationDetails);
  expect(
    (application as ReactElement<{ applicationId: string }>).props
      .applicationId,
  ).toBe("adesao-1");
  expect(prefecture.type).toBe(PrefectureDetails);
  expect(
    (prefecture as ReactElement<{ prefectureId: string }>).props.prefectureId,
  ).toBe("cidade-2");
});

test("mantém o redirecionamento da URL antiga de veículos", () => {
  LegacyVehiclePage();
  expect(redirect).toHaveBeenCalledExactlyOnceWith("/vehicles");
});

test("renderiza documento em português com o conteúdo, as fontes e a área de notificações", () => {
  const html = renderToStaticMarkup(
    <RootLayout>
      <PrivacyPage />
    </RootLayout>,
  );
  expect(html).toContain('<html lang="pt"');
  expect(html).toContain("fonte-principal");
  expect(html).toContain("fonte-corpo");
  expect(html).toContain("Política de privacidade");
  expect(html).toContain('href="/"');
  expect(html).toContain('aria-live="polite"');
  expect(metadata.title).toContain("Rota Fácil");
});

test("inclui o callback OAuth no limite de Suspense", () => {
  expect(renderToStaticMarkup(<CallbackPage />)).toContain(
    "Validando o retorno da autenticação",
  );
});

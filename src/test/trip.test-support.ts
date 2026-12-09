import type { TripEntity } from "@/types/entites/TripEntity";
import { Progress } from "@/types/enums/Progress";

export const tripFixture: TripEntity = {
  id: "viagem-1",
  code: "V-0001",
  name: "Viagem da manhã",
  prefectureId: "prefeitura-1",
  actualStatus: Progress.STARTED,
  students: 12,
  expectedStudents: 24,
  latitude: 0,
  longitude: 0,
  createdAt: new Date("2026-07-15T09:00:00Z"),
  startedAtLabel: "15/07/2026",
  tripStatus: [],
  vehicle: {
    id: "veiculo-1",
    prefectureId: "prefeitura-1",
    plate: "ABC1D23",
    capacity: 24,
    createdAt: new Date("2026-07-01T09:00:00Z"),
  },
  route: {
    id: "rota-1",
    code: "R-0001",
    name: "Linha da Escola",
    shift: "MORNING",
    going: "07:10",
    return_: "12:30",
    goingFinish: "08:00",
    returnFinish: "13:20",
    boardPoints: [],
    institutions: [],
  },
};

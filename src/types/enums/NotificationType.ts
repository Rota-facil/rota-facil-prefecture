import type { NotificationStatus } from "@/components/atom/NotificationCard";

export enum NotificationType {
  TRIP_STARTED = "TRIP_STARTED",
  TRIP_FINISHED = "TRIP_FINISHED",
  TRIP_CANCELLED = "TRIP_CANCELLED",
  STUDENT_CHECKIN = "STUDENT_CHECKIN",
  STUDENT_JOINED_TRIP = "STUDENT_JOINED_TRIP",
  STUDENT_LEFT_TRIP = "STUDENT_LEFT_TRIP",
  BOARD_POINT_ARRIVAL = "BOARD_POINT_ARRIVAL",
  INSTITUTION_ARRIVAL = "INSTITUTION_ARRIVAL",
}

export const NotificationMap: Record<
  NotificationType,
  {
    value: NotificationStatus;
  }
> = {
  [NotificationType.TRIP_STARTED]: {
    value: "onRoute",
  },
  [NotificationType.TRIP_FINISHED]: {
    value: "available",
  },
  [NotificationType.TRIP_CANCELLED]: {
    value: "canceledTrip",
  },
  [NotificationType.STUDENT_CHECKIN]: {
    value: "embarking",
  },
  [NotificationType.STUDENT_JOINED_TRIP]: {
    value: "embarking",
  },
  [NotificationType.STUDENT_LEFT_TRIP]: {
    value: "canceledTrip",
  },
  [NotificationType.BOARD_POINT_ARRIVAL]: {
    value: "embarking",
  },
  [NotificationType.INSTITUTION_ARRIVAL]: {
    value: "onRoute",
  },
};

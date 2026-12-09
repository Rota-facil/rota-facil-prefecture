import { useEffect, useState } from "react";
import { listMyNotifications } from "@/service/NotificationService";
import type { NotificationEntity } from "@/types/entites/NotificationEntity";
import type { PageResponse } from "@/types/response/PageResponse";

export function UseNotifications(page: number = 0, size: number = 4) {
  const [notificationsPage, setNotificationsPage] =
    useState<PageResponse<NotificationEntity> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    let active = true;

    async function listMyNotificationsFromService() {
      try {
        setLoading(true);

        const data = await listMyNotifications(page, size);
        if (!active) return;
        setNotificationsPage(data);
        setError(null);
      } catch (e) {
        if (active) setError(e as Error);
      } finally {
        if (active) setLoading(false);
      }
    }
    listMyNotificationsFromService();
    return () => {
      active = false;
    };
  }, [page, size]);

  return {
    notificationsPage,
    loading,
    error,
  };
}

import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "../../lib/query";
import { onSocket, onSocketConnect, onSocketStatus } from "../../lib/socket";

const SPACE_EVENTS = [
  "parking:space-status-updated",
  "parking:space-closed",
  "parking:space-reopened",
  "booking:created",
  "booking:cancelled",
  "booking:completed",
] as const;

/**
 * Real-time is a notification, not truth: on any space/booking event (including duplicates
 * or out-of-order delivery) invalidate the locations caches and refetch via REST.
 * Re-attaches when the socket appears, and refetches on every (re)connect. Safe without a socket.
 */
export function useLocationSpaceEvents(): void {
  const queryClient = useQueryClient();

  useEffect(() => {
    const invalidate = () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.locations });
    };

    let unsubscribeEvents: Array<() => void> = [];

    const detach = () => {
      unsubscribeEvents.forEach((unsubscribe) => unsubscribe());
      unsubscribeEvents = [];
    };

    const attach = () => {
      detach();
      unsubscribeEvents = [
        ...SPACE_EVENTS.map((event) => onSocket(event, invalidate)),
        onSocketConnect(invalidate),
      ];
    };

    const unsubscribeStatus = onSocketStatus((status) => {
      // The socket may be created after this effect runs; (re)attach once it exists.
      attach();
      if (status === "connected") invalidate();
    });

    return () => {
      unsubscribeStatus();
      detach();
    };
  }, [queryClient]);
}

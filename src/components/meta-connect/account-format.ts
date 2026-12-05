import type { ConnectionDTO } from "@/lib/meta/connect-contracts";

export function isConnected(connection: ConnectionDTO | null): connection is ConnectionDTO {
  return connection?.authorization === "connected" && connection.selected !== null;
}

export function formatAccount(accountId: string): string {
  return accountId.length > 4 ? `Account ending ${accountId.slice(-4)}` : accountId;
}

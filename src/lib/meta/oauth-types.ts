/** Verified state payload carried through the OAuth round-trip. */
export interface MetaOAuthState {
  businessId: string;
  userId: string;
  issuedAt: number;
  nonce: string;
  flow?: "instant";
}

export interface MetaAdAccountOption {
  id: string; // "act_123"
  accountId: string; // "123"
  name: string;
  currency?: string;
  /** Meta account_status: 1 = active. */
  status?: number;
  disabled: boolean;
  metaBusinessId?: string;
  timezoneName?: string;
}

export interface MetaPageOption {
  id: string;
  name: string;
  tasks?: string[];
  metaBusinessId?: string;
}

export interface MetaDiscoverySnapshot {
  adAccounts: MetaAdAccountOption[];
  pages: MetaPageOption[];
  relationshipPairs: Array<{ adAccountId: string; pageId: string; metaBusinessId: string }>;
  complete: boolean;
}

export interface MetaTokenInspection {
  metaUserId: string;
  expiresAt: string | null;
  dataAccessExpiresAt: string | null;
  grantedScopes: string[];
}

export interface MetaSignedRequest {
  userId: string;
  issuedAt?: number;
}

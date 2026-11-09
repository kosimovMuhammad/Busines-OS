import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { AuthResponse, Company, User } from "@/types/api";

// "loading" until the first /auth/refresh -> /users/me bootstrap settles. Guards
// must never redirect while "loading" - the session is simply not known yet.
export type AuthStatus = "loading" | "authenticated" | "unauthenticated";

type AuthState = {
  accessToken: string | null;
  user: User | null;
  company: Company | null;
  status: AuthStatus;
  // Why the session ended; "logout" means the user asked for it, so the login
  // redirect must not carry a ?next= back to the page they just left.
  endReason: "expired" | "logout" | null;
};

const initialState: AuthState = {
  accessToken: null,
  user: null,
  company: null,
  status: "loading",
  endReason: null,
};

const signedOutState: AuthState = {
  ...initialState,
  status: "unauthenticated",
  endReason: "expired",
};

const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    setCredentials: (state, action: PayloadAction<AuthResponse>) => {
      state.accessToken = action.payload.accessToken;
      state.user = action.payload.user;
      state.status = "authenticated";
      state.endReason = null;
    },
    // Token from /auth/refresh while the bootstrap still has to load /users/me.
    // Deliberately leaves status at "loading".
    setAccessToken: (state, action: PayloadAction<string>) => {
      state.accessToken = action.payload;
    },
    setCompany: (state, action: PayloadAction<Company>) => {
      state.company = action.payload;
    },
    updateUser: (state, action: PayloadAction<User>) => {
      state.user = action.payload;
    },
    // Refresh failed / session expired.
    sessionCheckFailed: () => signedOutState,
    clearAuth: () => signedOutState,
    // User-initiated logout.
    signOut: () => ({ ...signedOutState, endReason: "logout" as const }),
  },
});

export const {
  setCredentials,
  setAccessToken,
  setCompany,
  updateUser,
  sessionCheckFailed,
  clearAuth,
  signOut,
} = authSlice.actions;
export default authSlice.reducer;

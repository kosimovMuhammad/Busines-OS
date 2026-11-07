import { configureStore } from "@reduxjs/toolkit";
import { baseApi } from "@/lib/api/baseApi";
import authReducer from "./authSlice";
import { errorToastMiddleware } from "./errorMiddleware";

export function makeStore() {
  return configureStore({
    reducer: {
      auth: authReducer,
      [baseApi.reducerPath]: baseApi.reducer,
    },
    // Message lists live in the RTK Query cache (pages of 50, merged by `merge`), not in a
    // plain slice. The dev-only invariant checks still walk that cache on every action, so
    // skip the api branch and raise the slow-check threshold to keep the console quiet.
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware({
        immutableCheck: { warnAfter: 128, ignoredPaths: [baseApi.reducerPath] },
        serializableCheck: { warnAfter: 128, ignoredPaths: [baseApi.reducerPath] },
      }).concat(baseApi.middleware, errorToastMiddleware),
  });
}

export type AppStore = ReturnType<typeof makeStore>;
export type RootState = ReturnType<AppStore["getState"]>;
export type AppDispatch = AppStore["dispatch"];

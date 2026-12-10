import { getFunctions, httpsCallable, connectFunctionsEmulator } from "firebase/functions";
import { Platform } from "react-native";
import app from "../config/firebase";

const functions = getFunctions(app, "us-central1");
const useFunctionsEmulator = process.env.EXPO_PUBLIC_USE_FUNCTIONS_EMULATOR === "true";

/** Override when the app runs on a phone (Expo Go) and must reach your PC over LAN (e.g. 192.168.1.10). */
const functionsEmulatorHostOverride = process.env.EXPO_PUBLIC_FUNCTIONS_EMULATOR_HOST?.trim();

// Local Functions emulator: Android emulator uses 10.0.2.2 to reach the host machine; web uses localhost.
if (__DEV__ && useFunctionsEmulator) {
  try {
    const host =
      functionsEmulatorHostOverride ||
      (Platform.OS === "android" ? "10.0.2.2" : "localhost");
    connectFunctionsEmulator(functions, host, 5001);
  } catch {
    // Already connected or emulator not running — use production callables.
  }
}

function isRetryableFnError(err: unknown): boolean {
  const code = typeof err === "object" && err !== null && "code" in err
    ? String((err as { code: unknown }).code)
    : "";
  return (
    code === "functions/internal" ||
    code === "functions/unavailable" ||
    code === "functions/deadline-exceeded"
  );
}

function mapCallableError(err: unknown): never {
  const code =
    typeof err === "object" && err !== null && "code" in err
      ? String((err as { code: unknown }).code)
      : "functions/internal";
  const message =
    typeof err === "object" && err !== null && "message" in err
      ? String((err as { message: unknown }).message)
      : "Cloud function call failed";

  const e = new Error(message) as Error & { code?: string };
  e.code = code;
  throw e;
}

export async function callFn<TReq extends object, TRes>(name: string, data: TReq): Promise<TRes> {
  const fn = httpsCallable<TReq, TRes>(functions, name);
  try {
    const res = await fn(data);
    return res.data;
  } catch (err) {
    if (!isRetryableFnError(err)) {
      throw err;
    }
    // Single retry for transient backend/runtime errors.
    try {
      const res = await fn(data);
      return res.data;
    } catch (retryErr) {
      mapCallableError(retryErr);
    }
  }
}
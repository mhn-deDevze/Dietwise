# Google Sign-In — OAuth redirect URIs

Use the **Web application** OAuth client (same ID as `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`).

[Google Cloud Console](https://console.cloud.google.com) → project **nutrisnap-246e1** → **APIs & Services** → **Credentials** → your **Web client** → Edit.

## Required for Expo web (`npx expo start --web`)

Add **both** sections:

### Authorized JavaScript origins

```
http://localhost:8081
http://127.0.0.1:8081
```

(If Metro uses another port, check the browser error or Metro logs and add that origin too, e.g. `http://localhost:19006`.)

### Authorized redirect URIs

```
http://localhost:8081
http://127.0.0.1:8081
```

The redirect URI must match **exactly** what the app sends (no trailing path unless the app sends one).

## Expo Go on a physical device (optional)

If you test Google login in **Expo Go**, also add the Expo auth proxy URI:

```
https://auth.expo.io/@YOUR_EXPO_USERNAME/nutrisnap
```

Replace `YOUR_EXPO_USERNAME` with your Expo account slug from [expo.dev](https://expo.dev).

## Development build / standalone app (optional)

Custom scheme from `app.json`:

```
nutrisnap://
```

Some setups also need a platform OAuth client (Android/iOS) in addition to the Web client.

## After saving in Google Cloud

1. Wait 1–5 minutes for Google to propagate changes.
2. Restart Metro: `npx expo start -c`.
3. Try **Continue with Google** again.

## Verify redirect URI in the app

In dev, Metro logs:

```
[Google OAuth] Register this redirect URI in Google Cloud Console: ...
```

Copy that exact string into **Authorized redirect URIs**.

## Firebase

Firebase Console → **Authentication** → **Sign-in method** → **Google** → **Enabled**.

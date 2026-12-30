# Android APK Build (`apps/mobile` — Expo EAS)

Configuration lives in [`apps/mobile/eas.json`](../../apps/mobile/eas.json) and [`apps/mobile/app.json`](../../apps/mobile/app.json).

- **Display name:** `Taskmo`
- **Android package:** `com.taskflow.app`
- **Expo SDK:** `53.0.0`

## Steps

1. Replace `https://YOUR_ACTUAL_BACKEND_DOMAIN/api` in `apps/mobile/eas.json` (`preview` and `production` profiles) with your deployed HTTPS backend URL.
2. Install and authenticate EAS CLI:
   ```bash
   npm install -g eas-cli
   eas login
   ```
3. Link the project and build the installable APK:
   ```bash
   cd apps/mobile
   eas init
   eas build --platform android --profile preview
   ```
4. Download the APK artifact from the build URL printed by EAS.

// O app Android é distribuído por download direto (sem Play Store). Este arquivo guarda o que a página /baixar-app
// mostra; `lib/app-android.test.ts` confere que bate com o APK de verdade (versão do Gradle e arquivo em public/).

/** Endereço do APK servido pelo site (o arquivo fica em `public/`; gere com `npm run apk`). */
export const CAMINHO_DO_APK = "/delariva-saj.apk";

/** Mesma `versionName` de `android/app/build.gradle`. Ao subir uma versão nova do app, mude nos dois lugares. */
export const VERSAO_DO_APK = "1.0";

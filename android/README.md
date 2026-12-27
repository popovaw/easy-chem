# ChemFit Android, standalone

A separate offline Android app, not a launcher for the Easy-Chem website. No account, Supabase, ads, analytics, Internet permission or portal navigation. The original ChemFit educational content and approved reaction policy are bundled from this branch. External official source links open in the user's browser when requested.

Package: ru.chemfit.study; release 1.0.1 (2); Android 6+. The app saves progress on-device. File export/import is removed. Automatic on-device progress and origin/keys remain unchanged; reinstalling or clearing app storage loses local progress. No cloud synchronization. The release APK must be signed with the owner's permanent release key, never the CI debug key. Do not commit private key files/passwords.

Build: run the ChemFit standalone Android GitHub Actions workflow. The workflow verifies the reaction bank and packages Android assets. Test APK is for device testing only, never upload it as a store release. For updates, merge approved source content and bump versionCode/versionName; run tests and sign with exactly the same release key.

Режимы записи сложных реакций: продукты без проверки коэффициентов; полное уравнение с проверкой коэффициентов. Реагенты заранее подставлены из утверждённого условия.

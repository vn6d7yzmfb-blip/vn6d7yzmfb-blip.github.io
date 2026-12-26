/* Panda Go — account mode. Author: Le Lam Son (sonll@outlook.com).
 *  'store'  (default in this repository; App Store / Google Play builds): players sign in with Game Center on iOS
 *           (Google Play Games on Android later). There is NO Guest account and NO tester code.
 *  'tester' (tester builds only): Guest = normal trial play; the secret tester code = immortal developer mode.
 *           The iOS Debug build injects 'tester'; tools/build_editions.py makes the tester web packages. */
window.PANDA_ACCOUNT_MODE = window.PANDA_ACCOUNT_MODE || 'store';

export { appConfig, DEFAULT_DOUDIAN_BASE_URL, storageStateExists } from "./config.js";
export {
  isLikelyFxgLoginWall,
  isPasswordLoginConfigured,
  performPasswordLogin,
} from "./doudian-password-login.js";
export {
  openFeigeWorkspaceAndAssertLoggedIn,
  openWorkbenchAndAssertLoggedIn,
} from "./doudian-session.js";
export { launchContext, saveStorageState, type LaunchResult } from "./browser.js";
export { log } from "./logger.js";

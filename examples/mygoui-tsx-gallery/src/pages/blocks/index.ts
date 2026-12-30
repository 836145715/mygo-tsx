import kpiDrilldown from "./kpi-drilldown";
import uptimeStatus from "./uptime-status";
import metricExplorer from "./metric-explorer";
import accountHealth from "./account-health";
import cohortRetention from "./cohort-retention";
import usageForecast from "./usage-forecast";
import planBilling from "./plan-billing";
import revenueWaterfall from "./revenue-waterfall";
import pricingCalculator from "./pricing-calculator";
import teamAccess from "./team-access";
import workspaceSettings from "./workspace-settings";
import authOnboarding from "./auth-onboarding";
import notificationMatrix from "./notification-matrix";
import releaseReadiness from "./release-readiness";
import aiCopilotPanel from "./ai-copilot-panel";
import deploymentsLogs from "./deployments-logs";
import apiKeysWebhooks from "./api-keys-webhooks";
import promptStudio from "./prompt-studio";
import envSecretsManager from "./env-secrets-manager";
import codeReviewPanel from "./code-review-panel";
import desktopShellInspector from "./desktop-shell-inspector";
import commandNotifications from "./command-notifications";

export const BLOCK_PAGES: Record<string, import("../controls/types").ControlPageModule> = {
  "kpi-drilldown": kpiDrilldown,
  "uptime-status": uptimeStatus,
  "metric-explorer": metricExplorer,
  "account-health": accountHealth,
  "cohort-retention": cohortRetention,
  "usage-forecast": usageForecast,
  "plan-billing": planBilling,
  "revenue-waterfall": revenueWaterfall,
  "pricing-calculator": pricingCalculator,
  "team-access": teamAccess,
  "workspace-settings": workspaceSettings,
  "auth-onboarding": authOnboarding,
  "notification-matrix": notificationMatrix,
  "release-readiness": releaseReadiness,
  "ai-copilot-panel": aiCopilotPanel,
  "deployments-logs": deploymentsLogs,
  "api-keys-webhooks": apiKeysWebhooks,
  "prompt-studio": promptStudio,
  "env-secrets-manager": envSecretsManager,
  "code-review-panel": codeReviewPanel,
  "desktop-shell-inspector": desktopShellInspector,
  "command-notifications": commandNotifications,
};
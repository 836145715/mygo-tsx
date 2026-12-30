import assert from "node:assert/strict";
import { __mountComponent, __flushForTests } from "@mygo-tsx/core";
import { ops, errors, __resetBridge } from "../../core/test/bridge-stub.mjs";
import * as Mygoui from "../src/index.ts";

// Blocks and Screens are composed templates built on core/Headless/UIArc
// primitives. Mount every exported composition against the bridge stub to
// catch missing exports, invalid props or render-time exceptions.
const compositions = [
  "KpiDrilldownBlock",
  "UptimeStatusBlock",
  "MetricExplorerBlock",
  "AccountHealthBlock",
  "CohortRetentionBlock",
  "UsageForecastBlock",
  "PlanBillingBlock",
  "RevenueWaterfallBlock",
  "PricingCalculatorBlock",
  "TeamAccessBlock",
  "WorkspaceSettingsBlock",
  "AuthOnboardingBlock",
  "NotificationMatrixBlock",
  "ReleaseReadinessBlock",
  "AiCopilotPanelBlock",
  "DeploymentsLogsBlock",
  "ApiKeysWebhooksBlock",
  "PromptStudioBlock",
  "EnvSecretsManagerBlock",
  "CodeReviewPanelBlock",
  "DesktopShellInspectorBlock",
  "CommandNotificationsBlock",
  "MetricsDashboardScreen",
  "MarketTerminalScreen",
  "KanbanBoardScreen",
  "ProjectOverviewScreen",
  "GanttTimelineScreen",
  "WeekCalendarScreen",
  "InboxTriageScreen",
  "HelpCenterScreen",
  "TeamDirectoryScreen",
  "AiWorkbenchScreen",
  "DesktopSettingsScreen",
  "InvoiceStudioScreen",
];

for (const name of compositions) {
  __resetBridge();
  ops.length = 0;
  errors.length = 0;
  const Comp = Mygoui[name];
  assert.equal(typeof Comp, "function", `${name} must be exported from index.ts`);
  __mountComponent(() => Comp({ label: "composition-" + name }));
  __flushForTests();
  assert.equal(errors.length, 0, `${name} reported errors: ${JSON.stringify(errors)}`);
  assert.ok(
    ops.some((o) => o.op === "createNode"),
    `${name} must render host nodes`
  );
}

// Composition props expose style/label/key and accept a custom outer style.
__resetBridge();
ops.length = 0;
errors.length = 0;
__mountComponent(() => Mygoui.KpiDrilldownBlock({ label: "custom-kpi", style: { p: 18 } }));
__flushForTests();
assert.equal(errors.length, 0);
const surface = ops.find(
  (o) => o.op === "createNode" && o.type === "Column" && o.props.label === "custom-kpi"
);
assert.ok(surface, "KpiDrilldownBlock should apply label/style on its outer surface");

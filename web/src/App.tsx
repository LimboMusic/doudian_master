import { BrowserRouter, Navigate, Outlet, Route, Routes } from "react-router-dom";

import { AdminShell } from "@/layouts/AdminShell";
import { FeatureDetailPage } from "@/pages/FeatureDetailPage";
import { FeaturesOverviewPage } from "@/pages/FeaturesOverviewPage";
import { HooksPage } from "@/pages/HooksPage";
import { MobileMallDemoPage } from "@/pages/MobileMallDemoPage";
import { SessionPage } from "@/pages/SessionPage";
import { TodayOpsPage } from "@/pages/operations/TodayOpsPage";
import { CompetitorMonitorWorkflowPage } from "@/pages/operations/CompetitorMonitorWorkflowPage";
import { RunDetailPage } from "@/pages/operations/RunDetailPage";
import { ReportHistoryPage } from "@/pages/operations/ReportHistoryPage";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<AdminShell />}>
          <Route index element={<Navigate to="/operations/today" replace />} />
          <Route path="operations/today" element={<TodayOpsPage />} />
          <Route path="operations/competitor-monitor" element={<CompetitorMonitorWorkflowPage />} />
          <Route path="operations/runs/:runId" element={<RunDetailPage />} />
          <Route path="operations/reports" element={<ReportHistoryPage />} />
          <Route path="hooks" element={<HooksPage />} />
          <Route path="session" element={<SessionPage />} />
          <Route path="mobile/mall-demo" element={<MobileMallDemoPage />} />
          <Route path="features" element={<Outlet />}>
            <Route index element={<FeaturesOverviewPage />} />
            <Route path=":featureId" element={<FeatureDetailPage />} />
          </Route>
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

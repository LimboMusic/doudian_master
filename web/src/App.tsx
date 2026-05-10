import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";

import { AdminShell } from "@/layouts/AdminShell";
import { FeaturesPage } from "@/pages/FeaturesPage";
import { HooksPage } from "@/pages/HooksPage";
import { SessionPage } from "@/pages/SessionPage";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<AdminShell />}>
          <Route index element={<Navigate to="/hooks" replace />} />
          <Route path="hooks" element={<HooksPage />} />
          <Route path="session" element={<SessionPage />} />
          <Route path="features" element={<FeaturesPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

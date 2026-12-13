import { HashRouter, Route, Routes } from "react-router-dom";
import { Layout } from "./components/Layout";
import { StoreProvider } from "./lib/store";
import { Dashboard } from "./pages/Dashboard";
import { LetterPage } from "./pages/LetterPage";
import { EditRequest, NewRequest } from "./pages/RequestForm";
import { RequestDetail } from "./pages/RequestDetail";
import { SettingsPage } from "./pages/SettingsPage";

export function App() {
  return (
    <StoreProvider>
      <HashRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Dashboard />} />
            <Route path="requests/new" element={<NewRequest />} />
            <Route path="requests/:id" element={<RequestDetail />} />
            <Route path="requests/:id/edit" element={<EditRequest />} />
            <Route path="requests/:id/letter/:templateId" element={<LetterPage />} />
            <Route path="settings" element={<SettingsPage />} />
            <Route path="*" element={<Dashboard />} />
          </Route>
        </Routes>
      </HashRouter>
    </StoreProvider>
  );
}

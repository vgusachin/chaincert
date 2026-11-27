import { Routes, Route, Navigate } from "react-router-dom";
import Layout from "./components/Layout.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import Issue from "./pages/Issue.jsx";
import Verify from "./pages/Verify.jsx";
import Records from "./pages/Records.jsx";
import Revoke from "./pages/Revoke.jsx";
import DemoGuide from "./pages/DemoGuide.jsx";

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Dashboard />} />
        <Route path="/issue" element={<Issue />} />
        <Route path="/verify" element={<Verify />} />
        <Route path="/records" element={<Records />} />
        <Route path="/revoke" element={<Revoke />} />
        <Route path="/guide" element={<DemoGuide />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}

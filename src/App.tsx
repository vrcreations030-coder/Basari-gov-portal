import PublicSite from "./PublicSite";
import AdminCommandCenter from "./AdminCommandCenter";
export default function App() {
  return window.location.pathname.startsWith("/admin") ? <AdminCommandCenter /> : <PublicSite />;
}

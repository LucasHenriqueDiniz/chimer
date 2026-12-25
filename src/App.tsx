import "./styles/tokens.css";
import "./styles/base.css";
import { AppStateProvider } from "./app/AppState";
import { AppShell } from "./app/AppShell";
import { I18nProvider } from "./i18n";
import { BoxLook } from "./looks/one/BoxLook";
import { ShowcaseLook } from "./looks/two/ShowcaseLook";

/** Which of the looks being chosen from this build shows. */
const LOOK = import.meta.env.VITE_LOOK as string | undefined;
const Shell = LOOK === "one" ? BoxLook : LOOK === "two" ? ShowcaseLook : AppShell;

function App() {
  return (
    <I18nProvider>
      <AppStateProvider>
        <Shell />
      </AppStateProvider>
    </I18nProvider>
  );
}

export default App;

import { useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { isSampleRequest } from "../lib/requestModel";
import { useStore } from "../lib/store";
import { Dialog } from "./Dialog";
import { IconGear, IconPlus, IconQueue, Mark } from "./Icons";

export function Layout() {
  const store = useStore();
  const location = useLocation();
  const [confirmSample, setConfirmSample] = useState(false);
  const hasSample = store.requests.some(isSampleRequest);
  const onLetter = location.pathname.includes("/letter/");
  const queueOn = location.pathname === "/" || (location.pathname.startsWith("/requests/") && location.pathname !== "/requests/new");

  return (
    <div className="shell">
      <a className="skip" href="#main">
        Skip to content
      </a>
      <aside className="sidebar no-print">
        <div className="brand">
          <Mark />
          <div>
            <div className="brand-name">RxAuthly</div>
            <div className="brand-sub">Pharmacy prior auths</div>
          </div>
        </div>
        <nav aria-label="Primary">
          <NavLink to="/" end className={() => (queueOn ? "nav-link on" : "nav-link")}>
            <IconQueue /> Dashboard
          </NavLink>
          <NavLink to="/requests/new" className={({ isActive }) => (isActive ? "nav-link on" : "nav-link")}>
            <IconPlus /> New request
          </NavLink>
          <NavLink to="/settings" className={({ isActive }) => (isActive ? "nav-link on" : "nav-link")}>
            <IconGear /> Settings
          </NavLink>
        </nav>
        <p className="sidebar-note">Companion to Authly for medical and service prior auths. Data stays in this browser.</p>
      </aside>
      <div className="main-column">
        {!onLetter && !store.privacyDismissed ? (
          <div className="banner banner-privacy no-print" data-testid="privacy-banner" role="note">
            <div>
              <strong>Workflow aid only. Not a HIPAA-covered system.</strong>
              <p>
                RxAuthly does not send data to a server and there is no account. Enter initials or an internal ref only — never a name, member ID, MBI, SSN, address, or date of birth. Decision dates are general CMS timeframes. Verify them before you rely on one.
              </p>
            </div>
            <button type="button" className="btn" onClick={store.dismissPrivacy}>
              Hide notice
            </button>
          </div>
        ) : null}
        {!onLetter && hasSample ? (
          <div className="banner banner-sample no-print" data-testid="sample-banner" role="note">
            <div>
              <strong>Fictional sample cases are loaded.</strong>
              <p>They are not real patients, prescribers, or plans. Clear them before any live work. Edits to a sample case are removed with it.</p>
            </div>
            <button type="button" className="btn" onClick={() => setConfirmSample(true)}>
              Clear sample data
            </button>
          </div>
        ) : null}
        {store.recovered ? (
          <div className="banner banner-warn no-print" role="alert">
            Stored data could not be read. A copy was kept in this browser under rxauthly.v1.bak, and sample cases were loaded.
          </div>
        ) : null}
        {store.storageError ? (
          <div className="banner banner-warn no-print" role="alert">
            {store.storageError}
          </div>
        ) : null}
        <main id="main" className={onLetter ? "main main-letter" : "main"}>
          <Outlet />
        </main>
        <footer className="footer-note no-print">
          Workflow aid only · Not a HIPAA-covered system · Initials or internal IDs · Data stays in this browser · Verify CMS timeframes
        </footer>
      </div>
      <nav className="bottom-nav no-print" aria-label="Primary mobile">
        <NavLink to="/" end className={() => (queueOn ? "nav-link on" : "nav-link")}>
          <IconQueue /> Dashboard
        </NavLink>
        <NavLink to="/requests/new" className={({ isActive }) => (isActive ? "nav-link on" : "nav-link")}>
          <IconPlus /> New
        </NavLink>
        <NavLink to="/settings" className={({ isActive }) => (isActive ? "nav-link on" : "nav-link")}>
          <IconGear /> Settings
        </NavLink>
      </nav>
      {store.toast ? (
        <div className="toast no-print" role="status">
          {store.toast}
        </div>
      ) : null}
      {confirmSample ? (
        <Dialog
          title="Clear sample data?"
          confirmLabel="Remove sample cases"
          danger
          onClose={() => setConfirmSample(false)}
          onConfirm={() => {
            store.removeSample();
            setConfirmSample(false);
          }}
        >
          <p>This removes every fictional sample case in this browser, including edits you made to those cases. Requests you created yourself stay.</p>
        </Dialog>
      ) : null}
    </div>
  );
}

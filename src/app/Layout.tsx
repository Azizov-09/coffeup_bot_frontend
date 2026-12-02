import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  ChevronDown,
  Coffee,
  LogOut,
  Menu,
  PanelLeftClose,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useAuth } from '../features/auth/authContext';
import { roleLabels } from '../lib/labels';
import { navigationFor } from './navigation';
import { errorMessage } from '../lib/http';
import { useNotify } from '../components/toastContext';
import { Button } from '../components/ui';
import wordmarkDark from '../assets/coffeeup-wordmark-dark.png';
import beanLight from '../assets/coffeeup-bean-light.png';

export function Layout() {
  const { session, logout } = useAuth();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const notify = useNotify();
  const closeRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLButtonElement>(null);
  const sidebarRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!mobileOpen) return;
    closeRef.current?.focus();
    const original = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setMobileOpen(false);
        menuRef.current?.focus();
      }
      if (event.key === 'Tab') {
        const items = sidebarRef.current?.querySelectorAll<HTMLElement>(
          'a,button:not([disabled])',
        );
        const first = items?.[0];
        const last = items?.[items.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last?.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first?.focus();
        }
      }
    }

    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = original;
      document.removeEventListener('keydown', onKey);
    };
  }, [mobileOpen]);

  if (!session) return null;

  const items = navigationFor(session.role);

  async function handleLogout() {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await logout();
      navigate('/kirish', { replace: true });
    } catch (failure) {
      notify(errorMessage(failure), 'error');
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <div
      className={`app-layout ${collapsed ? 'sidebar-collapsed ' : ''}${
        mobileOpen ? 'mobile-nav-open' : ''
      }`.trim()}
    >
      <a className="skip-link" href="#main-content">
        Asosiy qismga o'tish
      </a>
      {mobileOpen && (
        <button
          type="button"
          className="sidebar-backdrop"
          aria-label="Menyuni yopish"
          onClick={() => {
            setMobileOpen(false);
            menuRef.current?.focus();
          }}
        />
      )}
      <aside
        ref={sidebarRef}
        className="sidebar"
        aria-label="Asosiy menyu"
        {...(mobileOpen ? { role: 'dialog', 'aria-modal': true } : {})}
      >
        <div className="sidebar-brand">
          <NavLink
            to={session.role === 'BARISTA' ? '/oshxona' : '/'}
            className="wordmark"
            aria-label="COFFEEUP.UZ"
            onClick={() => setMobileOpen(false)}
          >
            <span className="brand-icon brand-icon-collapsed" aria-hidden="true">
              <img src={beanLight} alt="" className="brand-bean-img" />
            </span>
            <span className="brand-text">
              <img src={wordmarkDark} alt="COFFEEUP" className="brand-wordmark-img" />
              <span className="wordmark-domain">.UZ</span>
            </span>
          </NavLink>
          <button
            ref={closeRef}
            type="button"
            className="icon-button mobile-close"
            aria-label="Menyuni yopish"
            onClick={() => {
              setMobileOpen(false);
              menuRef.current?.focus();
            }}
          >
            <X size={20} />
          </button>
        </div>

        <div className="workspace-label">
          <span className="workspace-dot" />
          <span>{roleLabels[session.role]} paneli</span>
        </div>

        <nav className="sidebar-nav">
          {items.map((item, index) => {
            const showGroup = index === 0 || items[index - 1]?.group !== item.group;
            const Icon = item.icon;
            return (
              <div key={item.path}>
                {showGroup && <div className="nav-group">{item.group}</div>}
                <NavLink
                  to={item.path}
                  end={item.path === '/'}
                  className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
                  title={collapsed ? item.label : undefined}
                  onClick={() => setMobileOpen(false)}
                >
                  <Icon size={19} />
                  <span>{item.label}</span>
                </NavLink>
              </div>
            );
          })}
        </nav>

        <div className="sidebar-bottom">
          <div className="sidebar-note">
            <Coffee size={20} />
            <span>
              Har bir finjon —
              <br />
              <strong>yangi imkoniyat.</strong>
            </span>
          </div>
          <button
            type="button"
            className="collapse-button"
            onClick={() => setCollapsed(!collapsed)}
            aria-label={collapsed ? 'Menyuni kengaytirish' : "Menyuni yig'ish"}
            aria-expanded={!collapsed}
          >
            <PanelLeftClose size={18} />
            <span>Menyuni yig'ish</span>
          </button>
        </div>
      </aside>

      <div className="app-main">
        <header className="app-header">
          <div className="header-left">
            <button
              ref={menuRef}
              type="button"
              className="icon-button mobile-menu"
              aria-label="Menyuni ochish"
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen(true)}
            >
              <Menu size={23} />
            </button>
            <div className="branch-display">
              <span className="branch-icon">
                <Coffee size={18} />
              </span>
              <div>
                <span className="header-caption">ISH JOYI</span>
                <strong>{session.branchName ?? 'Barcha filiallar'}</strong>
              </div>
            </div>
          </div>

          <div className="header-right">
            <span className="session-secure">
              <ShieldCheck size={16} />
              Himoyalangan sessiya
            </span>
            <NavLink to="/profil" className="profile-link">
              <span className="avatar">
                {session.displayName.slice(0, 1).toLocaleUpperCase('uz-UZ')}
              </span>
              <span>
                <strong>{session.displayName}</strong>
                <small>{roleLabels[session.role]}</small>
              </span>
              <ChevronDown size={15} />
            </NavLink>
            <Button
              variant="ghost"
              onClick={() => void handleLogout()}
              loading={loggingOut}
              aria-label="Hisobdan chiqish"
            >
              <LogOut size={18} />
            </Button>
          </div>
        </header>

        <main id="main-content" className="page-content" key={location.pathname} tabIndex={-1}>
          <Outlet />
        </main>
        <footer className="app-footer">
          <span>COFFEEUP.UZ · Jamoa bilan kuchliroq.</span>
          <span>{session.role === 'BARISTA' ? 'Asia/Tashkent' : 'Asia/Tashkent · UZS'}</span>
        </footer>
      </div>
    </div>
  );
}

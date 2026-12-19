import React, { useEffect, useRef, useState } from 'react';
import {
  Button,
  Input,
  Badge,
  IconMenu,
  IconLogOut,
  IconSliders,
  IconBuilding,
  IconTruck,
  IconUser,
  IconFileText,
  IconMapPin,
  IconRadio,
  IconClock,
  IconShield,
  IconPlus,
} from '@vdbus/design-system';
import { useAuth } from '../auth/AuthContext';
import { hasPermission, normalizeRole, TAB_PERMISSIONS, type Permission } from '../auth/rbac';
import { useI18n } from '../i18n/i18nContext';
import { GlobalSearchResultGroup, ordersService, searchService } from '../services/apiService';
import { apiClient } from '../services/apiClient';
import { useDebounce } from '../utils/vnFormat';
import './Layout.scss';

export interface AppLayoutProps {
  currentTab: string;
  onTabChange: (tab: string) => void;
  children: React.ReactNode;
}

interface NavGroup {
  groupName: string;
  items: {
    id: string;
    label: string;
    icon: React.ReactNode;
    badge?: string;
  }[];
}

export const AppLayout: React.FC<AppLayoutProps> = ({ currentTab, onTabChange, children }) => {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [showAlertMenu, setShowAlertMenu] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const debouncedQuery = useDebounce(searchQuery, 300);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchResults, setSearchResults] = useState<{
    orders: GlobalSearchResultGroup[];
    trips: GlobalSearchResultGroup[];
    vehicles: GlobalSearchResultGroup[];
    drivers: GlobalSearchResultGroup[];
    customers: GlobalSearchResultGroup[];
  } | null>(null);
  const [pendingDispatchCount, setPendingDispatchCount] = useState(0);
  const [newOrdersCount, setNewOrdersCount] = useState(0);
  const [liveAlerts, setLiveAlerts] = useState<{ id: string; type: string; text: string }[]>([]);
  const [activeSosList, setActiveSosList] = useState<any[]>([]);
  const lastSosCountRef = useRef(0);
  const searchBoxRef = useRef<HTMLDivElement>(null);
  const { user, logout } = useAuth();
  const { locale, setLocale, t } = useI18n();
  const userRole = normalizeRole(user?.role);

  useEffect(() => {
    const saved = localStorage.getItem('vdbus_theme');
    if (saved === 'dark' || saved === 'light') {
      document.documentElement.setAttribute('data-theme', saved);
    }
  }, []);

  // Global search keyboard shortcut: Ctrl+K or '/'
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT');
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        const input = searchBoxRef.current?.querySelector('input');
        input?.focus();
        setSearchOpen(true);
      } else if (!isTyping && e.key === '/') {
        e.preventDefault();
        const input = searchBoxRef.current?.querySelector('input');
        input?.focus();
        setSearchOpen(true);
      } else if (e.key === 'Escape') {
        setSearchOpen(false);
        setShowAlertMenu(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Debounced global search query
  useEffect(() => {
    const q = debouncedQuery.trim();
    if (!q) {
      setSearchResults(null);
      return;
    }
    let cancelled = false;
    const run = async () => {
      setSearchLoading(true);
      try {
        const res = await searchService.globalSearch(q);
        if (!cancelled) {
          setSearchResults(res);
          setSearchOpen(true);
        }
      } catch {
        if (!cancelled) setSearchResults(null);
      } finally {
        if (!cancelled) setSearchLoading(false);
      }
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, [debouncedQuery]);

  // Dynamic badge counts + Active SOS global monitor
  useEffect(() => {
    let cancelled = false;
    const fetchCounts = async () => {
      try {
        const orders = await ordersService.getOrders();
        if (!cancelled && Array.isArray(orders)) {
          const pending = orders.filter((o: any) => o.status === 'PendingDispatch' || o.status === 'Draft' || o.status === 1 || o.status === 2).length;
          setNewOrdersCount(orders.length);
          setPendingDispatchCount(pending);
        }
      } catch {
        // leave 0
      }
      try {
        const [alertsRes, sosRes] = await Promise.all([
          apiClient.get('/safety/alerts'),
          apiClient.get('/safety/sos').catch(() => ({ data: [] })),
        ]);
        if (!cancelled && Array.isArray(alertsRes.data)) {
          const open = alertsRes.data
            .filter((a: any) => a.status !== 'Resolved' && a.status !== 3)
            .slice(0, 6)
            .map((a: any) => ({
              id: a.id,
              type: a.severity === 'Critical' || a.severity === 'High' ? 'error' : 'warning',
              text: a.title || a.description || 'Cảnh báo vận hành',
            }));
          setLiveAlerts(open);
        }
        if (!cancelled && Array.isArray(sosRes.data)) {
          const triggered = sosRes.data.filter(
            (s: any) => s.status === 'Triggered' || s.status === 1
          );
          if (triggered.length > lastSosCountRef.current) {
            try {
              const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
              const osc = ctx.createOscillator();
              osc.type = 'sine';
              osc.frequency.setValueAtTime(880, ctx.currentTime);
              osc.connect(ctx.destination);
              osc.start();
              osc.stop(ctx.currentTime + 0.18);
            } catch {
              // Audio blocked in headless browser
            }
          }
          lastSosCountRef.current = triggered.length;
          setActiveSosList(triggered);
        }
      } catch {
        // leave empty
      }
    };
    void fetchCounts();
    const timer = window.setInterval(() => void fetchCounts(), 10000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [currentTab]);

  const ROLE_DISPLAY_VI: Record<string, string> = {
    Admin: 'Quản trị viên Hệ thống',
    Dispatcher: 'Điều phối viên Vận tải',
    FleetManager: 'Quản lý Đội xe & Tài sản',
    Accountant: 'Kế toán Vận tải',
    Driver: 'Tài xế',
    Shipper: 'Chủ hàng',
  };

  const toggleTheme = () => {
    const currentTheme = document.documentElement.getAttribute('data-theme');
    const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', newTheme);
    localStorage.setItem('vdbus_theme', newTheme);
  };

  // 7 Nhóm điều hướng theo luồng công việc chuẩn TransOps (Bước 3)
  const navGroups: NavGroup[] = [
    {
      groupName: 'VẬN HÀNH',
      items: [
        { id: 'dashboard', label: t('nav.dashboard') || 'Tổng quan điều hành', icon: <IconSliders size={16} /> },
        { id: 'orders', label: 'Đơn hàng', icon: <IconFileText size={16} />, badge: newOrdersCount > 0 ? String(newOrdersCount) : undefined },
        { id: 'dispatch', label: 'Điều phối (bản đồ)', icon: <IconMapPin size={16} />, badge: pendingDispatchCount > 0 ? String(pendingDispatchCount) : undefined },
        { id: 'trips', label: 'Chuyến xe', icon: <IconTruck size={16} /> },
        { id: 'fleet-map', label: 'Theo dõi trực tiếp', icon: <IconRadio size={16} /> },
        { id: 'safety', label: 'Sự cố & SOS', icon: <IconShield size={16} />, badge: liveAlerts.length > 0 ? String(liveAlerts.length) : undefined },
        { id: 'operations', label: 'Kế hoạch & Tối ưu', icon: <IconSliders size={16} /> },
      ],
    },
    {
      groupName: 'TÀI NGUYÊN',
      items: [
        { id: 'vehicles', label: 'Phương tiện', icon: <IconTruck size={16} /> },
        { id: 'drivers', label: 'Tài xế', icon: <IconUser size={16} /> },
        { id: 'fuel', label: 'Bảo dưỡng & Nhiên liệu', icon: <IconSliders size={16} /> },
        { id: 'fleet', label: 'Kho / Bãi / Tài sản', icon: <IconBuilding size={16} /> },
      ],
    },
    {
      groupName: 'KHÁCH HÀNG & KINH DOANH',
      items: [
        { id: 'customers', label: 'Khách hàng', icon: <IconBuilding size={16} /> },
        { id: 'customer360', label: 'Hồ sơ khách 360° / CRM', icon: <IconUser size={16} /> },
        { id: 'commerce', label: 'Hợp đồng & Bảng giá', icon: <IconFileText size={16} /> },
        { id: 'partners', label: 'Đối tác vận tải', icon: <IconTruck size={16} /> },
        { id: 'regulations', label: 'Tuyến & Giờ cấm tải', icon: <IconClock size={16} /> },
      ],
    },
    {
      groupName: 'TÀI CHÍNH',
      items: [
        { id: 'invoices', label: 'Hóa đơn & Công nợ', icon: <IconFileText size={16} /> },
        { id: 'finance', label: 'Chi phí & Quyết toán', icon: <IconSliders size={16} /> },
        { id: 'accounting-ops', label: 'Kế toán: Kỳ & Sổ cái', icon: <IconFileText size={16} /> },
        { id: 'vetc', label: 'Đối soát Trạm BOT', icon: <IconMapPin size={16} /> },
      ],
    },
    {
      groupName: 'CHỨNG TỪ & GIÁM SÁT',
      items: [
        { id: 'delivery', label: 'Phiếu giao nhận (POD)', icon: <IconFileText size={16} /> },
        { id: 'telematics', label: 'Chuỗi lạnh & Lốp TPMS', icon: <IconRadio size={16} /> },
        { id: 'hos-detention', label: 'Giờ lái HOS & Neo xe', icon: <IconClock size={16} /> },
        { id: 'axle-load', label: 'Tải trọng trục', icon: <IconTruck size={16} /> },
      ],
    },
    {
      groupName: 'BÁO CÁO',
      items: [
        { id: 'pnl', label: 'Hiệu suất & Lãi lỗ P&L', icon: <IconFileText size={16} /> },
        { id: 'driver', label: 'Hiệu suất & Lương tài xế', icon: <IconUser size={16} /> },
        { id: 'hr-ops', label: 'Nhân sự: Hợp đồng & Phép', icon: <IconUser size={16} /> },
        { id: 'subscriptions', label: 'Định mức & AI Copilot', icon: <IconRadio size={16} /> },
      ],
    },
    {
      groupName: 'QUẢN LÝ TỔ CHỨC & HỆ THỐNG',
      items: [
        { id: 'admin', label: 'Công ty / Chi nhánh', icon: <IconBuilding size={16} /> },
        { id: 'users', label: 'Người dùng & Phân quyền', icon: <IconUser size={16} /> },
        { id: 'audit', label: 'Nhật ký hệ thống', icon: <IconFileText size={16} /> },
        { id: 'settings', label: 'Cấu hình cảnh báo', icon: <IconSliders size={16} /> },
      ],
    },
  ];

  const searchSections = searchResults
    ? [
        { title: 'Đơn hàng', rows: searchResults.orders },
        { title: 'Chuyến xe', rows: searchResults.trips },
        { title: 'Phương tiện', rows: searchResults.vehicles },
        { title: 'Tài xế', rows: searchResults.drivers },
        { title: 'Khách hàng', rows: searchResults.customers },
      ].filter((s) => s.rows.length > 0)
    : [];

  return (
    <div className="vdbus-app">
      {/* Sidebar Doanh nghiệp Phân nhóm */}
      <aside className={`vdbus-sidebar ${isCollapsed ? 'vdbus-sidebar--collapsed' : ''} ${isMobileOpen ? 'vdbus-sidebar--open' : ''}`}>
        <div className="vdbus-sidebar__brand">
          {!isCollapsed && (
            <div className="vdbus-sidebar__logo-container">
              <span className="vdbus-sidebar__logo">VDBUS TMS</span>
              <span className="vdbus-sidebar__tagline">Enterprise Logistics</span>
            </div>
          )}
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setIsCollapsed(!isCollapsed)}
            aria-label={isCollapsed ? 'Mở rộng menu' : 'Thu gọn menu'}
          >
            <IconMenu size={16} />
          </Button>
        </div>

        <nav className="vdbus-sidebar__nav" aria-label="Menu điều hướng chính">
          {navGroups
            .map((group) => ({
              ...group,
              items: group.items.filter((item) => {
                const requiredPerm: Permission | undefined = TAB_PERMISSIONS[item.id];
                return !requiredPerm || hasPermission(user?.role, requiredPerm);
              }),
            }))
            .filter((group) => group.items.length > 0)
            .map((group, groupIdx) => (
            <div key={groupIdx} className="vdbus-sidebar__group">
              {!isCollapsed && (
                <div className="vdbus-sidebar__group-title">{group.groupName}</div>
              )}
              {group.items.map((item) => {
                const isActive = currentTab === item.id;
                return (
                  <button
                    key={item.id}
                    className={`vdbus-sidebar__link ${isActive ? 'vdbus-sidebar__link--active' : ''}`}
                    onClick={() => {
                      onTabChange(item.id);
                      setIsMobileOpen(false);
                    }}
                    title={isCollapsed ? item.label : undefined}
                  >
                    <span className="vdbus-sidebar__icon">{item.icon}</span>
                    {!isCollapsed && (
                      <span className="vdbus-sidebar__link-text">{item.label}</span>
                    )}
                    {!isCollapsed && item.badge && (
                      <span className={`vdbus-sidebar__badge ${item.badge === 'Cảnh báo' ? 'vdbus-sidebar__badge--alert' : ''}`}>
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        {/* Footer Sidebar với thông tin phiên bản */}
        {!isCollapsed && (
          <div className="vdbus-sidebar__footer">
            <span className="vdbus-sidebar__version">Phiên bản 2.4.0-Enterprise</span>
            <span className="vdbus-sidebar__status-dot" title="Hệ thống trực tuyến 99.98%">Hoạt động</span>
          </div>
        )}
      </aside>

      {/* Vùng làm việc chính */}
      <div className="vdbus-main-area">
        {/* Header Cấp Doanh nghiệp */}
        <header className="vdbus-header">
          <div className="vdbus-header__left">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setIsMobileOpen((p) => !p)}
              aria-label="Mở menu điều hướng"
            >
              <IconMenu size={16} />
            </Button>
            <div className="vdbus-header__tenant" title="Tổ chức / Chi nhánh vận tải">
              <IconBuilding size={16} />
              <span className="vdbus-header__tenant-name">{user?.tenantName || 'Chi nhánh Đà Nẵng - Miền Trung'}</span>
              <Badge variant="info">Đa thuê bao</Badge>
            </div>
            <div className="vdbus-header__search" ref={searchBoxRef} style={{ position: 'relative' }}>
              <Input
                placeholder="Tìm toàn cục (Ctrl+K hoặc /)..."
                value={searchQuery}
                onFocus={() => searchQuery.trim() && setSearchOpen(true)}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setSearchOpen(true);
                }}
                size="sm"
              />
              {searchOpen && searchQuery.trim() !== '' && (
                <div
                  style={{
                    position: 'absolute',
                    top: 'calc(100% + 6px)',
                    left: 0,
                    width: '420px',
                    maxWidth: '90vw',
                    maxHeight: '360px',
                    overflowY: 'auto',
                    backgroundColor: 'var(--vdbus-color-bg-surface)',
                    border: '1px solid var(--vdbus-color-border-default)',
                    borderRadius: 'var(--vdbus-radius-card)',
                    boxShadow: 'var(--vdbus-shadow-lg)',
                    zIndex: 400,
                    padding: 'var(--vdbus-space-2)',
                  }}
                >
                  {searchLoading ? (
                    <div style={{ padding: 'var(--vdbus-space-3)', fontSize: 'var(--vdbus-font-size-xs)', color: 'var(--vdbus-color-text-muted)' }}>
                      Đang tìm kiếm...
                    </div>
                  ) : searchSections.length === 0 ? (
                    <div style={{ padding: 'var(--vdbus-space-3)', fontSize: 'var(--vdbus-font-size-xs)', color: 'var(--vdbus-color-text-muted)' }}>
                      Không tìm thấy kết quả phù hợp cho "{searchQuery}"
                    </div>
                  ) : (
                    searchSections.map((sec) => (
                      <div key={sec.title} style={{ marginBottom: 'var(--vdbus-space-2)' }}>
                        <div style={{ fontSize: 'var(--vdbus-font-size-2xs)', fontWeight: 700, color: 'var(--vdbus-color-text-muted)', padding: '4px 8px', textTransform: 'uppercase' }}>
                          {sec.title}
                        </div>
                        {sec.rows.map((row) => (
                          <button
                            key={row.id}
                            type="button"
                            onClick={() => {
                              onTabChange(row.tab);
                              setSearchOpen(false);
                            }}
                            style={{
                              width: '100%',
                              textAlign: 'left',
                              background: 'none',
                              border: 'none',
                              borderRadius: 'var(--vdbus-radius-md)',
                              padding: '6px 8px',
                              cursor: 'pointer',
                              display: 'flex',
                              flexDirection: 'column',
                              gap: '2px',
                            }}
                          >
                            <span style={{ fontSize: 'var(--vdbus-font-size-sm)', fontWeight: 600, color: 'var(--vdbus-color-text-primary)' }}>
                              {row.title}
                            </span>
                            <span style={{ fontSize: 'var(--vdbus-font-size-xs)', color: 'var(--vdbus-color-text-secondary)' }}>
                              {row.subtitle}
                            </span>
                          </button>
                        ))}
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="vdbus-header__right">
            {hasPermission(user?.role, 'orders.manage') && (
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  onTabChange('orders');
                  window.dispatchEvent(new CustomEvent('vdbus:open-create-order'));
                }}
              >
                <IconPlus size={14} /> Tạo đơn
              </Button>
            )}
            {/* Trung tâm Cảnh báo khẩn cấp */}
            <div className="vdbus-header__alert-wrapper">
              <button
                className="vdbus-header__alert-btn"
                onClick={() => setShowAlertMenu(!showAlertMenu)}
                title="Cảnh báo vận hành & an toàn"
              >
                <IconClock size={16} />
                <span className="vdbus-header__alert-count">{liveAlerts.length}</span>
              </button>

              {showAlertMenu && (
                <div className="vdbus-alert-dropdown">
                  <div className="vdbus-alert-dropdown__header">
                    <strong>CẢNH BÁO VẬN HÀNH THỜI GIAN THỰC</strong>
                    <Badge variant={liveAlerts.length > 0 ? 'error' : 'success'}>
                      {liveAlerts.length} Đang mở
                    </Badge>
                  </div>
                  <div className="vdbus-alert-dropdown__body">
                    {liveAlerts.length === 0 ? (
                      <div style={{ padding: 'var(--vdbus-space-3)', fontSize: 'var(--vdbus-font-size-xs)', color: 'var(--vdbus-color-text-muted)' }}>
                        Chưa có cảnh báo mở.
                      </div>
                    ) : (
                      liveAlerts.map((alert) => (
                        <div key={alert.id} className={`vdbus-alert-item vdbus-alert-item--${alert.type}`}>
                          <span className="vdbus-alert-item__bullet" />
                          <span className="vdbus-alert-item__text">{alert.text}</span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Chuyển đổi giao diện Sáng / Tối */}
            <Button
              variant="outline"
              size="sm"
              onClick={toggleTheme}
              aria-label="Chuyển đổi giao diện Sáng/Tối"
            >
              Giao diện
            </Button>

            {/* Chuyển đổi Ngôn ngữ */}
            <Button
              variant="outline"
              size="sm"
              onClick={() => setLocale(locale === 'vi' ? 'en' : 'vi')}
              aria-label="Chuyển đổi ngôn ngữ"
            >
              {locale.toUpperCase()}
            </Button>

            {/* Hồ sơ Người dùng */}
            <div className="vdbus-header__user">
              <div className="vdbus-header__avatar">
                {(user?.fullName || 'U').charAt(0)}
              </div>
              <div className="vdbus-header__user-info">
                <span className="vdbus-header__username">{user?.fullName || 'Người dùng VDBus'}</span>
                <span className="vdbus-header__role">{ROLE_DISPLAY_VI[userRole] || userRole}</span>
              </div>
            </div>

            {/* Nút Đăng xuất */}
            <Button
              variant="ghost"
              size="sm"
              onClick={logout}
              aria-label="Đăng xuất khỏi hệ thống"
              title="Đăng xuất"
            >
              <IconLogOut size={16} />
            </Button>
          </div>
        </header>

        {/* Nội dung trang nghiệp vụ */}
        <main className="vdbus-content-area" role="main">
          {activeSosList.length > 0 && (
            <div
              role="alert"
              style={{
                backgroundColor: 'var(--vdbus-color-error-bg)',
                color: 'var(--vdbus-color-error-text)',
                border: '1px solid var(--vdbus-color-error-border)',
                borderRadius: 'var(--vdbus-radius-card)',
                padding: '10px 16px',
                marginBottom: '12px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '12px',
                flexWrap: 'wrap',
              }}
            >
              <div>
                <strong>CẢNH BÁO SOS KHẨN CẤP ({activeSosList.length}):</strong>{' '}
                Xe {activeSosList[0].licensePlate} — Tài xế {activeSosList[0].driverName} ({activeSosList[0].emergencyType || 'Khẩn cấp'})
              </div>
              <Button variant="danger" size="sm" onClick={() => onTabChange('safety')}>
                Mở bản đồ &amp; Tiếp nhận SOS
              </Button>
            </div>
          )}
          {children}
        </main>
      </div>
    </div>
  );
};

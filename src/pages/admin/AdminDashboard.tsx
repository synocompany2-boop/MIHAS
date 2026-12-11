import React, { useState } from 'react';
import {
  BarChart3,
  Boxes,
  Calculator,
  Check,
  ClipboardList,
  Copy,
  Globe,
  LogOut,
  Megaphone,
  Settings,
  Shirt,
  Store,
  Truck,
  UserCog,
  Users,
} from 'lucide-react';
import { MihasLogo } from '../../components/MihasLogo.tsx';
import { useStore } from '../../context/StoreContext.tsx';
import type { EmployeeAccount, EmployeeRole } from '../../types/mihas.ts';
import { AdminAuthGate } from './AdminAuthGate.tsx';
import { AdminOrdersTab, AdminOverviewTab } from './AdminOverviewAndOrders.tsx';
import { AdminInventoryTab, AdminProductsTab } from './AdminProductsAndInventory.tsx';
import { AdminWebsiteEditorAndDownload } from './AdminWebsiteEditorAndDownload.tsx';
import {
  AdminAccountingTab,
  AdminCourierAndPaymentsTab,
  AdminCrmTab,
  AdminEmployeesTab,
  AdminMarketingTab,
  AdminSettingsTab,
} from './AdminAccountingAndOperations.tsx';

type AdminTabId =
  | 'overview'
  | 'orders'
  | 'products'
  | 'inventory'
  | 'accounting'
  | 'courier'
  | 'crm'
  | 'marketing'
  | 'employees'
  | 'website'
  | 'settings';

const ROLE_MODULES: Record<EmployeeRole, AdminTabId[]> = {
  'Super Admin': [
    'overview',
    'orders',
    'products',
    'inventory',
    'accounting',
    'courier',
    'crm',
    'marketing',
    'employees',
    'website',
    'settings',
  ],
  Admin: [
    'overview',
    'orders',
    'products',
    'inventory',
    'accounting',
    'courier',
    'crm',
    'marketing',
    'employees',
    'website',
    'settings',
  ],
  Manager: ['overview', 'orders', 'products', 'inventory', 'accounting', 'courier', 'crm', 'marketing'],
  'Sales Officer': ['overview', 'orders', 'courier', 'crm'],
  'Inventory Officer': ['overview', 'products', 'inventory'],
  Accountant: ['overview', 'accounting', 'orders'],
  'Customer Support': ['overview', 'orders', 'crm', 'courier'],
  'Warehouse Staff': ['overview', 'orders', 'inventory', 'courier'],
};

const NAV_ITEMS: { id: AdminTabId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'overview', label: 'Overview', icon: BarChart3 },
  { id: 'orders', label: 'Orders', icon: ClipboardList },
  { id: 'products', label: 'Products', icon: Shirt },
  { id: 'inventory', label: 'Inventory', icon: Boxes },
  { id: 'accounting', label: 'Accounting', icon: Calculator },
  { id: 'courier', label: 'Courier & Pay', icon: Truck },
  { id: 'crm', label: 'Customer CRM', icon: Users },
  { id: 'marketing', label: 'Marketing', icon: Megaphone },
  { id: 'employees', label: 'Employees', icon: UserCog },
  { id: 'website', label: 'Website & ZIP', icon: Globe },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export const AdminDashboard: React.FC = () => {
  const { navigate, refreshStorefront } = useStore();
  // Staff token held strictly in React state (never localStorage)
  const [token, setToken] = useState<string | null>(null);
  const [employee, setEmployee] = useState<EmployeeAccount | null>(null);
  const [activeTab, setActiveTab] = useState<AdminTabId>('overview');
  const [copiedStoreLink, setCopiedStoreLink] = useState(false);

  const handleQuickCopyStoreLink = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/store`);
      setCopiedStoreLink(true);
      setTimeout(() => setCopiedStoreLink(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  if (!token || !employee) {
    return (
      <AdminAuthGate
        onAuthenticated={(t, emp) => {
          setToken(t);
          setEmployee(emp);
          setActiveTab('overview');
        }}
      />
    );
  }

  const allowedTabs = ROLE_MODULES[employee.role] || ['overview'];
  const visibleNav = NAV_ITEMS.filter((item) => allowedTabs.includes(item.id));
  const currentTab = allowedTabs.includes(activeTab) ? activeTab : allowedTabs[0];

  return (
    <div className="flex min-h-screen bg-[#FBF9F4]">
      {/* Fixed 250px Brand Sidebar */}
      <aside className="no-print hidden w-64 shrink-0 flex-col justify-between bg-[#113224] text-[#FBF9F4] lg:flex">
        <div>
          <div className="border-b border-[#FBF9F4]/12 px-6 py-5">
            <MihasLogo variant="light" size="sm" showTagline />
          </div>

          <nav className="mt-4 space-y-1 px-3">
            {visibleNav.map((item) => {
              const Icon = item.icon;
              const active = currentTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex w-full items-center gap-3 px-4 py-2.5 text-left text-xs font-semibold tracking-wider transition-colors ${
                    active
                      ? 'bg-[#C5A059] text-[#0B2319]'
                      : 'text-[#FBF9F4]/80 hover:bg-[#FBF9F4]/10 hover:text-white'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="whitespace-nowrap">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="border-t border-[#FBF9F4]/12 p-4 space-y-2 text-xs">
          <div className="px-2">
            <p className="font-semibold text-[#E2C483]">{employee.name}</p>
            <p className="text-[#FBF9F4]/65">{employee.role}</p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/')}
            className="flex w-full items-center gap-2 px-3 py-2 text-[#FBF9F4]/80 hover:bg-[#FBF9F4]/10"
          >
            <Store className="h-4 w-4" />
            <span>View Storefront</span>
          </button>
          <button
            type="button"
            onClick={() => {
              void fetch('/api/admin/logout', {
                method: 'POST',
                headers: { 'X-Requested-With': 'XMLHttpRequest' },
              }).catch(() => undefined);
              setToken(null);
              setEmployee(null);
            }}
            className="flex w-full items-center gap-2 px-3 py-2 text-[#FBF9F4]/80 hover:bg-[#FBF9F4]/10"
          >
            <LogOut className="h-4 w-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Operations Viewport */}
      <div className="flex flex-1 flex-col min-w-0">
        <header className="no-print flex flex-wrap items-center justify-between gap-4 border-b border-[#113224]/12 bg-white px-6 py-4">
          <div className="flex items-center gap-3 text-xs text-[#162B22]/75">
            <span className="font-semibold text-[#113224]">MIHAS Operations</span>
            <span aria-hidden="true">/</span>
            <span className="uppercase tracking-wider text-[#9C7934]">
              {NAV_ITEMS.find((i) => i.id === currentTab)?.label}
            </span>
          </div>

          {/* Mobile Tab Switcher */}
          <div className="flex items-center gap-2 lg:hidden">
            <select
              value={currentTab}
              onChange={(e) => setActiveTab(e.target.value as AdminTabId)}
              className="border border-[#113224]/25 bg-[#FBF9F4] px-3 py-1.5 text-xs font-semibold"
            >
              {visibleNav.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="border border-[#113224]/25 px-3 py-1.5 text-xs font-semibold"
            >
              Store
            </button>
          </div>

          <div className="hidden lg:flex items-center gap-3 text-xs">
            <button
              type="button"
              onClick={() => void handleQuickCopyStoreLink()}
              className="inline-flex items-center gap-1.5 border border-[#113224]/25 bg-[#FBF9F4] px-3 py-1 font-semibold text-[#113224] hover:border-[#113224]"
            >
              {copiedStoreLink ? <Check className="h-3.5 w-3.5 text-emerald-700" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copiedStoreLink ? 'Customer Link Copied' : 'Copy Customer Link'}</span>
            </button>
            <span className="text-[#162B22]/70">{employee.email}</span>
            <span className="border border-[#C5A059]/60 bg-[#FBF9F4] px-2.5 py-1 font-semibold text-[#113224]">
              {employee.role}
            </span>
          </div>
        </header>

        <main className="flex-1 p-6 lg:p-8">
          {currentTab === 'overview' && <AdminOverviewTab token={token} />}
          {currentTab === 'orders' && (
            <AdminOrdersTab token={token} onOrderChanged={() => void refreshStorefront(true)} />
          )}
          {currentTab === 'products' && (
            <AdminProductsTab token={token} onProductsChanged={() => void refreshStorefront(true)} />
          )}
          {currentTab === 'inventory' && (
            <AdminInventoryTab token={token} onInventoryChanged={() => void refreshStorefront(true)} />
          )}
          {currentTab === 'accounting' && <AdminAccountingTab token={token} />}
          {currentTab === 'courier' && <AdminCourierAndPaymentsTab token={token} />}
          {currentTab === 'crm' && <AdminCrmTab token={token} />}
          {currentTab === 'marketing' && <AdminMarketingTab token={token} />}
          {currentTab === 'employees' && <AdminEmployeesTab token={token} />}
          {currentTab === 'website' && (
            <AdminWebsiteEditorAndDownload
              token={token}
              isSuperAdmin={employee.role === 'Super Admin'}
              onSaved={() => void refreshStorefront(true)}
            />
          )}
          {currentTab === 'settings' && (
            <AdminSettingsTab token={token} onSettingsSaved={() => void refreshStorefront(true)} />
          )}
        </main>
      </div>
    </div>
  );
};

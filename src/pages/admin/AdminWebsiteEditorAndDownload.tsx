import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Database,
  Download,
  ExternalLink,
  FileArchive,
  Link2,
  Plus,
  Share2,
  Shield,
  Trash2,
  Upload,
} from 'lucide-react';
import type { StoreSettings } from '../../types/mihas.ts';

type CmsSection =
  | 'brand'
  | 'hero'
  | 'categories'
  | 'promo'
  | 'story'
  | 'reviews'
  | 'newsletter'
  | 'pages';

const ImageUploadField: React.FC<{
  label: string;
  value: string;
  onChange: (val: string) => void;
  token: string;
}> = ({ label, value, onChange, token }) => {
  const [uploading, setUploading] = useState(false);

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const res = await fetch('/api/admin/upload-image', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ filename: file.name, dataUrl: reader.result }),
        });
        const data = await res.json();
        if (res.ok && data.url) {
          onChange(data.url);
        }
      } finally {
        setUploading(false);
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div>
      <label className="block text-[11px] font-semibold uppercase text-[#113224]">{label}</label>
      <div className="mt-1 flex items-center gap-2">
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="flex-1 border border-[#113224]/25 px-3 py-2 text-xs"
        />
        <label className="inline-flex cursor-pointer items-center gap-1.5 border border-[#113224] bg-[#FBF9F4] px-3 py-2 text-xs font-semibold text-[#113224] hover:bg-[#113224] hover:text-white whitespace-nowrap">
          <Upload className="h-3.5 w-3.5" />
          <span>{uploading ? 'Uploading...' : 'Upload'}</span>
          <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={handleFile} />
        </label>
      </div>
    </div>
  );
};

export const AdminWebsiteEditorAndDownload: React.FC<{
  token: string;
  isSuperAdmin: boolean;
  onSaved: () => void;
}> = ({ token, isSuperAdmin, onSaved }) => {
  const [settings, setSettings] = useState<StoreSettings | null>(null);
  const [serverAppUrl, setServerAppUrl] = useState('');
  const [activeSection, setActiveSection] = useState<CmsSection>('brand');
  const [saving, setSaving] = useState(false);
  const [downloadingZip, setDownloadingZip] = useState(false);
  const [downloadingAdminZip, setDownloadingAdminZip] = useState(false);
  const [readyDownload, setReadyDownload] = useState<{
    url: string;
    filename: string;
    label: string;
  } | null>(null);
  const [campaignTag, setCampaignTag] = useState('whatsapp-store');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/admin/settings', {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
    })
      .then((r) => r.json())
      .then((d) => {
        setSettings(d.settings);
        if (d.appUrl && typeof d.appUrl === 'string' && !d.appUrl.includes('MY_APP_URL')) {
          setServerAppUrl(d.appUrl.replace(/\/+$/, ''));
        }
      });
  }, [token]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    setSaving(true);
    setStatusMsg(null);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(settings),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Could not save website changes.');
        return;
      }
      setSettings(data.settings);
      setStatusMsg('All website changes saved and published to the live storefront.');
      onSaved();
    } finally {
      setSaving(false);
    }
  };

  const triggerZipTicketDownload = async (target: 'website' | 'admin-panel' | 'admin-launcher') => {
    setErrorMsg(null);
    setStatusMsg(null);
    const res = await fetch('/api/admin/download-ticket', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ target }),
    });
    const data = (await res.json()) as {
      downloadUrl?: string;
      filename?: string;
      error?: string;
    };
    if (!res.ok || !data.downloadUrl || !data.filename) {
      setErrorMsg(data.error || 'Failed to prepare file download.');
      return;
    }

    const label =
      target === 'admin-launcher'
        ? 'MIHAS Direct Admin Shortcut (.html)'
        : target === 'admin-panel'
          ? 'MIHAS Admin Panel (.zip)'
          : 'MIHAS Full Website (.zip)';
    setReadyDownload({ url: data.downloadUrl, filename: data.filename, label });

    const a = document.createElement('a');
    a.href = data.downloadUrl;
    a.download = data.filename;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    window.setTimeout(() => {
      a.remove();
    }, 1500);

    setStatusMsg(
      `${label} ডাউনলোড শুরু হয়েছে (${data.filename})। অটো-ডাউনলোড না হলে উপরের সরাসরি ডাউনলোড বাটনে ক্লিক করুন।`
    );
  };

  const handleDownloadWebsiteZip = async () => {
    setDownloadingZip(true);
    try {
      await triggerZipTicketDownload('website');
    } catch {
      setErrorMsg('Network error while preparing Website ZIP package.');
    } finally {
      setDownloadingZip(false);
    }
  };

  const handleDownloadAdminZip = async () => {
    setDownloadingAdminZip(true);
    try {
      await triggerZipTicketDownload('admin-panel');
    } catch {
      setErrorMsg('Network error while preparing Admin Panel ZIP package.');
    } finally {
      setDownloadingAdminZip(false);
    }
  };

  const handleDownloadAdminLauncher = async () => {
    try {
      await triggerZipTicketDownload('admin-launcher');
    } catch {
      setErrorMsg('Network error while preparing Admin shortcut file.');
    }
  };

  const copyLink = async (key: string, link: string) => {
    try {
      await navigator.clipboard.writeText(link);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2200);
    } catch {
      setErrorMsg('Clipboard copy unavailable; please copy the link manually.');
    }
  };

  const handleDownloadDb = async () => {
    setErrorMsg(null);
    const res = await fetch('/api/admin/export-database', {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({ error: 'Failed to export database JSON.' }));
      setErrorMsg(data.error || 'Failed to export database JSON.');
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mihas-db-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    window.setTimeout(() => {
      a.remove();
      URL.revokeObjectURL(url);
    }, 1500);
  };

  const handleRestoreDb = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const res = await fetch('/api/admin/restore-database', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify(parsed),
        });
        const data = await res.json();
        if (!res.ok) {
          setErrorMsg(data.error || 'Restore failed.');
          return;
        }
        setStatusMsg(data.message || 'Database restored.');
        onSaved();
      } catch {
        setErrorMsg('Invalid JSON backup file.');
      }
    };
    reader.readAsText(file);
  };

  if (!settings) return <div className="p-8 text-sm">Loading Website Studio...</div>;

  const cms = settings.cms;
  const updateCms = <K extends keyof typeof cms>(key: K, val: (typeof cms)[K]) => {
    setSettings({ ...settings, cms: { ...cms, [key]: val } });
  };

  const baseOrigin = serverAppUrl || window.location.origin;
  const cleanTag = campaignTag.trim().replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 40);
  const customerStoreLink = `${baseOrigin}/store`;
  const customerShopLink = `${baseOrigin}/shop`;
  const customerCampaignLink = cleanTag ? `${baseOrigin}/store?ref=${cleanTag}` : customerStoreLink;
  const privateAdminLink = `${baseOrigin}/admin`;

  return (
    <div className="space-y-6">
      {/* Website & Admin Panel ZIP Export + Backup Center */}
      <div className="border border-[#C5A059]/60 bg-[#113224] p-6 text-[#FBF9F4] space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#E2C483]">
              Website & Admin ZIP Packages · সম্পূর্ণ ওয়েবসাইট ZIP ডাউনলোড
            </p>
            <h2 className="mt-1 font-display text-2xl font-semibold">
              Download Runnable Website & Admin Panel (.zip)
            </h2>
            <p className="mt-1 text-xs text-[#FBF9F4]/85 leading-relaxed">
              সম্পূর্ণ ওয়েবসাইটটি ব্যবহারযোগ্য <strong className="text-[#E2C483]">.zip</strong> ফাইল হিসেবে ডাউনলোড করুন।
              ডাউনলোডের পর ফোল্ডারটি Extract/Unzip করে Windows-এ{' '}
              <code className="bg-black/25 px-1.5 py-0.5 text-[#E2C483]">START-WEBSITE.bat</code> ডাবল-ক্লিক করলেই ওয়েবসাইট চালু হয়ে যাবে (অথবা টার্মিনালে{' '}
              <code className="bg-black/25 px-1.5 py-0.5 text-[#E2C483]">npm install && npm start</code> চালান)।
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={downloadingZip}
              onClick={handleDownloadWebsiteZip}
              className="inline-flex items-center gap-2 bg-[#C5A059] px-5 py-3 text-xs font-bold uppercase tracking-wider text-[#0B2319] hover:bg-[#E2C483] disabled:opacity-50"
            >
              <FileArchive className="h-4 w-4" />
              <span>{downloadingZip ? 'Packaging Website...' : 'Download Full Website (.zip)'}</span>
            </button>

            <button
              type="button"
              disabled={downloadingAdminZip}
              onClick={handleDownloadAdminZip}
              className="inline-flex items-center gap-2 bg-[#E2C483] px-5 py-3 text-xs font-bold uppercase tracking-wider text-[#0B2319] hover:bg-[#C5A059] disabled:opacity-50"
            >
              <Shield className="h-4 w-4" />
              <span>{downloadingAdminZip ? 'Packaging Admin...' : 'Download Admin Panel (.zip)'}</span>
            </button>
          </div>
        </div>

        {readyDownload && (
          <div className="flex flex-wrap items-center justify-between gap-3 border border-[#E2C483] bg-[#0B2319] p-4">
            <div className="text-xs space-y-0.5">
              <p className="font-semibold text-[#E2C483]">
                {readyDownload.label} ডাউনলোডের জন্য প্রস্তুত: <span className="font-mono-tabular text-white">{readyDownload.filename}</span>
              </p>
              <p className="text-[#FBF9F4]/75">
                ব্রাউজারে অটো-ডাউনলোড শুরু না হলে ডান পাশের বাটনে ক্লিক করে সরাসরি .zip ফাইলটি সেভ করুন (মেয়াদ ২ মিনিট)।
              </p>
            </div>
            <a
              href={readyDownload.url}
              download={readyDownload.filename}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 bg-[#E2C483] px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-[#0B2319] hover:bg-[#C5A059]"
            >
              <Download className="h-4 w-4" />
              <span>Click to Save {readyDownload.filename}</span>
            </a>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#FBF9F4]/15 pt-4 text-xs">
          <p className="text-[#FBF9F4]/70">
            শুধুমাত্র পণ্য ও অর্ডারের ডাটা ব্যাকআপ/রিস্টোর করার জন্য (এটি ওয়েবসাইট কোড নয়):
          </p>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleDownloadDb}
              className="inline-flex items-center gap-2 border border-[#FBF9F4]/35 px-3.5 py-2 text-[11px] font-semibold uppercase tracking-wider text-[#FBF9F4] hover:border-[#E2C483]"
            >
              <Database className="h-3.5 w-3.5" />
              <span>Data Backup Only (.json)</span>
            </button>

            {isSuperAdmin && (
              <label className="inline-flex cursor-pointer items-center gap-2 border border-[#FBF9F4]/35 px-3.5 py-2 text-[11px] font-semibold uppercase tracking-wider text-[#FBF9F4] hover:border-[#E2C483]">
                <Download className="h-3.5 w-3.5 rotate-180" />
                <span>Restore Data (.json)</span>
                <input type="file" accept=".json,application/json" className="hidden" onChange={handleRestoreDb} />
              </label>
            )}
          </div>
        </div>
      </div>

      {/* Customer Website Share Link Generator */}
      <div className="border border-[#113224]/15 bg-white p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#113224]/12 pb-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#9C7934]">
              Customer Share Links · কাস্টমারদের ওয়েবসাইট পাঠানোর লিংক
            </p>
            <h3 className="mt-1 font-display text-2xl font-semibold text-[#113224]">
              Separate Customer Website Links & Campaign Generator
            </h3>
            <p className="mt-1 text-xs text-[#162B22]/70">
              Share these links directly with customers on WhatsApp, Facebook, or SMS. Customers sign in with their Name & Mobile Number and will never see any Admin link.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 text-xs">
          {/* Primary Customer Storefront Link */}
          <div className="border border-[#113224]/15 bg-[#FBF9F4] p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-semibold uppercase tracking-wider text-[#113224] flex items-center gap-1.5">
                <Link2 className="h-3.5 w-3.5 text-[#9C7934]" />
                Main Customer Website Link
              </span>
              <span className="text-[11px] text-[#9C7934] font-semibold">Customer Only</span>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={customerStoreLink}
                className="flex-1 border border-[#113224]/20 bg-white px-3 py-2 font-mono-tabular text-xs text-[#113224]"
              />
              <button
                type="button"
                onClick={() => void copyLink('store', customerStoreLink)}
                className="inline-flex items-center gap-1.5 bg-[#113224] px-4 py-2 font-semibold uppercase text-[#FBF9F4] hover:bg-[#0B2319]"
              >
                {copiedKey === 'store' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedKey === 'store' ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <a
                href={`https://wa.me/?text=${encodeURIComponent(`MIHAS প্রিমিয়াম মেন্সওয়্যার কালেকশন দেখতে ভিজিট করুন: ${customerStoreLink}`)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-[#113224] underline decoration-[#C5A059]"
              >
                <Share2 className="h-3.5 w-3.5" /> Share via WhatsApp
              </a>
              <a
                href="/store"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-[#162B22]/75 hover:text-[#113224]"
              >
                <ExternalLink className="h-3.5 w-3.5" /> Preview Customer Link
              </a>
            </div>
          </div>

          {/* Direct Shop Link */}
          <div className="border border-[#113224]/15 bg-[#FBF9F4] p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-semibold uppercase tracking-wider text-[#113224] flex items-center gap-1.5">
                <Link2 className="h-3.5 w-3.5 text-[#9C7934]" />
                Direct Shop Catalog Link
              </span>
              <span className="text-[11px] text-[#9C7934] font-semibold">All Products</span>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={customerShopLink}
                className="flex-1 border border-[#113224]/20 bg-white px-3 py-2 font-mono-tabular text-xs text-[#113224]"
              />
              <button
                type="button"
                onClick={() => void copyLink('shop', customerShopLink)}
                className="inline-flex items-center gap-1.5 bg-[#113224] px-4 py-2 font-semibold uppercase text-[#FBF9F4] hover:bg-[#0B2319]"
              >
                {copiedKey === 'shop' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedKey === 'shop' ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
            <p className="text-[11px] text-[#162B22]/65">
              Takes signed-in customers directly to the MIHAS product catalog.
            </p>
          </div>

          {/* Custom Trackable Campaign Link Generator */}
          <div className="border border-[#C5A059]/60 bg-[#FBF9F4] p-4 space-y-2.5">
            <label className="block font-semibold uppercase tracking-wider text-[#113224]">
              Create Custom Customer Invite / Campaign Link
            </label>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <input
                type="text"
                value={campaignTag}
                onChange={(e) => setCampaignTag(e.target.value)}
                placeholder="Tag (e.g. facebook-eid)"
                className="border border-[#113224]/25 bg-white px-3 py-2 text-xs"
              />
              <input
                type="text"
                readOnly
                value={customerCampaignLink}
                className="sm:col-span-2 border border-[#113224]/20 bg-white px-3 py-2 font-mono-tabular text-xs text-[#113224]"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <span className="text-[11px] text-[#162B22]/70">
                Tracks which link brought each customer inside Customer CRM.
              </span>
              <button
                type="button"
                onClick={() => void copyLink('campaign', customerCampaignLink)}
                className="inline-flex items-center gap-1.5 border border-[#113224] bg-white px-4 py-1.5 font-semibold uppercase text-[#113224] hover:bg-[#113224] hover:text-white"
              >
                {copiedKey === 'campaign' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedKey === 'campaign' ? 'Copied Invite Link' : 'Copy Invite Link'}</span>
              </button>
            </div>
          </div>

          {/* Private Admin Link */}
          <div className="border border-[#113224]/25 bg-[#113224]/5 p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-semibold uppercase tracking-wider text-[#113224] flex items-center gap-1.5">
                <Shield className="h-3.5 w-3.5 text-[#113224]" />
                Private Admin Console Link (Staff Only)
              </span>
              <span className="text-[11px] font-semibold text-red-800">Keep Private</span>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={privateAdminLink}
                className="flex-1 border border-[#113224]/20 bg-white px-3 py-2 font-mono-tabular text-xs text-[#113224]"
              />
              <button
                type="button"
                onClick={() => void copyLink('admin', privateAdminLink)}
                className="inline-flex items-center gap-1.5 border border-[#113224] bg-white px-4 py-2 font-semibold uppercase text-[#113224] hover:bg-[#113224] hover:text-white"
              >
                {copiedKey === 'admin' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedKey === 'admin' ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <a
                href={privateAdminLink}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 bg-[#113224] px-3.5 py-2 text-[11px] font-semibold uppercase tracking-wider text-[#FBF9F4] hover:bg-[#0B2319]"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span>Open Admin Directly</span>
              </a>
              <button
                type="button"
                onClick={() => void handleDownloadAdminLauncher()}
                className="inline-flex items-center gap-1.5 border border-[#113224] bg-[#E2C483] px-3.5 py-2 text-[11px] font-semibold uppercase tracking-wider text-[#0B2319] hover:bg-[#C5A059]"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Download Direct Shortcut (.html)</span>
              </button>
            </div>
            <p className="text-[11px] text-[#162B22]/70">
              সরাসরি এই ফাইলটি সেভ করে রাখলে ডাবল-ক্লিক করেই এডমিন প্যানেলে প্রবেশ করা যাবে। কাস্টমারদের থেকে গোপন রাখুন।
            </p>
          </div>
        </div>
      </div>

      {/* Live Website Editor Form */}
      <form onSubmit={handleSave} className="border border-[#113224]/12 bg-white p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#113224]/15 pb-4">
          <div>
            <h3 className="font-display text-2xl font-semibold text-[#113224]">
              Complete Website Content & Theme Editor
            </h3>
            <p className="text-xs text-[#162B22]/70">
              Edit every text block, image, color, category card, review, FAQ, and policy page across
              the MIHAS storefront.
            </p>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="bg-[#113224] px-6 py-2.5 text-xs font-semibold uppercase tracking-wider text-white hover:bg-[#0B2319]"
          >
            {saving ? 'Publishing...' : 'Publish Changes to Website'}
          </button>
        </div>

        {statusMsg && (
          <div className="flex items-center gap-2 bg-emerald-50 p-3 text-xs font-medium text-emerald-800">
            <Check className="h-4 w-4" />
            <span>{statusMsg}</span>
          </div>
        )}
        {errorMsg && <div className="bg-red-50 p-3 text-xs text-red-800">{errorMsg}</div>}

        {/* Editor Section Tabs */}
        <div className="flex flex-wrap gap-1.5 border border-[#113224]/12 bg-[#FBF9F4] p-1.5">
          {(
            [
              { id: 'brand', label: 'Brand, Logo & Colors' },
              { id: 'hero', label: 'Hero Banner' },
              { id: 'categories', label: 'Categories & Headings' },
              { id: 'promo', label: 'Promo Banner' },
              { id: 'story', label: 'Brand Story & Pillars' },
              { id: 'reviews', label: 'Reviews & Lookbook' },
              { id: 'newsletter', label: 'Newsletter & Footer' },
              { id: 'pages', label: 'About, FAQ & Policies' },
            ] as { id: CmsSection; label: string }[]
          ).map((sec) => (
            <button
              key={sec.id}
              type="button"
              onClick={() => setActiveSection(sec.id)}
              className={`px-3 py-1.5 text-xs font-semibold transition-colors ${
                activeSection === sec.id
                  ? 'bg-[#113224] text-[#FBF9F4]'
                  : 'text-[#162B22]/75 hover:text-[#113224]'
              }`}
            >
              {sec.label}
            </button>
          ))}
        </div>

        {/* 1. BRAND, LOGO & COLORS */}
        {activeSection === 'brand' && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 text-xs">
            <div>
              <label className="font-semibold uppercase text-[#113224]">Brand / Website Name</label>
              <input
                value={settings.websiteName}
                onChange={(e) => setSettings({ ...settings, websiteName: e.target.value })}
                className="mt-1 w-full border border-[#113224]/25 px-3 py-2"
              />
            </div>
            <div>
              <label className="font-semibold uppercase text-[#113224]">Brand Tagline</label>
              <input
                value={settings.tagline}
                onChange={(e) => setSettings({ ...settings, tagline: e.target.value })}
                className="mt-1 w-full border border-[#113224]/25 px-3 py-2"
              />
            </div>
            <div className="sm:col-span-2">
              <ImageUploadField
                label="Logo URL (Keep '/mihas-crest' for official crest or upload custom PNG/JPG)"
                value={settings.logoUrl}
                onChange={(val) => setSettings({ ...settings, logoUrl: val })}
                token={token}
              />
            </div>

            <div className="grid grid-cols-2 gap-3 sm:col-span-2 sm:grid-cols-4">
              <div>
                <label className="font-semibold uppercase text-[#113224]">Primary Green</label>
                <div className="mt-1 flex items-center gap-2 border border-[#113224]/25 px-2 py-1.5">
                  <input
                    type="color"
                    value={cms.primaryColor}
                    onChange={(e) => updateCms('primaryColor', e.target.value)}
                    className="h-6 w-8 cursor-pointer"
                  />
                  <span className="font-mono-tabular">{cms.primaryColor}</span>
                </div>
              </div>
              <div>
                <label className="font-semibold uppercase text-[#113224]">Luxury Gold</label>
                <div className="mt-1 flex items-center gap-2 border border-[#113224]/25 px-2 py-1.5">
                  <input
                    type="color"
                    value={cms.accentColor}
                    onChange={(e) => updateCms('accentColor', e.target.value)}
                    className="h-6 w-8 cursor-pointer"
                  />
                  <span className="font-mono-tabular">{cms.accentColor}</span>
                </div>
              </div>
              <div>
                <label className="font-semibold uppercase text-[#113224]">Ivory Canvas</label>
                <div className="mt-1 flex items-center gap-2 border border-[#113224]/25 px-2 py-1.5">
                  <input
                    type="color"
                    value={cms.backgroundColor}
                    onChange={(e) => updateCms('backgroundColor', e.target.value)}
                    className="h-6 w-8 cursor-pointer"
                  />
                  <span className="font-mono-tabular">{cms.backgroundColor}</span>
                </div>
              </div>
              <div>
                <label className="font-semibold uppercase text-[#113224]">Body Text Color</label>
                <div className="mt-1 flex items-center gap-2 border border-[#113224]/25 px-2 py-1.5">
                  <input
                    type="color"
                    value={cms.textColor}
                    onChange={(e) => updateCms('textColor', e.target.value)}
                    className="h-6 w-8 cursor-pointer"
                  />
                  <span className="font-mono-tabular">{cms.textColor}</span>
                </div>
              </div>
            </div>

            <div className="sm:col-span-2 flex items-center gap-2 pt-2">
              <input
                type="checkbox"
                id="showAnnouncement"
                checked={cms.showAnnouncementBar}
                onChange={(e) => updateCms('showAnnouncementBar', e.target.checked)}
              />
              <label htmlFor="showAnnouncement" className="font-semibold text-[#113224]">
                Display Top Announcement Bar
              </label>
            </div>
            <div>
              <label className="font-semibold uppercase text-[#113224]">Announcement Text (EN)</label>
              <input
                value={settings.announcementText}
                onChange={(e) => setSettings({ ...settings, announcementText: e.target.value })}
                className="mt-1 w-full border border-[#113224]/25 px-3 py-2"
              />
            </div>
            <div>
              <label className="font-semibold uppercase text-[#113224]">Announcement Text (BN)</label>
              <input
                value={cms.announcementTextBn}
                onChange={(e) => updateCms('announcementTextBn', e.target.value)}
                className="mt-1 w-full border border-[#113224]/25 px-3 py-2"
              />
            </div>
          </div>
        )}

        {/* 2. HERO BANNER */}
        {activeSection === 'hero' && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 text-xs">
            <div className="sm:col-span-2">
              <ImageUploadField
                label="Hero Cover Photo URL"
                value={settings.heroBannerUrl}
                onChange={(val) => setSettings({ ...settings, heroBannerUrl: val })}
                token={token}
              />
            </div>
            <div>
              <label className="font-semibold uppercase text-[#113224]">Hero Kicker (EN)</label>
              <input
                value={cms.heroKicker}
                onChange={(e) => updateCms('heroKicker', e.target.value)}
                className="mt-1 w-full border border-[#113224]/25 px-3 py-2"
              />
            </div>
            <div>
              <label className="font-semibold uppercase text-[#113224]">Hero Kicker (BN)</label>
              <input
                value={cms.heroKickerBn}
                onChange={(e) => updateCms('heroKickerBn', e.target.value)}
                className="mt-1 w-full border border-[#113224]/25 px-3 py-2"
              />
            </div>
            <div>
              <label className="font-semibold uppercase text-[#113224]">Hero Headline (EN)</label>
              <input
                value={cms.heroTitle}
                onChange={(e) => updateCms('heroTitle', e.target.value)}
                className="mt-1 w-full border border-[#113224]/25 px-3 py-2"
              />
            </div>
            <div>
              <label className="font-semibold uppercase text-[#113224]">Hero Headline (BN)</label>
              <input
                value={cms.heroTitleBn}
                onChange={(e) => updateCms('heroTitleBn', e.target.value)}
                className="mt-1 w-full border border-[#113224]/25 px-3 py-2"
              />
            </div>
            <div>
              <label className="font-semibold uppercase text-[#113224]">Hero Subtitle (EN)</label>
              <textarea
                rows={3}
                value={cms.heroSubtitle}
                onChange={(e) => updateCms('heroSubtitle', e.target.value)}
                className="mt-1 w-full border border-[#113224]/25 px-3 py-2"
              />
            </div>
            <div>
              <label className="font-semibold uppercase text-[#113224]">Hero Subtitle (BN)</label>
              <textarea
                rows={3}
                value={cms.heroSubtitleBn}
                onChange={(e) => updateCms('heroSubtitleBn', e.target.value)}
                className="mt-1 w-full border border-[#113224]/25 px-3 py-2"
              />
            </div>
            <div>
              <label className="font-semibold uppercase text-[#113224]">Primary Button (EN)</label>
              <input
                value={cms.heroPrimaryCta}
                onChange={(e) => updateCms('heroPrimaryCta', e.target.value)}
                className="mt-1 w-full border border-[#113224]/25 px-3 py-2"
              />
            </div>
            <div>
              <label className="font-semibold uppercase text-[#113224]">Primary Button (BN)</label>
              <input
                value={cms.heroPrimaryCtaBn}
                onChange={(e) => updateCms('heroPrimaryCtaBn', e.target.value)}
                className="mt-1 w-full border border-[#113224]/25 px-3 py-2"
              />
            </div>
            <div>
              <label className="font-semibold uppercase text-[#113224]">Secondary Button (EN)</label>
              <input
                value={cms.heroSecondaryCta}
                onChange={(e) => updateCms('heroSecondaryCta', e.target.value)}
                className="mt-1 w-full border border-[#113224]/25 px-3 py-2"
              />
            </div>
            <div>
              <label className="font-semibold uppercase text-[#113224]">Secondary Button (BN)</label>
              <input
                value={cms.heroSecondaryCtaBn}
                onChange={(e) => updateCms('heroSecondaryCtaBn', e.target.value)}
                className="mt-1 w-full border border-[#113224]/25 px-3 py-2"
              />
            </div>
          </div>
        )}

        {/* 3. CATEGORIES & SECTION TITLES */}
        {activeSection === 'categories' && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="font-semibold uppercase text-[#113224]">Categories Title (EN)</label>
                <input
                  value={cms.categoriesTitle}
                  onChange={(e) => updateCms('categoriesTitle', e.target.value)}
                  className="mt-1 w-full border border-[#113224]/25 px-3 py-2"
                />
              </div>
              <div>
                <label className="font-semibold uppercase text-[#113224]">Categories Title (BN)</label>
                <input
                  value={cms.categoriesTitleBn}
                  onChange={(e) => updateCms('categoriesTitleBn', e.target.value)}
                  className="mt-1 w-full border border-[#113224]/25 px-3 py-2"
                />
              </div>
              <div>
                <label className="font-semibold uppercase text-[#113224]">Categories Kicker</label>
                <input
                  value={cms.categoriesKicker}
                  onChange={(e) => updateCms('categoriesKicker', e.target.value)}
                  className="mt-1 w-full border border-[#113224]/25 px-3 py-2"
                />
              </div>
              <div>
                <label className="font-semibold uppercase text-[#113224]">New Arrivals Title (EN)</label>
                <input
                  value={cms.newArrivalsTitle}
                  onChange={(e) => updateCms('newArrivalsTitle', e.target.value)}
                  className="mt-1 w-full border border-[#113224]/25 px-3 py-2"
                />
              </div>
              <div>
                <label className="font-semibold uppercase text-[#113224]">New Arrivals Title (BN)</label>
                <input
                  value={cms.newArrivalsTitleBn}
                  onChange={(e) => updateCms('newArrivalsTitleBn', e.target.value)}
                  className="mt-1 w-full border border-[#113224]/25 px-3 py-2"
                />
              </div>
              <div>
                <label className="font-semibold uppercase text-[#113224]">New Arrivals Kicker</label>
                <input
                  value={cms.newArrivalsKicker}
                  onChange={(e) => updateCms('newArrivalsKicker', e.target.value)}
                  className="mt-1 w-full border border-[#113224]/25 px-3 py-2"
                />
              </div>
              <div>
                <label className="font-semibold uppercase text-[#113224]">Best Sellers Title (EN)</label>
                <input
                  value={cms.bestSellersTitle}
                  onChange={(e) => updateCms('bestSellersTitle', e.target.value)}
                  className="mt-1 w-full border border-[#113224]/25 px-3 py-2"
                />
              </div>
              <div>
                <label className="font-semibold uppercase text-[#113224]">Best Sellers Title (BN)</label>
                <input
                  value={cms.bestSellersTitleBn}
                  onChange={(e) => updateCms('bestSellersTitleBn', e.target.value)}
                  className="mt-1 w-full border border-[#113224]/25 px-3 py-2"
                />
              </div>
              <div>
                <label className="font-semibold uppercase text-[#113224]">Best Sellers Kicker</label>
                <input
                  value={cms.bestSellersKicker}
                  onChange={(e) => updateCms('bestSellersKicker', e.target.value)}
                  className="mt-1 w-full border border-[#113224]/25 px-3 py-2"
                />
              </div>
            </div>

            <div className="space-y-2 border-t border-[#113224]/12 pt-4">
              <p className="font-semibold uppercase text-[#9C7934]">Homepage Category Tiles</p>
              {cms.categoryCards.map((cat, idx) => (
                <div key={cat.slug} className="grid grid-cols-1 gap-2 border border-[#113224]/12 bg-[#FBF9F4] p-3 sm:grid-cols-4">
                  <input
                    value={cat.name}
                    onChange={(e) => {
                      const next = [...cms.categoryCards];
                      next[idx] = { ...cat, name: e.target.value };
                      updateCms('categoryCards', next);
                    }}
                    placeholder="Category Name"
                    className="border border-[#113224]/20 bg-white px-2.5 py-1.5"
                  />
                  <input
                    value={cat.subtitle}
                    onChange={(e) => {
                      const next = [...cms.categoryCards];
                      next[idx] = { ...cat, subtitle: e.target.value };
                      updateCms('categoryCards', next);
                    }}
                    placeholder="Subtitle"
                    className="border border-[#113224]/20 bg-white px-2.5 py-1.5 sm:col-span-2"
                  />
                  <label className="flex items-center gap-2 font-semibold text-[#113224]">
                    <input
                      type="checkbox"
                      checked={cat.visible}
                      onChange={(e) => {
                        const next = [...cms.categoryCards];
                        next[idx] = { ...cat, visible: e.target.checked };
                        updateCms('categoryCards', next);
                      }}
                    />
                    <span>Show on Homepage</span>
                  </label>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 4. PROMOTIONAL BANNER */}
        {activeSection === 'promo' && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 text-xs">
            <div className="sm:col-span-2 flex items-center gap-2">
              <input
                type="checkbox"
                id="promoEnabled"
                checked={cms.promoEnabled}
                onChange={(e) => updateCms('promoEnabled', e.target.checked)}
              />
              <label htmlFor="promoEnabled" className="font-semibold text-[#113224]">
                Display Seasonal Promotional Banner on Homepage
              </label>
            </div>
            <div>
              <label className="font-semibold uppercase text-[#113224]">Promo Kicker</label>
              <input
                value={cms.promoKicker}
                onChange={(e) => updateCms('promoKicker', e.target.value)}
                className="mt-1 w-full border border-[#113224]/25 px-3 py-2"
              />
            </div>
            <div>
              <label className="font-semibold uppercase text-[#113224]">Promo Headline</label>
              <input
                value={cms.promoTitle}
                onChange={(e) => updateCms('promoTitle', e.target.value)}
                className="mt-1 w-full border border-[#113224]/25 px-3 py-2"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="font-semibold uppercase text-[#113224]">Promo Description</label>
              <textarea
                rows={2}
                value={cms.promoDescription}
                onChange={(e) => updateCms('promoDescription', e.target.value)}
                className="mt-1 w-full border border-[#113224]/25 px-3 py-2"
              />
            </div>
            <input
              value={cms.promoPrimaryCta}
              onChange={(e) => updateCms('promoPrimaryCta', e.target.value)}
              placeholder="Primary CTA Label"
              className="border border-[#113224]/25 px-3 py-2"
            />
            <input
              value={cms.promoSecondaryCta}
              onChange={(e) => updateCms('promoSecondaryCta', e.target.value)}
              placeholder="Secondary CTA Label"
              className="border border-[#113224]/25 px-3 py-2"
            />
            <ImageUploadField
              label="Promo Left Image"
              value={cms.promoImage1}
              onChange={(val) => updateCms('promoImage1', val)}
              token={token}
            />
            <ImageUploadField
              label="Promo Right Image"
              value={cms.promoImage2}
              onChange={(val) => updateCms('promoImage2', val)}
              token={token}
            />
          </div>
        )}

        {/* 5. BRAND STORY & PILLARS */}
        {activeSection === 'story' && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="font-semibold uppercase text-[#113224]">Story Title (EN)</label>
                <input
                  value={cms.storyTitle}
                  onChange={(e) => updateCms('storyTitle', e.target.value)}
                  className="mt-1 w-full border border-[#113224]/25 px-3 py-2"
                />
              </div>
              <div>
                <label className="font-semibold uppercase text-[#113224]">Story Title (BN)</label>
                <input
                  value={cms.storyTitleBn}
                  onChange={(e) => updateCms('storyTitleBn', e.target.value)}
                  className="mt-1 w-full border border-[#113224]/25 px-3 py-2"
                />
              </div>
              <div>
                <label className="font-semibold uppercase text-[#113224]">Story Body (EN)</label>
                <textarea
                  rows={3}
                  value={cms.storyBody}
                  onChange={(e) => updateCms('storyBody', e.target.value)}
                  className="mt-1 w-full border border-[#113224]/25 px-3 py-2"
                />
              </div>
              <div>
                <label className="font-semibold uppercase text-[#113224]">Story Body (BN)</label>
                <textarea
                  rows={3}
                  value={cms.storyBodyBn}
                  onChange={(e) => updateCms('storyBodyBn', e.target.value)}
                  className="mt-1 w-full border border-[#113224]/25 px-3 py-2"
                />
              </div>
            </div>

            <div className="border-t border-[#113224]/12 pt-4">
              <p className="font-semibold uppercase text-[#9C7934]">Why Choose MIHAS Pillars</p>
              <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-3">
                {cms.pillars.map((pil, idx) => (
                  <div key={idx} className="space-y-2 border border-[#113224]/12 bg-[#FBF9F4] p-3">
                    <input
                      value={pil.title}
                      onChange={(e) => {
                        const next = [...cms.pillars];
                        next[idx] = { ...pil, title: e.target.value };
                        updateCms('pillars', next);
                      }}
                      className="w-full border border-[#113224]/20 bg-white px-2.5 py-1.5 font-semibold"
                    />
                    <textarea
                      rows={3}
                      value={pil.desc}
                      onChange={(e) => {
                        const next = [...cms.pillars];
                        next[idx] = { ...pil, desc: e.target.value };
                        updateCms('pillars', next);
                      }}
                      className="w-full border border-[#113224]/20 bg-white px-2.5 py-1.5"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* 6. REVIEWS & LOOKBOOK */}
        {activeSection === 'reviews' && (
          <div className="space-y-6 text-xs">
            <div>
              <div className="flex items-center justify-between">
                <p className="font-semibold uppercase text-[#9C7934]">Customer Reviews</p>
                <button
                  type="button"
                  onClick={() =>
                    updateCms('reviews', [
                      ...cms.reviews,
                      { quote: 'New client testimonial...', author: 'Client Name', role: 'Dhaka' },
                    ])
                  }
                  className="inline-flex items-center gap-1 border border-[#113224] px-3 py-1 font-semibold text-[#113224]"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Review
                </button>
              </div>
              <div className="mt-3 space-y-3">
                {cms.reviews.map((rev, idx) => (
                  <div key={idx} className="border border-[#113224]/12 bg-[#FBF9F4] p-3 space-y-2">
                    <div className="flex items-center gap-2">
                      <input
                        value={rev.author}
                        onChange={(e) => {
                          const next = [...cms.reviews];
                          next[idx] = { ...rev, author: e.target.value };
                          updateCms('reviews', next);
                        }}
                        placeholder="Author Name"
                        className="flex-1 border border-[#113224]/20 bg-white px-2.5 py-1.5"
                      />
                      <input
                        value={rev.role}
                        onChange={(e) => {
                          const next = [...cms.reviews];
                          next[idx] = { ...rev, role: e.target.value };
                          updateCms('reviews', next);
                        }}
                        placeholder="City / Role"
                        className="flex-1 border border-[#113224]/20 bg-white px-2.5 py-1.5"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          updateCms(
                            'reviews',
                            cms.reviews.filter((_, i) => i !== idx)
                          )
                        }
                        className="p-1.5 text-red-700"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <textarea
                      rows={2}
                      value={rev.quote}
                      onChange={(e) => {
                        const next = [...cms.reviews];
                        next[idx] = { ...rev, quote: e.target.value };
                        updateCms('reviews', next);
                      }}
                      className="w-full border border-[#113224]/20 bg-white px-2.5 py-1.5"
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="border-t border-[#113224]/12 pt-4">
              <p className="font-semibold uppercase text-[#9C7934]">Lookbook Gallery Tiles</p>
              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {cms.lookbookTiles.map((tile, idx) => (
                  <div key={idx} className="space-y-2 border border-[#113224]/12 bg-[#FBF9F4] p-3">
                    <ImageUploadField
                      label={`Tile ${idx + 1} Image`}
                      value={tile.image}
                      onChange={(val) => {
                        const next = [...cms.lookbookTiles];
                        next[idx] = { ...tile, image: val };
                        updateCms('lookbookTiles', next);
                      }}
                      token={token}
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        value={tile.label}
                        onChange={(e) => {
                          const next = [...cms.lookbookTiles];
                          next[idx] = { ...tile, label: e.target.value };
                          updateCms('lookbookTiles', next);
                        }}
                        placeholder="Tile Label"
                        className="border border-[#113224]/20 bg-white px-2.5 py-1.5"
                      />
                      <input
                        value={tile.link}
                        onChange={(e) => {
                          const next = [...cms.lookbookTiles];
                          next[idx] = { ...tile, link: e.target.value };
                          updateCms('lookbookTiles', next);
                        }}
                        placeholder="Link (/shop)"
                        className="border border-[#113224]/20 bg-white px-2.5 py-1.5"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* 7. NEWSLETTER & FOOTER */}
        {activeSection === 'newsletter' && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 text-xs">
            <div>
              <label className="font-semibold uppercase text-[#113224]">Newsletter Title (EN)</label>
              <input
                value={cms.newsletterTitle}
                onChange={(e) => updateCms('newsletterTitle', e.target.value)}
                className="mt-1 w-full border border-[#113224]/25 px-3 py-2"
              />
            </div>
            <div>
              <label className="font-semibold uppercase text-[#113224]">Newsletter Title (BN)</label>
              <input
                value={cms.newsletterTitleBn}
                onChange={(e) => updateCms('newsletterTitleBn', e.target.value)}
                className="mt-1 w-full border border-[#113224]/25 px-3 py-2"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="font-semibold uppercase text-[#113224]">Newsletter Subtitle (EN)</label>
              <input
                value={cms.newsletterSubtitle}
                onChange={(e) => updateCms('newsletterSubtitle', e.target.value)}
                className="mt-1 w-full border border-[#113224]/25 px-3 py-2"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="font-semibold uppercase text-[#113224]">Newsletter Subtitle (BN)</label>
              <input
                value={cms.newsletterSubtitleBn}
                onChange={(e) => updateCms('newsletterSubtitleBn', e.target.value)}
                className="mt-1 w-full border border-[#113224]/25 px-3 py-2"
              />
            </div>
            <div>
              <label className="font-semibold uppercase text-[#113224]">Footer Bio (EN)</label>
              <textarea
                rows={2}
                value={cms.footerTagline}
                onChange={(e) => updateCms('footerTagline', e.target.value)}
                className="mt-1 w-full border border-[#113224]/25 px-3 py-2"
              />
            </div>
            <div>
              <label className="font-semibold uppercase text-[#113224]">Footer Bio (BN)</label>
              <textarea
                rows={2}
                value={cms.footerTaglineBn}
                onChange={(e) => updateCms('footerTaglineBn', e.target.value)}
                className="mt-1 w-full border border-[#113224]/25 px-3 py-2"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="font-semibold uppercase text-[#113224]">Footer Copyright</label>
              <input
                value={cms.copyrightText}
                onChange={(e) => updateCms('copyrightText', e.target.value)}
                className="mt-1 w-full border border-[#113224]/25 px-3 py-2"
              />
            </div>
            <div>
              <label className="font-semibold uppercase text-[#113224]">Contact Phone</label>
              <input
                value={settings.contactPhone}
                onChange={(e) => setSettings({ ...settings, contactPhone: e.target.value })}
                className="mt-1 w-full border border-[#113224]/25 px-3 py-2"
              />
            </div>
            <div>
              <label className="font-semibold uppercase text-[#113224]">Business Address</label>
              <input
                value={settings.businessAddress}
                onChange={(e) => setSettings({ ...settings, businessAddress: e.target.value })}
                className="mt-1 w-full border border-[#113224]/25 px-3 py-2"
              />
            </div>
          </div>
        )}

        {/* 8. PAGES & POLICIES */}
        {activeSection === 'pages' && (
          <div className="space-y-5 text-xs">
            <div>
              <label className="font-semibold uppercase text-[#113224]">About Page Headline</label>
              <input
                value={cms.aboutHeadline}
                onChange={(e) => updateCms('aboutHeadline', e.target.value)}
                className="mt-1 w-full border border-[#113224]/25 px-3 py-2"
              />
            </div>
            <div>
              <label className="font-semibold uppercase text-[#113224]">
                About Page Content (separate paragraphs with blank line)
              </label>
              <textarea
                rows={4}
                value={cms.aboutParagraphs.join('\n\n')}
                onChange={(e) =>
                  updateCms(
                    'aboutParagraphs',
                    e.target.value
                      .split(/\n\s*\n/)
                      .map((p) => p.trim())
                      .filter(Boolean)
                  )
                }
                className="mt-1 w-full border border-[#113224]/25 px-3 py-2"
              />
            </div>

            <div className="border-t border-[#113224]/12 pt-4">
              <div className="flex items-center justify-between">
                <p className="font-semibold uppercase text-[#9C7934]">FAQ Questions & Answers</p>
                <button
                  type="button"
                  onClick={() => updateCms('faqs', [...cms.faqs, { q: 'New Question?', a: 'Answer...' }])}
                  className="inline-flex items-center gap-1 border border-[#113224] px-3 py-1 font-semibold"
                >
                  <Plus className="h-3.5 w-3.5" /> Add FAQ
                </button>
              </div>
              <div className="mt-3 space-y-2">
                {cms.faqs.map((faq, idx) => (
                  <div key={idx} className="border border-[#113224]/12 bg-[#FBF9F4] p-3 space-y-2">
                    <div className="flex gap-2">
                      <input
                        value={faq.q}
                        onChange={(e) => {
                          const next = [...cms.faqs];
                          next[idx] = { ...faq, q: e.target.value };
                          updateCms('faqs', next);
                        }}
                        className="flex-1 border border-[#113224]/20 bg-white px-2.5 py-1.5 font-semibold"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          updateCms(
                            'faqs',
                            cms.faqs.filter((_, i) => i !== idx)
                          )
                        }
                        className="p-1.5 text-red-700"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <textarea
                      rows={2}
                      value={faq.a}
                      onChange={(e) => {
                        const next = [...cms.faqs];
                        next[idx] = { ...faq, a: e.target.value };
                        updateCms('faqs', next);
                      }}
                      className="w-full border border-[#113224]/20 bg-white px-2.5 py-1.5"
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 border-t border-[#113224]/12 pt-4">
              <div>
                <label className="font-semibold uppercase text-[#113224]">Return Policy Summary</label>
                <textarea
                  rows={3}
                  value={settings.returnPolicySummary}
                  onChange={(e) => setSettings({ ...settings, returnPolicySummary: e.target.value })}
                  className="mt-1 w-full border border-[#113224]/25 px-3 py-2"
                />
              </div>
              <div>
                <label className="font-semibold uppercase text-[#113224]">Privacy Policy</label>
                <textarea
                  rows={3}
                  value={cms.privacyPolicyText}
                  onChange={(e) => updateCms('privacyPolicyText', e.target.value)}
                  className="mt-1 w-full border border-[#113224]/25 px-3 py-2"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="font-semibold uppercase text-[#113224]">Terms & Conditions</label>
                <textarea
                  rows={2}
                  value={cms.termsText}
                  onChange={(e) => updateCms('termsText', e.target.value)}
                  className="mt-1 w-full border border-[#113224]/25 px-3 py-2"
                />
              </div>
            </div>
          </div>
        )}
      </form>
    </div>
  );
};

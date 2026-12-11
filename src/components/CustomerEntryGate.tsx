import React, { useState } from 'react';
import { ArrowRight, Phone, ShieldCheck, User } from 'lucide-react';
import { useStore } from '../context/StoreContext.tsx';
import { MihasLogo } from './MihasLogo.tsx';

export const CustomerEntryGate: React.FC = () => {
  const { settings, language, setLanguage, loginCustomer, navigate, route } = useStore();
  const [name, setName] = useState('');
  const [mobile, setMobile] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const cms = settings?.cms;
  const primaryColor = cms?.primaryColor || '#113224';
  const accentColor = cms?.accentColor || '#C5A059';
  const bgColor = cms?.backgroundColor || '#FBF9F4';
  const textColor = cms?.textColor || '#162B22';
  const heroImage =
    settings?.heroBannerUrl || '/src/assets/images/hero_mihas_editorial_1797006530530.jpg';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const cleanName = name.trim();
      const cleanMobile = mobile.trim();
      const params = new URLSearchParams(window.location.search);
      const refTag = params.get('ref') || undefined;
      const res = await fetch('/api/auth/customer-signin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: cleanName,
          mobile: cleanMobile,
          referralSource: refTag,
        }),
      });
      const contentType = res.headers.get('content-type') || '';
      const isStaticHost = res.status === 404 || res.status === 405 || !contentType.includes('application/json');

      if (isStaticHost) {
        if (cleanName.length < 2 || cleanMobile.replace(/\D/g, '').length < 10) {
          setError(
            language === 'bn'
              ? 'সঠিক নাম এবং মোবাইল নাম্বার দিন।'
              : 'Please enter a valid name and mobile number.'
          );
          return;
        }
        loginCustomer(`static-${Date.now()}`, {
          id: `cust-static-${Date.now()}`,
          name: cleanName,
          mobile: cleanMobile,
          hasAccount: true,
          totalOrders: 0,
          totalSpending: 0,
          segment: 'New',
          notes: [],
          complaints: [],
          wishlist: [],
          referralSource: refTag,
          createdAt: new Date().toISOString(),
        });
        if (route === '/login' || route === '/register') {
          navigate('/');
        }
        return;
      }

      const data = await res.json();
      if (!res.ok) {
        setError(
          data.error ||
            (language === 'bn'
              ? 'সঠিক নাম এবং মোবাইল নাম্বার দিন।'
              : 'Please enter a valid name and mobile number.')
        );
        return;
      }
      loginCustomer(data.token, data.customer);
      if (route === '/login' || route === '/register') {
        navigate('/');
      }
    } catch {
      setError(
        language === 'bn'
          ? 'সার্ভারের সাথে সংযোগ করা যায়নি। আবার চেষ্টা করুন।'
          : 'Unable to reach server. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="relative flex min-h-screen flex-col lg:flex-row"
      style={{ backgroundColor: bgColor, color: textColor }}
    >
      {/* Left Visual Editorial Panel */}
      <div
        className="relative flex min-h-[280px] flex-col justify-between overflow-hidden p-8 text-[#FBF9F4] lg:w-1/2 lg:p-14"
        style={{ backgroundColor: primaryColor }}
      >
        <img
          src={heroImage}
          alt={settings?.websiteName || 'MIHAS'}
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full object-cover opacity-35"
        />
        <div
          className="absolute inset-0"
          style={{
            background: `linear-gradient(180deg, ${primaryColor}CC 0%, ${primaryColor}99 55%, ${primaryColor}F2 100%)`,
          }}
        />

        <div className="relative z-10 flex items-center justify-between">
          <MihasLogo variant="light" size="md" showTagline />
          <button
            type="button"
            onClick={() => setLanguage(language === 'en' ? 'bn' : 'en')}
            className="border border-[#E2C483]/60 px-3 py-1.5 text-xs font-semibold tracking-wider text-[#FBF9F4] hover:bg-[#E2C483] hover:text-[#113224] transition-colors lg:hidden"
          >
            {language === 'en' ? 'বাংলা' : 'English'}
          </button>
        </div>

        <div className="relative z-10 mt-10 max-w-lg">
          <p
            className="text-xs font-semibold uppercase tracking-[0.26em]"
            style={{ color: accentColor }}
          >
            {language === 'bn'
              ? cms?.heroKickerBn || 'মিহাস প্রিমিয়াম মেন্সওয়্যার · বাংলাদেশ'
              : cms?.heroKicker || 'MIHAS Private Atelier · Bangladesh'}
          </p>
          <h1 className="mt-3 font-display text-3xl font-semibold leading-tight text-[#FBF9F4] sm:text-5xl">
            {language === 'bn'
              ? cms?.heroTitleBn || 'আধুনিক বাংলাদেশি ভদ্রলোকের জন্য আভিজাত্যময় পোশাক।'
              : cms?.heroTitle || 'Tailored heritage for the modern Bangladeshi gentleman.'}
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-[#FBF9F4]/80">
            {language === 'bn'
              ? 'আমাদের সম্পূর্ণ কালেকশন দেখতে এবং অর্ডার করতে আপনার নাম ও মোবাইল নাম্বার দিয়ে সাইন ইন করুন।'
              : 'Sign in with your name and mobile number to explore the complete MIHAS collection and place orders.'}
          </p>
        </div>

        <p className="relative z-10 mt-8 text-xs text-[#FBF9F4]/65">
          {settings?.businessAddress || 'House 42, Road 11, Banani, Dhaka 1213'}
        </p>
      </div>

      {/* Right Customer Sign-In Form Panel */}
      <div className="relative flex flex-1 flex-col justify-center px-6 py-12 sm:px-12 lg:px-16">
        <div className="absolute right-6 top-6 hidden lg:block">
          <button
            type="button"
            onClick={() => setLanguage(language === 'en' ? 'bn' : 'en')}
            className="border border-[#113224]/25 px-3.5 py-1.5 text-xs font-semibold tracking-wider text-[#113224] hover:border-[#113224] transition-colors"
          >
            {language === 'en' ? 'বাংলায় দেখুন' : 'View in English'}
          </button>
        </div>

        <div className="mx-auto w-full max-w-md border border-[#113224]/15 bg-white p-8 sm:p-10 shadow-[0_24px_60px_-24px_rgba(17,50,36,0.18)]">
          <p
            className="text-xs font-semibold uppercase tracking-[0.22em]"
            style={{ color: accentColor }}
          >
            {language === 'bn' ? 'কাস্টমার প্রবেশ' : 'Client Access'}
          </p>
          <h2 className="mt-2 font-display text-3xl font-semibold text-[#113224]">
            {language === 'bn' ? 'ওয়েবসাইটে সাইন ইন করুন' : 'Sign In to Enter'}
          </h2>
          <p className="mt-2 text-xs leading-relaxed text-[#162B22]/70">
            {language === 'bn'
              ? 'শুধুমাত্র একবার আপনার নাম এবং মোবাইল নাম্বার দিয়ে সাইন ইন করুন—পরবর্তীতে লিংকে ক্লিক করলেই অটোমেটিক প্রবেশ করতে পারবেন।'
              : 'Sign in once with your name and mobile number—future visits through any store link will open automatically.'}
          </p>

          {error && (
            <div className="mt-5 border border-red-300 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-5">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#113224]">
                {language === 'bn' ? 'আপনার পূর্ণ নাম *' : 'Full Name *'}
              </label>
              <div className="relative mt-1.5">
                <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#113224]/45" />
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={120}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={language === 'bn' ? 'যেমন: তারিকুল ইসলাম' : 'e.g. Tariqul Islam'}
                  className="w-full border border-[#113224]/25 bg-[#FBF9F4] py-3 pl-10 pr-4 text-sm text-[#113224] focus:border-[#113224] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#113224]">
                {language === 'bn' ? 'মোবাইল নাম্বার *' : 'Mobile Number *'}
              </label>
              <div className="relative mt-1.5">
                <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#113224]/45" />
                <input
                  type="tel"
                  required
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value)}
                  placeholder="017XXXXXXXX"
                  className="w-full border border-[#113224]/25 bg-[#FBF9F4] py-3 pl-10 pr-4 text-sm font-mono-tabular text-[#113224] focus:border-[#113224] focus:outline-none"
                />
              </div>
              <p className="mt-1.5 text-[11px] text-[#162B22]/55">
                {language === 'bn'
                  ? 'বাংলাদেশি ১১ সংখ্যার মোবাইল নাম্বার লিখুন (যেমন: 01712345678)'
                  : 'Enter your valid mobile number (e.g. 01712345678 or +8801712345678)'}
              </p>
            </div>

            <button
              type="submit"
              disabled={submitting}
              style={{ backgroundColor: primaryColor }}
              className="flex w-full items-center justify-center gap-2 py-3.5 text-xs font-semibold uppercase tracking-[0.18em] text-[#FBF9F4] transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              <span>
                {submitting
                  ? language === 'bn'
                    ? 'প্রবেশ করা হচ্ছে...'
                    : 'Entering MIHAS...'
                  : language === 'bn'
                    ? 'সাইন ইন করে প্রবেশ করুন'
                    : 'Sign In & Enter Website'}
              </span>
              <ArrowRight className="h-4 w-4 text-[#E2C483]" />
            </button>
          </form>

          <div className="mt-6 flex items-center gap-2 border-t border-[#113224]/10 pt-4 text-[11px] text-[#162B22]/65">
            <ShieldCheck className="h-4 w-4 shrink-0 text-[#9C7934]" />
            <span>
              {language === 'bn'
                ? 'আপনার তথ্য ও অর্ডার ইতিহাস নিরাপদভাবে সংরক্ষিত থাকবে।'
                : 'Your profile, saved wishlist, and order history stay linked to your mobile number.'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

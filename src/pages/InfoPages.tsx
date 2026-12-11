import React from 'react';
import { useStore } from '../context/StoreContext.tsx';

export const AboutPage: React.FC = () => {
  const { settings } = useStore();
  const cms = settings?.cms;
  const paragraphs = cms?.aboutParagraphs || [
    'Born in Banani, Dhaka, MIHAS was established with a singular conviction: Bangladeshi gentlemen deserve garments that honor centuries-old textile mastery while standing shoulder to shoulder with international sartorial houses.',
    'Every MIHAS Panjabi, Giza cotton shirt, selvedge denim, and brushed gabardine trouser is developed in small, disciplined batches with partner looms across Sonargaon, Gazipur, and Savar.',
  ];
  const stats = cms?.aboutStats || [
    { metric: '64 Districts', label: 'Verified nationwide Cash on Delivery' },
    { metric: '100% Natural', label: 'Combed Giza, Khadi, Linen & Mulberry Silk' },
    { metric: '7-Day Atelier', label: 'Hassle-free size exchange guarantee' },
  ];

  return (
    <div className="mx-auto max-w-4xl px-6 py-16">
      <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#9C7934]">
        About {settings?.websiteName || 'MIHAS'} Bangladesh
      </p>
      <h1 className="mt-2 font-display text-4xl font-semibold text-[#113224] sm:text-5xl">
        {cms?.aboutHeadline || 'Heritage in Every Thread'}
      </h1>
      <div className="mt-8 space-y-6 text-base leading-relaxed text-[#162B22]/85">
        {paragraphs.map((p, i) => (
          <p key={i}>{p}</p>
        ))}
        <div className="grid grid-cols-1 gap-6 border-y border-[#113224]/15 py-8 sm:grid-cols-3">
          {stats.map((st, idx) => (
            <div key={idx}>
              <p className="font-mono-tabular text-3xl font-bold text-[#113224]">{st.metric}</p>
              <p className="mt-1 text-xs text-[#162B22]/70">{st.label}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export const ContactPage: React.FC = () => {
  const { settings } = useStore();
  const [name, setName] = React.useState('');
  const [mobile, setMobile] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [subject, setSubject] = React.useState('');
  const [message, setMessage] = React.useState('');
  const [feedback, setFeedback] = React.useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const res = await fetch('/api/inquiries', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, mobile, email, subject, message }),
    });
    const data = await res.json();
    setFeedback(data.message || data.error);
    if (res.ok) {
      setName('');
      setMobile('');
      setEmail('');
      setSubject('');
      setMessage('');
    }
  };

  return (
    <div className="mx-auto max-w-[1200px] px-6 py-16">
      <div className="grid grid-cols-1 gap-12 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#9C7934]">
            Flagship Concierge
          </p>
          <h1 className="mt-2 font-display text-4xl font-semibold text-[#113224]">
            Contact {settings?.websiteName || 'MIHAS'}
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-[#162B22]/75">
            Speak with our styling or client-care team regarding sizing, corporate Panjabi gifting,
            or courier assistance.
          </p>

          <div className="mt-8 space-y-4 text-sm text-[#113224]">
            <div>
              <span className="font-semibold">Address: </span>
              <span>{settings?.businessAddress || 'House 42, Road 11, Banani, Dhaka 1213'}</span>
            </div>
            <div>
              <span className="font-semibold">Phone: </span>
              <span className="font-mono-tabular">
                {settings?.contactPhone || '+880 1711-004890'}
              </span>
            </div>
            <div>
              <span className="font-semibold">Email: </span>
              <span>{settings?.contactEmail || 'concierge@mihas.com.bd'}</span>
            </div>
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="space-y-4 border border-[#113224]/15 bg-white p-8 lg:col-span-7"
        >
          <h2 className="font-display text-2xl font-semibold text-[#113224]">Send an Inquiry</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your Name *"
              className="border border-[#113224]/25 bg-[#FBF9F4] px-3.5 py-2.5 text-sm"
            />
            <input
              type="tel"
              required
              value={mobile}
              onChange={(e) => setMobile(e.target.value)}
              placeholder="Mobile Number *"
              className="border border-[#113224]/25 bg-[#FBF9F4] px-3.5 py-2.5 text-sm"
            />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email (Optional)"
              className="border border-[#113224]/25 bg-[#FBF9F4] px-3.5 py-2.5 text-sm"
            />
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Subject / Order ID"
              className="border border-[#113224]/25 bg-[#FBF9F4] px-3.5 py-2.5 text-sm"
            />
          </div>
          <textarea
            required
            rows={4}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="How may our concierge assist you?"
            className="w-full border border-[#113224]/25 bg-[#FBF9F4] px-3.5 py-2.5 text-sm"
          />
          <button
            type="submit"
            className="bg-[#113224] px-8 py-3 text-xs font-semibold uppercase tracking-[0.16em] text-[#FBF9F4]"
          >
            Submit Message
          </button>
          {feedback && <p className="text-xs font-medium text-[#113224]">{feedback}</p>}
        </form>
      </div>
    </div>
  );
};

export const FaqPage: React.FC = () => {
  const { settings } = useStore();
  const faqs = settings?.cms?.faqs || [];
  return (
    <div className="mx-auto max-w-3xl px-6 py-16">
      <h1 className="font-display text-4xl font-semibold text-[#113224]">
        Frequently Asked Questions
      </h1>
      <div className="mt-8 divide-y divide-[#113224]/15 border-y border-[#113224]/15">
        {faqs.map((item, idx) => (
          <div key={idx} className="py-6">
            <h2 className="font-display text-xl font-semibold text-[#113224]">{item.q}</h2>
            <p className="mt-2 text-sm leading-relaxed text-[#162B22]/80">{item.a}</p>
          </div>
        ))}
      </div>
    </div>
  );
};

export const PolicyPage: React.FC<{ type: 'return' | 'privacy' | 'terms' }> = ({ type }) => {
  const { settings } = useStore();
  const title =
    type === 'return'
      ? 'Return & Refund Policy'
      : type === 'privacy'
        ? 'Privacy Policy'
        : 'Terms & Conditions';

  return (
    <div className="mx-auto max-w-3xl px-6 py-16">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#9C7934]">
        {settings?.websiteName || 'MIHAS'} House Policy
      </p>
      <h1 className="mt-2 font-display text-4xl font-semibold text-[#113224]">{title}</h1>
      <div className="mt-8 space-y-5 text-sm leading-relaxed text-[#162B22]/85">
        {type === 'return' && (
          <>
            <p>{settings?.returnPolicySummary}</p>
            <p>
              Returns are eligible within {settings?.returnWindowDays || 7} calendar days of
              receipt provided the garment is unwashed, unworn, and includes original tags and
              packaging.
            </p>
          </>
        )}
        {type === 'privacy' && <p>{settings?.cms?.privacyPolicyText}</p>}
        {type === 'terms' && <p>{settings?.cms?.termsText}</p>}
      </div>
    </div>
  );
};

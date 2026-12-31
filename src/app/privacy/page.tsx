import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "How CaptionBoost collects and uses data.",
};

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-stone-50 to-white">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <Link href="/" className="inline-flex items-center gap-2 text-sm text-slate-600 hover:text-primary transition-colors mb-8">
          <ArrowLeft className="w-4 h-4" />
          Back to home
        </Link>

        <h1 className="text-3xl font-bold text-slate-900 mb-8">Privacy Policy</h1>

        <div className="prose prose-slate max-w-none space-y-6 text-sm leading-relaxed">
          <p><strong>Last updated:</strong> December 2026</p>

          <h2 className="text-xl font-semibold text-slate-900 mt-8">1. Information We Collect</h2>
          <p>
            We collect information you provide when creating an account, including your email address and display name. When you translate a video with the extension, the caption text and video title are sent to our servers, translated and saved to your account. If you choose &quot;This device&quot; in the extension settings, Chrome translates the captions on your computer and the translation is neither sent to our servers nor saved to your account.
          </p>

          <h2 className="text-xl font-semibold text-slate-900 mt-8">2. How We Use Your Information</h2>
          <p>
            Your information is used to provide and improve our subtitle translation service, authenticate your account, process payments, and communicate with you about service updates. We do not sell your personal data to third parties.
          </p>

          <h2 className="text-xl font-semibold text-slate-900 mt-8">3. Data Storage and Security</h2>
          <p>
            Account data is stored securely on our servers using industry-standard encryption. Saved subtitles are stored in your account and can be deleted at any time. We implement appropriate technical measures to protect your data against unauthorized access.
          </p>

          <p>
            If you join a workspace, its members can see the subtitles you save there and your email address, and its admins can see an activity log (who did what, and when). A member can create a public link to a workspace subtitle: anyone with the link can see it until the link is disabled. Questions you send to the support assistant are processed by the same AI service and are not stored.
          </p>

          <h2 className="text-xl font-semibold text-slate-900 mt-8">4. Third-Party Services</h2>
          <p>
            We use Stripe for payment processing, Supabase for database hosting, Gmail to send sign-in and password reset codes, and xKiro for cloud AI processing (it forwards the caption text to the AI model that translates it). Each service has its own privacy policy governing data handling. We do not share your personal data beyond what is necessary for these services to operate.
          </p>

          <p>
            If you link AgentCloud, a service by the same owner, it receives data only for what you use: your request and the title, link and subtitles of a video when you hand it to an agent; the subtitles you can see in your account when your agents read them. We keep the AgentCloud key encrypted, with the email of that account. You can unlink AgentCloud at any time from the settings.
          </p>

          <h2 className="text-xl font-semibold text-slate-900 mt-8">5. Chrome Extension</h2>
          <p>
            The extension works on YouTube pages and on this website. It sends data to our servers only for the features you use: the caption text, title and ID of a video when you translate it; the video ID when YouTube does not give the captions to the page; the captions and your question when you ask about a video (these are not stored). It reads the sign-in cookie of this website, and no other site, to connect your account. Your settings and recent translations are kept in Chrome. If you enter your own AI API key, it is kept in Chrome&apos;s synced storage and passes through our servers, without being stored, only to reach the provider you chose. The extension does not collect your browsing history.
          </p>
          <p>
            The use of information received from Google APIs will adhere to the Chrome Web Store User Data Policy, including the Limited Use requirements. We do not use or sell this data for advertising or credit purposes.
          </p>

          <h2 className="text-xl font-semibold text-slate-900 mt-8">6. Your Rights</h2>
          <p>
            You have the right to access, correct, or delete your personal data at any time through your account settings. You can export your saved subtitles and request complete deletion of your account and associated data by contacting us.
          </p>

          <h2 className="text-xl font-semibold text-slate-900 mt-8">7. Contact</h2>
          <p>
            For privacy-related inquiries, contact us at <a href="mailto:gabriele.forestieri0912@gmail.com" className="text-primary hover:underline">gabriele.forestieri0912@gmail.com</a>.
          </p>
        </div>
      </div>
    </div>
  );
}
